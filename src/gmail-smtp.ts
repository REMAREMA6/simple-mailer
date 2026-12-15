import { spawn } from "node:child_process";
import path from "node:path";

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
  html?: string;
}

export interface GmailTransport {
  verify(): Promise<boolean>;
  sendMail(message: {
    from: { name: string; address: string };
    to: string;
    replyTo: string;
    subject: string;
    text: string;
    html?: string;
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
  const message = error instanceof Error ? error.message.slice(0, 240) : "";
  const details = [code ? `code ${code}` : undefined, responseCode ? `SMTP ${responseCode}` : undefined, command ? `command ${command}` : undefined].filter(Boolean).join(", ");
  if (code === "EAUTH" || responseCode === 535 || responseCode === 534 || /\b(534|535)\b/.test(message)) return `Google rejected SMTP authentication${details ? ` (${details})` : ""}. Check that 2-Step Verification is enabled and that this is a current App Password for this exact account.`;
  if ((code && /^(ETIMEDOUT|ECONNECTION|ECONNRESET|ENOTFOUND|EAI_AGAIN|ESOCKET|ETLS|CERT)/.test(code)) || /timed out|timeout|connection refused|name or service not known/i.test(message)) return `Gmail SMTP network, DNS, or TLS connection problem${details ? ` (${details})` : ""}${message ? `: ${message}` : ""}.`;
  return `Gmail SMTP ${operation} failed${details ? ` (${details})` : ""}${message ? `: ${message}` : ""}.`;
}

function normalizeEmail(value: string, field: string): string {
  const email = value.trim().toLowerCase();
  if (email.length > 320 || /[\r\n\u0000]/.test(email) || !/^\S+@\S+\.\S+$/.test(email)) {
    throw new GmailSmtpError(`A valid ${field} address is required.`);
  }
  return email;
}

type PythonSmtpPayload = {
  action: "verify";
  email: string;
  appPassword: string;
} | {
  action: "send";
  email: string;
  appPassword: string;
  fromName: string;
  to: string;
  replyTo: string;
  subject: string;
  text: string;
  html?: string;
};

function runPythonSmtp(payload: PythonSmtpPayload): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const script = path.join(process.cwd(), "scripts", "gmail_smtp.py");
    const child = spawn(process.env.PYTHON ?? "python3", [script], {
      stdio: ["pipe", "pipe", "pipe"],
      env: { PATH: process.env.PATH ?? "" }
    });
    let stdout = "";
    let stderr = "";
    const timeout = setTimeout(() => child.kill("SIGKILL"), 30000);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => { stdout += chunk; });
    child.stderr.on("data", (chunk: string) => { stderr += chunk; });
    child.once("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.once("close", (code) => {
      clearTimeout(timeout);
      if (code !== 0) {
        let detail = stderr.trim();
        try {
          const parsed = JSON.parse(detail) as { error?: string };
          detail = parsed.error ?? detail;
        } catch { /* keep bounded stderr text */ }
        const error = new Error(detail.slice(0, 500)) as Error & { code?: string; responseCode?: number };
        const smtpCode = detail.match(/\b(534|535)\b/)?.[1];
        if (smtpCode) {
          error.code = "EAUTH";
          error.responseCode = Number(smtpCode);
        }
        reject(error);
        return;
      }
      try {
        resolve(JSON.parse(stdout.trim()) as Record<string, unknown>);
      } catch {
        reject(new Error("The Python Gmail sender returned an invalid response."));
      }
    });
    child.stdin.end(JSON.stringify(payload));
  });
}

class PythonSmtpTransport implements GmailTransport {
  constructor(private readonly options: Parameters<GmailTransportFactory>[0]) {}

  async verify(): Promise<boolean> {
    const result = await runPythonSmtp({
      action: "verify",
      email: this.options.auth.user,
      appPassword: this.options.auth.pass
    });
    return result.connected === true;
  }

  async sendMail(message: {
    from: { name: string; address: string };
    to: string;
    replyTo: string;
    subject: string;
    text: string;
    html?: string;
  }): Promise<{ messageId: string; accepted?: unknown[] }> {
    const result = await runPythonSmtp({
      action: "send",
      email: this.options.auth.user,
      appPassword: this.options.auth.pass,
      fromName: message.from.name,
      to: message.to,
      replyTo: message.replyTo,
      subject: message.subject,
      text: message.text,
      ...(message.html ? { html: message.html } : {})
    });
    if (result.accepted !== true || typeof result.messageId !== "string") {
      throw new Error("Gmail did not confirm acceptance of the message.");
    }
    return { messageId: result.messageId, accepted: [message.to] };
  }

  close(): void {
    // Each operation owns and closes its Python SMTP connection.
  }
}

function createDefaultTransport(options: Parameters<GmailTransportFactory>[0]): GmailTransport {
  return new PythonSmtpTransport(options);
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
        text: input.text,
        ...(input.html ? { html: input.html } : {})
      });
      return { accepted: true, messageId: result.messageId };
    } catch (error) {
      const reason = smtpFailureMessage(error, "submission");
      console.error(JSON.stringify({ event: "gmail_python_smtp_submission_failed", reason }));
      throw new GmailSmtpError(reason);
    } finally {
      transport.close();
    }
  }
}
