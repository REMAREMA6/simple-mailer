import re,sys
def sub(f,a,b,n=1):
    s=open(f).read(); c=s.count(a); assert c==n,(f,a,c); open(f,'w').write(s.replace(a,b))
R='src/brevo-webhook-repository.ts'
sub(R,'"SELECT id, recipient_email, provider_message_id, status, provider_event_at FROM recipient_attempts WHERE provider_message_id','"SELECT id, account_id, recipient_email, provider_message_id, status, provider_event_at FROM recipient_attempts WHERE provider_message_id')
sub(R,'"UPDATE provider_webhook_events SET applied = true WHERE event_fingerprint = $1", [input.eventFingerprint]','"UPDATE provider_webhook_events SET applied = true WHERE account_id = $1 AND event_fingerprint = $2", [attempt.account_id, input.eventFingerprint]')

A='src/account-database.ts'
s=open(A).read()
s=s.replace('''/**
 * Executes every tenant query''','''const TENANT_TABLES = [
  "account_brevo_credentials", "sender_config", "contacts", "recipient_groups", "group_members",
  "email_templates", "drafts", "send_operations", "recipient_attempts", "send_quota_usage",
  "suppression_entries", "unsubscribe_tokens", "unsubscribe_events", "provider_webhook_events"
];

/**
 * Tenant queries carry no account filter of their own, so row-level security is
 * what keeps accounts apart. PostgreSQL skips it for superusers, BYPASSRLS
 * roles and table owners. Refuse to start when DATABASE_APP_URL is one of those.
 */
export async function assertRowLevelSecurityEnforced(appPool: Pool): Promise<void> {
  const result = await appPool.query<{ name: string }>(
    "SELECT name FROM unnest($1::text[]) AS tenant(name) WHERE NOT row_security_active(name)",
    [TENANT_TABLES]
  );
  if (result.rows.length) {
    throw new Error(
      `DATABASE_APP_URL does not enforce account isolation on: ${result.rows.map((row) => row.name).join(", ")}. ` +
      "Use a role that is not a superuser, table owner or BYPASSRLS role (see db/migrations/0013)."
    );
  }
}

/**
 * Executes every tenant query''')
open(A,'w').write(s)

S='src/server.ts'
sub(S,'import { AccountContext, AccountScopedDatabase } from "./account-database.js";','import { AccountContext, AccountScopedDatabase, assertRowLevelSecurityEnforced } from "./account-database.js";')
sub(S,'  const accountContext = new AccountContext();\n  const accountDatabase','  await assertRowLevelSecurityEnforced(appPool);\n  const accountContext = new AccountContext();\n  const accountDatabase')
W='src/worker.ts'
sub(W,'import { AccountContext, AccountScopedDatabase } from "./account-database.js";','import { AccountContext, AccountScopedDatabase, assertRowLevelSecurityEnforced } from "./account-database.js";')
sub(W,'  const accountContext = new AccountContext();\n','  await assertRowLevelSecurityEnforced(appPool);\n  const accountContext = new AccountContext();\n')

T='test/invitation-service-database.test.ts'
s=open(T).read()
s=s.replace('"integration-password-14")','"integration-password-14", "Integration Client")')
s=s.replace('''    invitationAdminToken: adminToken,
    publicAppUrl''','''    invitationAdminToken: adminToken,
    // Stand-in for Brevo: reports the invited address as the account email.
    brevoAccount: {
      getAccount: async () => ({ connected: false }),
      verifyApiKey: async () => ({
        connected: true,
        account: { email, firstName: null, lastName: null, companyName: null, planType: null, credits: null }
      })
    },
    publicAppUrl''')
a='payload: { token, email: "wrong-" + email, password: "integration-password-14" }'
assert a in s
s=s.replace(a,'payload: { token, email: "wrong-" + email, password: "integration-password-14", displayName: "Integration Client" }')
# The stubbed Brevo email is the invited one, so a different address is rejected by the Brevo match first.
s=s.replace('assert.match(mismatch.body, /email address this link was issued to/);','assert.match(mismatch.body, /Brevo account email must match/);')
a='payload: { token, email: email.toUpperCase(), password: "integration-password-14" }'
assert a in s
s=s.replace(a,'payload: { token, email: email.toUpperCase(), password: "integration-password-14", displayName: "Integration Client" }')
a='payload: { token, email, password: "integration-password-14" }'
assert a in s
s=s.replace(a,'payload: { token, email, password: "integration-password-14", displayName: "Integration Client" }')
a='assert.equal(secondInvitation.statusCode, 409, "single-account protection must remain enforced");'
assert a in s
s=s.replace(a,'''assert.equal(secondInvitation.statusCode, 201, "a second client can be invited");
    invitationIds.push((JSON.parse(secondInvitation.body) as { id: string }).id);''')
open(T,'w').write(s)
sub('package.json','    "test:ui": "node scripts/ui-smoke.mjs",','    "test:db": "scripts/db-tests.sh",\n    "test:ui": "node scripts/ui-smoke.mjs",')
