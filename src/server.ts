import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";
import cookie from "@fastify/cookie";
import fastifyStatic from "@fastify/static";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { AuthError, AuthService, SESSION_COOKIE, sessionCookieOptions, safeEqual } from "./auth.js";
import { PostgresAuthRepository } from "./auth-repository.js";
import { SenderError, SenderService } from "./sender.js";
import { PostgresSenderRepository } from "./sender-repository.js";
import { RecipientError, RecipientService } from "./recipient-service.js";
import { PostgresRecipientRepository } from "./recipient-repository.js";
import { CompositionError, CompositionService } from "./composition-service.js";
import { PostgresCompositionRepository } from "./composition-repository.js";
import { Pool, type PoolClient } from "pg";
import { InvitationError, InvitationService } from "./invitation-service.js";
import { PostgresSendOperationRepository } from "./send-operation-repository.js";
type DurableRecipientInput = { email: string; name?: string; occurrenceKey?: string; contactId?: string };
import { DurableBulkExecutionService } from "./durable-bulk-execution.js";
import { PostgresUnsubscribeRepository } from "./unsubscribe-repository.js";
import { UnsubscribeService } from "./unsubscribe-service.js";
import { GmailConnectionService } from "./gmail-connection.js";
import { GmailCredentialCipher } from "./gmail-credential-crypto.js";
import { GmailCredentialRepository } from "./gmail-credential-repository.js";
import { GmailSmtpError, GmailSmtpService } from "./gmail-smtp.js";
import { GmailSubmissionService } from "./gmail-submission.js";
import { AccountContext, AccountScopedDatabase } from "./account-database.js";
import { SignupVerificationError, SignupVerificationService } from "./signup-verification.js";
import { GithubRunnerBatchService } from "./github-runner-batch.js";

declare module "fastify" {
  interface FastifyRequest {
    authSession?: { id: string; account_id: string; email: string };
  }
}

const here = path.dirname(fileURLToPath(import.meta.url));

async function dispatchGitHubEmailWorkflow(batchId: string, batchToken: string): Promise<void> {
  const token = process.env.GITHUB_ACTIONS_TOKEN;
  if (!token) throw new Error("GitHub Actions dispatch is not configured.");
  const response = await fetch("https://api.github.com/repos/REMAREMA6/simple-mailer/actions/workflows/gmail-queue-runner.yml/dispatches", {
    method: "POST",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ ref: "main", inputs: { batch_id: batchId, batch_token: batchToken } })
  });
  if (response.status !== 204) {
    throw new Error(`GitHub Actions dispatch failed (HTTP ${response.status}).`);
  }
}

