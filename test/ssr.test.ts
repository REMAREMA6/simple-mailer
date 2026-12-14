import test from "node:test";
import assert from "node:assert/strict";
import { buildServer } from "../src/server.js";

const auth = {
  async login() { throw new Error("Not used."); },
  async authenticate() {
    return { id: "session-ssr", account_id: "account-ssr", email: "ssr-owner@example.test" };
  },
  async logout() {}
};

test("authenticated application pages return personalized, meaningful HTML before browser JavaScript runs", async () => {
  const app = buildServer({
    auth: auth as never,
    sender: {
      async getConfig() {
        return {
          id: 1,
          display_name: "SSR Sender",
          sender_email: "sender@example.test",
          reply_to_email: "reply@example.test",
          sending_domain: "example.test",
          domain_verified: true,
          sender_verified: true,
          brevo_sender_id: 10,
          verification_checked_at: new Date("2026-12-14T07:00:00.000Z"),
          verification_status: "verified",
          verification_error: null,
          updated_at: new Date("2026-12-14T07:00:00.000Z")
        };
      }
    } as never,
    recipients: {
      async listContacts() {
        return [{
          id: "contact-ssr",
          email: "contact@example.test",
          display_name: "SSR Contact",
          notes: "Rendered on the server",
          created_at: new Date("2026-12-14T07:00:00.000Z"),
          updated_at: new Date("2026-12-14T07:00:00.000Z"),
          suppressed: false,
          suppression_reason: null
        }];
      },
      async listGroups() {
        return [{
          id: "group-ssr",
          name: "SSR Group",
          description: null,
          source_kind: "manual",
          created_at: new Date("2026-12-14T07:00:00.000Z"),
          updated_at: new Date("2026-12-14T07:00:00.000Z"),
          member_count: 1
        }];
      }
    } as never,
    composition: {
      async getContext() {
        return {
          sender: {
            display_name: "SSR Sender",
            sender_email: "sender@example.test",
            reply_to_email: "reply@example.test",
            domain_verified: true,
            sender_verified: true,
            verification_status: "verified"
          },
          groups: [{ id: "group-ssr", name: "SSR Group" }]
        };
      },
      async listDrafts() {
        return [{
          id: "draft-ssr",
          composition_mode: "individual",
          subject: "SSR draft subject",
          body_text: "Draft body",
          recipient_email: "contact@example.test",
          recipient_group_ids: [],
          reply_to_email: "reply@example.test",
          include_unsubscribe_link: false,
          created_at: new Date("2026-12-14T07:00:00.000Z"),
          updated_at: new Date("2026-12-14T07:00:00.000Z")
        }];
      },
      async listTemplates() {
        return [{
          id: "template-ssr",
          name: "SSR Template",
          subject: "Template subject",
          body_text: "Template body",
          created_at: new Date("2026-12-14T07:00:00.000Z"),
          updated_at: new Date("2026-12-14T07:00:00.000Z")
        }];
      }
    } as never,
    bulkExecution: {
      async list() {
        return [{
          id: "operation-ssr",
          status: "completed",
          subject_snapshot: "SSR history subject",
          recipient_total: 3,
          created_at: new Date("2026-12-14T07:00:00.000Z"),
          started_at: null,
          completed_at: null,
          cancelled_at: null,
          attempts: []
        }];
      }
    } as never
  });

  try {
    const cases = [
      ["/settings/gmail", ["Gmail sending settings", "Gmail App Password", "Reply-To email"]],
      ["/onboarding", ["Set up your sending profile", "Gmail App Password", "Reply-To email"]],
      ["/settings/recipients", ["contact@example.test", "SSR Contact", "SSR Group"]],
      ["/compose", ["SSR Sender", "SSR Group", "SSR draft subject", "SSR Template"]],
      ["/history", ["SSR history subject", "completed", "3"]]
    ] as const;

    for (const [url, expected] of cases) {
      const response = await app.inject({ method: "GET", url });
      assert.equal(response.statusCode, 200, url);
      assert.match(response.headers["content-type"] ?? "", /text\/html/i);
      assert.match(response.headers["cache-control"] ?? "", /no-store/i);
      for (const text of expected) assert.ok(response.body.includes(text), `${url} should SSR ${text}`);
      const initialDocument = response.body.split("<script")[0] ?? response.body;
      assert.doesNotMatch(initialDocument, /Loading (?:sender settings|contacts|groups|drafts|templates|operation history)…/i);
    }
  } finally {
    await app.close();
  }
});

test("server-rendered personalized pages are not served to unauthenticated visitors", async () => {
  const app = buildServer({
    auth: {
      async login() { throw new Error("Not used."); },
      async authenticate() { return null; },
      async logout() {}
    }
  });
  try {
    for (const url of ["/settings/sender", "/settings/recipients", "/compose", "/history"]) {
      const response = await app.inject({ method: "GET", url });
      assert.equal(response.statusCode, 302, url);
      assert.equal(response.headers.location, "/login");
      assert.doesNotMatch(response.body, /sender@example\.test|SSR Contact|SSR history subject/);
    }
  } finally {
    await app.close();
  }
});
