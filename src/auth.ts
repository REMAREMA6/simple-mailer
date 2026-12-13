import { createHmac, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import argon2 from "argon2";

export const SESSION_COOKIE = "simple_mailer_session";
export const SESSION_TTL_SECONDS = 12 * 60 * 60;

export class AuthError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
    this.name = "AuthError";
  }
}

export interface Account {
  id: string;
  email: string;
  password_hash: string;
}

export interface ActiveSession {
  id: string;
  account_id: string;
  email: string;
}

export interface AuthRepository {
  findAccountByEmail(email: string): Promise<Account | null>;
  getThrottle(email: string, ipHash: string): Promise<{ blockedUntil: Date | null }>;
  recordFailure(email: string, ipHash: string): Promise<void>;
  clearFailures(email: string, ipHash: string): Promise<void>;
  createSession(accountId: string, tokenHash: string, expiresAt: Date, userAgent: string | null): Promise<void>;
  findActiveSession(tokenHash: string): Promise<ActiveSession | null>;
  touchSession(sessionId: string): Promise<void>;
  revokeSession(tokenHash: string): Promise<void>;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function hashRateLimitIp(ip: string, pepper: string): string {
  if (pepper.length < 32) throw new Error("RATE_LIMIT_PEPPER must contain at least 32 characters.");
  return createHmac("sha256", pepper).update(ip).digest("hex");
}

export function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1
  });
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export interface LoginInput {
  email: string;
  password: string;
  ip: string;
  userAgent?: string | null;
}

export interface LoginResult {
  token: string;
  accountId: string;
  email: string;
  expiresAt: Date;
}

export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly rateLimitPepper: string,
    private readonly sessionTtlSeconds = SESSION_TTL_SECONDS
  ) {
    if (rateLimitPepper.length < 32) {
      throw new Error("RATE_LIMIT_PEPPER must contain at least 32 characters.");
    }
  }

  async login(input: LoginInput): Promise<LoginResult> {
    const email = normalizeEmail(input.email);
    const ipHash = hashRateLimitIp(input.ip, this.rateLimitPepper);
    const throttle = await this.repository.getThrottle(email, ipHash);

    if (throttle.blockedUntil && throttle.blockedUntil.getTime() > Date.now()) {
      throw new AuthError(429, "Too many failed attempts. Try again later.");
    }

    const account = await this.repository.findAccountByEmail(email);
    const passwordMatches = account
      ? await verifyPassword(account.password_hash, input.password)
      : await this.performDummyPasswordWork(input.password);

    if (!account || !passwordMatches) {
      await this.repository.recordFailure(email, ipHash);
      throw new AuthError(401, "Email or password is incorrect.");
    }

    await this.repository.clearFailures(email, ipHash);
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + this.sessionTtlSeconds * 1000);
    await this.repository.createSession(
      account.id,
      hashSessionToken(token),
      expiresAt,
      input.userAgent ?? null
    );

    return { token, accountId: account.id, email: account.email, expiresAt };
  }

  async authenticate(token: string | undefined): Promise<ActiveSession | null> {
    if (!token || token.length < 40 || token.length > 128) return null;
    const session = await this.repository.findActiveSession(hashSessionToken(token));
    if (!session) return null;
    await this.repository.touchSession(session.id);
    return session;
  }

  async logout(token: string | undefined): Promise<void> {
    if (!token || token.length < 40 || token.length > 128) return;
    await this.repository.revokeSession(hashSessionToken(token));
  }

  private async performDummyPasswordWork(password: string): Promise<boolean> {
    await hashPassword(password);
    return false;
  }
}

export function sessionCookieOptions(isProduction: boolean) {
  return {
    path: "/",
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict" as const,
    maxAge: SESSION_TTL_SECONDS
  };
}