export function buildServer(options: {
  auth: Pick<AuthService, "login" | "authenticate" | "logout">;
  sender?: Pick<SenderService, "getConfig" | "updateConfig">;
  gmailConnection?: Pick<GmailConnectionService, "getStatus" | "connect" | "disconnect">;
  gmailSubmission?: Pick<GmailSubmissionService, "getQuotaUsage">;
  gmailDailyLimit?: number;
  signup?: Pick<SignupVerificationService, "requestCode" | "verifyCode">;
  accountContext?: Pick<AccountContext, "run" | "setAccountId">;
  accountDatabase?: Pick<AccountScopedDatabase, "cleanup">;
  recipients?: Pick<RecipientService,
    "listContacts" | "getContact" | "createContact" | "updateContact" | "deleteContact"
    | "listGroups" | "getGroup" | "previewImport" | "importCsv" | "createGroup" | "createDerivedGroup"
  >;
  composition?: Pick<CompositionService,
    "getContext" | "preview" | "listDrafts" | "getDraft" | "createDraft" | "updateDraft" | "deleteDraft"
    | "listTemplates" | "getTemplate" | "createTemplate" | "updateTemplate" | "deleteTemplate"
  >;
  bulkExecution?: Pick<DurableBulkExecutionService, "create" | "execute" | "cancel" | "get" | "list"> & Partial<Pick<DurableBulkExecutionService, "processRunnableOperations" | "getOperationalSummary">>;
  operationalSummary?: Pick<PostgresSendOperationRepository, "getOperationalSummary">;
  unsubscribe?: Pick<UnsubscribeService, "getConfirmation" | "confirm">;
  invitations?: Pick<InvitationService, "create" | "redeem" | "revoke">;
  invitationAdminToken?: string;
  dispatchEmailWorkflow?: (batchId: string, batchToken: string) => Promise<void>;
  runnerBatches?: Pick<GithubRunnerBatchService, "createAndDispatch" | "claim" | "report" | "fail" | "getBatchAccountId">;
  publicAppUrl?: string;
  healthCheck?: () => Promise<unknown>;
  production?: boolean;
  publicDir?: string;
}) {
  const isProduction = options.production ?? process.env.NODE_ENV === "production";
  const app = Fastify({ logger: { level: isProduction ? "error" : "info" }, trustProxy: isProduction && process.env.VERCEL === "1" });

  app.register(cookie);
  app.addHook("onResponse", async () => {
    await options.accountDatabase?.cleanup();
  });
  app.addHook("onRequest", (_request, _reply, done) => {
    if (options.accountContext) options.accountContext.run(() => done());
    else done();
  });
  app.addHook("preHandler", async (request: FastifyRequest, reply: FastifyReply) => {
    const pathname = request.url.split("?")[0] ?? request.url;
    if (pathname === "/signup" || pathname === "/static/signup.html" || pathname.startsWith("/auth/signup") || pathname === "/admin/invitations" || pathname === "/static/admin-invitations.html" || pathname === "/static/sender.html" || pathname.startsWith("/admin/api/invitations")) {
      return reply.code(404).send({ error: "This application is configured for its existing owner account only." });
    }

    if ((pathname === "/health" && request.method === "GET")
      || (pathname === "/" && request.method === "GET")
      || (request.method === "GET" && (pathname === "/static/theme.css" || /^\/static\/(fonts\/[a-z0-9-]+\.woff2|img\/[a-z0-9-]+\.jpg)$/.test(pathname)))
      || (pathname === "/login" && request.method === "GET")
      || (pathname === "/signup" && request.method === "GET")
      || (pathname === "/admin/invitations" && request.method === "GET")
      || (pathname === "/admin/api/invitations" && request.method === "POST")
      || (request.method === "POST" && pathname.startsWith("/admin/api/invitations/") && pathname.endsWith("/revoke"))
      || (pathname === "/auth/login" && request.method === "POST")
      || (pathname === "/auth/signup" && request.method === "POST")
      || (pathname === "/auth/signup/request-code" && request.method === "POST")
      || (pathname === "/auth/signup/verify" && request.method === "POST")
      || (request.method === "POST" && /^\/api\/internal\/github-runner\/batches\/[0-9a-f-]+\/(claim|report|fail)$/.test(pathname))) return;

    if ((request.method === "GET" && /^\/unsubscribe\/[^/]+$/.test(pathname))
      || (request.method === "POST" && /^\/unsubscribe\/[^/]+\/confirm$/.test(pathname))) return;

    const token = request.cookies[SESSION_COOKIE];
    const session = await options.auth.authenticate(token);
    if (!session) {
      reply.clearCookie(SESSION_COOKIE, { path: "/" });
      if (request.method === "GET" && !pathname.startsWith("/api/") &&
          !pathname.startsWith("/auth/") && !pathname.startsWith("/static/")) {
        return reply.redirect("/login");
      }
      return reply.code(401).send({ error: "Authentication required." });
    }
    request.authSession = session;
    options.accountContext?.setAccountId(session.account_id);
  });

  app.register(fastifyStatic, {
    root: options.publicDir ?? path.resolve(process.cwd(), "public"),
    prefix: "/static/"
  });

  app.get("/health", async (_request, reply) => {
    try {
      await options.healthCheck?.();
      return { status: "ok", commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null };
    } catch {
      return reply.code(503).send({ status: "unavailable" });
    }
  });

  app.get("/login", async (_request, reply) => reply.sendFile("login.html"));
  app.get("/demo", async (_request, reply) => reply.redirect("/login"));
  app.get("/signup", async (_request, reply) => {
    const signupPage = await readFile(
      path.join(options.publicDir ?? path.resolve(process.cwd(), "public"), "signup.html"),
      "utf8"
    );
    return reply
      .type("text/html; charset=utf-8")
      .header("Cache-Control", "no-store")
      .header("Referrer-Policy", "no-referrer")
      .header("X-Robots-Tag", "noindex, nofollow")
      .header("X-Content-Type-Options", "nosniff")
      .header("X-Content-Type-Options", "nosniff")
      .header("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
      .send(signupPage);
  });

  app.get("/admin/invitations", async (_request, reply) => {
    const adminPage = await readFile(
      path.join(options.publicDir ?? path.resolve(process.cwd(), "public"), "admin-invitations.html"),
      "utf8"
    );
    return reply
      .type("text/html; charset=utf-8")
      .header("Cache-Control", "no-store")
      .header("Referrer-Policy", "no-referrer")
      .header("X-Robots-Tag", "noindex, nofollow")
      .header("X-Content-Type-Options", "nosniff")
      .header("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
      .send(adminPage);
  });

  app.post<{ Body: { email?: string; ttlHours?: number } }>(
    "/admin/api/invitations", async (request, reply) => {
      const authorization = request.headers.authorization ?? "";
      const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
      if (!options.invitationAdminToken || options.invitationAdminToken.length < 32) {
        return reply.code(503).send({ error: "Invitation administration is not configured." });
      }
      if (!safeEqual(supplied, options.invitationAdminToken)) {
        return reply.code(401).send({ error: "Administrator authorization failed." });
      }
      if (!options.invitations || !options.publicAppUrl?.startsWith("https://")) {
        return reply.code(503).send({ error: "Invitation creation is unavailable." });
      }
      const email = typeof request.body?.email === "string" ? request.body.email : "";
      const ttlHours = typeof request.body?.ttlHours === "number" ? request.body.ttlHours : 72;
      try {
        const invitation = await options.invitations.create(email, "application-admin", ttlHours);
        let baseUrl = options.publicAppUrl;
        while (baseUrl.endsWith("/")) baseUrl = baseUrl.slice(0, -1);
        return reply.code(201).send({
          id: invitation.id,
          email: invitation.email,
          expiresAt: invitation.expiresAt.toISOString(),
          url: `${baseUrl}/signup#token=${invitation.token}`
        });
      } catch (error) {
        if (error instanceof InvitationError && error.code === "account_exists") {
          return reply.code(409).send({ error: "The client account already exists. Additional logins require a separate multi-user design." });
        }
        if (error instanceof Error && /valid invitation email|expiry must be/.test(error.message)) {
          return reply.code(400).send({ error: error.message });
        }
        request.log.error({ err: error }, "Invitation creation failed.");
        return reply.code(500).send({ error: "Unable to create invitation right now." });
      }
    }
  );

  app.post<{ Params: { id: string } }>(
    "/admin/api/invitations/:id/revoke", async (request, reply) => {
      const authorization = request.headers.authorization ?? "";
      const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
      if (!options.invitationAdminToken || options.invitationAdminToken.length < 32) {
        return reply.code(503).send({ error: "Invitation administration is not configured." });
      }
      if (!safeEqual(supplied, options.invitationAdminToken)) {
        return reply.code(401).send({ error: "Administrator authorization failed." });
      }
      if (!options.invitations) return reply.code(503).send({ error: "Invitation revocation is unavailable." });
      const revoked = await options.invitations.revoke(request.params.id, "application-admin");
      return revoked ? reply.code(204).send() : reply.code(404).send({ error: "Invitation not found or no longer revocable." });
    }
  );

  app.post<{ Body: { displayName?: string; email?: string; password?: string } }>(
    "/auth/signup/request-code", async (request, reply) => {
      reply.header("Cache-Control", "no-store");
      reply.header("Referrer-Policy", "no-referrer");
      if (!options.signup) return reply.code(503).send({ error: "Email verification is not configured yet." });
      try {
        await options.signup.requestCode({
          displayName: typeof request.body?.displayName === "string" ? request.body.displayName : "",
          email: typeof request.body?.email === "string" ? request.body.email : "",
          password: typeof request.body?.password === "string" ? request.body.password : "",
          ip: request.ip
        });
        return reply.code(202).send({ codeSent: true });
      } catch (error) {
        if (error instanceof SignupVerificationError) {
          const messages: Record<SignupVerificationError["code"], string> = {
            invalid_email: "Enter a valid email address.",
            invalid_name: "Enter your name.",
            invalid_password: "Your password must contain at least 14 characters.",
            account_exists: "An account with this email already exists. Sign in instead.",
            cooldown: "Please wait a minute before requesting another code.",
            invalid_code: "The verification code is incorrect.",
            expired_code: "The verification code has expired. Request a new one.",
            too_many_attempts: "Too many incorrect codes. Request a new code.",
            sender_unavailable: "Signup email could not be sent. Please try again later."
          };
          return reply.code(error.code === "sender_unavailable" ? 503 : 400).send({ error: messages[error.code] });
        }
        request.log.error({ err: error }, "Public signup code request failed.");
        return reply.code(500).send({ error: "Unable to start signup right now." });
      }
    }
  );

  app.post<{ Body: { email?: string; code?: string } }>(
    "/auth/signup/verify", async (request, reply) => {
      reply.header("Cache-Control", "no-store");
      reply.header("Referrer-Policy", "no-referrer");
      if (!options.signup) return reply.code(503).send({ error: "Email verification is not configured yet." });
      try {
        const session = await options.signup.verifyCode(
          typeof request.body?.email === "string" ? request.body.email : "",
          typeof request.body?.code === "string" ? request.body.code : "",
          request.headers["user-agent"] ?? null
        );
        reply.setCookie(SESSION_COOKIE, session.token, sessionCookieOptions(isProduction));
        return reply.send({ verified: true, redirect: "/onboarding" });
      } catch (error) {
        if (error instanceof SignupVerificationError) {
          const messages: Record<SignupVerificationError["code"], string> = {
            invalid_email: "Enter a valid email address.",
            invalid_name: "Enter your name.",
            invalid_password: "Your password must contain at least 14 characters.",
            account_exists: "An account with this email already exists. Sign in instead.",
            cooldown: "Please wait before requesting another code.",
            invalid_code: "The verification code is incorrect.",
            expired_code: "The verification code has expired. Request a new one.",
            too_many_attempts: "Too many incorrect codes. Request a new code.",
            sender_unavailable: "Email verification is temporarily unavailable."
          };
          return reply.code(400).send({ error: messages[error.code] });
        }
        request.log.error({ err: error }, "Public signup verification failed.");
        return reply.code(500).send({ error: "Unable to verify your account right now." });
      }
    }
  );

  app.post("/auth/signup", async (_request, reply) => {
    return reply.code(410).send({ error: "Use the public email-code signup flow." });
  });
  app.get("/onboarding", async (_request, reply) => {
    const page = await readFile(
      path.join(options.publicDir ?? path.resolve(process.cwd(), "public"), "gmail.html"),
      "utf8"
    );
    return reply.type("text/html; charset=utf-8")
      .header("Cache-Control", "private, no-store")
      .header("Vary", "Cookie")
      .header("Referrer-Policy", "no-referrer")
      .send(page);
  });

  app.get("/settings/gmail", async (_request, reply) => {
    const page = await readFile(
      path.join(options.publicDir ?? path.resolve(process.cwd(), "public"), "gmail.html"),
      "utf8"
    );
    return reply.type("text/html; charset=utf-8")
      .header("Cache-Control", "private, no-store")
      .header("Vary", "Cookie")
      .header("Referrer-Policy", "no-referrer")
      .header("X-Content-Type-Options", "nosniff")
      .header("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
      .send(page);
  });

  app.get("/settings/sender", async (_request, reply) => reply.redirect("/settings/gmail"));

  app.get("/settings/recipients", async (_request, reply) => {
    const publicDir = options.publicDir ?? path.resolve(process.cwd(), "public");
    let html = await readFile(path.join(publicDir, "recipients.html"), "utf8");
    try {
      if (options.recipients) {
        const [contacts, groups] = await Promise.all([
          options.recipients.listContacts(""),
          options.recipients.listGroups()
        ]);
        const contactRows = contacts.length
          ? contacts.map((contact) => {
              const name = contact.display_name ? "<strong>" + escapeHtml(contact.display_name) + "</strong><br>" : "";
              const state = contact.suppressed
                ? "Suppressed" + (contact.suppression_reason ? ": " + escapeHtml(contact.suppression_reason) : "")
                : "Active";
              return "<tr><td><input type=\"checkbox\" value=\"" + escapeHtml(contact.id) + "\" aria-label=\"Select " + escapeHtml(contact.email) + "\"></td><td>" + name + escapeHtml(contact.email) + "</td><td>" + escapeHtml(contact.notes ?? "—") + "</td><td>" + state + "</td><td>—</td></tr>";
            }).join("")
          : "<tr><td colspan=\"5\">No contacts yet. Add a contact to get started.</td></tr>";
        const groupItems = groups.length
          ? "<ul>" + groups.map((group) => "<li><strong>" + escapeHtml(group.name) + "</strong> · " + String(group.member_count) + " contacts</li>").join("") + "</ul>"
          : "<p class=\"empty\">No saved groups yet.</p>";
        const sourceGroups = groups.length
          ? groups.map((group) => "<label><input type=\"checkbox\" value=\"" + escapeHtml(group.id) + "\"> " + escapeHtml(group.name) + "</label>").join("")
          : "<p class=\"muted\">Create a group after adding contacts.</p>";
        html = renderElementInner(html, "contacts-body", contactRows);
        html = renderElementInner(html, "groups-list", groupItems);
        html = renderElementInner(html, "source-groups", sourceGroups);
      }
    } catch (error) {
      _request.log.error({ err: error }, "Recipient page SSR data load failed.");
      html = renderElementInner(html, "contacts-body", "<tr><td colspan=\"5\">Contacts could not be loaded. Refresh to try again.</td></tr>");
      html = renderElementInner(html, "groups-list", "<p class=\"empty\">Groups could not be loaded. Refresh to try again.</p>");
    }
    return reply.type("text/html; charset=utf-8").header("Cache-Control", "private, no-store").header("Vary", "Cookie").send(html);
  });

  app.get("/compose", async (_request, reply) => {
    const publicDir = options.publicDir ?? path.resolve(process.cwd(), "public");
    let html = await readFile(path.join(publicDir, "compose.html"), "utf8");
    try {
      if (options.composition) {
        const [context, drafts, templates] = await Promise.all([
          options.composition.getContext(),
          options.composition.listDrafts(),
          options.composition.listTemplates()
        ]);
        const sender = context.sender;
        html = renderElementInner(html, "sender-context",
          sender.sender_email
            ? "Sender profile: <strong>" + escapeHtml(sender.display_name || sender.sender_email) + "</strong> · default Gmail address " + escapeHtml(sender.sender_email)
            : "Sender profile is not configured yet. Set it up in Gmail settings.");
        html = renderElementInner(html, "group-options", context.groups.length
          ? context.groups.map((group) => "<label><input type=\"checkbox\" value=\"" + escapeHtml(group.id) + "\"> " + escapeHtml(group.name) + "</label>").join("")
          : "<p class=\"muted\">No recipient groups are available yet.</p>");
        html = renderElementInner(html, "draft-list", drafts.length
          ? "<ul>" + drafts.map((draft) => "<li><strong>" + escapeHtml(draft.subject || "Untitled draft") + "</strong> · Updated " + escapeHtml(draft.updated_at.toLocaleString()) + "</li>").join("") + "</ul>"
          : "<p class=\"empty\">No saved drafts yet.</p>");
        html = renderElementInner(html, "template-list", templates.length
          ? "<ul>" + templates.map((template) => "<li><strong>" + escapeHtml(template.name) + "</strong> · " + escapeHtml(template.subject || "No subject") + "</li>").join("") + "</ul>"
          : "<p class=\"empty\">No reusable templates yet.</p>");
      }
    } catch (error) {
      _request.log.error({ err: error }, "Composition page SSR data load failed.");
      html = renderElementInner(html, "sender-context", "Composition data could not be loaded. Refresh to try again.");
      html = renderElementInner(html, "group-options", "<p class=\"muted\">Recipient groups are temporarily unavailable.</p>");
      html = renderElementInner(html, "draft-list", "<p class=\"empty\">Drafts are temporarily unavailable.</p>");
      html = renderElementInner(html, "template-list", "<p class=\"empty\">Templates are temporarily unavailable.</p>");
    }
    return reply.type("text/html; charset=utf-8").header("Cache-Control", "private, no-store").header("Vary", "Cookie").send(html);
  });

  app.get("/history", async (_request, reply) => {
    const publicDir = options.publicDir ?? path.resolve(process.cwd(), "public");
    let html = await readFile(path.join(publicDir, "history.html"), "utf8");
    try {
      const operations = options.bulkExecution ? await options.bulkExecution.list(50) : [];
      const rows = operations.length
        ? "<div class=\"table-wrap\"><table><thead><tr><th>Subject</th><th>Status</th><th>Recipients</th><th>Created</th><th>History</th></tr></thead><tbody>" +
          operations.map((operation) => "<tr><td>" + escapeHtml(operation.subject_snapshot) + "</td><td>" + escapeHtml(operation.status) + "</td><td>" + String(operation.recipient_total) + "</td><td>" + escapeHtml(operation.created_at.toLocaleString()) + "</td><td>Available after page scripts load</td></tr>").join("") +
          "</tbody></table></div>"
        : "<p class=\"empty\">No send operations have been created yet.</p>";
      html = renderElementInner(html, "operations", rows);
    } catch (error) {
      _request.log.error({ err: error }, "History page SSR data load failed.");
      html = renderElementInner(html, "operations", "<p class=\"empty\">Send history could not be loaded. Refresh to try again.</p>");
    }
    return reply.type("text/html; charset=utf-8").header("Cache-Control", "private, no-store").header("Vary", "Cookie").send(html);
  });

  app.post<{ Body: { email?: string; password?: string } }>("/auth/login", async (request, reply) => {
    const email = typeof request.body?.email === "string" ? request.body.email : "";
    const password = typeof request.body?.password === "string" ? request.body.password : "";
    if (!email || email.length > 320 || !password || password.length > 1024) {
      return reply.code(400).send({ error: "Enter a valid email and password." });
    }
    try {
      const result = await options.auth.login({
        email,
        password,
        ip: request.ip,
        userAgent: request.headers["user-agent"] ?? null
      });
      reply.setCookie(SESSION_COOKIE, result.token, sessionCookieOptions(isProduction));
      return reply.send({ authenticated: true, email: result.email });
    } catch (error) {
      if (error instanceof AuthError) {
        return reply.code(error.statusCode).send({ error: error.message });
      }
      request.log.error({ err: error }, "Authentication failed.");
      return reply.code(500).send({ error: "Unable to sign in right now." });
    }
  });

  app.get("/auth/session", async (request) => ({
    authenticated: true,
    email: request.authSession?.email
  }));

  app.get("/api/sender", async (_request, reply) => {
    if (!options.sender) return reply.code(503).send({ error: "Sender settings are unavailable." });
    return options.sender.getConfig();
  });

  app.put<{ Body: { companyName?: string; displayName?: string; senderEmail?: string; replyToEmail?: string; sendingDomain?: string } }>(
    "/api/sender",
    async (request, reply) => {
      if (!options.sender) return reply.code(503).send({ error: "Sender settings are unavailable." });
      try {
        return await options.sender.updateConfig({
          companyName: request.body?.companyName ?? request.body?.displayName ?? "",
          displayName: request.body?.displayName ?? "",
          senderEmail: request.body?.senderEmail ?? "",
          replyToEmail: request.body?.replyToEmail ?? "",
          sendingDomain: request.body?.sendingDomain ?? ""
        });
      } catch (error) {
        if (error instanceof SenderError) return reply.code(error.statusCode).send({ error: error.message });
        request.log.error({ err: error }, "Sender settings update failed.");
        return reply.code(500).send({ error: "Unable to update sender settings." });
      }
    }
  );

  app.get("/api/gmail/connection", async (request, reply) => {
    if (!options.gmailConnection) return reply.code(503).send({ error: "Gmail connection is not configured on this service yet." });
    const accountId = request.authSession?.account_id;
    if (!accountId) return reply.code(401).send({ error: "Authentication required." });
    return options.gmailConnection.getStatus(accountId);
  });

  app.get("/api/gmail/quota", async (request, reply) => {
    if (!options.gmailSubmission) return reply.code(503).send({ error: "Gmail quota tracking is unavailable." });
    const accountId = request.authSession?.account_id;
    if (!accountId) return reply.code(401).send({ error: "Authentication required." });
    try {
      return { accounts: await options.gmailSubmission.getQuotaUsage(options.gmailDailyLimit ?? 480) };
    } catch (error) {
      request.log.error({ err: error }, "Gmail quota usage lookup failed.");
      return reply.code(500).send({ error: "Unable to load Gmail quota usage." });
    }
  });

  app.put<{ Body: { email?: string; appPassword?: string } }>("/api/gmail/connection", async (request, reply) => {
    if (!options.gmailConnection) return reply.code(503).send({ error: "Gmail connection is not configured on this service yet." });
    const accountId = request.authSession?.account_id;
    if (!accountId) return reply.code(401).send({ error: "Authentication required." });
    const email = typeof request.body?.email === "string" ? request.body.email : "";
    const appPassword = typeof request.body?.appPassword === "string" ? request.body.appPassword : "";
    if (!email.trim() || !appPassword.trim()) return reply.code(400).send({ error: "Enter the Gmail sender address and its App Password." });
    try {
      return await options.gmailConnection.connect(accountId, email, appPassword);
    } catch (error) {
      if (error instanceof GmailSmtpError) return reply.code(400).send({ error: error.message });
      return reply.code(400).send({ error: "Gmail connection could not be verified. Check the sender address and App Password." });
    }
  });

  app.delete("/api/gmail/connection", async (request, reply) => {
    if (!options.gmailConnection) return reply.code(503).send({ error: "Gmail connection is not configured on this service yet." });
    const accountId = request.authSession?.account_id;
    if (!accountId) return reply.code(401).send({ error: "Authentication required." });
    const query = request.query as { email?: unknown };
    const email = typeof query.email === "string" ? query.email : undefined;
    await options.gmailConnection.disconnect(accountId, email);
    return reply.code(204).send();
  });

  app.post<{ Params: { id: string } }>("/api/internal/github-runner/batches/:id/claim", async (request, reply) => {
    if (!options.runnerBatches || !options.accountContext) return reply.code(503).send({ error: "GitHub sender hand-off is unavailable." });
    const authorization = request.headers.authorization ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    try {
      const accountId = await options.runnerBatches.getBatchAccountId(request.params.id, token);
      if (!accountId) return reply.code(401).send({ error: "Invalid or expired batch hand-off." });
      return await options.accountContext.run(async () => {
        options.accountContext!.setAccountId(accountId);
        const payload = await options.runnerBatches!.claim(request.params.id, token);
        return reply.header("Cache-Control", "no-store").send(payload);
      });
    } catch (error) {
      request.log.error({ err: error }, "GitHub sender batch claim failed.");
      return reply.code(401).send({ error: "Invalid or expired batch hand-off." });
    }
  });

  app.post<{ Params: { id: string } }>("/api/internal/github-runner/batches/:id/fail", async (request, reply) => {
    if (!options.runnerBatches || !options.accountContext) return reply.code(503).send({ error: "GitHub sender failure reporting is unavailable." });
    const authorization = request.headers.authorization ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    try {
      const accountId = await options.runnerBatches.getBatchAccountId(request.params.id, token);
      if (!accountId) return reply.code(409).send({ error: "The runner batch is already finalized or its session expired." });
      return await options.accountContext.run(async () => {
        options.accountContext!.setAccountId(accountId);
        const result = await options.runnerBatches!.fail(request.params.id, token);
        await options.runnerBatches!.createAndDispatch(result.accountId, result.operationId);
        return reply.header("Cache-Control", "no-store").send({ recorded: true, operationId: result.operationId });
      });
    } catch {
      return reply.code(409).send({ error: "The batch could not be marked as interrupted." });
    }
  });

  app.post<{ Params: { id: string }; Body: { outcomes?: Array<{ attemptId: string; state: "accepted" | "failed" | "unknown"; providerMessageId?: string | null; reason?: string | null }> } }>("/api/internal/github-runner/batches/:id/report", async (request, reply) => {
    if (!options.runnerBatches || !options.accountContext) return reply.code(503).send({ error: "GitHub sender reporting is unavailable." });
    const authorization = request.headers.authorization ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    try {
      const accountId = await options.runnerBatches.getBatchAccountId(request.params.id, token);
      if (!accountId) return reply.code(401).send({ error: "Invalid or expired runner session." });
      return await options.accountContext.run(async () => {
        options.accountContext!.setAccountId(accountId);
        const result = await options.runnerBatches!.report(request.params.id, token, Array.isArray(request.body?.outcomes) ? request.body.outcomes : []);
        await options.runnerBatches!.createAndDispatch(result.accountId, result.operationId);
        return reply.header("Cache-Control", "no-store").send({ reported: true, operationId: result.operationId });
      });
    } catch (error) {
      request.log.error({ err: error }, "GitHub sender batch report failed.");
      return reply.code(400).send({ error: "The batch outcome could not be recorded." });
    }
  });

  app.post<{
    Body: {
      recipients?: DurableRecipientInput[];
      subject?: string;
      textContent?: string;
      replyToEmail?: string;
      includeUnsubscribeLink?: boolean;
    };
  }>("/api/test-sends", async (request, reply) => {
    if (!options.bulkExecution) {
      return reply.code(503).send({ error: "Test sending is unavailable." });
    }
    try {
      const accountId = request.authSession?.account_id;
      if (!accountId || !options.runnerBatches) return reply.code(503).send({ error: "GitHub sender is not configured." });
      const operation = await options.bulkExecution.create({
        recipients: Array.isArray(request.body?.recipients) ? request.body.recipients : [],
        subject: typeof request.body?.subject === "string" ? request.body.subject : "",
        textContent: typeof request.body?.textContent === "string" ? request.body.textContent : "",
        replyToEmail: typeof request.body?.replyToEmail === "string" ? request.body.replyToEmail : "",
        includeUnsubscribeLink: request.body?.includeUnsubscribeLink === true
      });
      const batch = await options.runnerBatches.createAndDispatch(accountId, operation.id);
      if (!batch) return reply.code(409).send({ error: "No Gmail sender currently has available daily quota." });
      return reply.code(202).send({ operationId: operation.id, status: operation.status, recipientTotal: operation.recipient_total, dispatch: "queued", batchRecipientCount: batch.recipientCount });
    } catch (error) {
      if (error instanceof GmailSmtpError) return reply.code(400).send({ error: error.message });
      request.log.error({ err: error }, "Test send submission or GitHub dispatch failed.");
      return reply.code(503).send({ error: "The email is queued, but GitHub Actions could not be started. Check the GitHub connection." });
    }
  });

  app.post<{ Body: { recipients?: DurableRecipientInput[]; subject?: string; textContent?: string; replyToEmail?: string; includeUnsubscribeLink?: boolean } }>(
    "/api/send-operations", async (request, reply) => {
      if (!options.bulkExecution) return reply.code(503).send({ error: "Gmail sending is not enabled on this service yet." });
      try {
        const accountId = request.authSession?.account_id;
        if (!accountId || !options.gmailConnection || !options.sender) {
          return reply.code(503).send({ error: "Gmail account settings are not available." });
        }
        const [gmail, senderConfig] = await Promise.all([
          options.gmailConnection.getStatus(accountId),
          options.sender.getConfig()
        ]);
        if (!gmail.connected || !gmail.email) {
          return reply.code(409).send({ error: "Connect your Gmail account in Settings before sending." });
        }
        if (!senderConfig.display_name.trim() || !senderConfig.reply_to_email.trim()) {
          return reply.code(409).send({ error: "Complete your sender name and Reply-To email in Settings before sending." });
        }
        const operation = await options.bulkExecution.create({
          recipients: Array.isArray(request.body?.recipients) ? request.body.recipients : [],
          subject: typeof request.body?.subject === "string" ? request.body.subject : "",
          textContent: typeof request.body?.textContent === "string" ? request.body.textContent : "",
          replyToEmail: senderConfig.reply_to_email,
          includeUnsubscribeLink: request.body?.includeUnsubscribeLink === true
        });
        if (!options.runnerBatches) return reply.code(503).send({ error: "GitHub sender is not configured." });
        const batch = await options.runnerBatches.createAndDispatch(accountId, operation.id);
        if (!batch) return reply.code(409).send({ error: "No Gmail sender currently has available daily quota." });
        return reply.code(202).send({ operationId: operation.id, status: operation.status, recipientTotal: operation.recipient_total, dispatch: "queued", batchRecipientCount: batch.recipientCount });
      } catch (error) {
        if (error instanceof GmailSmtpError) return reply.code(400).send({ error: error.message });
        request.log.error({ err: error }, "Bulk operation creation or GitHub dispatch failed.");
        return reply.code(503).send({ error: "The email is queued, but GitHub Actions could not be started. Check the GitHub connection." });
      }
    }
  );

  app.post("/api/send-operations/resume-pending", async (request, reply) => {
    if (!options.bulkExecution) return reply.code(503).send({ error: "Email queue is unavailable." });
    try {
      const accountId = request.authSession?.account_id;
      if (!accountId || !options.runnerBatches || !options.bulkExecution) return reply.code(503).send({ error: "GitHub sender is not configured." });
      const pending = (await options.bulkExecution.list(100)).find((item) => item.status === "queued" || item.status === "running");
      if (!pending) return { dispatched: false, reason: "queue_empty" };
      const batch = await options.runnerBatches.createAndDispatch(accountId, pending.id);
      return { dispatched: Boolean(batch), runner: "github-actions", ...(batch ? { batchRecipientCount: batch.recipientCount } : {}) };
    } catch (error) {
      request.log.error({ err: error }, "GitHub Actions email dispatch failed.");
      return reply.code(503).send({ error: "GitHub Actions could not be started. The email remains safely queued." });
    }
  });

  app.get("/api/operational-summary", async (request, reply) => {
    const summaryService = options.operationalSummary ?? options.bulkExecution;
    if (!summaryService?.getOperationalSummary) return reply.code(503).send({ error: "Operational queue summary is unavailable." });
    try {
      return await summaryService.getOperationalSummary();
    } catch (error) {
      request.log.error({ err: error }, "Operational queue summary failed.");
      return reply.code(500).send({ error: "Unable to load the operational queue summary." });
    }
  });
  app.get<{ Querystring: { limit?: string } }>("/api/send-operations", async (request, reply) => {
    if (!options.bulkExecution) return reply.code(503).send({ error: "Bulk execution is unavailable." });
    const limit = request.query.limit === undefined ? 50 : Number(request.query.limit);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      return reply.code(400).send({ error: "History limit must be between 1 and 100." });
    }
    const operations = await options.bulkExecution.list(limit);
    return {
      operations: operations.map((operation) => ({
        operationId: operation.id,
        status: operation.status,
        subject: operation.subject_snapshot,
        recipientTotal: operation.recipient_total,
        createdAt: operation.created_at,
        startedAt: operation.started_at,
        completedAt: operation.completed_at,
        cancelledAt: operation.cancelled_at
      }))
    };
  });

  app.get<{ Params: { id: string } }>("/api/send-operations/:id", async (request, reply) => {
    if (!options.bulkExecution) return reply.code(503).send({ error: "Bulk execution is unavailable." });
    const result = await options.bulkExecution.get(request.params.id);
    if (!result.operation) return reply.code(404).send({ error: "Send operation not found." });
    return {
      operationId: result.operation.id,
      status: result.operation.status,
      subject: result.operation.subject_snapshot,
      recipientTotal: result.operation.recipient_total,
      createdAt: result.operation.created_at,
      startedAt: result.operation.started_at,
      completedAt: result.operation.completed_at,
      cancelledAt: result.operation.cancelled_at,
      progress: result.progress,
      recipients: result.operation.attempts.map((attempt) => ({
        attemptId: attempt.id,
        occurrenceKey: attempt.occurrence_key,
        contactId: attempt.contact_id,
        email: attempt.recipient_email,
        status: attempt.status,
        providerMessageId: attempt.provider_message_id,
        failureReason: attempt.failure_reason,
        createdAt: attempt.created_at,
        updatedAt: attempt.updated_at,
        providerEventAt: attempt.provider_event_at,
        providerEventType: attempt.provider_event_type
      })),
      providerEvents: result.providerEvents.map((event) => ({
        eventType: event.event_type,
        email: event.email_normalized,
        providerMessageId: event.provider_message_id,
        occurredAt: event.provider_event_at,
        receivedAt: event.received_at,
        applied: event.applied,
        attemptId: event.recipient_attempt_id
      }))
    };
  });

  app.post<{ Params: { id: string } }>("/api/send-operations/:id/resume", async (request, reply) => {
    if (!options.bulkExecution) return reply.code(503).send({ error: "Bulk execution is unavailable." });
    try {
      const accountId = request.authSession?.account_id;
      if (!accountId || !options.runnerBatches) return reply.code(503).send({ error: "GitHub sender is not configured." });
      const batch = await options.runnerBatches.createAndDispatch(accountId, request.params.id);
      return { operationId: request.params.id, dispatched: Boolean(batch), runner: "github-actions", ...(batch ? { batchRecipientCount: batch.recipientCount } : {}) };
    } catch (error) {
      request.log.error({ err: error }, "Bulk operation execution failed.");
      return reply.code(500).send({ error: "Unable to resume the bulk operation safely." });
    }
  });

  app.post<{ Params: { id: string } }>("/api/send-operations/:id/cancel", async (request, reply) => {
    if (!options.bulkExecution) return reply.code(503).send({ error: "Bulk execution is unavailable." });
    const cancelled = await options.bulkExecution.cancel(request.params.id);
    return cancelled ? reply.code(202).send({ cancelled: true }) : reply.code(404).send({ error: "Send operation not found." });
  });

  app.get<{ Querystring: { search?: string } }>("/api/contacts", async (request, reply) => {
    if (!options.recipients) return reply.code(503).send({ error: "Contact management is unavailable." });
    try {
      return await options.recipients.listContacts(request.query.search ?? "");
    } catch (error) {
      if (error instanceof RecipientError) return reply.code(error.statusCode).send({ error: error.message });
      request.log.error({ err: error }, "Contact list failed.");
      return reply.code(500).send({ error: "Unable to load contacts." });
    }
  });

  app.post<{ Body: { email?: string; displayName?: string | null; notes?: string | null } }>(
    "/api/contacts",
    async (request, reply) => {
      if (!options.recipients) return reply.code(503).send({ error: "Contact management is unavailable." });
      try {
        const contact = await options.recipients.createContact({
          email: request.body?.email ?? "",
          displayName: request.body?.displayName ?? null,
          notes: request.body?.notes ?? null
        });
        return reply.code(201).send(contact);
      } catch (error) {
        if (error instanceof RecipientError) return reply.code(error.statusCode).send({ error: error.message });
        request.log.error({ err: error }, "Contact creation failed.");
        return reply.code(500).send({ error: "Unable to create contact." });
      }
    }
  );

  app.get<{ Params: { id: string } }>("/api/contacts/:id", async (request, reply) => {
    if (!options.recipients) return reply.code(503).send({ error: "Contact management is unavailable." });
    try {
      return await options.recipients.getContact(request.params.id);
    } catch (error) {
      if (error instanceof RecipientError) return reply.code(error.statusCode).send({ error: error.message });
      request.log.error({ err: error }, "Contact lookup failed.");
      return reply.code(500).send({ error: "Unable to load contact." });
    }
  });

  app.patch<{ Params: { id: string }; Body: { email?: string; displayName?: string | null; notes?: string | null } }>(
    "/api/contacts/:id",
    async (request, reply) => {
      if (!options.recipients) return reply.code(503).send({ error: "Contact management is unavailable." });
      try {
        return await options.recipients.updateContact(request.params.id, {
          email: request.body?.email ?? "",
          displayName: request.body?.displayName ?? null,
          notes: request.body?.notes ?? null
        });
      } catch (error) {
        if (error instanceof RecipientError) return reply.code(error.statusCode).send({ error: error.message });
        request.log.error({ err: error }, "Contact update failed.");
        return reply.code(500).send({ error: "Unable to update contact." });
      }
    }
  );

  app.delete<{ Params: { id: string } }>("/api/contacts/:id", async (request, reply) => {
    if (!options.recipients) return reply.code(503).send({ error: "Contact management is unavailable." });
    try {
      await options.recipients.deleteContact(request.params.id);
      return reply.code(204).send();
    } catch (error) {
      if (error instanceof RecipientError) return reply.code(error.statusCode).send({ error: error.message });
      request.log.error({ err: error }, "Contact deletion failed.");
      return reply.code(500).send({ error: "Unable to delete contact." });
    }
  });

  app.get("/api/groups", async (request, reply) => {
    if (!options.recipients) return reply.code(503).send({ error: "Recipient groups are unavailable." });
    try {
      return await options.recipients.listGroups();
    } catch (error) {
      if (error instanceof RecipientError) return reply.code(error.statusCode).send({ error: error.message });
      request.log.error({ err: error }, "Group list failed.");
      return reply.code(500).send({ error: "Unable to load recipient groups." });
    }
  });

  app.get<{ Params: { id: string } }>("/api/groups/:id", async (request, reply) => {
    if (!options.recipients) return reply.code(503).send({ error: "Recipient groups are unavailable." });
    try {
      return await options.recipients.getGroup(request.params.id);
    } catch (error) {
      if (error instanceof RecipientError) return reply.code(error.statusCode).send({ error: error.message });
      request.log.error({ err: error }, "Group lookup failed.");
      return reply.code(500).send({ error: "Unable to load recipient group." });
    }
  });

  app.post<{ Body: { csvText?: string } }>("/api/groups/import/preview", async (request, reply) => {
    if (!options.recipients) return reply.code(503).send({ error: "Recipient import is unavailable." });
    try {
      return options.recipients.previewImport(request.body?.csvText ?? "");
    } catch (error) {
      if (error instanceof RecipientError) return reply.code(error.statusCode).send({ error: error.message });
      request.log.error({ err: error }, "CSV preview failed.");
      return reply.code(500).send({ error: "Unable to preview recipient CSV." });
    }
  });

  app.post<{ Body: { groupName?: string; description?: string | null; csvText?: string; duplicatePolicy?: "allow" | "reject" } }>(
    "/api/groups/import",
    async (request, reply) => {
      if (!options.recipients) return reply.code(503).send({ error: "Recipient import is unavailable." });
      try {
        const result = await options.recipients.importCsv({
          groupName: request.body?.groupName ?? "",
          description: request.body?.description ?? null,
          csvText: request.body?.csvText ?? "",
          ...(request.body?.duplicatePolicy ? { duplicatePolicy: request.body.duplicatePolicy } : {})
        });
        return reply.code(201).send(result);
      } catch (error) {
        if (error instanceof RecipientError) return reply.code(error.statusCode).send({ error: error.message });
        request.log.error({ err: error }, "CSV import failed.");
        return reply.code(500).send({ error: "Unable to import recipient CSV." });
      }
    }
  );

  app.post<{ Body: { name?: string; description?: string | null; contactIds?: string[] } }>(
    "/api/groups",
    async (request, reply) => {
      if (!options.recipients) return reply.code(503).send({ error: "Recipient groups are unavailable." });
      try {
        const group = await options.recipients.createGroup({
          name: request.body?.name ?? "",
          description: request.body?.description ?? null,
          contactIds: request.body?.contactIds ?? []
        });
        return reply.code(201).send(group);
      } catch (error) {
        if (error instanceof RecipientError) return reply.code(error.statusCode).send({ error: error.message });
        request.log.error({ err: error }, "Group creation failed.");
        return reply.code(500).send({ error: "Unable to create recipient group." });
      }
    }
  );

  app.post<{ Body: { name?: string; description?: string | null; sourceGroupIds?: string[]; contactIds?: string[] } }>(
    "/api/groups/derived",
    async (request, reply) => {
      if (!options.recipients) return reply.code(503).send({ error: "Derived groups are unavailable." });
      try {
        const group = await options.recipients.createDerivedGroup({
          name: request.body?.name ?? "",
          description: request.body?.description ?? null,
          sourceGroupIds: request.body?.sourceGroupIds ?? [],
          contactIds: request.body?.contactIds ?? []
        });
        return reply.code(201).send(group);
      } catch (error) {
        if (error instanceof RecipientError) return reply.code(error.statusCode).send({ error: error.message });
        request.log.error({ err: error }, "Derived group creation failed.");
        return reply.code(500).send({ error: "Unable to create derived group." });
      }
    }
  );

  app.get("/api/composition/context", async (request, reply) => {
    if (!options.composition) return reply.code(503).send({ error: "Composition is unavailable." });
    try {
      return { ...await options.composition.getContext(), sendEnabled: Boolean(options.bulkExecution) };
    } catch (error) {
      request.log.error({ err: error }, "Composition context failed.");
      return reply.code(500).send({ error: "Unable to load composition context." });
    }
  });

  app.post<{ Body: {
    mode?: "individual" | "bulk";
    recipientEmail?: string;
    recipientGroupIds?: string[];
    replyToEmail?: string;
    subject?: string;
    bodyText?: string;
    includeUnsubscribeLink?: boolean;
  } }>("/api/composition/preview", async (request, reply) => {
    if (!options.composition) return reply.code(503).send({ error: "Composition is unavailable." });
    try {
      return await options.composition.preview({
        mode: request.body?.mode ?? "individual",
        recipientEmail: request.body?.recipientEmail ?? "",
        recipientGroupIds: request.body?.recipientGroupIds ?? [],
        replyToEmail: request.body?.replyToEmail ?? "",
        subject: request.body?.subject ?? "",
        bodyText: request.body?.bodyText ?? "",
        includeUnsubscribeLink: request.body?.includeUnsubscribeLink === true
      });
    } catch (error) {
      if (error instanceof CompositionError) return reply.code(error.statusCode).send({ error: error.message });
      request.log.error({ err: error }, "Composition preview failed.");
      return reply.code(500).send({ error: "Unable to preview composition." });
    }
  });

  app.get("/api/drafts", async (request, reply) => {
    if (!options.composition) return reply.code(503).send({ error: "Drafts are unavailable." });
    try {
      return await options.composition.listDrafts();
    } catch (error) {
      request.log.error({ err: error }, "Draft list failed.");
      return reply.code(500).send({ error: "Unable to load drafts." });
    }
  });

  app.get<{ Params: { id: string } }>("/api/drafts/:id", async (request, reply) => {
    if (!options.composition) return reply.code(503).send({ error: "Drafts are unavailable." });
    try {
      return await options.composition.getDraft(request.params.id);
    } catch (error) {
      if (error instanceof CompositionError) return reply.code(error.statusCode).send({ error: error.message });
      request.log.error({ err: error }, "Draft lookup failed.");
      return reply.code(500).send({ error: "Unable to load draft." });
    }
  });

  app.post<{ Body: {
    mode?: "individual" | "bulk"; subject?: string; bodyText?: string;
    recipientEmail?: string | null; recipientGroupIds?: string[]; replyToEmail?: string; includeUnsubscribeLink?: boolean;
  } }>("/api/drafts", async (request, reply) => {
    if (!options.composition) return reply.code(503).send({ error: "Drafts are unavailable." });
    try {
      const draft = await options.composition.createDraft({
        mode: request.body?.mode ?? "individual",
        subject: request.body?.subject ?? "",
        bodyText: request.body?.bodyText ?? "",
        recipientEmail: request.body?.recipientEmail ?? null,
        recipientGroupIds: request.body?.recipientGroupIds ?? [],
        replyToEmail: request.body?.replyToEmail ?? "",
        includeUnsubscribeLink: request.body?.includeUnsubscribeLink === true
      });
      return reply.code(201).send(draft);
    } catch (error) {
      if (error instanceof CompositionError) return reply.code(error.statusCode).send({ error: error.message });
      request.log.error({ err: error }, "Draft save failed.");
      return reply.code(500).send({ error: "Unable to save draft." });
    }
  });

  app.patch<{ Params: { id: string }; Body: {
    mode?: "individual" | "bulk"; subject?: string; bodyText?: string;
    recipientEmail?: string | null; recipientGroupIds?: string[]; replyToEmail?: string; includeUnsubscribeLink?: boolean;
  } }>("/api/drafts/:id", async (request, reply) => {
    if (!options.composition) return reply.code(503).send({ error: "Drafts are unavailable." });
    try {
      return await options.composition.updateDraft(request.params.id, {
        mode: request.body?.mode ?? "individual",
        subject: request.body?.subject ?? "",
        bodyText: request.body?.bodyText ?? "",
        recipientEmail: request.body?.recipientEmail ?? null,
        recipientGroupIds: request.body?.recipientGroupIds ?? [],
        replyToEmail: request.body?.replyToEmail ?? "",
        includeUnsubscribeLink: request.body?.includeUnsubscribeLink === true
      });
    } catch (error) {
      if (error instanceof CompositionError) return reply.code(error.statusCode).send({ error: error.message });
      request.log.error({ err: error }, "Draft update failed.");
      return reply.code(500).send({ error: "Unable to update draft." });
    }
  });

  app.delete<{ Params: { id: string } }>("/api/drafts/:id", async (request, reply) => {
    if (!options.composition) return reply.code(503).send({ error: "Drafts are unavailable." });
    try {
      await options.composition.deleteDraft(request.params.id);
      return reply.code(204).send();
    } catch (error) {
      if (error instanceof CompositionError) return reply.code(error.statusCode).send({ error: error.message });
      request.log.error({ err: error }, "Draft deletion failed.");
      return reply.code(500).send({ error: "Unable to delete draft." });
    }
  });

  app.get("/api/templates", async (request, reply) => {
    if (!options.composition) return reply.code(503).send({ error: "Templates are unavailable." });
    try {
      return await options.composition.listTemplates();
    } catch (error) {
      request.log.error({ err: error }, "Template list failed.");
      return reply.code(500).send({ error: "Unable to load templates." });
    }
  });

  app.get<{ Params: { id: string } }>("/api/templates/:id", async (request, reply) => {
    if (!options.composition) return reply.code(503).send({ error: "Templates are unavailable." });
    try {
      return await options.composition.getTemplate(request.params.id);
    } catch (error) {
      if (error instanceof CompositionError) return reply.code(error.statusCode).send({ error: error.message });
      request.log.error({ err: error }, "Template lookup failed.");
      return reply.code(500).send({ error: "Unable to load template." });
    }
  });

  app.post<{ Body: { name?: string; subject?: string; bodyText?: string } }>(
    "/api/templates",
    async (request, reply) => {
      if (!options.composition) return reply.code(503).send({ error: "Templates are unavailable." });
      try {
        return reply.code(201).send(await options.composition.createTemplate({
          name: request.body?.name ?? "",
          subject: request.body?.subject ?? "",
          bodyText: request.body?.bodyText ?? ""
        }));
      } catch (error) {
        if (error instanceof CompositionError) return reply.code(error.statusCode).send({ error: error.message });
        request.log.error({ err: error }, "Template creation failed.");
        return reply.code(500).send({ error: "Unable to create template." });
      }
    }
  );

  app.patch<{ Params: { id: string }; Body: { name?: string; subject?: string; bodyText?: string } }>(
    "/api/templates/:id",
    async (request, reply) => {
      if (!options.composition) return reply.code(503).send({ error: "Templates are unavailable." });
      try {
        return await options.composition.updateTemplate(request.params.id, {
          name: request.body?.name ?? "",
          subject: request.body?.subject ?? "",
          bodyText: request.body?.bodyText ?? ""
        });
      } catch (error) {
        if (error instanceof CompositionError) return reply.code(error.statusCode).send({ error: error.message });
        request.log.error({ err: error }, "Template update failed.");
        return reply.code(500).send({ error: "Unable to update template." });
      }
    }
  );

  app.delete<{ Params: { id: string } }>("/api/templates/:id", async (request, reply) => {
    if (!options.composition) return reply.code(503).send({ error: "Templates are unavailable." });
    try {
      await options.composition.deleteTemplate(request.params.id);
      return reply.code(204).send();
    } catch (error) {
      if (error instanceof CompositionError) return reply.code(error.statusCode).send({ error: error.message });
      request.log.error({ err: error }, "Template deletion failed.");
      return reply.code(500).send({ error: "Unable to delete template." });
    }
  });


  app.post("/auth/logout", async (request, reply) => {
    await options.auth.logout(request.cookies[SESSION_COOKIE]);
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    return reply.code(204).send();
  });

  app.get<{ Params: { token: string } }>("/unsubscribe/:token", async (request, reply) => {
    reply
      .type("text/html; charset=utf-8")
      .header("Cache-Control", "no-store")
      .header("Referrer-Policy", "no-referrer")
      .header("X-Robots-Tag", "noindex, nofollow")
      .header("X-Content-Type-Options", "nosniff")
      .header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
    if (!options.unsubscribe) {
      return reply.code(503).send("<main><h1>Unsubscribe unavailable</h1><p>Please try again later.</p></main>");
    }
    const status = await options.unsubscribe.getConfirmation(request.params.token);
    if (status === "invalid") return reply.code(404).send("<main><h1>Invalid link</h1><p>This unsubscribe link is not valid.</p></main>");
    if (status === "expired") return reply.code(410).send("<main><h1>Link expired</h1><p>This unsubscribe link has expired.</p></main>");
    if (status === "already_unsubscribed") return reply.send("<main><h1>Already unsubscribed</h1><p>This address is already unsubscribed.</p></main>");
    return reply.send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Confirm unsubscribe</title></head><body><main><h1>Confirm unsubscribe</h1><p>Confirm that you want to stop receiving future emails from this sender.</p><form method="post" action="/unsubscribe/${request.params.token}/confirm"><button type="submit">Unsubscribe</button></form></main></body></html>`);
  });

  app.post<{ Params: { token: string } }>("/unsubscribe/:token/confirm", async (request, reply) => {
    reply
      .type("text/html; charset=utf-8")
      .header("Cache-Control", "no-store")
      .header("Referrer-Policy", "no-referrer")
      .header("X-Robots-Tag", "noindex, nofollow")
      .header("X-Content-Type-Options", "nosniff")
      .header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
    if (!options.unsubscribe) {
      return reply.code(503).send("<main><h1>Unsubscribe unavailable</h1><p>Please try again later.</p></main>");
    }
    const result = await options.unsubscribe.confirm(request.params.token);
    if (result.status === "invalid") return reply.code(404).send("<main><h1>Invalid link</h1><p>This unsubscribe link is not valid.</p></main>");
    if (result.status === "expired") return reply.code(410).send("<main><h1>Link expired</h1><p>This unsubscribe link has expired.</p></main>");
    if (result.status === "already_unsubscribed") return reply.send("<main><h1>Already unsubscribed</h1><p>This address is already unsubscribed.</p></main>");
    return reply.send("<main><h1>You are unsubscribed</h1><p>This email address will no longer receive campaign messages.</p></main>");
  });

  app.get("/", async (request, reply) => {
    const session = await options.auth.authenticate(request.cookies[SESSION_COOKIE]);
    if (!session) {
      reply.clearCookie(SESSION_COOKIE, { path: "/" });
      return reply.redirect("/login");
    }
    request.authSession = session;
    reply.type("text/html; charset=utf-8");
    reply.header("Cache-Control", "private, no-store").header("Vary", "Cookie");
    return reply.send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Simple Mailer</title><meta name="color-scheme" content="light"><link rel="icon" type="image/svg+xml" href="/static/favicon.svg"><link rel="stylesheet" href="/static/theme.css"><body><main><div class="brand">Simple Mailer</div><h1>Home</h1><p>Signed in as ${escapeHtml(request.authSession.email)}</p><nav><a href="/compose">Compose</a><a href="/history">Send history</a><a href="/settings/recipients">Contacts & groups</a><a href="/settings/gmail">Gmail connection</a></nav><button id="logout" class="secondary">Sign out</button></main><script src="/static/shell.js" defer></script><script src="/static/queue-runner.js" defer></script><script>document.getElementById("logout").addEventListener("click",async()=>{await fetch("/auth/logout",{method:"POST"});location.href="/login";});</script></body></html>`);
  });

  return app;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char] ?? char);
}

