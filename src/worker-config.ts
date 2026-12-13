import { parseTestRecipientAllowlist } from "./brevo-submission.js";

export function isWorkerSendingEnabled(environment: Record<string, string | undefined>): boolean {
  if (environment.BREVO_TEST_SENDS_ENABLED !== "true") return false;
  return parseTestRecipientAllowlist(environment.BREVO_TEST_RECIPIENT_ALLOWLIST).size > 0;
}
