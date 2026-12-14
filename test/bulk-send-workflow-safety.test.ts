import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

test("public bulk-send workflow does not publish default recipients or echo dispatch inputs as step env", () => {
  const workflow = readFileSync(path.join(process.cwd(), ".github/workflows/bulk-send.yml"), "utf8");
  assert.doesNotMatch(workflow, /default:\\s*[^\\n]*@/i);
  for (const name of ["RECIPIENTS", "SUBJECT", "MESSAGE", "SENDER_EMAIL", "SENDER_NAME", "REPLY_TO", "DRY_RUN"]) {
    assert.doesNotMatch(workflow, new RegExp("^\\s+" + name + ":", "m"));
  }
  assert.match(workflow, /GITHUB_EVENT_PATH|runner event file/i);
});

test("bulk-send script reads private dispatch inputs from the event file and never logs their raw values", () => {
  const directory = mkdtempSync(path.join(tmpdir(), "simple-mailer-bulk-send-"));
  const eventPath = path.join(directory, "event.json");
  const privateValues = [
    "private-recipient@example.invalid",
    "Private subject",
    "Private message body",
    "legacy-recipient@example.invalid",
    "legacy subject",
    "legacy message"
  ];
  writeFileSync(eventPath, JSON.stringify({
    inputs: {
      recipients: privateValues[0],
      subject: privateValues[1],
      message: privateValues[2],
      dry_run: true
    }
  }));
  try {
    const result = spawnSync(process.execPath, [path.join(process.cwd(), "scripts/bulk-send.mjs")], {
      cwd: process.cwd(),
      encoding: "utf8",
      env: {
        ...process.env,
        GITHUB_EVENT_PATH: eventPath,
        RECIPIENTS: privateValues[3],
        SUBJECT: privateValues[4],
        MESSAGE: privateValues[5],
        DRY_RUN: "false"
      }
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /1 valid recipient/);
    assert.match(result.stdout, /Dry run: nothing sent/);
    const output = result.stdout + result.stderr;
    for (const value of privateValues) assert.equal(output.includes(value), false, "Sensitive dispatch input leaked to logs.");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
