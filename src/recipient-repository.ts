import { Pool, type PoolClient } from "pg";
import { AccountScopedDatabase } from "./account-database.js";
import type { RecipientImportRow } from "./recipients.js";

export interface ContactRecord {
  id: string;
  email: string;
  display_name: string | null;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
  suppressed: boolean;
  suppression_reason: string | null;
}

export interface GroupRecord {
  id: string;
  name: string;
  description: string | null;
  source_kind: "manual" | "csv_import" | "derived";
  created_at: Date;
  updated_at: Date;
  member_count: number;
}

export interface GroupMemberRecord {
  occurrence_id: string;
  occurrence_key: string;
  position: number;
  contact_id: string;
  email: string;
  display_name: string | null;
  notes: string | null;
  suppressed: boolean;
  suppression_reason: string | null;
}

export interface GroupDetails extends GroupRecord {
  members: GroupMemberRecord[];
}

export interface RecipientRepository {
  listContacts(search: string): Promise<ContactRecord[]>;
  getContact(id: string): Promise<ContactRecord | null>;
  createContact(input: { email: string; displayName: string | null; notes: string | null }): Promise<ContactRecord>;
  updateContact(id: string, input: { email: string; displayName: string | null; notes: string | null }): Promise<ContactRecord | null>;
  deleteContact(id: string): Promise<boolean>;
  listGroups(): Promise<GroupRecord[]>;
  getGroup(id: string): Promise<GroupDetails | null>;
  importGroup(name: string, rows: Array<{ email: string; name: string }>, description: string | null): Promise<GroupDetails>;
  createGroupFromContacts(name: string, description: string | null, contactIds: string[]): Promise<GroupDetails>;
  createDerivedGroup(name: string, description: string | null, sourceGroupIds: string[], contactIds: string[]): Promise<GroupDetails>;
}

export class RecipientRepositoryError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
    this.name = "RecipientRepositoryError";
  }
}

export class PostgresRecipientRepository implements RecipientRepository {
  constructor(private readonly database: Pool | PoolClient | AccountScopedDatabase) {}

