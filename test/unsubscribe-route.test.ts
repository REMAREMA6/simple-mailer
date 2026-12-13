import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { buildServer } from "../src/server.js";
import type { UnsubscribeService } from "../src/unsubscribe-service.js";

const auth = {
  login: async () => { throw new Error("Not used."); },
  authenticate: async () => null,
  logout: async () => {}
};

test("unsubscribe GET is a read-only confirmation page and never applies suppression", async () => {
  let reads = 0;
  let confirmations = 0;
  const unsubscribe = {
    async getConfirmation(token: string) {
      reads += 1;
      assert.equal(token, "A".repeat(43));
      return "valid" as const;
    },
    async confirm() {
      confirmations += 1;
      return { status: "unsubscribed" as const };
    }
  } as unknown as Pick<UnsubscribeService, "getConfirmation" | "confirm">;
  const app = buildServer({ auth, unsubscribe, publicDir: path.resolve(process.cwd(), "public") });
  try {
    await app.ready();
    const response = await app.inject({ method: "GET", url: `/unsubscribe/${"A".repeat(43)}` });
    assert.equal(response.statusCode, 200);
    assert.equal(response.headers["cache-control"], "no-store");
    assert.equal(response.headers["referrer-policy"], "no-referrer");
    assert.equal(response.headers["x-robots-tag"], "noindex, nofollow");
    assert.equal(response.headers["x-content-type-options"], "nosniff");
    assert.match(response.headers["content-security-policy"] ?? "", /default-src 'none'/);
    assert.match(response.body, /Confirm unsubscribe/);
    assert.match(response.body, /method="post"/);
    assert.equal(reads, 1);
    assert.equal(confirmations, 0);
  } finally {
    await app.close();
  }
});

test("unsubscribe confirmation POST applies the explicit confirmation", async () => {
  let confirmations = 0;
  const unsubscribe = {
    async getConfirmation() { return "valid" as const; },
    async confirm(token: string) {
      confirmations += 1;
      assert.equal(token, "B".repeat(43));
      return { status: "unsubscribed" as const };
    }
  } as unknown as Pick<UnsubscribeService, "getConfirmation" | "confirm">;
  const app = buildServer({ auth, unsubscribe, publicDir: path.resolve(process.cwd(), "public") });
  try {
    await app.ready();
    const response = await app.inject({ method: "POST", url: `/unsubscribe/${"B".repeat(43)}/confirm` });
    assert.equal(response.statusCode, 200);
    assert.equal(response.headers["cache-control"], "no-store");
    assert.equal(response.headers["referrer-policy"], "no-referrer");
    assert.equal(response.headers["x-robots-tag"], "noindex, nofollow");
    assert.match(response.body, /You are unsubscribed/);
    assert.equal(confirmations, 1);
  } finally {
    await app.close();
  }
});

test("unsubscribe routes fail closed when the repository is not configured", async () => {
  const app = buildServer({ auth, publicDir: path.resolve(process.cwd(), "public") });
  try {
    await app.ready();
    const response = await app.inject({ method: "GET", url: `/unsubscribe/${"C".repeat(43)}` });
    assert.equal(response.statusCode, 503);
  } finally {
    await app.close();
  }
});
