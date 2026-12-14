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
import { BrevoSubmissionError, BrevoSubmissionService, parseTestRecipientAllowlist } from "./brevo-submission.js";
import { PostgresSendOperationRepository } from "./send-operation-repository.js";
import type { DurableTestRecipient } from "./durable-brevo-submission.js";
import { DurableBulkExecutionService } from "./durable-bulk-execution.js";
import { PostgresUnsubscribeRepository } from "./unsubscribe-repository.js";
import { UnsubscribeService } from "./unsubscribe-service.js";
import { PostgresBrevoWebhookRepository } from "./brevo-webhook-repository.js";
import { BrevoWebhookPayloadError, BrevoWebhookService } from "./brevo-webhook-service.js";
import { evaluateProductionSendGate } from "./production-send-gate.js";
import { AccountContext, AccountScopedDatabase, assertRowLevelSecurityEnforced } from "./account-database.js";
import { BrevoCredentialCipher } from "./brevo-credential-crypto.js";
import { BrevoCredentialRepository } from "./brevo-credential-repository.js";
import { BrevoAccountService } from "./brevo-account-service.js";

declare module "fastify" {
  interface FastifyRequest {
    authSession?: { id: string; account_id: string; email: string };
  }
}

const here = path.dirname(fileURLToPath(import.meta.url));

function renderServerState(html: string, state: Record<string, unknown>): string {
  const serialized = JSON.stringify(state)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  const script = '<script id="ssr-state" type="application/json">' + serialized + '</script>';
  return html.replace("</head>", script + "\n</head>");
}