  private async withClient<T>(
    work: (client: PoolClient) => Promise<T>,
    transactional = false
  ): Promise<T> {
    if (this.database instanceof AccountScopedDatabase) {
      if (!transactional) return work(this.database as unknown as PoolClient);
      await this.database.query("BEGIN");
      try {
        const result = await work(this.database as unknown as PoolClient);
        await this.database.query("COMMIT");
        return result;
      } catch (error) {
        await this.database.query("ROLLBACK");
        throw error;
      }
    }
    if (!(this.database instanceof Pool)) return work(this.database);

    const client = await this.database.connect();
    try {
      if (transactional) await client.query("BEGIN");
      const result = await work(client);
      if (transactional) await client.query("COMMIT");
      return result;
    } catch (error) {
      if (transactional) await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private async getGroupWithClient(client: PoolClient, id: string): Promise<GroupDetails | null> {
    const groupResult = await client.query<Omit<GroupRecord, "member_count">>(
      `SELECT id, name, description, source_kind, created_at, updated_at
       FROM recipient_groups WHERE id = $1`,
      [id]
    );
    const group = groupResult.rows[0];
    if (!group) return null;

    const [countResult, membersResult] = await Promise.all([
      client.query<{ count: string }>(
        "SELECT count(*)::text AS count FROM group_members WHERE group_id = $1",
        [id]
      ),
      client.query<GroupMemberRecord>(
        `SELECT gm.id AS occurrence_id, gm.occurrence_key, gm.position,
                c.id AS contact_id, c.email, c.display_name, c.notes,
                (s.id IS NOT NULL) AS suppressed, s.reason AS suppression_reason
         FROM group_members gm
         JOIN contacts c ON c.id = gm.contact_id
         LEFT JOIN suppression_entries s
           ON s.email_normalized = c.email_normalized AND s.removed_at IS NULL
         WHERE gm.group_id = $1
         ORDER BY gm.position ASC`,
        [id]
      )
    ]);

    return {
      ...group,
      member_count: Number(countResult.rows[0]?.count ?? 0),
      members: membersResult.rows
    };
  }

  async listContacts(search: string): Promise<ContactRecord[]> {
    return this.withClient(async (client) => {
      const result = await client.query<ContactRecord>(
        `SELECT c.id, c.email, c.display_name, c.notes, c.created_at, c.updated_at,
                (s.id IS NOT NULL) AS suppressed, s.reason AS suppression_reason
         FROM contacts c
         LEFT JOIN suppression_entries s
           ON s.email_normalized = c.email_normalized AND s.removed_at IS NULL
         WHERE $1 = ''
            OR c.email_normalized LIKE '%' || lower($1) || '%'
            OR COALESCE(c.display_name, '') ILIKE '%' || $1 || '%'
         ORDER BY c.created_at DESC, c.id
         LIMIT 5000`,
        [search.trim()]
      );
      return result.rows;
    });
  }

  async getContact(id: string): Promise<ContactRecord | null> {
    return this.withClient(async (client) => {
      const result = await client.query<ContactRecord>(
        `SELECT c.id, c.email, c.display_name, c.notes, c.created_at, c.updated_at,
                (s.id IS NOT NULL) AS suppressed, s.reason AS suppression_reason
         FROM contacts c
         LEFT JOIN suppression_entries s
           ON s.email_normalized = c.email_normalized AND s.removed_at IS NULL
         WHERE c.id = $1`,
        [id]
      );
      return result.rows[0] ?? null;
    });
  }

  async createContact(input: { email: string; displayName: string | null; notes: string | null }): Promise<ContactRecord> {
    return this.withClient(async (client) => {
      const result = await client.query<ContactRecord>(
        `WITH changed AS (
           INSERT INTO contacts(email, display_name, notes)
           VALUES ($1, $2, $3)
           RETURNING *
         )
         SELECT c.id, c.email, c.display_name, c.notes, c.created_at, c.updated_at,
                (s.id IS NOT NULL) AS suppressed, s.reason AS suppression_reason
         FROM changed c
         LEFT JOIN suppression_entries s
           ON s.email_normalized = c.email_normalized AND s.removed_at IS NULL`,
        [input.email, input.displayName, input.notes]
      );
      const row = result.rows[0];
      if (!row) throw new Error("Contact insert returned no row.");
      return row;
    });
  }

  async updateContact(
    id: string,
    input: { email: string; displayName: string | null; notes: string | null }
  ): Promise<ContactRecord | null> {
    return this.withClient(async (client) => {
      const result = await client.query<ContactRecord>(
        `WITH changed AS (
           UPDATE contacts
           SET email = $2, display_name = $3, notes = $4, updated_at = now()
           WHERE id = $1
           RETURNING *
         )
         SELECT c.id, c.email, c.display_name, c.notes, c.created_at, c.updated_at,
                (s.id IS NOT NULL) AS suppressed, s.reason AS suppression_reason
         FROM changed c
         LEFT JOIN suppression_entries s
           ON s.email_normalized = c.email_normalized AND s.removed_at IS NULL`,
        [id, input.email, input.displayName, input.notes]
      );
      return result.rows[0] ?? null;
    });
  }

  async deleteContact(id: string): Promise<boolean> {
    return this.withClient(async (client) => {
      const exists = await client.query("SELECT id FROM contacts WHERE id = $1", [id]);
      if (!exists.rows[0]) return false;
      await client.query("DELETE FROM group_members WHERE contact_id = $1", [id]);
      await client.query("DELETE FROM contacts WHERE id = $1", [id]);
      return true;
    }, true);
  }

  async listGroups(): Promise<GroupRecord[]> {
    return this.withClient(async (client) => {
      const result = await client.query<Omit<GroupRecord, "member_count"> & { member_count: string }>(
        `SELECT g.id, g.name, g.description, g.source_kind, g.created_at, g.updated_at,
                count(gm.id)::text AS member_count
         FROM recipient_groups g
         LEFT JOIN group_members gm ON gm.group_id = g.id
         GROUP BY g.id
         ORDER BY g.created_at DESC, g.id
         LIMIT 200`
      );
      return result.rows.map((row) => ({ ...row, member_count: Number(row.member_count) }));
    });
  }

  async getGroup(id: string): Promise<GroupDetails | null> {
    return this.withClient((client) => this.getGroupWithClient(client, id));
  }

  async importGroup(name: string, rows: Array<{ email: string; name: string }>, description: string | null): Promise<GroupDetails> {
    return this.withClient(async (client) => {
      const groupResult = await client.query<{ id: string }>(
        "INSERT INTO recipient_groups(name, description, source_kind) VALUES ($1, $2, 'csv_import') RETURNING id",
        [name, description]
      );
      const groupId = groupResult.rows[0]?.id;
      if (!groupId) throw new Error("Recipient group insert returned no ID.");

      for (let position = 0; position < rows.length; position += 1) {
        const row = rows[position]!;
        const contactResult = await client.query<{ id: string }>(
          `INSERT INTO contacts(email, display_name)
           VALUES ($1, NULLIF($2, ''))
           ON CONFLICT (account_id, email_normalized) DO UPDATE SET
             display_name = COALESCE(NULLIF(contacts.display_name, ''), EXCLUDED.display_name),
             updated_at = now()
           RETURNING id`,
          [row.email, row.name]
        );
        const contactId = contactResult.rows[0]?.id;
        if (!contactId) throw new Error("Contact upsert returned no ID.");
        await client.query(
          "INSERT INTO group_members(group_id, contact_id, position) VALUES ($1, $2, $3)",
          [groupId, contactId, position]
        );
      }

      const group = await this.getGroupWithClient(client, groupId);
      if (!group) throw new Error("Imported recipient group could not be reloaded.");
      return group;
    }, true);
  }

  async createGroupFromContacts(
    name: string,
    description: string | null,
    contactIds: string[]
  ): Promise<GroupDetails> {
    return this.withClient(async (client) => {
      const distinctIds = [...new Set(contactIds)];
      const existing = await client.query<{ id: string }>(
        "SELECT id FROM contacts WHERE id = ANY($1::uuid[])",
        [distinctIds]
      );
      if (existing.rows.length !== distinctIds.length) {
        throw new RecipientRepositoryError(404, "One or more selected contacts no longer exist.");
      }

      const groupResult = await client.query<{ id: string }>(
        "INSERT INTO recipient_groups(name, description, source_kind) VALUES ($1, $2, 'manual') RETURNING id",
        [name, description]
      );
      const groupId = groupResult.rows[0]?.id;
      if (!groupId) throw new Error("Recipient group insert returned no ID.");

      if (contactIds.length) {
        await client.query(
          `INSERT INTO group_members(group_id, contact_id, position)
           SELECT $1, selected.contact_id, (selected.ordinality - 1)::integer
           FROM unnest($2::uuid[]) WITH ORDINALITY AS selected(contact_id, ordinality)`,
          [groupId, contactIds]
        );
      }

      const group = await this.getGroupWithClient(client, groupId);
      if (!group) throw new Error("Recipient group could not be reloaded.");
      return group;
    }, true);
  }

  async createDerivedGroup(
    name: string,
    description: string | null,
    sourceGroupIds: string[],
    contactIds: string[]
  ): Promise<GroupDetails> {
    return this.withClient(async (client) => {
      const distinctGroupIds = [...new Set(sourceGroupIds)];
      const existingGroups = await client.query<{ id: string }>(
        "SELECT id FROM recipient_groups WHERE id = ANY($1::uuid[])",
        [distinctGroupIds]
      );
      if (existingGroups.rows.length !== distinctGroupIds.length) {
        throw new RecipientRepositoryError(404, "One or more source groups no longer exist.");
      }

      const distinctContactIds = [...new Set(contactIds)];
      const existingContacts = await client.query<{ id: string }>(
        "SELECT id FROM contacts WHERE id = ANY($1::uuid[])",
        [distinctContactIds]
      );
      if (existingContacts.rows.length !== distinctContactIds.length) {
        throw new RecipientRepositoryError(404, "One or more selected contacts no longer exist.");
      }

      const sourceMembers = sourceGroupIds.length
        ? await client.query<{ contact_id: string }>(
            `SELECT gm.contact_id
             FROM unnest($1::uuid[]) WITH ORDINALITY AS source(group_id, ordinality)
             JOIN group_members gm ON gm.group_id = source.group_id
             ORDER BY source.ordinality ASC, gm.position ASC`,
            [sourceGroupIds]
          )
        : { rows: [] as Array<{ contact_id: string }> };

      const allContactIds = [
        ...sourceMembers.rows.map((row) => row.contact_id),
        ...contactIds
      ];
      if (!allContactIds.length) {
        throw new RecipientRepositoryError(400, "Select at least one source group or contact.");
      }

      const groupResult = await client.query<{ id: string }>(
        "INSERT INTO recipient_groups(name, description, source_kind) VALUES ($1, $2, 'derived') RETURNING id",
        [name, description]
      );
      const groupId = groupResult.rows[0]?.id;
      if (!groupId) throw new Error("Derived group insert returned no ID.");

      await client.query(
        `INSERT INTO group_members(group_id, contact_id, position)
         SELECT $1, selected.contact_id, (selected.ordinality - 1)::integer
         FROM unnest($2::uuid[]) WITH ORDINALITY AS selected(contact_id, ordinality)`,
        [groupId, allContactIds]
      );

      const group = await this.getGroupWithClient(client, groupId);
      if (!group) throw new Error("Derived recipient group could not be reloaded.");
      return group;
    }, true);
  }
}
