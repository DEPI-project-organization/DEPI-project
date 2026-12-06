-- 009: password_changed_at (required by src/middleware/auth.js and
-- src/services/profile.service.js). Tokens issued before a password change
-- are rejected by comparing this column against the token's iat.
-- Nullable: NULL = password never changed since account creation.

ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;
