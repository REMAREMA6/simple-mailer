import { Pool, type PoolClient } from "pg";

export type CompositionMode = "individual" | "bulk";

export interface SenderSnapshot {
  display_name: string;
  sender_email: string;
  reply_to_email: string;
  domain_verified: boolean;
  sender_verified: boolean;
  verification_status: string;
}

export interface DraftRecord {
  id: string;
  composition_mode: CompositionMode;
  subject: string;
  body_text: string;
  recipient_email: string | null;
  recipient_group_ids: string[];
  reply_to_email: string;
  include_unsubscribe_link?: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface TemplateRecord {
  id: string;
  name: string;
  subject: string;
  body_text: string;
  created_at: Date;
  updated_at: Date;
}

export interface CompositionGroup {
  id: string;
  name: string;
}

export interface CompositionRecipient {
  occurrence_key: string;
  group_id: string;
  group_name: string;
  position: number;
  contact_id: string;
  email: string;
  display_name: string | null;
  suppressed: boolean;
  suppression_reason: string | null;
}

export interface DraftInput {
  mode: CompositionMode;
  subject: string;
  bodyText: string;
  recipientEmail: string | null;
  recipientGroupIds: string[];
  replyToEmail: string;
  includeUnsubscribeLink?: boolean;
}

export interface TemplateInput {
  name: string;
  subject: string;
  bodyText: string;
}

export interface CompositionRepository {
  getSenderSnapshot(): Promise<SenderSnapshot>;
  getSuppressionReason(email: string): Promise<string | null>;
  getGroups(ids: string[]): Promise<CompositionGroup[]>;
  listGroupsForComposer(): Promise<CompositionGroup[]>;
  getGroupRecipients(ids: string[]): Promise<CompositionRecipient[]>;
  listDrafts(): Promise<DraftRecord[]>;
  getDraft(id: string): Promise<DraftRecord | null>;
  createDraft(input: DraftInput): Promise<DraftRecord>;
  updateDraft(id: string, input: DraftInput): Promise<DraftRecord | null>;
  deleteDraft(id: string): Promise<boolean>;
  listTemplates(): Promise<TemplateRecord[]>;
  getTemplate(id: string): Promise<TemplateRecord | null>;
  createTemplate(input: TemplateInput): Promise<TemplateRecord>;
  updateTemplate(id: string, input: TemplateInput): Promise<TemplateRecord | null>;
  deleteTemplate(id: string): Promise<boolean>;
}

export class PostgresCompositionRepository implements CompositionRepository {
  constructor(private readonly database: Pool | PoolClient) {}

  private async withClient<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    if (!(this.database instanceof Pool)) return work(this.database);
    const client = await this.database.connect();
    try {
      return await work(client);
    } finally {
      client.release();
    }
  }

  async getSenderSnapshot(): Promise<SenderSnapshot> {
    return this.withClient(async (client) => {
      await client.query("INSERT INTO sender_config DEFAULT VALUES ON CONFLICT (account_id, id) DO NOTHING");
      const result = await client.query<SenderSnapshot>(
        `SELECT display_name, sender_email, reply_to_email, domain_verified, sender_verified,
                verification_status
         FROM sender_config WHERE id = 1`
      );
      const row = result.rows[0];
      if (!row) throw new Error("Sender settings are unavailable.");
      return row;
    });
  }

  async getSuppressionReason(email: string): Promise<string | null> {
    return this.withClient(async (client) => {
      const result = await client.query<{ reason: string }>(
        `SELECT reason FROM suppression_entries
         WHERE email_normalized = lower(btrim($1)) AND removed_at IS NULL
         LIMIT 1`,
        [email]
      );
      return result.rows[0]?.reason ?? null;
    });
  }

  async getGroups(ids: string[]): Promise<CompositionGroup[]> {
    if (!ids.length) return [];
    return this.withClient(async (client) => {
      const result = await client.query<CompositionGroup>(
        "SELECT id, name FROM recipient_groups WHERE id = ANY($1::uuid[])",
        [ids]
      );
      return result.rows;
    });
  }

  async listGroupsForComposer(): Promise<CompositionGroup[]> {
    return this.withClient(async (client) => {
      const result = await client.query<CompositionGroup>(
        "SELECT id, name FROM recipient_groups ORDER BY lower(name), created_at LIMIT 200"
      );
      return result.rows;
    });
  }

  async getGroupRecipients(ids: string[]): Promise<CompositionRecipient[]> {
    if (!ids.length) return [];
    return this.withClient(async (client) => {
      const result = await client.query<CompositionRecipient>(
        `SELECT gm.occurrence_key, g.id AS group_id, g.name AS group_name, gm.position,
                c.id AS contact_id, c.email, c.display_name,
                (s.id IS NOT NULL) AS suppressed, s.reason AS suppression_reason
         FROM unnest($1::uuid[]) WITH ORDINALITY AS selected(group_id, ordinality)
         JOIN recipient_groups g ON g.id = selected.group_id
         JOIN group_members gm ON gm.group_id = g.id
         JOIN contacts c ON c.id = gm.contact_id
         LEFT JOIN suppression_entries s
           ON s.email_normalized = c.email_normalized AND s.removed_at IS NULL
         ORDER BY selected.ordinality ASC, gm.position ASC`,
        [ids]
      );
      return result.rows;
    });
  }

