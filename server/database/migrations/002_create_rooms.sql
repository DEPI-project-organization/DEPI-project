CREATE TABLE IF NOT EXISTS rooms (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  capacity INTEGER NOT NULL,
  features TEXT,
  CONSTRAINT rooms_name_unique UNIQUE (name),
  CONSTRAINT rooms_capacity_check CHECK (capacity > 0)
);
