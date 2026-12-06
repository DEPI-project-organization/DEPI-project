const ACTIONS = new Set([
  'report.status_changed',
  'booking.approved',
  'booking.rejected',
  'booking.cancelled',
  'booking.expired',
  'announcement.approved',
  'announcement.rejected',
  'announcement.official_created',
]);

const ENTITY_TYPES = new Set(['report', 'booking', 'announcement']);
const ACTOR_ROLES = new Set(['admin', 'student', 'system']);

function assert(condition, message) {
  if (!condition) {
    throw new Error(`audit event rejected: ${message}`);
  }
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeActor(actor) {
  assert(isPlainObject(actor), 'actor is required');

  const role = actor.role;
  assert(typeof role === 'string' && ACTOR_ROLES.has(role), `actor_role must be one of: admin, student, system`);

  if (role === 'system') {
    assert(
      actor.id === undefined || actor.id === null,
      'system actor must not carry an actor_id'
    );
    const label = typeof actor.label === 'string' && actor.label.trim()
      ? actor.label.trim()
      : 'System';
    return { id: null, label, role: 'system' };
  }

  const id = Number(actor.id);
  assert(Number.isInteger(id), 'human actor requires a numeric actor id');

  const parts = [];
  if (typeof actor.name === 'string' && actor.name.trim()) parts.push(actor.name.trim());
  if (typeof actor.email === 'string' && actor.email.trim()) parts.push(actor.email.trim());
  let label = null;
  if (parts.length === 2) label = `${parts[0]} <${parts[1]}>`;
  else if (parts.length === 1) label = parts[0];

  return { id, label, role };
}

function normalizeState(value, field) {
  if (value === undefined || value === null) return null;
  assert(isPlainObject(value), `${field} must be a plain object when provided`);
  return JSON.stringify(value);
}

export async function recordEvent(executor, event) {
  assert(executor && typeof executor.query === 'function', 'executor with query() is required');
  assert(isPlainObject(event), 'event object is required');

  const { action, entityType, entityId, actor, before, after, reason } = event;

  assert(typeof action === 'string' && ACTIONS.has(action), `action must be one of: ${[...ACTIONS].join(', ')}`);
  assert(typeof entityType === 'string' && ENTITY_TYPES.has(entityType), 'entity_type must be report, booking or announcement');

  const numericEntityId = Number(entityId);
  assert(Number.isInteger(numericEntityId), 'entity_id must be a numeric id');

  const normalizedActor = normalizeActor(actor);

  assert(reason === undefined || reason === null || typeof reason === 'string', 'reason must be a string when provided');

  const { rows } = await executor.query(
    `
      INSERT INTO audit_events
        (actor_id, actor_label, actor_role, action, entity_type, entity_id, before_state, after_state, reason)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING id, occurred_at
    `,
    [
      normalizedActor.id,
      normalizedActor.label,
      normalizedActor.role,
      action,
      entityType,
      numericEntityId,
      normalizeState(before, 'before_state'),
      normalizeState(after, 'after_state'),
      reason === undefined ? null : reason,
    ]
  );

  return { id: Number(rows[0].id), occurredAt: rows[0].occurred_at };
}
