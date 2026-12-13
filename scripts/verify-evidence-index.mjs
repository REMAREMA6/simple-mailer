import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const evidence = readFileSync(".developer/evidence-index.md", "utf8");
const handoff = readFileSync(".developer/handoff.md", "utf8");
const outcomes = Array.from({ length: 13 }, (_, index) => `O-${String(index + 1).padStart(3, "0")}`);

for (const outcome of outcomes) {
  assert.ok(evidence.includes(outcome), `Evidence index is missing ${outcome}.`);
}

const runtimeLinks = [...evidence.matchAll(/https:\/\/github\.com\/REMAREMA6\/simple-mailer\/actions\/runs\/\d+/g)];
assert.ok(runtimeLinks.length >= 10, "Evidence index must retain runtime workflow references for the completed outcomes.");
assert.ok(evidence.includes("Runtime observation"), "Authority classes must distinguish runtime observations.");
assert.ok(evidence.includes("Source-derived rule"), "Authority classes must distinguish source-derived rules.");
assert.ok(evidence.includes("Declared contract"), "Authority classes must distinguish declared contracts.");
assert.ok(evidence.includes("No legal-compliance certification is claimed"), "Do not claim unsupported legal compliance.");
assert.ok(evidence.includes("not claimed to be exactly-once"), "Do not claim exactly-once provider delivery.");
assert.ok(evidence.includes("Owner/client decisions still required"), "Outstanding owner decisions must remain explicit.");
assert.ok(handoff.includes("O-012"), "Handoff must include the current release gate state.");

console.log(`Evidence provenance verified: ${outcomes.length} outcomes, ${runtimeLinks.length} retained workflow references, explicit authority boundaries and owner decisions.`);
