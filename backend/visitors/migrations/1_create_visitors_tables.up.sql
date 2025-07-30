CREATE TABLE visitor_approvals (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  visitor_name TEXT NOT NULL,
  visitor_phone TEXT NOT NULL,
  purpose TEXT NOT NULL,
  expected_date DATE NOT NULL,
  expected_time_from TIME,
  expected_time_to TIME,
  apartment_number TEXT,
  block TEXT,
  floor INTEGER,
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('approved', 'cancelled')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_visitor_approvals_user_id ON visitor_approvals(user_id);
CREATE INDEX idx_visitor_approvals_date ON visitor_approvals(expected_date);
CREATE INDEX idx_visitor_approvals_status ON visitor_approvals(status);

CREATE TABLE visitor_logs (
  id BIGSERIAL PRIMARY KEY,
  approval_id BIGINT REFERENCES visitor_approvals(id) ON DELETE SET NULL,
  visitor_name TEXT NOT NULL,
  visitor_phone TEXT NOT NULL,
  purpose TEXT NOT NULL,
  apartment_number TEXT,
  block TEXT,
  floor INTEGER,
  entry_time TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  exit_time TIMESTAMP WITH TIME ZONE,
  logged_by TEXT NOT NULL, -- Security staff user ID
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_visitor_logs_approval_id ON visitor_logs(approval_id);
CREATE INDEX idx_visitor_logs_entry_time ON visitor_logs(entry_time);
CREATE INDEX idx_visitor_logs_apartment ON visitor_logs(apartment_number, block);
