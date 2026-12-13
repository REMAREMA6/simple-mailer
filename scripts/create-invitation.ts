import { writeFile } from "node:fs/promises";
import { Pool } from "pg";
import { InvitationService } from "../src/invitation-service.js";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  const email = process.env.INVITATION_EMAIL ?? "";
  const createdBy = process.env.INVITATION_CREATED_BY ?? "authorized-operator";
  const baseUrl = (process.env.APP_BASE_URL ?? "").replace(/\/+$/, "");
  const ttlHours = Number(process.env.INVITATION_TTL_HOURS ?? "72");
  const outputFile = process.env.INVITATION_OUTPUT_FILE ?? "invitation-link.txt";

  if (!databaseUrl) throw new Error("DATABASE_URL is required.");
  if (!baseUrl.startsWith("https://")) throw new Error("APP_BASE_URL must use HTTPS.");

  const pool = new Pool({ connectionString: databaseUrl, max: 1, ssl: { rejectUnauthorized: true } });
  try {
    const invitation = await new InvitationService(pool).create(email, createdBy, ttlHours);
    const link = `${baseUrl}/signup#token=${invitation.token}`;
    await writeFile(outputFile, `Email: ${invitation.email}\nExpires: ${invitation.expiresAt.toISOString()}\nSignup link: ${link}\n`, { mode: 0o600 });
    process.stdout.write("Invitation created. The private signup link is available in the short-lived workflow artifact.\n");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  process.stderr.write(`Invitation creation failed: ${error instanceof Error ? error.message : "unknown error"}\n`);
  process.exit(1);
});
