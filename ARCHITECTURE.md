# System Architecture

## Overview

The Meeting Room Booking System is a full-stack web application designed for internal use on a local network. It provides real-time room booking, NFC check-in/check-out, and comprehensive analytics.

## Architecture Diagram

```
┌─────────────────┐
│   Web Browser   │
│   (React App)   │
└────────┬────────┘
         │ HTTP/WebSocket
         │
┌────────▼────────┐
│  Express Server │
│   (Node.js)     │
└────────┬────────┘
         │
    ┌────┴────┐
    │         │
┌───▼───┐ ┌──▼────┐
│  PostgreSQL │ │ Socket.io │
│  Database   │ │ (Real-time)│
└─────────────┘ └───────────┘
```

## Components

### Backend (Server)

**Framework**: Express.js (Node.js)

**Key Modules**:
- **Models**: Data access layer (Room, Booking, User, NfcEvent)
- **Routes**: RESTful API endpoints
- **Services**: Business logic (auto-cancellation, notifications)
- **Config**: Database connection and environment configuration

**Real-Time Communication**:
- Socket.io for WebSocket connections
- Broadcasts room status updates every minute
- Sends booking update notifications

**Scheduled Tasks** (node-cron):
- Auto-cancellation check: Every 5 minutes
- Reminder notifications: Every 30 minutes
- Room status updates: Every minute

### Frontend (Client)

**Framework**: React

**Key Components**:
- **Dashboard**: Room status overview
- **BookingPage**: Create new bookings
- **TimelineView**: Visual timeline of bookings
- **Analytics**: Usage statistics and reports
- **NotificationCenter**: User notifications

**State Management**:
- React hooks (useState, useEffect)
- Real-time updates via Socket.io client
- Local storage for user session

### Database (PostgreSQL)

**Schema Design**:

1. **users**: User accounts
   - id, email, name, timestamps

2. **rooms**: Meeting rooms
   - id, name, capacity, nfc_tag_id, status

3. **bookings**: Room bookings
   - id, room_id, user_id, booking_date
   - start_slot, end_slot (time slot indices)
   - status (upcoming, ongoing, finished, cancelled)
   - check-in/check-out timestamps

4. **nfc_events**: NFC scan audit trail
   - id, room_id, user_id, booking_id
   - event_type (check_in, check_out)
   - nfc_tag_id, timestamp

**Constraints**:
- Unique constraint on user email
- Unique constraint on room NFC tag ID
- Exclusion constraint prevents overlapping bookings
- Foreign key constraints maintain referential integrity

**Indexes**:
- Performance indexes on frequently queried columns
- Composite indexes for date/status queries

## Data Flow

### Booking Creation Flow

1. User selects room, date, and time slots
2. Frontend validates selection
3. API checks availability (slot overlap prevention)
4. Database constraint ensures no conflicts
5. Booking created with status "upcoming"
6. Real-time update broadcast to all clients

### NFC Check-In Flow

1. User scans NFC tag at room entrance
2. NFC tag ID sent to `/api/nfc/scan` endpoint
3. System finds room by NFC tag ID
4. System finds active booking for user/room
5. If status is "upcoming" → Check in (status → "ongoing")
6. If status is "ongoing" → Check out (status → "finished")
7. Room status updated
8. NFC event logged
9. Real-time update broadcast

### Auto-Cancellation Flow

1. Cron job runs every 5 minutes
2. Query bookings without check-in past grace period
3. For each booking:
   - Update status to "cancelled"
   - Update room status to "available"
   - Send cancellation notification
4. Broadcast updates to clients

## Time Slot System

**Slot Calculation**:
- First slot (0) = 08:30
- Each slot = 30 minutes
- Last slot (22) = 19:30-20:00
- Total: 23 slots per day

**Slot to Time Conversion**:
```javascript
slot = Math.floor((totalMinutes - 510) / 30)
time = `${hours}:${minutes}`
```

**Overlap Prevention**:
- Database exclusion constraint on (room_id, booking_date, slot_range)
- Prevents any overlapping bookings at database level
- Application layer also checks before insertion

## Security Considerations

**Current Implementation**:
- No authentication (designed for internal use)
- Input validation via express-validator
- SQL injection prevention via parameterized queries
- CORS enabled for development

**Production Recommendations**:
- Add JWT authentication
- Implement role-based access control
- Add rate limiting
- Use HTTPS
- Secure NFC tag IDs
- Add audit logging

## Scalability

**Current Design**:
- Single server deployment
- PostgreSQL database
- In-memory notification storage

**Scaling Options**:
- Horizontal scaling: Multiple server instances with load balancer
- Database: Read replicas for analytics queries
- Caching: Redis for frequently accessed data
- Message Queue: RabbitMQ/Kafka for notification delivery
- Microservices: Split booking, NFC, and analytics services

## Performance Optimizations

1. **Database Indexes**: Strategic indexes on foreign keys and date columns
2. **Connection Pooling**: PostgreSQL connection pool management
3. **Real-Time Updates**: Efficient WebSocket broadcasting
4. **Frontend**: React component optimization
5. **Query Optimization**: Efficient queries with proper joins

## Error Handling

- Try-catch blocks in async functions
- Database transaction rollback on errors
- User-friendly error messages
- Console logging for debugging
- HTTP status codes for API responses

## Testing Recommendations

1. **Unit Tests**: Model methods, utility functions
2. **Integration Tests**: API endpoints, database operations
3. **E2E Tests**: Complete user flows
4. **Load Tests**: Concurrent booking creation
5. **NFC Tests**: Check-in/check-out scenarios

## Future Enhancements

- Email/SMS notifications
- Calendar integration (optional)
- Recurring bookings
- Room equipment management
- Advanced analytics and reporting
- Mobile app
- QR code support (alternative to NFC)
- Multi-location support
