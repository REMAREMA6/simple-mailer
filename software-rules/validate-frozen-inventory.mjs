import assert from "node:assert/strict";
import fs from "node:fs";

const captureFiles = [
  ["Smart-Mass-Mailer", "software-rules/captures/smart-mass-mailer.capture.json"],
  ["Roundcube Webmail 1.7.7", "software-rules/captures/roundcube.capture.json"],
  ["JMAP Webmail 1.7.3", "software-rules/captures/jmap-webmail.capture.json"],
  ["Cypht", "software-rules/captures/cypht.capture.json"],
  ["Iris", "software-rules/captures/iris.capture.json"],
  ["SnappyMail", "software-rules/captures/snappymail.capture.json"]
];

const counts = {
  references: captureFiles.length,
  runtimeRules: 0,
  sourceRules: 0,
  scenarios: 0,
  executions: 0,
  completedExecutions: 0,
  partialExecutions: 0,
  observations: 0,
  evidence: 0,
  runtimeEvidence: 0,
  sourceEvidence: 0
};
const perReference = new Map();

for (const [name, file] of captureFiles) {
  const capture = JSON.parse(fs.readFileSync(file, "utf8"));
  const record = {
    runtimeRules: capture.runtimeRules?.length ?? 0,
    sourceRules: capture.sourceRules?.length ?? 0,
    scenarios: capture.scenarios?.length ?? 0,
    executions: capture.executions?.length ?? 0,
    observations: capture.observations?.length ?? 0,
    evidence: capture.evidence?.length ?? 0
  };
  for (const key of Object.keys(record)) counts[key] += record[key];
  for (const execution of capture.executions ?? []) {
    if (execution.status === "completed") counts.completedExecutions += 1;
    else if (execution.status === "partial") counts.partialExecutions += 1;
    else throw new Error(`Unexpected execution status in ${file}: ${execution.status}`);
  }
  for (const item of capture.evidence ?? []) {
    if (item.evidenceClass === "runtime") counts.runtimeEvidence += 1;
    else if (item.evidenceClass === "source-artifact") counts.sourceEvidence += 1;
    else throw new Error(`Unexpected evidence class in ${file}: ${item.evidenceClass}`);
  }
  perReference.set(name, record);
}

const expected = {
  references: 6, runtimeRules: 65, sourceRules: 51, scenarios: 28,
  executions: 33, completedExecutions: 31, partialExecutions: 2,
  observations: 107, evidence: 57, runtimeEvidence: 37, sourceEvidence: 20
};
assert.deepEqual(counts, expected, "Frozen capture totals changed; review and explicitly reconcile the inventory.");

const index = JSON.parse(fs.readFileSync("software-rules/reference-rules-index.json", "utf8"));
assert.equal(index.references.length, counts.references);
assert.equal(index.facets.length, 15);
assert.equal(index.summary.runtimeRuleCount, counts.runtimeRules);
assert.equal(index.summary.sourceRuleCount, counts.sourceRules);
assert.equal(index.summary.totalRuleCount, counts.runtimeRules + counts.sourceRules);

const read = (file) => fs.readFileSync(file, "utf8");
const frozen = read("software-rules/FROZEN-EVIDENCE-INVENTORY.md");
const evidence = read("software-rules/EVIDENCE-REGISTER.md");
const readme = read("software-rules/README.md");
const coverage = read("software-rules/REFERENCE-CAPTURE-COVERAGE.md");
const byFacet = read("software-rules/REFERENCE-RULES-BY-FACET.md");

for (const fragment of [
  "| Reference applications | 6 |",
  "| Runtime rules | 65 |",
  "| Source-derived rules | 51 |",
  "| Scenarios | 28 |",
  "| Executions | 33 |",
  "| Observations | 107 |",
  "| Supporting evidence records | 57 |",
  "| [Cypht](software-rules/captures/cypht.capture.json) | 6 | 12 | 2 | 1/1 | 9 | 10 |",
  "| [Iris](software-rules/captures/iris.capture.json) | 11 | 12 | 4 | 4/0 | 8 | 9 |"
]) assert.ok(frozen.includes(fragment), `Frozen inventory missing: ${fragment}`);

for (const fragment of [
  "- **65 runtime rules**",
  "- **51 source-derived rules**",
  "| Cypht | 12 |",
  "| Iris | 12 |"
]) assert.ok(evidence.includes(fragment), `Evidence register missing: ${fragment}`);
assert.ok(!evidence.includes("| Cypht | 9 |"), "Stale Cypht source count remains in the evidence register.");
assert.ok(!evidence.includes("| Iris | 11 |"), "Stale Iris source count remains in the evidence register.");

for (const [name, file] of captureFiles) {
  const record = perReference.get(name);
  const label = name === "Roundcube Webmail 1.7.7" ? "Roundcube Webmail"
    : name === "JMAP Webmail 1.7.3" ? "JMAP Webmail template components" : name;
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const row = new RegExp(`\\| \\[?${escaped}\\]?[^\\n]*\\| ${record.runtimeRules} runtime rules, ${record.sourceRules} source rules`);
  assert.match(readme, row, `README count mismatch for ${name}`);
}

assert.ok(coverage.includes("Eleven runtime rules and twelve source rules in `captures/iris.capture.json`"));
assert.ok(byFacet.includes("65 runtime rules + 51 source-derived rules = 116 reference rules"));
assert.equal(counts.runtimeRules + counts.sourceRules, 116);

console.log(
  `Frozen evidence inventory verified: ${counts.references} references; ${counts.runtimeRules} runtime + ${counts.sourceRules} source rules; ${counts.scenarios} scenarios; ${counts.executions} executions (${counts.completedExecutions} completed, ${counts.partialExecutions} partial); ${counts.observations} observations; ${counts.evidence} evidence records (${counts.runtimeEvidence} runtime, ${counts.sourceEvidence} source-artifact).`
);
