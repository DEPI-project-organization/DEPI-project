CREATE TABLE IF NOT EXISTS audit_events (
  id BIGSERIAL PRIMARY KEY,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor_id BIGINT,
  actor_label TEXT,
  actor_role VARCHAR(10) NOT NULL,
  action VARCHAR(50) NOT NULL,
  entity_type VARCHAR(20) NOT NULL,
  entity_id BIGINT NOT NULL,
  before_state JSONB,
  after_state JSONB,
  reason TEXT,
  CONSTRAINT audit_events_actor_role_check CHECK (actor_role IN ('admin', 'student', 'system')),
  CONSTRAINT audit_events_entity_type_check CHECK (entity_type IN ('report', 'booking', 'announcement'))
);

CREATE INDEX IF NOT EXISTS idx_audit_events_occurred_at ON audit_events (occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_events_entity ON audit_events (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_events_actor ON audit_events (actor_id);

CREATE OR REPLACE FUNCTION audit_events_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_events are immutable: % is not permitted', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_events_no_update
  BEFORE UPDATE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION audit_events_immutable();

CREATE TRIGGER audit_events_no_delete
  BEFORE DELETE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION audit_events_immutable();
