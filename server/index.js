const express = require('express');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');
const cron = require('node-cron');
require('dotenv').config();

const bookingsRoutes = require('./routes/bookings');
const roomsRoutes = require('./routes/rooms');
const nfcRoutes = require('./routes/nfc');
const usersRoutes = require('./routes/users');
const analyticsRoutes = require('./routes/analytics');
const authRoutes = require('./routes/auth');
const Room = require('./models/Room');
const Booking = require('./models/Booking');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*", // Allow all origins for mobile app
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Log all requests to /api/nfc for debugging
app.use('/api/nfc', (req, res, next) => {
  console.log(`[NFC] ${req.method} ${req.path}`, {
    body: req.body,
    headers: {
      authorization: req.headers.authorization ? 'Bearer ***' : 'none',
      'content-type': req.headers['content-type'],
    },
  });
  next();
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/bookings', bookingsRoutes);
app.use('/api/rooms', roomsRoutes);
app.use('/api/nfc', nfcRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/analytics', analyticsRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Socket.io for real-time updates
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });

  // Join room updates channel
  socket.on('subscribe:rooms', () => {
    socket.join('rooms');
  });

  // Join booking updates channel
  socket.on('subscribe:bookings', () => {
    socket.join('bookings');
  });
});

// Broadcast room status updates
async function broadcastRoomStatus() {
  try {
    const rooms = await Room.getAll();
    const roomsWithStatus = await Promise.all(
      rooms.map(async (room) => {
        const status = await Room.getCurrentStatus(room.id);
        return status;
      })
    );
    io.to('rooms').emit('room-status-update', roomsWithStatus);
  } catch (error) {
    console.error('Error broadcasting room status:', error);
  }
}

// Broadcast booking updates
function broadcastBookingUpdate(booking) {
  io.to('bookings').emit('booking-update', booking);
}

// Mark bookings as finished when meeting slot time is over (no auto-cancellation)
cron.schedule('*/5 * * * *', async () => {
  try {
    const now = new Date();
    const todayLocal = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const currentSlot = Booking.getSlotFromTime(now);
    const db = require('./config/database');
    const result = await db.query(
      `UPDATE bookings SET status = 'finished', updated_at = CURRENT_TIMESTAMP
       WHERE booking_date = $1
         AND status IN ('upcoming', 'ongoing')
         AND end_slot <= $2
       RETURNING id`,
      [todayLocal, currentSlot]
    );
    if (result.rows.length > 0) {
      console.log(`[CRON] Marked ${result.rows.length} booking(s) as finished (slot ended)`);
      broadcastRoomStatus();
      for (const row of result.rows) {
        const booking = await Booking.getById(row.id);
        if (booking) broadcastBookingUpdate(booking);
      }
    }
  } catch (error) {
    console.error('[CRON] Error marking finished bookings:', error);
  }
});

// Update room statuses periodically (every minute)
cron.schedule('* * * * *', async () => {
  try {
    await broadcastRoomStatus();
  } catch (error) {
    console.error('[CRON] Error updating room statuses:', error);
  }
});

// Make io available to routes
app.set('io', io);

// Global error handlers to prevent crashes
process.on('unhandledRejection', (reason, promise) => {
  console.error('[SERVER] Unhandled Rejection at:', promise, 'reason:', reason);
  // Don't exit - log and continue
});

process.on('uncaughtException', (error) => {
  console.error('[SERVER] Uncaught Exception:', error);
  console.error('[SERVER] Stack:', error.stack);
  // Don't exit immediately - let the server try to handle it
});

// Handle server errors
server.on('error', (error) => {
  console.error('[SERVER] Server error:', error);
  if (error.code === 'EADDRINUSE') {
    console.error(`[SERVER] Port ${PORT} is already in use. Please use a different port.`);
  }
});

const HOST = process.env.HOST || '0.0.0.0';
server.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = { app, io };
