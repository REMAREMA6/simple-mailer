import type { GmailCredentialRepository, GmailConnectionStatus } from "./gmail-credential-repository.js";
import type { GmailSmtpService } from "./gmail-smtp.js";

export class GmailConnectionService {
  constructor(
    private readonly credentials: Pick<GmailCredentialRepository, "save" | "getStatus" | "delete" | "get">,
    private readonly smtp: Pick<GmailSmtpService, "verifyConnection">
  ) {}

  async connect(accountId: string, email: string, appPassword: string): Promise<GmailConnectionStatus> {
    const normalizedEmail = email.trim().toLowerCase();
    await this.smtp.verifyConnection({ email: normalizedEmail, appPassword });
    await this.credentials.save(accountId, normalizedEmail, appPassword);
    return this.credentials.getStatus(accountId);
  }

  getStatus(accountId: string): Promise<GmailConnectionStatus> {
    return this.credentials.getStatus(accountId);
  }

  disconnect(accountId: string): Promise<void> {
    return this.credentials.delete(accountId);
  }

  getCredentials(accountId: string) {
    return this.credentials.get(accountId);
  }
}
