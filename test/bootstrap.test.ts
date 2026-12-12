import test from "node:test";
import assert from "node:assert/strict";
import { provisionSingleAccount, type BootstrapClient } from "../scripts/bootstrap-account.js";

class FakeBootstrapClient implements BootstrapClient {
  account: { email: string; passwordHash: string } | null = null;
  auditEvents = 0;
  rolledBack = false;

  async query(sql: string, values: any[] = []) {
    if (sql === "SELECT count(*)::int AS count FROM app_account") {
      return { rows: [{ count: this.account ? 1 : 0 }] };
    }
    if (sql.startsWith("INSERT INTO app_account")) {
      this.account = { email: String(values[0]), passwordHash: String(values[1]) };
      return { rows: [] };
    }
    if (sql.startsWith("INSERT INTO audit_events")) {
      this.auditEvents += 1;
      return { rows: [] };
    }
    if (sql === "ROLLBACK") {
      this.rolledBack = true;
      return { rows: [] };
    }
    return { rows: [] };
  }
}

test("bootstrap creates one normalized account with an adaptive password hash", async () => {
  const client = new FakeBootstrapClient();
  await provisionSingleAccount(client, " OWNER@EXAMPLE.TEST ", "a sufficiently long password");
  assert.equal(client.account?.email, "owner@example.test");
  assert.match(client.account?.passwordHash ?? "", /^\$argon2id\$/);
  assert.notEqual(client.account?.passwordHash, "a sufficiently long password");
  assert.equal(client.auditEvents, 1);
});

test("bootstrap cannot run a second time or create another account", async () => {
  const client = new FakeBootstrapClient();
  await provisionSingleAccount(client, "owner@example.test", "a sufficiently long password");
  await assert.rejects(
    provisionSingleAccount(client, "second@example.test", "another sufficiently long password"),
    /Bootstrap is disabled/
  );
  assert.equal(client.account?.email, "owner@example.test");
  assert.equal(client.auditEvents, 1);
  assert.equal(client.rolledBack, true);
});

test("bootstrap rejects weak initial passwords", async () => {
  const client = new FakeBootstrapClient();
  await assert.rejects(
    provisionSingleAccount(client, "owner@example.test", "short"),
    /at least 14 characters/
  );
  assert.equal(client.account, null);
});
