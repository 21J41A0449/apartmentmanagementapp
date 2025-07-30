CREATE TABLE amenities (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  type TEXT NOT NULL CHECK (type IN ('clubhouse', 'gym', 'pool', 'hall', 'court', 'garden', 'other')),
  capacity INTEGER,
  hourly_rate DOUBLE PRECISION DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  operating_hours_start TIME,
  operating_hours_end TIME,
  advance_booking_days INTEGER DEFAULT 30,
  min_booking_duration INTEGER DEFAULT 60, -- in minutes
  max_booking_duration INTEGER DEFAULT 480, -- in minutes
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_amenities_type ON amenities(type);
CREATE INDEX idx_amenities_is_active ON amenities(is_active);

CREATE TABLE amenity_bookings (
  id BIGSERIAL PRIMARY KEY,
  amenity_id BIGINT NOT NULL REFERENCES amenities(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  booking_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  purpose TEXT,
  guest_count INTEGER DEFAULT 1,
  total_amount DOUBLE PRECISION DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled', 'completed')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'refunded')),
  apartment_number TEXT,
  block TEXT,
  floor INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_amenity_bookings_amenity_id ON amenity_bookings(amenity_id);
CREATE INDEX idx_amenity_bookings_user_id ON amenity_bookings(user_id);
CREATE INDEX idx_amenity_bookings_date ON amenity_bookings(booking_date);
CREATE INDEX idx_amenity_bookings_status ON amenity_bookings(status);

-- Ensure no overlapping bookings for the same amenity
CREATE UNIQUE INDEX idx_amenity_bookings_no_overlap ON amenity_bookings(amenity_id, booking_date, start_time, end_time) 
WHERE status = 'confirmed';
