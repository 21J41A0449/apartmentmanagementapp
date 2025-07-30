CREATE TABLE emergency_contacts (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('hospital', 'police', 'fire', 'ambulance', 'utility', 'maintenance', 'security', 'other')),
  phone TEXT NOT NULL,
  address TEXT,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_24x7 BOOLEAN NOT NULL DEFAULT false,
  operating_hours TEXT,
  priority INTEGER DEFAULT 1, -- 1 = highest priority
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_emergency_contacts_category ON emergency_contacts(category);
CREATE INDEX idx_emergency_contacts_is_active ON emergency_contacts(is_active);
CREATE INDEX idx_emergency_contacts_priority ON emergency_contacts(priority);