export function buildServer(options: {
  auth: Pick<AuthService, "login" | "authenticate" | "logout">;
  sender?: Pick<SenderService, "getConfig" | "updateConfig" | "refreshVerification">;
  recipients?: Pick<RecipientService,
    "listContacts" | "getContact" | "createContact" | "updateContact" | "deleteContact"
    | "listGroups" | "getGroup" | "previewImport" | "importCsv" | "createGroup" | "createDerivedGroup"
  >;
  composition?: Pick<CompositionService,
    "getContext" | "preview" | "listDrafts" | "getDraft" | "createDraft" | "updateDraft" | "deleteDraft"
    | "listTemplates" | "getTemplate" | "createTemplate" | "updateTemplate" | "deleteTemplate"
  >;
  bulkExecution?: Pick<DurableBulkExecutionService, "create" | "execute" | "cancel" | "get" | "list"> & Partial<Pick<DurableBulkExecutionService, "processRunnableOperations">>;
  unsubscribe?: Pick<UnsubscribeService, "getConfirmation" | "confirm">;
  webhookToken?: string;
  webhook?: Pick<BrevoWebhookService, "handle">;
  invitations?: Pick<InvitationService, "create" | "redeem" | "revoke">;
  invitationAdminToken?: string;
  publicAppUrl?: string;
  healthCheck?: () => Promise<unknown>;
  production?: boolean;
  publicDir?: string;
  accountContext?: AccountContext;
  accountDatabase?: AccountScopedDatabase;
  brevoAccount?: Pick<BrevoAccountService, "getAccount" | "verifyApiKey">;
}) {
  const isProduction = options.production ?? process.env.NODE_ENV === "production";
  const app = Fastify({ logger: false, trustProxy: false });

  app.register(cookie);
  if (options.accountContext) {
    app.addHook("onRequest", (_request, _reply, done) => {
      options.accountContext!.run(() => done());
    });
    app.addHook("onResponse", async () => {
      await options.accountDatabase?.cleanup();
    });
  }
  app.addHook("onSend", async (request, reply, payload) => {
    reply.header("Cache-Control", request.authSession ? "private, no-store, max-age=0" : "no-store");
    if (request.authSession) {
      reply.header("Cache-Control", "private, no-store, max-age=0");
      reply.header("Pragma", "no-cache");
      reply.header("Expires", "0");
      reply.header("Vary", "Cookie");
    }
    return payload;
  });
  app.addHook("preHandler", async (request: FastifyRequest, reply: FastifyReply) => {
    const pathname = request.url.split("?")[0] ?? request.url;

    if ((pathname === "/health" && request.method === "GET")
      || (pathname === "/" && request.method === "GET")
      || (pathname === "/demo" && request.method === "GET")
      || (pathname === "/login" && request.method === "GET")
      || (pathname === "/signup" && request.method === "GET")
      || (pathname === "/admin/invitations" && request.method === "GET")
      || (pathname === "/admin/api/invitations" && request.method === "POST")
      || (request.method === "POST" && pathname.startsWith("/admin/api/invitations/") && pathname.endsWith("/revoke"))
      || (pathname === "/auth/login" && request.method === "POST")
      || (pathname === "/auth/signup" && request.method === "POST")) return;

    if ((request.method === "GET" && /^\/unsubscribe\/[^/]+$/.test(pathname))
      || (request.method === "POST" && /^\/unsubscribe\/[^/]+\/confirm$/.test(pathname))) return;

    if (pathname === "/webhooks/brevo" && request.method === "POST") {
      if (!options.webhookToken) {
        return reply.code(503).send({ error: "Webhook authentication is not configured." });
      }
      const authorization = request.headers.authorization ?? "";
      const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
      if (!safeEqual(supplied, options.webhookToken)) {
        return reply.code(401).send({ error: "Unauthorized webhook request." });
      }
      return;
    }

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
      return { status: "ok" };
    } catch {
      return reply.code(503).send({ status: "unavailable" });
    }
  });

  app.get("/login", async (_request, reply) => reply.sendFile("login.html"));
  app.get("/demo", async (_request, reply) => {
    const demoPage = await readFile(
      path.join(options.publicDir ?? path.resolve(process.cwd(), "public"), "demo.html"),
      "utf8"
    );
    return reply
      .type("text/html; charset=utf-8")
      .header("Cache-Control", "no-store")
      .header("Referrer-Policy", "no-referrer")
      .header("X-Robots-Tag", "noindex, nofollow")
      .header("X-Content-Type-Options", "nosniff")
      .header("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
      .send(demoPage);
  });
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
          return reply.code(409).send({ error: "A Simple Mailer account with this email already exists." });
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

  app.post<{ Body: { token?: string; displayName?: string; email?: string; password?: string; brevoApiKey?: string } }>(
    "/auth/signup", async (request, reply) => {
      reply.header("Cache-Control", "no-store");
      reply.header("Referrer-Policy", "no-referrer");
      if (!options.invitations) return reply.code(503).send({ error: "Invitation signup is unavailable." });
      try {
        const signupEmail = typeof request.body?.email === "string" ? request.body.email.trim().toLowerCase() : "";
        const brevoApiKey = typeof request.body?.brevoApiKey === "string" ? request.body.brevoApiKey : "";
        if (!options.brevoAccount) return reply.code(503).send({ error: "Brevo account verification is unavailable." });
        const brevoVerification = await options.brevoAccount.verifyApiKey(brevoApiKey);
        if (!brevoVerification.connected || !brevoVerification.account?.email) {
          return reply.code(400).send({ error: brevoVerification.error ?? "The Brevo account email could not be verified." });
        }
        if (brevoVerification.account.email.trim().toLowerCase() !== signupEmail) {
          return reply.code(400).send({ error: "The Brevo account email must match the email address used for this Simple Mailer account." });
        }
        await options.invitations.redeem(
          typeof request.body?.token === "string" ? request.body.token : "",
          signupEmail,
          typeof request.body?.password === "string" ? request.body.password : "",
          typeof request.body?.displayName === "string" ? request.body.displayName : "",
          brevoApiKey
        );
        return reply.code(201).send({ created: true });
      } catch (error) {
        if (error instanceof InvitationError) {
          const messages: Record<InvitationError["code"], string> = {
            invalid: "This signup link is invalid.",
            expired: "This signup link has expired.",
            used: "This signup link has already been used.",
            email_mismatch: "Use the email address this link was issued to.",
            account_exists: "An account already exists. Contact the administrator."
          };
          return reply.code(400).send({ error: messages[error.code] });
        }
        if (error instanceof Error && /valid account email|at least 14 characters|Enter a name|Brevo API key/.test(error.message)) {
          return reply.code(400).send({ error: error.message });
        }
        request.log.error({ err: error }, "Invitation signup failed.");
        return reply.code(500).send({ error: "Unable to complete signup right now." });
      }
    }
  );
  app.get("/settings/sender", async (request, reply) => {
    try {
      const [html, sender, brevoAccount] = await Promise.all([
        readFile(path.join(options.publicDir ?? path.resolve(process.cwd(), "public"), "sender.html"), "utf8"),
        options.sender?.getConfig(),
        options.brevoAccount?.getAccount()
      ]);
      return reply.type("text/html; charset=utf-8").send(renderServerState(html, {
        sender: sender ?? null,
        brevoAccount: brevoAccount ?? { connected: false },
        productionGate: (() => {
          const gate = evaluateProductionSendGate(process.env);
          return { mode: gate.mode, liveSendingEnabled: gate.liveSendingEnabled, canEnableLiveSending: gate.canEnableLiveSending, testSendingConfigured: gate.testSendingConfigured, blockers: gate.blockers };
        })()
      }));
    } catch (error) {
      request.log.error({ err: error }, "Server rendering sender settings failed.");
      return reply.code(503).type("text/plain; charset=utf-8").send("Sender settings are temporarily unavailable.");
    }
  });
  app.get("/settings/recipients", async (request, reply) => {
    try {
      const [html, contacts, groups] = await Promise.all([
        readFile(path.join(options.publicDir ?? path.resolve(process.cwd(), "public"), "recipients.html"), "utf8"),
        options.recipients?.listContacts() ?? [],
        options.recipients?.listGroups() ?? []
      ]);
      return reply.type("text/html; charset=utf-8").send(renderServerState(html, { contacts, groups }));
    } catch (error) {
      request.log.error({ err: error }, "Server rendering recipient settings failed.");
      return reply.code(503).type("text/plain; charset=utf-8").send("Contacts and groups are temporarily unavailable.");
    }
  });
  app.get("/compose", async (request, reply) => {
    try {
      const [html, context, drafts, templates] = await Promise.all([
        readFile(path.join(options.publicDir ?? path.resolve(process.cwd(), "public"), "compose.html"), "utf8"),
        options.composition?.getContext(),
        options.composition?.listDrafts() ?? [],
        options.composition?.listTemplates() ?? []
      ]);
      return reply.type("text/html; charset=utf-8").send(renderServerState(html, {
        context: context ?? null, drafts, templates
      }));
    } catch (error) {
      request.log.error({ err: error }, "Server rendering composition failed.");
      return reply.code(503).type("text/plain; charset=utf-8").send("Composition is temporarily unavailable.");
    }
  });
  app.get("/history", async (request, reply) => {
    try {
      const [html, operations] = await Promise.all([
        readFile(path.join(options.publicDir ?? path.resolve(process.cwd(), "public"), "history.html"), "utf8"),
        options.bulkExecution?.list(50) ?? []
      ]);
      return reply.type("text/html; charset=utf-8").send(renderServerState(html, { operations }));
    } catch (error) {
      request.log.error({ err: error }, "Server rendering send history failed.");
      return reply.code(503).type("text/plain; charset=utf-8").send("Send history is temporarily unavailable.");
    }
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

  app.get("/api/brevo/account", async (_request, reply) => {
    if (!options.brevoAccount) return reply.code(503).send({ connected: false, error: "Brevo account verification is unavailable." });
    return options.brevoAccount.getAccount();
  });

  app.get("/api/sending/readiness", async () => {
    const gate = evaluateProductionSendGate(process.env);
    return {
      mode: gate.mode,
      liveSendingEnabled: gate.liveSendingEnabled,
      canEnableLiveSending: gate.canEnableLiveSending,
      testSendingConfigured: gate.testSendingConfigured,
      blockers: gate.blockers
    };
  });

  app.get("/api/sender", async (_request, reply) => {
    if (!options.sender) return reply.code(503).send({ error: "Sender settings are unavailable." });
    return options.sender.getConfig();
  });

  app.put<{ Body: { displayName?: string; senderEmail?: string; replyToEmail?: string; sendingDomain?: string } }>(
    "/api/sender",
    async (request, reply) => {
      if (!options.sender) return reply.code(503).send({ error: "Sender settings are unavailable." });
      try {
        return await options.sender.updateConfig({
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

  app.post("/api/sender/verification/refresh", async (request, reply) => {
    if (!options.sender) return reply.code(503).send({ error: "Sender settings are unavailable." });
    try {
      return await options.sender.refreshVerification();
    } catch (error) {
      request.log.error({ err: error }, "Sender verification refresh failed.");
      return reply.code(500).send({ error: "Unable to refresh sender verification." });
    }
  });

  app.post<{
    Body: {
      recipients?: DurableTestRecipient[];
      subject?: string;
      textContent?: string;
      replyToEmail?: string;
    };
  }>("/api/test-sends", async (request, reply) => {
    if (!options.bulkExecution) {
      return reply.code(503).send({ error: "Test sending is unavailable." });
    }
    try {
      const operation = await options.bulkExecution.create({
        recipients: Array.isArray(request.body?.recipients) ? request.body.recipients : [],
        subject: typeof request.body?.subject === "string" ? request.body.subject : "",
        textContent: typeof request.body?.textContent === "string" ? request.body.textContent : "",
        replyToEmail: typeof request.body?.replyToEmail === "string" ? request.body.replyToEmail : ""
      });
      const result = await options.bulkExecution.execute(operation.id, randomUUID(), 500);
      return reply.code(201).send({
        operationId: result.operation.id,
        status: result.operation.status,
        recipientTotal: result.operation.recipient_total,
        attempts: result.operation.attempts.map((attempt) => ({
          id: attempt.id,
          recipient: attempt.recipient_email,
          status: attempt.status,
          providerMessageId: attempt.provider_message_id,
          reason: attempt.failure_reason
        })),
        progress: result.progress,
        stopReason: result.stopReason
      });
    } catch (error) {
      if (error instanceof BrevoSubmissionError) {
        return reply.code(error.statusCode).send({ error: error.message });
      }
      request.log.error({ err: error }, "Test send submission failed.");
      return reply.code(500).send({ error: "Unable to complete the test send operation." });
    }
  });

  app.post<{ Body: { recipients?: DurableTestRecipient[]; subject?: string; textContent?: string; replyToEmail?: string } }>(
    "/api/send-operations", async (request, reply) => {
      if (!options.bulkExecution) return reply.code(503).send({ error: "Bulk execution is unavailable." });
      try {
        const operation = await options.bulkExecution.create({
          recipients: Array.isArray(request.body?.recipients) ? request.body.recipients : [],
          subject: typeof request.body?.subject === "string" ? request.body.subject : "",
          textContent: typeof request.body?.textContent === "string" ? request.body.textContent : "",
          replyToEmail: typeof request.body?.replyToEmail === "string" ? request.body.replyToEmail : ""
        });
        return reply.code(201).send({ operationId: operation.id, status: operation.status, recipientTotal: operation.recipient_total });
      } catch (error) {
        if (error instanceof BrevoSubmissionError) return reply.code(error.statusCode).send({ error: error.message });
        request.log.error({ err: error }, "Bulk operation creation failed.");
        return reply.code(400).send({ error: "Unable to create the bulk operation." });
      }
    }
  );

  app.post("/api/send-operations/resume-pending", async (_request, reply) => {
    if (!options.bulkExecution?.processRunnableOperations) return reply.code(503).send({ error: "Foreground queue execution is unavailable." });
    const results = await options.bulkExecution.processRunnableOperations(randomUUID(), 3, 10);
    const pending = (await options.bulkExecution.list(100)).filter((operation) =>
      operation.status === "queued" || operation.status === "running"
    );
    const isBlocked = (item: (typeof results)[number]) =>
      item.status === "error" || Boolean(item.result &&
        ["quota_exhausted", "unknown_reconciliation_required", "suppressed", "cancelled"].includes(item.result.stopReason));
    const blocked = results.length > 0 && results.every(isBlocked);
    return { processedOperations: results.length, hasPending: pending.length > 0, shouldContinue: pending.length > 0 && !blocked, blocked };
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
      const result = await options.bulkExecution.execute(request.params.id, randomUUID(), 50);
      return { operationId: result.operation.id, status: result.operation.status, progress: result.progress, stopReason: result.stopReason };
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
      return await options.composition.getContext();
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
  } }>("/api/composition/preview", async (request, reply) => {
    if (!options.composition) return reply.code(503).send({ error: "Composition is unavailable." });
    try {
      return await options.composition.preview({
        mode: request.body?.mode ?? "individual",
        recipientEmail: request.body?.recipientEmail ?? "",
        recipientGroupIds: request.body?.recipientGroupIds ?? [],
        replyToEmail: request.body?.replyToEmail ?? "",
        subject: request.body?.subject ?? "",
        bodyText: request.body?.bodyText ?? ""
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
    recipientEmail?: string | null; recipientGroupIds?: string[]; replyToEmail?: string;
  } }>("/api/drafts", async (request, reply) => {
    if (!options.composition) return reply.code(503).send({ error: "Drafts are unavailable." });
    try {
      const draft = await options.composition.createDraft({
        mode: request.body?.mode ?? "individual",
        subject: request.body?.subject ?? "",
        bodyText: request.body?.bodyText ?? "",
        recipientEmail: request.body?.recipientEmail ?? null,
        recipientGroupIds: request.body?.recipientGroupIds ?? [],
        replyToEmail: request.body?.replyToEmail ?? ""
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
    recipientEmail?: string | null; recipientGroupIds?: string[]; replyToEmail?: string;
  } }>("/api/drafts/:id", async (request, reply) => {
    if (!options.composition) return reply.code(503).send({ error: "Drafts are unavailable." });
    try {
      return await options.composition.updateDraft(request.params.id, {
        mode: request.body?.mode ?? "individual",
        subject: request.body?.subject ?? "",
        bodyText: request.body?.bodyText ?? "",
        recipientEmail: request.body?.recipientEmail ?? null,
        recipientGroupIds: request.body?.recipientGroupIds ?? [],
        replyToEmail: request.body?.replyToEmail ?? ""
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

  app.post("/webhooks/brevo", async (request, reply) => {
    if (!options.webhook) {
      return reply.code(503).send({ error: "Webhook processing is unavailable." });
    }
    try {
      const result = await options.webhook.handle(request.body);
      if (result.status === "unmatched") {
        return reply.code(429).send({ accepted: false, status: "unmatched" });
      }
      return reply.code(200).send({ accepted: true, status: result.status });
    } catch (error) {
      if (error instanceof BrevoWebhookPayloadError) {
        return reply.code(400).send({ error: error.message });
      }
      request.log.error({ err: error }, "Brevo webhook processing failed.");
      // Brevo retries 429 responses; its documentation says other 4xx and 5xx responses stop retries.
      return reply.code(429).send({ error: "Webhook processing should be retried." });
    }
  });

  app.get("/", async (request, reply) => {
    const session = await options.auth.authenticate(request.cookies[SESSION_COOKIE]);
    if (!session) {
      reply.clearCookie(SESSION_COOKIE, { path: "/" });
      return reply.redirect("/login");
    }
    request.authSession = session;
    options.accountContext?.setAccountId(session.account_id);
    reply.header("Cache-Control", "private, no-store, max-age=0");
    reply.header("Pragma", "no-cache");
    reply.header("Expires", "0");
    reply.header("Vary", "Cookie");
    reply.type("text/html; charset=utf-8");
    return reply.send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Simple Mailer</title><body><main><h1>Simple Mailer</h1><p>Signed in as ${escapeHtml(request.authSession.email)}</p><p><a href="/settings/sender">Sender settings</a> · <a href="/settings/recipients">Contacts & groups</a> · <a href="/compose">Compose</a> · <a href="/history">Send history</a></p><button id="logout">Sign out</button></main><script src="/static/queue-runner.js" defer></script><script>document.getElementById("logout").addEventListener("click",async()=>{await fetch("/auth/logout",{method:"POST"});location.href="/login";});</script></body></html>`);
  });

  return app;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char] ?? char);
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  const appDatabaseUrl = process.env.DATABASE_APP_URL;
  const pepper = process.env.RATE_LIMIT_PEPPER;
  if (!databaseUrl) throw new Error("DATABASE_URL is required.");
  if (!appDatabaseUrl) throw new Error("DATABASE_APP_URL is required for account-scoped application queries.");
  if (!pepper || pepper.length < 32) throw new Error("RATE_LIMIT_PEPPER must contain at least 32 characters.");

  const pool = new Pool({ connectionString: databaseUrl, max: 10, ssl: { rejectUnauthorized: true } });
  const appPool = new Pool({ connectionString: appDatabaseUrl, max: 10, ssl: { rejectUnauthorized: true } });
  await assertRowLevelSecurityEnforced(appPool);
  const accountContext = new AccountContext();
  const accountDatabase = new AccountScopedDatabase(appPool, accountContext);
  const scopedPoolClient = accountDatabase as unknown as PoolClient;
  const credentialCipher = new BrevoCredentialCipher(process.env.BREVO_CREDENTIAL_ENCRYPTION_KEY);
  const brevoCredentials = new BrevoCredentialRepository(pool, credentialCipher, accountContext);
  const resolveBrevoApiKey = () => brevoCredentials.getCurrentAccountApiKey();
  const brevoAccount = new BrevoAccountService(resolveBrevoApiKey);
  const legacyBrevoKey = process.env.BREVO_API_KEY?.trim();
  const storedCredentialCount = await pool.query<{ count: string }>("SELECT count(*)::text AS count FROM account_brevo_credentials");
  if (legacyBrevoKey && Number(storedCredentialCount.rows[0]?.count ?? 0) === 0) {
    const existingAccounts = await pool.query<{ id: string; email: string }>(
      "SELECT id, email FROM app_account ORDER BY created_at, id LIMIT 2"
    );
    if (existingAccounts.rows.length === 1) {
      const owner = existingAccounts.rows[0]!;
      const verification = await brevoAccount.verifyApiKey(legacyBrevoKey);
      const brevoEmail = verification.account?.email?.trim().toLowerCase();
      const ownerEmail = owner.email.trim().toLowerCase();
      if (verification.connected && brevoEmail && brevoEmail === ownerEmail) {
        await brevoCredentials.bootstrapLegacyCredential(legacyBrevoKey);
        console.info(JSON.stringify({ event: "brevo_legacy_credential_migrated", connected: true }));
      } else {
        console.warn(JSON.stringify({
          event: "brevo_legacy_credential_not_migrated",
          reason: verification.connected ? "brevo_email_mismatch" : "brevo_verification_failed"
        }));
      }
    } else {
      console.warn(JSON.stringify({ event: "brevo_legacy_credential_not_migrated", reason: "owner_account_not_unambiguous" }));
    }
  }

  const auth = new AuthService(new PostgresAuthRepository(pool), pepper);
  const sender = new SenderService(new PostgresSenderRepository(scopedPoolClient), resolveBrevoApiKey);
  const publicAppUrl = process.env.APP_BASE_URL ?? process.env.RENDER_EXTERNAL_URL;
  const unsubscribe = publicAppUrl
    ? new UnsubscribeService(new PostgresUnsubscribeRepository(pool), publicAppUrl)
    : undefined;
  const bulkExecution = process.env.BREVO_TEST_SENDS_ENABLED === "true" && unsubscribe
    ? new DurableBulkExecutionService(
        new BrevoSubmissionService(sender, resolveBrevoApiKey, parseTestRecipientAllowlist(process.env.BREVO_TEST_RECIPIENT_ALLOWLIST)),
        new PostgresSendOperationRepository(scopedPoolClient),
        Number(process.env.BREVO_DAILY_SEND_LIMIT ?? 100),
        unsubscribe
      )
    : undefined;
  const recipients = new RecipientService(new PostgresRecipientRepository(scopedPoolClient));
  const composition = new CompositionService(new PostgresCompositionRepository(scopedPoolClient));
  const webhook = new BrevoWebhookService(new PostgresBrevoWebhookRepository(pool));
  const invitations = new InvitationService(pool, credentialCipher);
  const webhookToken = process.env.BREVO_WEBHOOK_BEARER_TOKEN;
  const invitationAdminToken = process.env.INVITATION_ADMIN_TOKEN;
  const app = buildServer({
    auth, sender, recipients, composition, accountContext, accountDatabase, brevoAccount,
    ...(bulkExecution ? { bulkExecution } : {}),
    ...(unsubscribe ? { unsubscribe } : {}),
    webhook, invitations,
    healthCheck: () => pool.query("SELECT 1"),
    ...(invitationAdminToken ? { invitationAdminToken } : {}),
    ...(publicAppUrl ? { publicAppUrl } : {}),
    ...(webhookToken ? { webhookToken } : {})
  });

  const port = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? "0.0.0.0";
  await app.listen({ port, host });

  const shutdown = async () => {
    await app.close();
    await Promise.all([pool.end(), appPool.end()]);
    process.exit(0);
  };
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error("Server startup failed.", error instanceof Error ? error.message : "Unknown error");
    process.exit(1);
  });
}
