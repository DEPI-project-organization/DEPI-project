CREATE TABLE IF NOT EXISTS reports (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL,
  type VARCHAR(20) NOT NULL,
  location VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  image_url VARCHAR(500),
  status VARCHAR(20) NOT NULL DEFAULT 'new',
  reject_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT reports_user_id_fkey FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT reports_type_check CHECK (type IN ('electricity', 'ac', 'furniture', 'internet')),
  CONSTRAINT reports_status_check CHECK (status IN ('new', 'in_progress', 'done', 'rejected'))
);

CREATE INDEX IF NOT EXISTS idx_reports_user_id ON reports (user_id);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports (status);

CREATE TABLE IF NOT EXISTS report_comments (
  id BIGSERIAL PRIMARY KEY,
  report_id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT report_comments_report_id_fkey FOREIGN KEY (report_id)
    REFERENCES reports (id) ON DELETE CASCADE,
  CONSTRAINT report_comments_user_id_fkey FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_report_comments_report_id ON report_comments (report_id);

CREATE TABLE IF NOT EXISTS report_ratings (
  id BIGSERIAL PRIMARY KEY,
  report_id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  stars INTEGER NOT NULL,
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT report_ratings_report_id_fkey FOREIGN KEY (report_id)
    REFERENCES reports (id) ON DELETE CASCADE,
  CONSTRAINT report_ratings_user_id_fkey FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT report_ratings_stars_check CHECK (stars BETWEEN 1 AND 5),
  CONSTRAINT report_ratings_one_per_report UNIQUE (report_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_report_ratings_report_id ON report_ratings (report_id);
