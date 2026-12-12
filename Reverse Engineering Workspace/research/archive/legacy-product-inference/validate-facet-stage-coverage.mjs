import fs from "node:fs";

const expected = [
  "interface", "behavior", "business-rules", "data", "persistence",
  "api", "messaging", "identity-authentication", "authorization-permissions",
  "security-controls", "background-processing", "errors-recovery",
  "integrations", "configuration", "performance-resource-behaviour"
];
const allowed = {
  runtime: new Set(["partial", "captured", "not-captured", "not-applicable", "not-needed", "unresolved"]),
  source: new Set(["captured", "source-notes-only", "not-captured", "not-applicable", "not-needed", "unresolved"]),
  inference: new Set(["inference-proposed", "gap-retained", "no-inference-recorded", "not-applicable", "not-needed", "unresolved"])
};
const root = "software-rules/";
const doc = JSON.parse(fs.readFileSync(root + "facet-stage-coverage.json", "utf8"));
if (doc.format !== "simple-mailer-facet-stage-coverage/1.0.0") throw new Error("Unexpected coverage format");
if (!Array.isArray(doc.facets) || doc.facets.length !== 15) throw new Error("Expected exactly 15 facet records");
const ids = doc.facets.map(x => x.facetId);
if (new Set(ids).size !== 15) throw new Error("Duplicate facet IDs");
for (const id of expected) if (!ids.includes(id)) throw new Error("Missing facet: " + id);

const captureFiles = [
  root + "captures/roundcube.capture.json",
  root + "captures/smart-mass-mailer.capture.json",
  root + "captures/jmap-webmail.capture.json"
];
const runtimeIndex = new Map();
const sourceIndex = new Map();
const inferredIndex = new Map();
const gapIndex = new Map();
const evidenceIndex = new Map();
function add(index, record, idField) {
  if (record?.[idField]) index.set(record[idField], record);
}
for (const file of captureFiles) {
  const capture = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const record of capture.observations ?? []) add(runtimeIndex, record, "observationId");
  for (const record of capture.runtimeRules ?? []) add(runtimeIndex, record, "ruleId");
  for (const record of capture.sourceRules ?? []) add(sourceIndex, record, "ruleId");
  for (const record of capture.evidence ?? []) add(evidenceIndex, record, "evidenceId");
}
const inferred = JSON.parse(fs.readFileSync(root + "inferred/rules.json", "utf8"));
for (const record of inferred.rules ?? []) add(inferredIndex, record, "id");
for (const record of inferred.unresolved?.items ?? []) add(gapIndex, record, "id");

const stageIndexes = { runtime: runtimeIndex, source: sourceIndex, inference: inferredIndex };
let anchoredReferences = 0;
for (const facet of doc.facets) {
  if (!facet.facetName || !facet.stages) throw new Error("Missing name/stages for " + facet.facetId);
  for (const stage of ["runtime", "source", "inference"]) {
    const record = facet.stages[stage];
    if (!record || !allowed[stage].has(record.status)) throw new Error("Invalid/missing " + stage + " status for " + facet.facetId);
    if (typeof record.rationale !== "string" || record.rationale.trim().length < 25) throw new Error("Missing substantive " + stage + " rationale for " + facet.facetId);
    if (!Array.isArray(record.references)) throw new Error("Missing references array for " + facet.facetId + "/" + stage);
    if (["captured", "partial", "source-notes-only", "inference-proposed", "gap-retained"].includes(record.status) && record.references.length === 0) {
      throw new Error("Evidence/gap status requires a reference for " + facet.facetId + "/" + stage);
    }
    if (["not-captured", "no-inference-recorded"].includes(record.status) && !/not|no |remain|need|lack|unresolved|not yet/i.test(record.rationale)) {
      throw new Error("Open status must explain the missing work for " + facet.facetId + "/" + stage);
    }
    let matchingStageRecord = false;
    for (const ref of record.references) {
      const match = ref.match(/#([A-Z][A-Z0-9-]+)$/);
      if (!match) continue;
      anchoredReferences++;
      const id = match[1];
      const index = stage === "inference" ? (id.startsWith("GAP-") ? gapIndex : inferredIndex) : (stage === "source" && record.status === "not-needed" ? evidenceIndex : stageIndexes[stage]);
      const found = index.get(id);
      if (!found) throw new Error("Broken or wrong-stage reference " + ref + " for " + facet.facetId + "/" + stage);
      if (found.facet && found.facet !== facet.facetId) {
        throw new Error("Facet mismatch for " + ref + ": expected " + facet.facetId + ", got " + found.facet);
      }
      matchingStageRecord = true;
    }
    if (stage === "runtime" && ["partial", "captured"].includes(record.status) && !matchingStageRecord) {
      throw new Error("Runtime disposition must cite at least one facet-specific observation/rule ID: " + facet.facetId);
    }
    if (stage === "source" && record.status === "captured" && !matchingStageRecord) {
      throw new Error("Captured source disposition must cite a formal sourceRule ID: " + facet.facetId);
    }
    if (stage === "inference" && record.status === "inference-proposed" && !matchingStageRecord) {
      throw new Error("Inference proposal must cite a formal inferred-rule ID: " + facet.facetId);
    }
    if (stage === "inference" && record.status === "gap-retained") {
      const hasGap = record.references.some(ref => {
        const match = ref.match(/#([A-Z][A-Z0-9-]+)$/);
        return match && gapIndex.has(match[1]) && gapIndex.get(match[1]).facet === facet.facetId;
      });
      if (!hasGap) throw new Error("Retained inference gap must cite a matching unresolved-register ID: " + facet.facetId);
    }
  }
}
console.log("PASS: all 15 facets have three explicit stage dispositions, substantive rationales, and valid stage-specific references.");
console.log("PASS: runtime partial/captured stages cite facet-specific runtime observations/rules; captured source stages cite formal sourceRules; inference proposals/gaps cite the matching inferred record class.");
console.log("Anchored record references checked:", anchoredReferences);
console.log("Open-stage counts:", Object.fromEntries(["runtime", "source", "inference"].map(stage => [stage, doc.facets.filter(f => ["not-captured", "source-notes-only", "no-inference-recorded", "gap-retained", "unresolved"].includes(f.stages[stage].status)).length])));
