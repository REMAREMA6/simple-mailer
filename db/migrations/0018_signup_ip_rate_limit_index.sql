-- 0018: index signup email rate-limit lookups.
BEGIN;
CREATE INDEX IF NOT EXISTS signup_verification_ip_sent_idx
  ON signup_verification_codes(ip_hash, last_sent_at DESC);
INSERT INTO schema_migrations(version)
VALUES ('0018_signup_ip_rate_limit_index')
ON CONFLICT (version) DO NOTHING;
COMMIT;