function renderElementInner(html: string, id: string, inner: string): string {
  const escapedId = id;
  const pattern = new RegExp(`(<([a-z][a-z0-9:-]*)\\b[^>]*\\bid="${escapedId}"[^>]*>)[\\s\\S]*?(</\\2>)`, "i");
  return html.replace(pattern, (_match, opening: string, _tag: string, closing: string) => opening + inner + closing);
}

function renderInputValue(html: string, id: string, value: string): string {
  const escapedId = id;
  const pattern = new RegExp(`<input\\b([^>]*\\bid="${escapedId}"[^>]*)>`, "i");
  return html.replace(pattern, (_match, attributes: string) => {
    const clean = attributes.replace(/\svalue=(?:"[^"]*"|'[^']*')/i, "");
    return `<input${clean} value="${escapeHtml(value)}">`;
  });
}

export async function createApplication() {
  const databaseUrl = process.env.DATABASE_URL;
  const pepper = process.env.RATE_LIMIT_PEPPER;
  if (!databaseUrl) throw new Error("DATABASE_URL is required.");
  if (!pepper || pepper.length < 32) throw new Error("RATE_LIMIT_PEPPER must contain at least 32 characters.");

  const pool = new Pool({ connectionString: databaseUrl, max: 10, ssl: { rejectUnauthorized: true } });
  // One existing owner uses one database connection; no separate tenant role is needed.
  const appPool = pool;
  const accountContext = new AccountContext();
  const accountDatabase = new AccountScopedDatabase(appPool, accountContext);
  const scopedPoolClient = accountDatabase as unknown as PoolClient;
  const gmailEncryptionKey = process.env.GMAIL_CREDENTIAL_ENCRYPTION_KEY;
  const gmailCredentials = gmailEncryptionKey
    ? new GmailCredentialRepository(pool, new GmailCredentialCipher(gmailEncryptionKey))
    : undefined;
  const gmailSmtp = new GmailSmtpService();
  const auth = new AuthService(new PostgresAuthRepository(pool), pepper);
  const sender = new SenderService(new PostgresSenderRepository(scopedPoolClient));
  const gmailConnection = gmailCredentials
    ? new GmailConnectionService(gmailCredentials, gmailSmtp)
    : undefined;
  const signupEmail = process.env.SIGNUP_SMTP_EMAIL?.trim().toLowerCase();
  const signupPassword = process.env.SIGNUP_SMTP_APP_PASSWORD;
  const signup = signupEmail && signupPassword
    ? new SignupVerificationService(pool, gmailSmtp, { email: signupEmail, appPassword: signupPassword }, pepper)
    : undefined;
  const sendOperations = new PostgresSendOperationRepository(scopedPoolClient);
  const gmailDailyLimit = Number(process.env.GMAIL_DAILY_SEND_LIMIT ?? 480);
  const gmailSubmission = gmailCredentials
    ? new GmailSubmissionService(
        () => accountContext.current()?.accountId ?? null,
        gmailCredentials,
        sender,
        gmailSmtp,
        sendOperations
      )
    : undefined;
  const publicAppUrl = process.env.APP_BASE_URL ?? process.env.RENDER_EXTERNAL_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined);
  const unsubscribe = publicAppUrl
    ? new UnsubscribeService(new PostgresUnsubscribeRepository(pool), publicAppUrl)
    : undefined;
  const bulkExecution = process.env.GMAIL_SENDING_ENABLED === "true" && unsubscribe && gmailSubmission
    ? new DurableBulkExecutionService(
        gmailSubmission,
        sendOperations,
        Number(process.env.GMAIL_DAILY_SEND_LIMIT ?? 480),
        unsubscribe,
        120
      )
    : undefined;
  const runnerBatches = process.env.GMAIL_SENDING_ENABLED === "true" && unsubscribe && gmailCredentials
    ? new GithubRunnerBatchService(
        pool,
        scopedPoolClient,
        gmailCredentials,
        sendOperations,
        sender,
        unsubscribe,
        gmailDailyLimit,
        dispatchGitHubEmailWorkflow
      )
    : undefined;
  const recipients = new RecipientService(new PostgresRecipientRepository(scopedPoolClient));
  const composition = new CompositionService(new PostgresCompositionRepository(scopedPoolClient));
  const invitations = new InvitationService(pool);
  const invitationAdminToken = process.env.INVITATION_ADMIN_TOKEN;
  const app = buildServer({ auth, sender, ...(gmailConnection ? { gmailConnection } : {}), ...(gmailSubmission ? { gmailSubmission, gmailDailyLimit } : {}), ...(signup ? { signup } : {}), accountContext, accountDatabase, recipients, composition, operationalSummary: sendOperations, ...(bulkExecution ? { bulkExecution } : {}), ...(runnerBatches ? { runnerBatches } : {}), ...(unsubscribe ? { unsubscribe } : {}), invitations, healthCheck: () => pool.query("SELECT 1"), ...(invitationAdminToken ? { invitationAdminToken } : {}), ...(publicAppUrl ? { publicAppUrl } : {}) });

  return {
    app,
    close: async () => {
      await app.close();
      if (appPool !== pool) await appPool.end();
      await pool.end();
    }
  };
}

async function main() {
  const instance = await createApplication();
  const port = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? "0.0.0.0";
  await instance.app.listen({ port, host });
  const shutdown = () => instance.close();
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error("Server startup failed.", error instanceof Error ? error.message : "Unknown error");
    process.exit(1);
  });
}
