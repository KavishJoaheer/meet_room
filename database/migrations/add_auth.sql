-- Migration: Add authentication fields to users table

-- Add password and role columns
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255),
ADD COLUMN IF NOT EXISTS role VARCHAR(50) DEFAULT 'user';

-- Update existing users to have default password (change in production!)
-- Default password: "password123" (bcrypt hash)
UPDATE users 
SET password_hash = '$2b$10$rOzJ8X8qK8qK8qK8qK8qK.8qK8qK8qK8qK8qK8qK8qK8qK8qK8qK',
    role = 'user'
WHERE password_hash IS NULL;

-- Set role for first user as admin (adjust as needed)
UPDATE users 
SET role = 'admin' 
WHERE id = 1 AND role = 'user';

-- Create index on email for faster lookups
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
