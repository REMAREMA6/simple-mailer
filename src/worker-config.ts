export function isWorkerSendingEnabled(environment: Record<string, string | undefined>): boolean {
  return environment.GMAIL_SENDING_ENABLED === "true";
}
