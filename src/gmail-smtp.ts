import nodemailer from "nodemailer";

export interface GmailCredentials {
  email: string;
  appPassword: string;
}

export interface GmailMessageInput {
  fromName: string;
  fromEmail: string;
  replyToEmail: string;
  to: string;
  subject: string;
  text: string;
}

export interface GmailTransport {
  verify(): Promise<boolean>;
  sendMail(message: {
    from: { name: string; address: string };
    to: string;
    replyTo: string;
    subject: string;
    text: string;
  }): Promise<{ messageId: string; accepted?: unknown[] }>;
  close(): void;
}

export type GmailTransportFactory = (options: {
  host: string;
  port: number;
  secure: boolean;
  requireTLS: boolean;
  auth: { user: string; pass: string };
  tls: { minVersion: "TLSv1.2" };
}) => GmailTransport;

export class GmailSmtpError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GmailSmtpError";
  }
}


function smtpFailureMessage(error: unknown, operation: "verification" | "submission"): string {
  if (error instanceof GmailSmtpError) return error.message;
  const value = error && typeof error === "object" ? error as Record<string, unknown> : {};
  const code = typeof value.code === "string" ? value.code : undefined;
  const responseCode = typeof value.responseCode === "number" ? value.responseCode : undefined;
  const command = typeof value.command === "string" ? value.command : undefined;
  const details = [code ? `code ${code}` : undefined, responseCode ? `SMTP ${responseCode}` : undefined, command ? `command ${command}` : undefined].filter(Boolean).join(", ");
  if (code === "EAUTH" || responseCode === 535 || responseCode === 534) return `Google rejected SMTP authentication${details ? ` (${details})` : ""}. Check that 2-Step Verification is enabled and that this is a current App Password for this exact account.`;
  if (code && /^(ETIMEDOUT|ECONNECTION|ECONNRESET|ENOTFOUND|EAI_AGAIN|ESOCKET|ETLS|CERT)/.test(code)) return `Could not complete the Gmail SMTP connection${details ? ` (${details})` : ""}. This points to a network, DNS, or TLS connection problem rather than an invalid email address.`;
  return `Gmail SMTP ${operation} failed${details ? ` (${details})` : ""}. The failure was not identified as an authentication rejection; check the server connection and try again.`;
}

function normalizeEmail(value: string, field: string): string {
  const email = value.trim().toLowerCase();
  if (email.length > 320 || /[\r\n\u0000]/.test(email) || !/^\S+@\S+\.\S+$/.test(email)) {
    throw new GmailSmtpError(`A valid ${field} address is required.`);
  }
  return email;
}

function createDefaultTransport(options: Parameters<GmailTransportFactory>[0]): GmailTransport {
  return nodemailer.createTransport(options) as unknown as GmailTransport;
}

export class GmailSmtpService {
  constructor(private readonly transportFactory: GmailTransportFactory = createDefaultTransport) {}

  private createTransport(credentials: GmailCredentials): GmailTransport {
    const email = normalizeEmail(credentials.email, "Gmail sender");
    const appPassword = credentials.appPassword.replace(/\s+/g, "");
    if (!appPassword || appPassword.length > 256 || /[\r\n\u0000]/.test(appPassword)) {
      throw new GmailSmtpError("A valid Gmail App Password is required.");
    }
    return this.transportFactory({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user: email, pass: appPassword },
      tls: { minVersion: "TLSv1.2" }
    });
  }

  /** Authenticates with Gmail without sending a message. */
  async verifyConnection(credentials: GmailCredentials): Promise<{ connected: true; email: string }> {
    const email = normalizeEmail(credentials.email, "Gmail sender");
    const transport = this.createTransport(credentials);
    try {
      const verified = await transport.verify();
      if (!verified) throw new GmailSmtpError("Gmail SMTP authentication could not be verified.");
      return { connected: true, email };
    } catch (error) {
      throw new GmailSmtpError(smtpFailureMessage(error, "verification"));
    } finally {
      transport.close();
    }
  }

  /** Sends exactly one message to one recipient. */
  async sendOne(
    credentials: GmailCredentials,
    input: GmailMessageInput
  ): Promise<{ accepted: true; messageId: string }> {
    const senderEmail = normalizeEmail(credentials.email, "Gmail sender");
    const fromEmail = normalizeEmail(input.fromEmail, "From");
    const replyToEmail = normalizeEmail(input.replyToEmail, "Reply-To");
    const recipientEmail = normalizeEmail(input.to, "recipient");
    if (fromEmail !== senderEmail) {
      throw new GmailSmtpError("The From address must match the Gmail account connected with the App Password.");
    }
    if (!input.fromName.trim() || input.fromName.length > 100 || /[\r\n\u0000]/.test(input.fromName)) {
      throw new GmailSmtpError("A valid sender name is required.");
    }
    if (!input.subject.trim() || input.subject.length > 255 || /[\r\n\u0000]/.test(input.subject)) {
      throw new GmailSmtpError("A valid email subject is required.");
    }
    if (!input.text.trim() || input.text.length > 100000) {
      throw new GmailSmtpError("An email message is required.");
    }

    const transport = this.createTransport(credentials);
    try {
      const result = await transport.sendMail({
        from: { name: input.fromName.trim(), address: senderEmail },
        to: recipientEmail,
        replyTo: replyToEmail,
        subject: input.subject.trim(),
        text: input.text
      });
      return { accepted: true, messageId: result.messageId };
    } catch (error) {
      throw new GmailSmtpError(smtpFailureMessage(error, "submission"));
    } finally {
      transport.close();
    }
  }
}
