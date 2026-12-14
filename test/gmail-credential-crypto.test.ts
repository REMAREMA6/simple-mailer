import test from "node:test";
import assert from "node:assert/strict";
import { GmailCredentialCipher } from "../src/gmail-credential-crypto.js";

const key = "test-gmail-encryption-key-that-is-long-enough-for-aes-256";

test("Gmail App Passwords are encrypted and recoverable", () => {
  const cipher = new GmailCredentialCipher(key);
  const encrypted = cipher.encrypt("abcd efgh ijkl mnop");
  assert.notEqual(encrypted.ciphertext, "abcdefghijklmnop");
  assert.equal(Buffer.from(encrypted.iv, "base64").length, 12);
  assert.equal(Buffer.from(encrypted.authTag, "base64").length, 16);
  assert.equal(cipher.decrypt(encrypted), "abcdefghijklmnop");
});

test("Gmail credential encryption rejects weak keys, invalid values and tampering", () => {
  assert.throws(() => new GmailCredentialCipher("weak"));
  const cipher = new GmailCredentialCipher(key);
  assert.throws(() => cipher.encrypt(" "));
  const encrypted = cipher.encrypt("abcdefghijklmnop");
  assert.throws(() => cipher.decrypt({ ...encrypted, authTag: Buffer.alloc(16).toString("base64") }));
});
