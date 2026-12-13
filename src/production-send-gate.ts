export interface ProductionSendGateStatus {
  mode: "test-only" | "live-ready" | "live-enabled";
  liveSendingEnabled: boolean;
  canEnableLiveSending: boolean;
  testSendingConfigured: boolean;
  blockers: string[];
}

type GateEnvironment = Record<string, string | undefined>;

const REQUIRED_CHECKS: Array<{ key: string; label: string }> = [
  { key: "RENDER_ALWAYS_ON_VERIFIED", label: "A paid always-on sending host has not been verified." },
  { key: "LIVE_SEND_ROUTE_IMPLEMENTED", label: "A production-recipient send route has not been implemented and separately reviewed." },
  { key: "BREVO_ACCOUNT_ELIGIBILITY_VERIFIED", label: "Brevo account eligibility and transactional plan limits have not been verified." },
  { key: "BREVO_SENDER_AUTHENTICATION_VERIFIED", label: "A verified sender and authenticated sending domain have not been confirmed." },
  { key: "BREVO_POLICY_REVIEWED", label: "The applicable Brevo policy and recipient-permission review is pending." },
  { key: "O006_PROVIDER_SEND_ACCEPTED", label: "Provider submission acceptance has not been attested." },
  { key: "O007_RECOVERY_ACCEPTED", label: "Durable execution and recovery acceptance has not been attested." },
  { key: "O008_SUPPRESSION_ACCEPTED", label: "Unsubscribe and suppression acceptance has not been attested." },
  { key: "O009_EVENTS_ACCEPTED", label: "Provider event callback acceptance has not been attested." },
  { key: "O010_HISTORY_ACCEPTED", label: "Operational history acceptance has not been attested." },
  { key: "BREVO_WEBHOOKS_VERIFIED", label: "A live authenticated Brevo webhook has not been registered and verified." },
  { key: "BREVO_UNSUBSCRIBE_VERIFIED", label: "Live unsubscribe callback behaviour has not been verified." }
];

export function evaluateProductionSendGate(environment: GateEnvironment): ProductionSendGateStatus {
  const blockers = REQUIRED_CHECKS
    .filter((check) => environment[check.key] !== "true")
    .map((check) => check.label);
  const canEnableLiveSending = blockers.length === 0;
  const liveSendingEnabled = canEnableLiveSending && environment.BREVO_LIVE_SENDS_ENABLED === "true";
  if (canEnableLiveSending && !liveSendingEnabled) {
    blockers.push("Live sending remains disabled until the owner explicitly enables it.");
  }
  const testSendingConfigured = environment.BREVO_TEST_SENDS_ENABLED === "true"
    && Boolean(environment.BREVO_TEST_RECIPIENT_ALLOWLIST?.trim());
  return {
    mode: liveSendingEnabled ? "live-enabled" : canEnableLiveSending ? "live-ready" : "test-only",
    liveSendingEnabled,
    canEnableLiveSending,
    testSendingConfigured,
    blockers
  };
}

export class ProductionSendBlockedError extends Error {
  constructor(public readonly blockers: string[]) {
    super("Production sending is blocked until all release prerequisites are verified.");
    this.name = "ProductionSendBlockedError";
  }
}

export function assertProductionSendingAllowed(environment: GateEnvironment): void {
  const status = evaluateProductionSendGate(environment);
  if (!status.liveSendingEnabled) throw new ProductionSendBlockedError(status.blockers);
}
