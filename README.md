# Meeting Room Booking and Management System

An internal meeting room booking system with NFC check-in/check-out capabilities, designed for a single physical location with 3 meeting rooms.

## Features

- **Room Booking**: Fixed 30-minute time slots from 08:30 to 20:00
- **NFC Check-In/Check-Out**: Scan NFC tags to check in/out of booked rooms
- **Automatic Cancellation**: Cancels bookings if no check-in within grace period (default: 15 minutes)
- **Real-Time Availability**: Live room status updates via WebSockets
- **Admin Dashboard**: Analytics, utilization reports, and timeline view
- **Notifications**: Reminders and cancellation alerts
- **Timeline View**: Visual representation of room bookings across time slots

## Tech Stack

- **Backend**: Node.js + Express + PostgreSQL
- **Frontend**: React
- **Real-Time**: WebSockets (Socket.io)
- **Database**: PostgreSQL
- **Scheduling**: node-cron for auto-cancellation and reminders

## Prerequisites

- Node.js (v14 or higher)
- PostgreSQL (v12 or higher)
- npm or yarn

## Setup Instructions

### 1. Install Dependencies

```bash
npm run install-all
```

This will install dependencies for the root, server, and client.

### 2. Database Setup

1. Create a PostgreSQL database:
```sql
CREATE DATABASE meet_room_db;
```

2. Copy the environment example file:
```bash
cd server
cp .env.example .env
```

3. Update `server/.env` with your database credentials:
```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=meet_room_db
DB_USER=postgres
DB_PASSWORD=your_password
PORT=5000
JWT_SECRET=your-secret-key-change-in-production
NFC_SECRET=your-nfc-secret-key
GRACE_PERIOD_MINUTES=15
NODE_ENV=development
```

### 3. Run Database Migrations

```bash
cd server
npm run migrate
```

This will create all necessary tables and insert the 3 default meeting rooms.

### 4. Start Development Servers

From the root directory:
```bash
npm run dev
```

This starts both:
- Backend server on `http://localhost:5000`
- Frontend React app on `http://localhost:3000`

Or start them separately:
```bash
# Terminal 1 - Backend
cd server
npm run dev

# Terminal 2 - Frontend
cd client
npm start
```

## Project Structure

```
├── server/
│   ├── config/          # Database configuration
│   ├── models/          # Data models (Room, Booking, User, NfcEvent)
│   ├── routes/          # API routes
│   ├── services/        # Business logic (notifications, auto-cancellation)
│   ├── scripts/         # Migration scripts
│   └── index.js         # Main server file
├── client/
│   ├── public/          # Static files
│   └── src/
│       ├── components/  # React components
│       ├── pages/       # Page components
│       ├── services/    # API and Socket services
│       └── App.js       # Main app component
├── database/
│   └── schema.sql       # Database schema
└── README.md
```

## API Endpoints

### Rooms
- `GET /api/rooms` - Get all rooms
- `GET /api/rooms/:id` - Get room by ID
- `GET /api/rooms/:id/status` - Get current room status
- `GET /api/rooms/:id/availability` - Get available time slots

### Bookings
- `GET /api/bookings/user/:userId` - Get user's bookings
- `GET /api/bookings/room/:roomId` - Get room bookings for a date
- `GET /api/bookings/availability/:roomId` - Get available slots
- `POST /api/bookings` - Create a new booking
- `DELETE /api/bookings/:id` - Cancel a booking
- `GET /api/bookings/active/today` - Get today's active bookings

### NFC
- `POST /api/nfc/scan` - Process NFC scan (check-in/check-out)
- `GET /api/nfc/events/room/:roomId` - Get NFC events for a room
- `GET /api/nfc/events/user/:userId` - Get NFC events for a user

### Users
- `GET /api/users` - Get all users
- `GET /api/users/:id` - Get user by ID
- `POST /api/users` - Create or get user by email

### Analytics
- `GET /api/analytics/dashboard` - Get dashboard analytics
- `GET /api/analytics/timeline` - Get timeline data for a date

## NFC Integration

Each meeting room has a unique NFC tag ID. To check in/out:

1. User must have an active booking for the room
2. Scan the NFC tag using the `/api/nfc/scan` endpoint
3. System validates the booking and updates room status
4. NFC events are logged for audit purposes

**Default NFC Tag IDs:**
- Conference Room A: `NFC_ROOM_A_001`
- Conference Room B: `NFC_ROOM_B_002`
- Conference Room C: `NFC_ROOM_C_003`

## Time Slots

The system uses 30-minute time slots:
- Slot 0: 08:30
- Slot 1: 09:00
- Slot 2: 09:30
- ...
- Slot 22: 19:30 (last slot ends at 20:00)

Total: 23 slots per day (08:30 - 20:00)

## Automatic Features

### Auto-Cancellation
- Runs every 5 minutes
- Cancels bookings without check-in within grace period (default: 15 minutes)
- Updates room status to available
- Sends cancellation notification

### Reminders
- Runs every 30 minutes
- Sends reminders 30 minutes before booking start time

### Room Status Updates
- Updates every minute
- Broadcasts real-time status to connected clients

## Usage

1. **Select/Create User**: On first visit, select or create a user account
2. **Book a Room**: Navigate to "Book Room", select room, date, and time slots
3. **View Dashboard**: See current room status and active bookings
4. **Timeline View**: Visual timeline of all room bookings
5. **Analytics**: View utilization statistics and peak usage times
6. **NFC Check-In**: Scan NFC tag at room entrance to check in/out

## Environment Variables

### Server (.env)
```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=meet_room_db
DB_USER=postgres
DB_PASSWORD=your_password
PORT=5000
JWT_SECRET=your-secret-key-change-in-production
NFC_SECRET=your-nfc-secret-key
GRACE_PERIOD_MINUTES=15
NODE_ENV=development
CLIENT_URL=http://localhost:3000
```

## Production Deployment

For internal network deployment:

1. Update `CLIENT_URL` in server `.env` to your frontend URL
2. Build the React app: `cd client && npm run build`
3. Serve the built files using a web server (nginx, Apache, or Express static)
4. Ensure PostgreSQL is accessible from the server
5. Set `NODE_ENV=production`
6. Use a process manager (PM2, systemd) to run the server

## Security Notes

- This is designed for internal use only
- No authentication is implemented (add JWT/auth for production)
- NFC tag IDs should be kept secure
- Database credentials should be protected
- Consider adding rate limiting for production

## Troubleshooting

**Database connection errors:**
- Verify PostgreSQL is running
- Check database credentials in `.env`
- Ensure database exists

**Port already in use:**
- Change `PORT` in server `.env`
- Update `proxy` in `client/package.json` if needed

**NFC scan not working:**
- Verify NFC tag ID matches room's `nfc_tag_id`
- Ensure user has an active booking
- Check booking is within current time slot

## License

ISC
