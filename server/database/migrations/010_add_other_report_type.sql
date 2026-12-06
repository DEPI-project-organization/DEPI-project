-- 010: Add the 'other' maintenance report category (Phase 10, item 1).
--
-- This migration is purely additive. It performs no INSERT, UPDATE, or DELETE
-- on any row: every existing report keeps its current type and data untouched.
--
-- Part 1 — widen the reports.type CHECK constraint to accept 'other'.
--          The four existing values stay byte-identical, so all 13 existing
--          rows remain valid. Same DROP CONSTRAINT + ADD CONSTRAINT pattern
--          as migration 007.
--
-- Part 2 — add a nullable reports.other_text column to store the free text
--          the student types when they choose 'other' (e.g. "سخان مياه").
--          Nullable with no default: existing rows get NULL, no table rewrite,
--          no data modified. Same pattern as migration 009.
--
-- Part 3 — guard CHECK: other_text may only be set on type='other' rows,
--          mirroring the API rule "the other text is forbidden with the other
--          types". Safe for existing rows: they all have other_text IS NULL,
--          so `type = 'other' OR other_text IS NULL` is TRUE for every one.

-- Part 1: widen the type CHECK.
ALTER TABLE reports DROP CONSTRAINT IF EXISTS reports_type_check;

ALTER TABLE reports ADD CONSTRAINT reports_type_check
  CHECK (type IN ('electricity', 'ac', 'furniture', 'internet', 'other'));

-- Part 2: new nullable column for the 'other' free text.
ALTER TABLE reports ADD COLUMN IF NOT EXISTS other_text TEXT;

-- Part 3: data-integrity guard (defense-in-depth for the API validation).
ALTER TABLE reports DROP CONSTRAINT IF EXISTS reports_other_text_requires_other_type;

ALTER TABLE reports ADD CONSTRAINT reports_other_text_requires_other_type
  CHECK (type = 'other' OR other_text IS NULL);
