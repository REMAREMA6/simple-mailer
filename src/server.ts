import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";
import cookie from "@fastify/cookie";
import fastifyStatic from "@fastify/static";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AuthError, AuthService, SESSION_COOKIE, sessionCookieOptions, safeEqual } from "./auth.js";
import { PostgresAuthRepository } from "./auth-repository.js";
import { SenderError, SenderService } from "./sender.js";
import { PostgresSenderRepository } from "./sender-repository.js";
import { RecipientError, RecipientService } from "./recipient-service.js";
import { PostgresRecipientRepository } from "./recipient-repository.js";
import { Pool } from "pg";

declare module "fastify" {
  interface FastifyRequest {
    authSession?: { id: string; account_id: string; email: string };
  }
}

const here = path.dirname(fileURLToPath(import.meta.url));

export function buildServer(options: {
  auth: Pick<AuthService, "login" | "authenticate" | "logout">;
  sender?: Pick<SenderService, "getConfig" | "updateConfig" | "refreshVerification">;
  recipients?: Pick<RecipientService,
    "listContacts" | "getContact" | "createContact" | "updateContact" | "deleteContact"
    | "listGroups" | "getGroup" | "previewImport" | "importCsv" | "createGroup" | "createDerivedGroup"
  >;
  webhookToken?: string;
  production?: boolean;
  publicDir?: string;
}) {
  const isProduction = options.production ?? process.env.NODE_ENV === "production";
  const app = Fastify({ logger: false, trustProxy: false });

  app.register(cookie);
  app.register(fastifyStatic, {
    root: options.publicDir ?? path.resolve(process.cwd(), "public"),
    prefix: "/static/"
  });

  app.addHook("preHandler", async (request: FastifyRequest, reply: FastifyReply) => {
    const pathname = request.url.split("?")[0] ?? request.url;

    if ((pathname === "/health" && request.method === "GET")
      || (pathname === "/login" && request.method === "GET")
      || (pathname === "/auth/login" && request.method === "POST")) return;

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
      return reply.code(401).send({ error: "Authentication required." });
    }
    request.authSession = session;
  });

  app.get("/health", async () => ({ status: "ok" }));

  app.get("/login", async (_request, reply) => reply.sendFile("login.html"));
  app.get("/settings/sender", async (_request, reply) => reply.sendFile("sender.html"));
  app.get("/settings/recipients", async (_request, reply) => reply.sendFile("recipients.html"));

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


  app.post("/auth/logout", async (request, reply) => {
    await options.auth.logout(request.cookies[SESSION_COOKIE]);
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    return reply.code(204).send();
  });

  app.get("/unsubscribe/:token", async (_request, reply) => {
    reply.type("text/html; charset=utf-8");
    return reply.send("<main><h1>Unsubscribe confirmation</h1><p>Unsubscribe processing is implemented in the unsubscribe outcome.</p></main>");
  });

  app.post("/webhooks/brevo", async () => ({ accepted: true }));

  app.get("/", async (request, reply) => {
    reply.type("text/html; charset=utf-8");
    return reply.send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Simple Mailer</title><body><main><h1>Simple Mailer</h1><p>Signed in as ${escapeHtml(request.authSession?.email ?? "")}</p><p><a href="/settings/sender">Sender settings</a> · <a href="/settings/recipients">Contacts & groups</a></p><button id="logout">Sign out</button></main><script>document.getElementById("logout").addEventListener("click",async()=>{await fetch("/auth/logout",{method:"POST"});location.href="/login";});</script></body></html>`);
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
  const pepper = process.env.RATE_LIMIT_PEPPER;
  if (!databaseUrl) throw new Error("DATABASE_URL is required.");
  if (!pepper || pepper.length < 32) throw new Error("RATE_LIMIT_PEPPER must contain at least 32 characters.");

  const pool = new Pool({ connectionString: databaseUrl, max: 10, ssl: { rejectUnauthorized: true } });
  const auth = new AuthService(new PostgresAuthRepository(pool), pepper);
  const sender = new SenderService(new PostgresSenderRepository(pool), process.env.BREVO_API_KEY);
  const recipients = new RecipientService(new PostgresRecipientRepository(pool));
  const webhookToken = process.env.BREVO_WEBHOOK_BEARER_TOKEN;
  const app = buildServer({ auth, sender, recipients, ...(webhookToken ? { webhookToken } : {}) });

  const port = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? "0.0.0.0";
  await app.listen({ port, host });

  const shutdown = async () => {
    await app.close();
    await pool.end();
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
