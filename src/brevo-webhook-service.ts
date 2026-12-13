import { createHash } from "node:crypto";
import {
  PostgresBrevoWebhookRepository,
  type BrevoDeliveryEventType,
  type BrevoDeliveryEventResult
} from "./brevo-webhook-repository.js";
import { isValidRecipientEmail, normalizeRecipientAddress } from "./recipients.js";

export class BrevoWebhookPayloadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BrevoWebhookPayloadError";
  }
}

export interface BrevoTransactionalEventPayload {
  event?: unknown;
  email?: unknown;
  id?: unknown;
  "message-id"?: unknown;
  ts_event?: unknown;
  "X-Mailin-custom"?: unknown;
}

const EVENT_TYPES: Readonly<Record<string, BrevoDeliveryEventType>> = {
  delivered: "delivered",
  hard_bounce: "hard_bounce",
  soft_bounce: "soft_bounce"
};

const ATTEMPT_HEADER = /^simple-mailer-attempt:([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export class BrevoWebhookService {
  constructor(private readonly repository: PostgresBrevoWebhookRepository) {}

  async handle(payload: unknown): Promise<BrevoDeliveryEventResult | { status: "ignored" }> {
    if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
      throw new BrevoWebhookPayloadError("Webhook body must be a JSON object.");
    }
    const event = payload as BrevoTransactionalEventPayload;
    if (typeof event.event !== "string" || event.event.length > 64) {
      throw new BrevoWebhookPayloadError("A valid Brevo event name is required.");
    }
    const eventType = EVENT_TYPES[event.event];
    if (!eventType) return { status: "ignored" };

    if (typeof event.email !== "string") throw new BrevoWebhookPayloadError("A valid recipient email is required.");
    const emailNormalized = normalizeRecipientAddress(event.email);
    if (!isValidRecipientEmail(emailNormalized)) throw new BrevoWebhookPayloadError("A valid recipient email is required.");

    if (typeof event["message-id"] !== "string"
      || !event["message-id"].trim()
      || event["message-id"].length > 512) {
      throw new BrevoWebhookPayloadError("A valid provider message ID is required.");
    }
    if (typeof event.ts_event !== "number"
      || !Number.isSafeInteger(event.ts_event)
      || event.ts_event < 1) {
      throw new BrevoWebhookPayloadError("A valid UTC event timestamp is required.");
    }

    const providerMessageId = event["message-id"].trim();
    const providerEventAt = new Date(event.ts_event * 1000);
    if (!Number.isFinite(providerEventAt.getTime())) {
      throw new BrevoWebhookPayloadError("The provider event timestamp is out of range.");
    }
    const customHeader = typeof event["X-Mailin-custom"] === "string" ? event["X-Mailin-custom"] : "";
    const attemptMatch = customHeader.match(ATTEMPT_HEADER);
    const attemptId = attemptMatch?.[1] ?? null;
    const providerWebhookId = typeof event.id === "string" || typeof event.id === "number"
      ? String(event.id).slice(0, 128)
      : null;
    const canonical = JSON.stringify([event.event, emailNormalized, providerMessageId, event.ts_event]);
    const payloadDigest = sha256(JSON.stringify(payload));
    const eventFingerprint = sha256(canonical);

    return this.repository.applyEvent({
      eventFingerprint,
      eventType,
      providerWebhookId,
      providerMessageId,
      emailNormalized,
      providerEventAt,
      payloadDigest,
      attemptId
    });
  }
}
