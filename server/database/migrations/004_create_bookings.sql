CREATE TABLE IF NOT EXISTS bookings (
  id BIGSERIAL PRIMARY KEY,
  room_id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  reason TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  reject_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT bookings_room_id_fkey FOREIGN KEY (room_id)
    REFERENCES rooms (id) ON DELETE RESTRICT,
  CONSTRAINT bookings_user_id_fkey FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT bookings_status_check CHECK (status IN ('pending', 'approved', 'rejected')),
  CONSTRAINT bookings_time_range_check CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings (user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_room_date ON bookings (room_id, date);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings (status);
