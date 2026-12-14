export interface BrevoQuotaSnapshot {
  planType: string;
  planLabel: string;
  dailyLimit: number | null;
  usedToday: number | null;
  remainingCredits: number;
  resetDescription: string;
  periodEndsAt: string | null;
  checkedAt: string;
  cached: boolean;
  stale: boolean;
}

interface BrevoPlan {
  type?: unknown;
  creditsType?: unknown;
  credits?: unknown;
  endDate?: unknown;
}

type Fetcher = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export class BrevoAccountError extends Error {
  constructor(message: string, readonly statusCode = 503) {
    super(message);
    this.name = "BrevoAccountError";
  }
}

const BREVO_FREE_DAILY_SEND_LIMIT = 300; // Brevo Free plan: https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan

function parsePlanDate(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const raw = String(value);
  const date = /^\d{9,13}$/.test(raw) ? new Date(Number(raw) * (raw.length <= 10 ? 1000 : 1)) : new Date(raw);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function planLabel(type: string): string {
  if (type === "free") return "Free";
  if (type === "subscription") return "Subscription";
  if (type === "payAsYouGo") return "Pay as you go";
  if (type === "reseller") return "Reseller";
  return type.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (letter) => letter.toUpperCase());
}

export class BrevoAccountService {
  private cached: { snapshot: BrevoQuotaSnapshot; expiresAt: number } | null = null;

  constructor(
    private readonly apiKey: string | undefined,
    private readonly fetcher: Fetcher = fetch,
    private readonly cacheTtlMs = 90_000,
    private readonly now: () => Date = () => new Date()
  ) {
    if (!Number.isSafeInteger(cacheTtlMs) || cacheTtlMs < 10_000 || cacheTtlMs > 3_600_000) {
      throw new Error("Brevo account cache must be between 10 seconds and one hour.");
    }
  }

  async getQuota(): Promise<BrevoQuotaSnapshot> {
    const currentTime = this.now();
    if (this.cached && this.cached.expiresAt > currentTime.getTime()) {
      return { ...this.cached.snapshot, cached: true, stale: this.cached.snapshot.stale };
    }

    try {
      const apiKey = this.apiKey?.trim();
      if (!apiKey) throw new BrevoAccountError("Brevo account lookup is not configured.", 503);

      const response = await this.fetcher("https://api.brevo.com/v3/account", {
        method: "GET",
        headers: { accept: "application/json", "api-key": apiKey },
        signal: AbortSignal.timeout(8_000)
      });
      if (!response.ok) throw new BrevoAccountError("Brevo account quota lookup failed.", 502);

      const payload = await response.json() as { plan?: unknown };
      if (!Array.isArray(payload.plan)) throw new BrevoAccountError("Brevo did not return account plan credits.", 502);
      const plans = (payload.plan as BrevoPlan[]).filter((item) =>
        item && item.creditsType === "sendLimit" && typeof item.type === "string" && item.type !== "sms"
      );
      if (!plans.length) throw new BrevoAccountError("Brevo did not report email send credits.", 502);

      const freePlans = plans.filter((item) => item.type === "free");
      const creditPlans = freePlans.length ? freePlans : plans;
      const remainingCredits = creditPlans.reduce((sum, item) => {
        const credits = Number(item.credits);
        return sum + (Number.isFinite(credits) && credits >= 0 ? credits : 0);
      }, 0);
      if (!Number.isFinite(remainingCredits)) throw new BrevoAccountError("Brevo returned invalid account credits.", 502);

      const dailyLimit = freePlans.length ? BREVO_FREE_DAILY_SEND_LIMIT : null;
      const boundedRemaining = dailyLimit === null ? Math.floor(remainingCredits) : Math.min(dailyLimit, Math.floor(remainingCredits));
      const usedToday = dailyLimit === null ? null : Math.max(0, dailyLimit - boundedRemaining);
      const types = [...new Set(plans.map((item) => String(item.type)))];
      const periodEnds = plans.map((item) => parsePlanDate(item.endDate)).filter((value): value is string => value !== null).sort();
      const periodEndsAt = periodEnds.at(-1) ?? null;
      const label = types.map(planLabel).join(" + ");

      const snapshot: BrevoQuotaSnapshot = {
        planType: types.join("+"),
        planLabel: label,
        dailyLimit,
        usedToday,
        remainingCredits: boundedRemaining,
        resetDescription: dailyLimit !== null
          ? "Brevo resets the Free-plan allowance daily; the exact reset time zone is not exposed by its account API."
          : periodEndsAt
            ? "Provider credits follow the plan period; no daily cap is reported by the account API."
            : "No daily reset is reported by this plan; provider credits are shown as reported.",
        periodEndsAt,
        checkedAt: currentTime.toISOString(),
        cached: false,
        stale: false
      };
      this.cached = { snapshot, expiresAt: currentTime.getTime() + this.cacheTtlMs };
      return snapshot;
    } catch (error) {
      if (this.cached) {
        this.cached = { snapshot: { ...this.cached.snapshot, stale: true }, expiresAt: currentTime.getTime() + 15_000 };
        return { ...this.cached.snapshot, cached: true, stale: true };
      }
      if (error instanceof BrevoAccountError) throw error;
      throw new BrevoAccountError("Brevo account quota could not be checked.", 503);
    }
  }
}
