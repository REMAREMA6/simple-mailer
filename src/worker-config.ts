/** Sending is on by default. Set BREVO_SENDING_DISABLED=true to pause all sending. */
export function isWorkerSendingEnabled(environment: Record<string, string | undefined>): boolean {
  return environment.BREVO_SENDING_DISABLED !== "true";
}
