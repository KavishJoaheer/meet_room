# Quick Setup Guide

## Step-by-Step Setup

### 1. Prerequisites Check
```bash
node --version  # Should be v14+
psql --version  # Should be v12+
```

### 2. Database Setup
```bash
# Connect to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE meet_room_db;

# Exit psql
\q
```

### 3. Install Dependencies
```bash
npm run install-all
```

### 4. Configure Environment
```bash
cd server
cp .env.example .env
# Edit .env with your database credentials
```

### 5. Run Migrations
```bash
cd server
npm run migrate
```

### 6. Start Application
```bash
# From root directory
npm run dev
```

### 7. Access Application
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000
- Health Check: http://localhost:5000/api/health

## First Use

1. Open http://localhost:3000
2. Create a new user or select existing user
3. Navigate to "Book Room" to create your first booking
4. View the dashboard to see room status
5. Check the timeline view for visual booking overview

## Testing NFC Integration

To test NFC check-in/check-out:

1. Create a booking for today
2. Use the API endpoint:
```bash
curl -X POST http://localhost:5000/api/nfc/scan \
  -H "Content-Type: application/json" \
  -d '{
    "nfc_tag_id": "NFC_ROOM_A_001",
    "user_id": 1
  }'
```

Replace `NFC_ROOM_A_001` with the room's NFC tag ID and `user_id` with your user ID.

## Default Rooms

The system comes with 3 pre-configured rooms:
- Conference Room A (NFC: NFC_ROOM_A_001, Capacity: 12)
- Conference Room B (NFC: NFC_ROOM_B_002, Capacity: 8)
- Conference Room C (NFC: NFC_ROOM_C_003, Capacity: 6)
