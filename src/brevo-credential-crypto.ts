import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export interface EncryptedBrevoCredential {
  encryptedApiKey: string;
  iv: string;
  authTag: string;
  keyVersion: 1;
}

export class BrevoCredentialCipher {
  private readonly key: Buffer;

  constructor(masterKey: string | undefined) {
    if (!masterKey || masterKey.trim().length < 32) {
      throw new Error("BREVO_CREDENTIAL_ENCRYPTION_KEY must contain at least 32 characters.");
    }
    this.key = createHash("sha256").update(masterKey, "utf8").digest();
  }

  encrypt(apiKey: string): EncryptedBrevoCredential {
    const normalized = apiKey.trim();
    if (!normalized || normalized.length > 4096 || /[\r\n\u0000]/.test(normalized)) {
      throw new Error("A valid Brevo API key is required.");
    }
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const encrypted = Buffer.concat([cipher.update(normalized, "utf8"), cipher.final()]);
    return {
      encryptedApiKey: encrypted.toString("base64"),
      iv: iv.toString("base64"),
      authTag: cipher.getAuthTag().toString("base64"),
      keyVersion: 1
    };
  }

  decrypt(value: EncryptedBrevoCredential): string {
    if (value.keyVersion !== 1) throw new Error("Unsupported Brevo credential encryption version.");
    const decipher = createDecipheriv("aes-256-gcm", this.key, Buffer.from(value.iv, "base64"));
    decipher.setAuthTag(Buffer.from(value.authTag, "base64"));
    return Buffer.concat([
      decipher.update(Buffer.from(value.encryptedApiKey, "base64")),
      decipher.final()
    ]).toString("utf8");
  }
}
