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
const path = "software-rules/facet-stage-coverage.json";
const doc = JSON.parse(fs.readFileSync(path, "utf8"));
if (doc.format !== "simple-mailer-facet-stage-coverage/1.0.0") throw new Error("Unexpected coverage format");
if (!Array.isArray(doc.facets) || doc.facets.length !== 15) throw new Error("Expected exactly 15 facet records");
const ids = doc.facets.map(x => x.facetId);
if (new Set(ids).size !== 15) throw new Error("Duplicate facet IDs");
for (const id of expected) if (!ids.includes(id)) throw new Error("Missing facet: " + id);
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
  }
}
console.log("PASS: all 15 Software Rules facets have explicit runtime, source and inference dispositions with rationales and references.");
console.log("Open-stage counts:", Object.fromEntries(["runtime", "source", "inference"].map(stage => [stage, doc.facets.filter(f => ["not-captured", "source-notes-only", "no-inference-recorded", "gap-retained", "unresolved"].includes(f.stages[stage].status)).length])));
