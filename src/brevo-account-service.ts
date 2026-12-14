export interface BrevoAccountSummary {
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  companyName: string | null;
  planType: string | null;
  credits: number | null;
}

type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export class BrevoAccountService {
  constructor(
    private readonly resolveApiKey: () => Promise<string | undefined>,
    private readonly fetcher: FetchLike = fetch
  ) {}

  async verifyApiKey(apiKeyInput: string): Promise<{ connected: boolean; account?: BrevoAccountSummary; error?: string }> {
    const apiKey = apiKeyInput.trim();
    if (!apiKey || apiKey.length > 4096 || /[\r\n\u0000]/.test(apiKey)) {
      return { connected: false, error: "Enter a valid Brevo API key." };
    }

    let response: Response;
    try {
      response = await this.fetcher("https://api.brevo.com/v3/account", {
        method: "GET",
        headers: { accept: "application/json", "api-key": apiKey },
        signal: AbortSignal.timeout(8000)
      });
    } catch {
      return { connected: false, error: "Brevo could not be reached. The connection could not be verified." };
    }

    if (!response.ok) {
      const error = response.status === 401 || response.status === 403
        ? "Brevo rejected this API key. Check the key in Brevo and try again."
        : `Brevo account verification failed (HTTP ${response.status}).`;
      return { connected: false, error };
    }

    const payload = await response.json() as {
      email?: unknown;
      firstName?: unknown;
      lastName?: unknown;
      companyName?: unknown;
      plan?: Array<{ type?: unknown; credits?: unknown }>;
    };
    const plan = Array.isArray(payload.plan) ? payload.plan[0] : undefined;
    return {
      connected: true,
      account: {
        email: typeof payload.email === "string" ? payload.email : null,
        firstName: typeof payload.firstName === "string" ? payload.firstName : null,
        lastName: typeof payload.lastName === "string" ? payload.lastName : null,
        companyName: typeof payload.companyName === "string" ? payload.companyName : null,
        planType: typeof plan?.type === "string" ? plan.type : null,
        credits: typeof plan?.credits === "number" && Number.isFinite(plan.credits) ? plan.credits : null
      }
    };
  }

  async getAccount(): Promise<{ connected: boolean; account?: BrevoAccountSummary; error?: string }> {
    const apiKey = await this.resolveApiKey();
    if (!apiKey) return { connected: false, error: "No Brevo account is connected to this Simple Mailer account." };
    return this.verifyApiKey(apiKey);
  }
}
