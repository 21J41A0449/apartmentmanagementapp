CREATE TABLE payment_dues (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('rent', 'maintenance', 'utility', 'parking', 'other')),
  title TEXT NOT NULL,
  description TEXT,
  amount DOUBLE PRECISION NOT NULL,
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'overdue', 'cancelled')),
  apartment_number TEXT,
  block TEXT,
  floor INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_payment_dues_user_id ON payment_dues(user_id);
CREATE INDEX idx_payment_dues_status ON payment_dues(status);
CREATE INDEX idx_payment_dues_due_date ON payment_dues(due_date);
CREATE INDEX idx_payment_dues_type ON payment_dues(type);

CREATE TABLE payments (
  id BIGSERIAL PRIMARY KEY,
  due_id BIGINT NOT NULL REFERENCES payment_dues(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  amount DOUBLE PRECISION NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('upi', 'card', 'bank_transfer', 'cash', 'cheque')),
  transaction_id TEXT,
  payment_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_payments_due_id ON payments(due_id);
CREATE INDEX idx_payments_user_id ON payments(user_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_payment_date ON payments(payment_date);
