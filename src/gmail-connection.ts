import type { GmailCredentialRepository, GmailConnectionStatus } from "./gmail-credential-repository.js";
import type { GmailSmtpService } from "./gmail-smtp.js";

export class GmailConnectionService {
  constructor(
    private readonly credentials: Pick<GmailCredentialRepository, "save" | "getStatus" | "delete" | "get" | "list" | "getById">,
    private readonly smtp: Pick<GmailSmtpService, "verifyConnection">
  ) {}

  async connect(accountId: string, email: string, appPassword: string): Promise<GmailConnectionStatus> {
    const normalizedEmail = email.trim().toLowerCase();

    // Persist encrypted credentials first. A temporary Gmail auth failure must
    // never discard the account the user explicitly asked us to save.
    await this.credentials.save(accountId, normalizedEmail, appPassword);

    // Verify only after persistence. If Gmail rejects the credentials, the
    // caller receives the useful error while GET status still returns the saved account.
    await this.smtp.verifyConnection({ email: normalizedEmail, appPassword });
    return this.credentials.getStatus(accountId);
  }

  getStatus(accountId: string): Promise<GmailConnectionStatus> {
    return this.credentials.getStatus(accountId);
  }

  disconnect(accountId: string, email?: string): Promise<void> {
    return this.credentials.delete(accountId, email);
  }

  getCredentials(accountId: string) {
    return this.credentials.get(accountId);
  }
}
