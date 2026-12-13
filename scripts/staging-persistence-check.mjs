import assert from "node:assert/strict";
import { Pool } from "pg";

const databaseUrl = process.env.INVITATION_TEST_DATABASE_URL;
const baseUrl = process.env.BASE_URL?.replace(/\/$/, "");
const mode = process.argv[2];

if (!databaseUrl || !baseUrl || !["seed", "verify"].includes(mode)) {
  throw new Error("Set INVITATION_TEST_DATABASE_URL, BASE_URL, and mode seed|verify.");
}

const pool = new Pool({ connectionString: databaseUrl, max: 1 });
const markerEntityId = "render-redeploy-persistence-check";
const markerType = "staging_persistence_marker";

async function counts() {
  const result = await pool.query(`
    SELECT
      (SELECT count(*)::int FROM app_account) AS accounts,
      (SELECT count(*)::int FROM account_signup_invitations) AS invitations,
      (SELECT count(*)::int FROM audit_events) AS audit_events,
      (SELECT count(*)::int FROM contacts) AS contacts
  `);
  return Object.fromEntries(
    Object.entries(result.rows[0]).map(([key, value]) => [key, Number(value)])
  );
}

try {
  if (mode === "seed") {
    const baseline = await counts();
    assert.deepEqual(
      baseline,
      { accounts: 0, invitations: 0, audit_events: 0, contacts: 0 },
      "The isolated Neon branch must be clean before seeding the redeploy marker."
    );
    const inserted = await pool.query(
      `INSERT INTO audit_events(actor_type, event_type, entity_type, entity_id, details)
       VALUES ('system', $1, 'staging_test', $2, jsonb_build_object('marker', 'render-redeploy'))
       RETURNING id, occurred_at`,
      [markerType, markerEntityId]
    );
    assert.equal(inserted.rowCount, 1);
    console.log("PASS: created one disposable durable Neon marker for the staging redeploy check.");
    console.log(`Marker timestamp: ${inserted.rows[0].occurred_at.toISOString()}`);
  } else {
    const health = await fetch(`${baseUrl}/health`);
    assert.equal(health.status, 200, "Staging app must be healthy after redeploy.");
    const healthBody = await health.json();
    assert.equal(healthBody.status, "ok");

    const marker = await pool.query(
      "SELECT id, occurred_at, details FROM audit_events WHERE event_type = $1 AND entity_type = 'staging_test' AND entity_id = $2",
      [markerType, markerEntityId]
    );
    assert.equal(marker.rowCount, 1, "The exact durable marker must survive the staging redeploy.");
    assert.equal(marker.rows[0].details?.marker, "render-redeploy");

    const removed = await pool.query(
      "DELETE FROM audit_events WHERE id = $1 AND event_type = $2 AND entity_type = 'staging_test' AND entity_id = $3",
      [marker.rows[0].id, markerType, markerEntityId]
    );
    assert.equal(removed.rowCount, 1, "Only the disposable persistence marker may be removed.");

    const remainingMarker = await pool.query(
      "SELECT count(*)::int AS count FROM audit_events WHERE event_type = $1 AND entity_type = 'staging_test' AND entity_id = $2",
      [markerType, markerEntityId]
    );
    assert.equal(remainingMarker.rows[0]?.count, 0, "The exact disposable persistence marker must be removed.");
    console.log("PASS: marker survived Render redeploy; /health returned HTTP 200; only the disposable marker was cleaned.");
    console.log("Final whole-branch zero-count verification is performed after concurrent CI integration tests finish.");
  }
} finally {
  await pool.end();
}
