import type { IncomingMessage, ServerResponse } from "node:http";
import { createApplication } from "../src/server.js";

let applicationPromise: ReturnType<typeof createApplication> | undefined;

export default async function handler(request: IncomingMessage, response: ServerResponse): Promise<void> {
  try {
    applicationPromise ??= createApplication();
    const application = await applicationPromise;
    await application.app.ready();
    application.app.routing(request, response);
  } catch (error) {
    applicationPromise = undefined;
    console.error("Vercel request initialization failed.", error instanceof Error ? error.message : "Unknown error");
    if (!response.headersSent) {
      response.statusCode = 500;
      response.setHeader("content-type", "application/json; charset=utf-8");
    }
    response.end(JSON.stringify({ error: "Simple Mailer is temporarily unavailable." }));
  }
}
