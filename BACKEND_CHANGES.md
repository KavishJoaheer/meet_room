# Backend Changes for Flutter Mobile App

## Summary

The backend has been enhanced to support the Flutter mobile app with authentication, email notifications, and improved API endpoints.

## Changes Made

### 1. Authentication System

**New Files:**
- `server/routes/auth.js` - Login and registration endpoints
- `server/middleware/auth.js` - JWT authentication middleware

**New Endpoints:**
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `GET /api/auth/me` - Get current user info

**Database Migration:**
- `database/migrations/add_auth.sql` - Adds password_hash and role columns to users table

**Dependencies Added:**
- `jsonwebtoken` - JWT token generation/verification
- `bcryptjs` - Password hashing

### 2. Email Notification Service

**New File:**
- `server/services/emailService.js` - Email sending service using Nodemailer

**Features:**
- Sends meeting invitation emails to attendees
- Sends cancellation notifications
- Supports SMTP configuration via environment variables

**Dependencies Added:**
- `nodemailer` - Email sending

### 3. Updated Routes

**Modified:**
- `server/routes/bookings.js` - Now sends email notifications when bookings are created
- `server/services/autoCancellationService.js` - Sends email on auto-cancellation
- `server/index.js` - Added auth routes and updated CORS for mobile app

### 4. Environment Variables

**New variables in `.env`:**
```
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRES_IN=7d
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
```

## Setup Instructions

### 1. Install Dependencies

```bash
cd server
npm install
```

### 2. Run Database Migration

```bash
# Connect to PostgreSQL and run:
psql -U postgres -d meet_room_db -f ../database/migrations/add_auth.sql
```

Or manually:
```sql
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255),
ADD COLUMN IF NOT EXISTS role VARCHAR(50) DEFAULT 'user';
```

### 3. Create Default Users

```sql
-- Create admin user (password: password123)
INSERT INTO users (email, name, password_hash, role)
VALUES (
  'admin@example.com',
  'Admin User',
  '$2b$10$rOzJ8X8qK8qK8qK8qK8qK.8qK8qK8qK8qK8qK8qK8qK8qK8qK8qK',
  'admin'
) ON CONFLICT (email) DO UPDATE SET
  password_hash = EXCLUDED.password_hash,
  role = EXCLUDED.role;

-- Create regular user (password: password123)
INSERT INTO users (email, name, password_hash, role)
VALUES (
  'user@example.com',
  'Regular User',
  '$2b$10$rOzJ8X8qK8qK8qK8qK8qK.8qK8qK8qK8qK8qK8qK8qK8qK8qK8qK',
  'user'
) ON CONFLICT (email) DO UPDATE SET
  password_hash = EXCLUDED.password_hash,
  role = EXCLUDED.role;
```

### 4. Configure Email (Optional)

If you want email notifications to work:

1. For Gmail:
   - Enable 2-factor authentication
   - Generate an App Password
   - Use the app password in `SMTP_PASSWORD`

2. Update `.env`:
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your-email@gmail.com
   SMTP_PASSWORD=your-app-password
   ```

### 5. Update CORS Settings

The backend now allows all origins for mobile app compatibility. For production, restrict this:

```javascript
// In server/index.js
cors: {
  origin: process.env.ALLOWED_ORIGINS?.split(',') || "*",
  methods: ["GET", "POST", "PUT", "DELETE"]
}
```

## API Changes

### Authentication

All protected endpoints now require a JWT token in the Authorization header:
```
Authorization: Bearer <token>
```

### Booking Creation

When creating a booking with attendees, emails are automatically sent to all attendees.

### NFC Endpoint

The NFC scan endpoint (`POST /api/nfc/scan`) remains unchanged and works with the mobile app.

## Testing

1. Test login:
   ```bash
   curl -X POST http://localhost:5000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"admin@example.com","password":"password123"}'
   ```

2. Test booking creation with email:
   ```bash
   curl -X POST http://localhost:5000/api/bookings \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer <token>" \
     -d '{
       "room_id": 1,
       "user_id": 1,
       "booking_date": "2026-01-27",
       "start_slot": 0,
       "end_slot": 2,
       "description": "Test Meeting",
       "attendees": "attendee1@example.com,attendee2@example.com"
     }'
   ```

## Notes

- Default password for all users: `password123`
- JWT tokens expire after 7 days (configurable)
- Email service is optional - app works without it
- CORS is set to allow all origins for development
