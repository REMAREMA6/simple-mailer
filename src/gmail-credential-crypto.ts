import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export interface EncryptedGmailCredential {
  ciphertext: string;
  iv: string;
  authTag: string;
  keyVersion: 1;
}

/** AES-256-GCM encryption for Gmail App Passwords. The key is server-only. */
export class GmailCredentialCipher {
  private readonly key: Buffer;

  constructor(masterKey: string | undefined) {
    if (!masterKey || masterKey.trim().length < 32) {
      throw new Error("GMAIL_CREDENTIAL_ENCRYPTION_KEY must contain at least 32 characters.");
    }
    this.key = createHash("sha256").update(masterKey, "utf8").digest();
  }

  encrypt(appPassword: string): EncryptedGmailCredential {
    const normalized = appPassword.replace(/\s+/g, "");
    if (!normalized || normalized.length > 256 || /[\r\n\u0000]/.test(normalized)) {
      throw new Error("A valid Gmail App Password is required.");
    }
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const ciphertext = Buffer.concat([
      cipher.update(normalized, "utf8"),
      cipher.final()
    ]);
    return {
      ciphertext: ciphertext.toString("base64"),
      iv: iv.toString("base64"),
      authTag: cipher.getAuthTag().toString("base64"),
      keyVersion: 1
    };
  }

  decrypt(value: EncryptedGmailCredential): string {
    if (value.keyVersion !== 1) {
      throw new Error("Unsupported Gmail credential encryption version.");
    }
    const iv = Buffer.from(value.iv, "base64");
    const authTag = Buffer.from(value.authTag, "base64");
    if (iv.length !== 12 || authTag.length !== 16) {
      throw new Error("Stored Gmail credential is invalid.");
    }
    const decipher = createDecipheriv("aes-256-gcm", this.key, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([
      decipher.update(Buffer.from(value.ciphertext, "base64")),
      decipher.final()
    ]).toString("utf8");
  }
}
