export function isWorkerSendingEnabled(environment: Record<string, string | undefined>): boolean {
  return environment.BREVO_TEST_SENDS_ENABLED === "true";
}
