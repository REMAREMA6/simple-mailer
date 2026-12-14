import test from "node:test";
import assert from "node:assert/strict";
import { BrevoCredentialCipher } from "../src/brevo-credential-crypto.js";

test("Brevo API keys are encrypted with authenticated encryption and can be recovered", () => {
  const cipher = new BrevoCredentialCipher("test-encryption-key-that-is-long-enough-for-aes-256");
  const apiKey = "xkeysib-test-only-not-a-real-brevo-key";
  const encrypted = cipher.encrypt(apiKey);
  assert.notEqual(encrypted.encryptedApiKey, apiKey);
  assert.equal(Buffer.from(encrypted.iv, "base64").length, 12);
  assert.equal(Buffer.from(encrypted.authTag, "base64").length, 16);
  assert.equal(cipher.decrypt(encrypted), apiKey);
});

test("Brevo credential encryption rejects weak keys, invalid input and tampering", () => {
  assert.throws(() => new BrevoCredentialCipher("too-short"));
  const cipher = new BrevoCredentialCipher("test-encryption-key-that-is-long-enough-for-aes-256");
  assert.throws(() => cipher.encrypt(" "));
  assert.throws(() => cipher.encrypt("bad\nkey"));
  const encrypted = cipher.encrypt("test-api-key");
  assert.throws(() => cipher.decrypt({ ...encrypted, authTag: Buffer.alloc(16).toString("base64") }));
});
