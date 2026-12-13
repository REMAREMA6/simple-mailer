import { createHash, randomBytes } from "node:crypto";
import {
  PostgresUnsubscribeRepository,
  type UnsubscribeConfirmationResult
} from "./unsubscribe-repository.js";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function normalizeBaseUrl(baseUrl: string): string {
  let parsed: URL;
  try { parsed = new URL(baseUrl); }
  catch { throw new Error("A valid public application URL is required for unsubscribe links."); }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error("Unsubscribe links require a clean HTTPS application URL.");
  }
  return parsed.toString().replace(/\/+$/, "");
}

export class UnsubscribeService {
  private readonly baseUrl: string;

  constructor(
    private readonly repository: PostgresUnsubscribeRepository,
    publicAppUrl: string,
    private readonly tokenLifetimeDays = 180
  ) {
    this.baseUrl = normalizeBaseUrl(publicAppUrl);
    if (!Number.isSafeInteger(tokenLifetimeDays) || tokenLifetimeDays < 1 || tokenLifetimeDays > 730) {
      throw new Error("Unsubscribe token lifetime must be between 1 and 730 days.");
    }
  }

  async issueForAttempt(recipientAttemptId: string, email: string): Promise<string> {
    const token = randomBytes(32).toString("base64url");
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + this.tokenLifetimeDays * 24 * 60 * 60 * 1000);
    await this.repository.createToken({
      recipientAttemptId,
      email: email.trim().toLowerCase(),
      tokenHash,
      expiresAt
    });
    return `${this.baseUrl}/unsubscribe/${token}`;
  }

  async getConfirmation(token: string): Promise<"valid" | "expired" | "already_unsubscribed" | "invalid"> {
    if (!TOKEN_PATTERN.test(token)) return "invalid";
    const record = await this.repository.getToken(hashToken(token));
    return record?.status ?? "invalid";
  }

  async confirm(token: string): Promise<UnsubscribeConfirmationResult> {
    if (!TOKEN_PATTERN.test(token)) return { status: "invalid" };
    return this.repository.confirm(hashToken(token));
  }
}
