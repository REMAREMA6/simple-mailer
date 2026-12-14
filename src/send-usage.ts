import type { Pool, PoolClient } from "pg";

/**
 * Read model for the dashboard. Every number comes from the same
 * recipient_attempts rows that send history shows, so the two reconcile.
 * Days are UTC days, matching the quota counter.
 */
export interface UsageSnapshot {
  quotaReserved: number;
  storedDailyLimit: number | null;
  today: Record<string, number>;
  allTime: Record<string, number>;
  waiting: number;
  processing: number;
  individualToday: number;
  bulkToday: number;
  daily: Array<{ day: string; recipients: number }>;
  recentFailures: Array<{ operationId: string; email: string; status: string; reason: string | null; at: Date }>;
  recentAccepted: Array<{ operationId: string; email: string; status: string; at: Date }>;
}

const TODAY = "(date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')";

export class PostgresUsageRepository {
  constructor(private readonly database: Pool | PoolClient) {}

  async snapshot(quotaScope = "global"): Promise<UsageSnapshot> {
    const quota = await this.database.query<{ reserved_count: number; daily_limit: number }>(
      "SELECT reserved_count, daily_limit FROM send_quota_usage WHERE quota_day = (now() AT TIME ZONE 'UTC')::date AND quota_scope = $1",
      [quotaScope]
    );
    const counts = await this.database.query<{ status: string; total: number; today: number }>(
      `SELECT status, count(*)::int AS total,
              (count(*) FILTER (WHERE updated_at >= ${TODAY}))::int AS today
       FROM recipient_attempts GROUP BY status`
    );
    const kinds = await this.database.query<{ individual: number; bulk: number }>(
      `SELECT (count(*) FILTER (WHERE recipient_total = 1))::int AS individual,
              (count(*) FILTER (WHERE recipient_total > 1))::int AS bulk
       FROM send_operations WHERE created_at >= ${TODAY}`
    );
    const daily = await this.database.query<{ day: string; recipients: number }>(
      `SELECT to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, count(*)::int AS recipients
       FROM recipient_attempts
       WHERE status IN ('accepted', 'delivered') AND updated_at >= now() - interval '30 days'
       GROUP BY 1 ORDER BY 1`
    );
    const failures = await this.database.query<UsageSnapshot["recentFailures"][number]>(
      `SELECT operation_id AS "operationId", recipient_email AS email, status, failure_reason AS reason, updated_at AS at
       FROM recipient_attempts WHERE status IN ('failed', 'bounced', 'not_attempted', 'unknown')
       ORDER BY updated_at DESC LIMIT 5`
    );
    const accepted = await this.database.query<UsageSnapshot["recentAccepted"][number]>(
      `SELECT operation_id AS "operationId", recipient_email AS email, status, updated_at AS at
       FROM recipient_attempts WHERE status IN ('accepted', 'delivered')
       ORDER BY updated_at DESC LIMIT 5`
    );
    const today: Record<string, number> = {};
    const allTime: Record<string, number> = {};
    for (const row of counts.rows) {
      today[row.status] = row.today;
      allTime[row.status] = row.total;
    }
    return {
      quotaReserved: quota.rows[0]?.reserved_count ?? 0,
      storedDailyLimit: quota.rows[0]?.daily_limit ?? null,
      today,
      allTime,
      waiting: allTime.queued ?? 0,
      processing: allTime.submitting ?? 0,
      individualToday: kinds.rows[0]?.individual ?? 0,
      bulkToday: kinds.rows[0]?.bulk ?? 0,
      daily: daily.rows,
      recentFailures: failures.rows,
      recentAccepted: accepted.rows
    };
  }
}

export interface ProviderAllowance {
  available: boolean;
  remaining: number | null;
  plan: string | null;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Reads the remaining send credits Brevo reports for the account. Cached for a minute. */
export function createProviderAllowanceReader(apiKey: string | undefined, fetcher: FetchLike = fetch, now = Date.now) {
  const none: ProviderAllowance = { available: false, remaining: null, plan: null };
  let cached: { at: number; value: ProviderAllowance } | null = null;
  return async (): Promise<ProviderAllowance> => {
    if (!apiKey?.trim()) return none;
    if (cached && now() - cached.at < 60_000) return cached.value;
    let value = none;
    try {
      const response = await fetcher("https://api.brevo.com/v3/account", {
        headers: { accept: "application/json", "api-key": apiKey.trim() },
        signal: AbortSignal.timeout(4000)
      });
      if (response.ok) {
        const body = await response.json() as { plan?: Array<{ type?: unknown; credits?: unknown; creditsType?: unknown }> };
        const plan = body.plan?.find((item) => item.creditsType === "sendLimit" && typeof item.credits === "number");
        if (plan) value = { available: true, remaining: plan.credits as number, plan: typeof plan.type === "string" ? plan.type : null };
      }
    } catch {
      // Unavailable is reported honestly; it never becomes a guessed number.
    }
    cached = { at: now(), value };
    return value;
  };
}

export function buildUsageReport(
  snapshot: UsageSnapshot,
  configuredLimit: number,
  provider: ProviderAllowance,
  sendingEnabled: boolean,
  now = new Date()
) {
  const dailyLimit = Math.min(configuredLimit, snapshot.storedDailyLimit ?? configuredLimit);
  const appRemaining = Math.max(0, dailyLimit - snapshot.quotaReserved);
  const remaining = provider.remaining === null ? appRemaining : Math.min(appRemaining, Math.max(0, provider.remaining));
  const resetsAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  const level = remaining === 0 ? "reached" : remaining <= Math.ceil(dailyLimit * 0.2) ? "near" : "ok";
  return {
    sendingEnabled,
    dailyLimit,
    sentToday: snapshot.quotaReserved,
    remainingToday: remaining,
    processing: snapshot.processing,
    waiting: snapshot.waiting,
    failedToday: (snapshot.today.failed ?? 0) + (snapshot.today.bounced ?? 0),
    blockedToday: snapshot.today.not_attempted ?? 0,
    unknown: snapshot.allTime.unknown ?? 0,
    resetsAt: resetsAt.toISOString(),
    level,
    provider,
    individualToday: snapshot.individualToday,
    bulkToday: snapshot.bulkToday,
    totals: snapshot.allTime,
    daily: snapshot.daily,
    recentFailures: snapshot.recentFailures,
    recentAccepted: snapshot.recentAccepted
  };
}
