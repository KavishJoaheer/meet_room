-- Meeting Room Booking System Database Schema

-- Users table (simplified for internal use)
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Rooms table
CREATE TABLE IF NOT EXISTS rooms (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    capacity INTEGER DEFAULT 10,
    nfc_tag_id VARCHAR(255) UNIQUE NOT NULL, -- Unique identifier for NFC tag
    status VARCHAR(50) DEFAULT 'available', -- available, booked, occupied
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Bookings table
CREATE TABLE IF NOT EXISTS bookings (
    id SERIAL PRIMARY KEY,
    room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    booking_date DATE NOT NULL,
    start_slot INTEGER NOT NULL, -- Slot index (0 = 08:30, 1 = 09:00, etc.)
    end_slot INTEGER NOT NULL, -- Slot index (exclusive)
    description TEXT,
    attendees TEXT, -- JSON array or comma-separated
    status VARCHAR(50) DEFAULT 'upcoming', -- upcoming, ongoing, finished, cancelled
    checked_in_at TIMESTAMP,
    checked_out_at TIMESTAMP,
    cancelled_at TIMESTAMP,
    cancellation_reason VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT no_overlapping_bookings EXCLUDE USING gist (
        room_id WITH =,
        booking_date WITH =,
        int4range(start_slot, end_slot) WITH &&
    )
);

-- NFC Events table (audit trail)
CREATE TABLE IF NOT EXISTS nfc_events (
    id SERIAL PRIMARY KEY,
    room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    booking_id INTEGER REFERENCES bookings(id) ON DELETE SET NULL,
    event_type VARCHAR(50) NOT NULL, -- check_in, check_out
    nfc_tag_id VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_bookings_room_date ON bookings(room_id, booking_date);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_date_status ON bookings(booking_date, status);
CREATE INDEX IF NOT EXISTS idx_nfc_events_room ON nfc_events(room_id);
CREATE INDEX IF NOT EXISTS idx_nfc_events_booking ON nfc_events(booking_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_rooms_updated_at BEFORE UPDATE ON rooms
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_bookings_updated_at BEFORE UPDATE ON bookings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default rooms
INSERT INTO rooms (name, nfc_tag_id, capacity) VALUES
    ('Conference Room A', 'NFC_ROOM_A_001', 12),
    ('Conference Room B', 'NFC_ROOM_B_002', 8),
    ('Conference Room C', 'NFC_ROOM_C_003', 6)
ON CONFLICT (nfc_tag_id) DO NOTHING;