  async listDrafts(): Promise<DraftRecord[]> {
    return this.withClient(async (client) => {
      const result = await client.query<DraftRecord>(
        `SELECT id, composition_mode, subject, body_text, recipient_email,
                recipient_group_ids, reply_to_email, include_unsubscribe_link, created_at, updated_at
         FROM drafts ORDER BY updated_at DESC LIMIT 200`
      );
      return result.rows;
    });
  }

  async getDraft(id: string): Promise<DraftRecord | null> {
    return this.withClient(async (client) => {
      const result = await client.query<DraftRecord>(
        `SELECT id, composition_mode, subject, body_text, recipient_email,
                recipient_group_ids, reply_to_email, include_unsubscribe_link, created_at, updated_at
         FROM drafts WHERE id = $1`,
        [id]
      );
      return result.rows[0] ?? null;
    });
  }

  async createDraft(input: DraftInput): Promise<DraftRecord> {
    return this.withClient(async (client) => {
      const result = await client.query<DraftRecord>(
        `INSERT INTO drafts(composition_mode, subject, body_text, recipient_email, recipient_group_ids, reply_to_email, include_unsubscribe_link)
         VALUES ($1, $2, $3, $4, $5::uuid[], $6, $7)
         RETURNING id, composition_mode, subject, body_text, recipient_email,
                   recipient_group_ids, reply_to_email, include_unsubscribe_link, created_at, updated_at`,
        [input.mode, input.subject, input.bodyText, input.recipientEmail, input.recipientGroupIds, input.replyToEmail, input.includeUnsubscribeLink ?? false]
      );
      const row = result.rows[0];
      if (!row) throw new Error("Draft could not be saved.");
      return row;
    });
  }

  async updateDraft(id: string, input: DraftInput): Promise<DraftRecord | null> {
    return this.withClient(async (client) => {
      const result = await client.query<DraftRecord>(
        `UPDATE drafts
         SET composition_mode = $2, subject = $3, body_text = $4, recipient_email = $5,
             recipient_group_ids = $6::uuid[], reply_to_email = $7, include_unsubscribe_link = $8, updated_at = now()
         WHERE id = $1
         RETURNING id, composition_mode, subject, body_text, recipient_email,
                   recipient_group_ids, reply_to_email, include_unsubscribe_link, created_at, updated_at`,
        [id, input.mode, input.subject, input.bodyText, input.recipientEmail, input.recipientGroupIds, input.replyToEmail, input.includeUnsubscribeLink ?? false]
      );
      return result.rows[0] ?? null;
    });
  }

  async deleteDraft(id: string): Promise<boolean> {
    return this.withClient(async (client) => {
      const result = await client.query("DELETE FROM drafts WHERE id = $1", [id]);
      return (result.rowCount ?? 0) > 0;
    });
  }

  async listTemplates(): Promise<TemplateRecord[]> {
    return this.withClient(async (client) => {
      const result = await client.query<TemplateRecord>(
        `SELECT id, name, subject, body_text, created_at, updated_at
         FROM email_templates ORDER BY lower(name), created_at LIMIT 200`
      );
      return result.rows;
    });
  }

  async getTemplate(id: string): Promise<TemplateRecord | null> {
    return this.withClient(async (client) => {
      const result = await client.query<TemplateRecord>(
        `SELECT id, name, subject, body_text, created_at, updated_at
         FROM email_templates WHERE id = $1`,
        [id]
      );
      return result.rows[0] ?? null;
    });
  }

  async createTemplate(input: TemplateInput): Promise<TemplateRecord> {
    return this.withClient(async (client) => {
      const result = await client.query<TemplateRecord>(
        `INSERT INTO email_templates(name, subject, body_text)
         VALUES ($1, $2, $3)
         RETURNING id, name, subject, body_text, created_at, updated_at`,
        [input.name, input.subject, input.bodyText]
      );
      const row = result.rows[0];
      if (!row) throw new Error("Template could not be saved.");
      return row;
    });
  }

  async updateTemplate(id: string, input: TemplateInput): Promise<TemplateRecord | null> {
    return this.withClient(async (client) => {
      const result = await client.query<TemplateRecord>(
        `UPDATE email_templates
         SET name = $2, subject = $3, body_text = $4, updated_at = now()
         WHERE id = $1
         RETURNING id, name, subject, body_text, created_at, updated_at`,
        [id, input.name, input.subject, input.bodyText]
      );
      return result.rows[0] ?? null;
    });
  }

  async deleteTemplate(id: string): Promise<boolean> {
    return this.withClient(async (client) => {
      const result = await client.query("DELETE FROM email_templates WHERE id = $1", [id]);
      return (result.rowCount ?? 0) > 0;
    });
  }
}
