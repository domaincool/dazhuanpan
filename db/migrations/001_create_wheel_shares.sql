CREATE TABLE IF NOT EXISTS wheel_shares (
  code varchar(10) PRIMARY KEY CHECK (code ~ '^[A-Za-z0-9_-]{10}$'),
  payload jsonb NOT NULL,
  scenario_slug varchar(40) NOT NULL,
  payload_hash char(64) UNIQUE NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  disabled_at timestamptz,
  disabled_reason varchar(200)
);

CREATE INDEX IF NOT EXISTS wheel_shares_expires_at_idx ON wheel_shares (expires_at);

CREATE TABLE IF NOT EXISTS wheel_share_reports (
  id bigserial PRIMARY KEY,
  share_code varchar(10) NOT NULL REFERENCES wheel_shares(code) ON DELETE CASCADE,
  reason varchar(20) NOT NULL CHECK (reason IN ('privacy', 'abuse', 'illegal', 'other')),
  detail varchar(200),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS wheel_share_reports_code_idx ON wheel_share_reports (share_code);
