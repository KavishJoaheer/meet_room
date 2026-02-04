const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const Booking = require('../models/Booking');
const Room = require('../models/Room');
const User = require('../models/User');
const emailService = require('../services/emailService');

// ==========================
// GET BOOKINGS
// ==========================

// Get all bookings for a user
router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { date } = req.query;
    const bookings = await Booking.getByUser(userId, date);
    res.json(bookings);
  } catch (error) {
    console.error('Error fetching user bookings:', error);
    res.status(500).json({ error: 'Failed to fetch bookings' });
  }
});

// Get bookings for a room on a specific date
router.get('/room/:roomId', async (req, res) => {
  try {
    const { roomId } = req.params;
    const { date } = req.query;

    if (!date) {
      return res.status(400).json({ error: 'Date parameter is required' });
    }

    const bookings = await Booking.getByRoomAndDate(roomId, date);
    res.json(bookings);
  } catch (error) {
    console.error('Error fetching room bookings:', error);
    res.status(500).json({ error: 'Failed to fetch bookings' });
  }
});

// Get available slots
router.get('/availability/:roomId', async (req, res) => {
  try {
    const { roomId } = req.params;
    const { date } = req.query;

    if (!date) {
      return res.status(400).json({ error: 'Date parameter is required' });
    }

    const availableSlots = await Booking.getAvailableSlots(roomId, date);
    res.json({
      availableSlots: availableSlots.map(slot => ({
        slot,
        time: Booking.getTimeFromSlot(slot)
      }))
    });
  } catch (error) {
    console.error('Error fetching availability:', error);
    res.status(500).json({ error: 'Failed to fetch availability' });
  }
});

// Get active bookings for today (dashboard; must be before GET /:id)
router.get('/active/today', async (req, res) => {
  try {
    const bookings = await Booking.getActiveBookings();
    res.json(bookings);
  } catch (error) {
    console.error('Error fetching active bookings:', error);
    res.status(500).json({ error: 'Failed to fetch active bookings' });
  }
});

// ==========================
// CREATE BOOKING
// ==========================

router.post(
  '/',
  authenticate,
  [
    body('room_id').isInt().withMessage('Room ID must be an integer'),
    body('user_id').isInt().withMessage('User ID must be an integer'),
    body('booking_date').isISO8601().withMessage('Invalid date format'),
    body('start_slot').isInt({ min: 0, max: 22 }),
    body('end_slot').isInt({ min: 1, max: 23 })
  ],
  async (req, res) => {
    console.log('[BOOKINGS] Creating booking:', req.body);

    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      let {
        room_id,
        user_id,
        booking_date,
        start_slot,
        end_slot,
        description,
        attendees
      } = req.body;

      // ==========================
      // NORMALIZE ATTENDEES
      // ==========================
      if (attendees) {
        if (Array.isArray(attendees)) {
          attendees = attendees.map(a => String(a).trim());
        } else if (typeof attendees === 'string') {
          attendees = attendees.split(',').map(a => a.trim());
        } else {
          attendees = [];
        }
      } else {
        attendees = [];
      }

      // ==========================
      // ROLE CHECK
      // ==========================
      const isAdmin = req.user.role === 'admin';
      if (!isAdmin && user_id !== req.user.id) {
        return res.status(403).json({
          error: 'You can only create bookings for yourself'
        });
      }

      if (end_slot <= start_slot) {
        return res.status(400).json({
          error: 'End slot must be after start slot'
        });
      }

      // ==========================
      // VALIDATE ROOM & USER
      // ==========================
      const room = await Room.getById(room_id);
      if (!room) return res.status(404).json({ error: 'Room not found' });

      const user = await User.getById(user_id);
      if (!user) return res.status(404).json({ error: 'User not found' });

      // ==========================
      // CHECK AVAILABILITY
      // ==========================
      const availableSlots = await Booking.getAvailableSlots(room_id, booking_date);
      const requestedSlots = Array.from(
        { length: end_slot - start_slot },
        (_, i) => start_slot + i
      );

      const isAvailable = requestedSlots.every(slot =>
        availableSlots.includes(slot)
      );

      if (!isAvailable) {
        return res.status(409).json({
          error: 'Time slots are not available'
        });
      }

      // ==========================
      // CREATE BOOKING
      // ==========================
      const booking = await Booking.create({
        room_id,
        user_id,
        booking_date,
        start_slot,
        end_slot,
        description,
        attendees
      });

      // ==========================
      // SMTP EMAIL (OPTIONAL)
      // ==========================
      if (attendees.length > 0) {
        const bookingFull = await Booking.getById(booking.id);
        emailService
          .sendMeetingInvitation(bookingFull, room, attendees)
          .catch(err =>
            console.error('[EMAIL] Invitation failed:', err.message)
          );
      }

      // ==========================
      // MICROSOFT GRAPH INVITE
      // Organizer must be the service mailbox (Exchange in Azure), not the app user.
      // App users (e.g. user@gmail.com) are not valid Graph users.
      // ==========================
      const serviceMailbox = process.env.GRAPH_SERVICE_MAILBOX;
      if (process.env.AZURE_CLIENT_ID && serviceMailbox && attendees.length > 0) {
        const dateOnly = booking_date.split('T')[0];
        const startDateTime = `${dateOnly}T${Booking.getTimeFromSlot(start_slot)}:00`;
        const endDateTime = `${dateOnly}T${Booking.getTimeFromSlot(end_slot)}:00`;

        const subject = `${room.name} - ${description || 'Meeting'}`;

        import('../services/graphService.js')
          .then(({ createOutlookMeeting }) =>
            createOutlookMeeting({
              organizerEmail: serviceMailbox,
              subject,
              description: description || '',
              startDateTime,
              endDateTime,
              attendees
            })
          )
          .then(() =>
            console.log('[GRAPH] Outlook invite sent for booking', booking.id)
          )
          .catch(err =>
            console.error('[GRAPH] Invite failed:', err.message)
          );
      }

      res.status(201).json(booking);
    } catch (error) {
      console.error('Error creating booking:', error);

      if (error.code === '23P01' || error.code === '23505') {
        return res.status(409).json({
          error: 'Booking conflict detected'
        });
      }

      res.status(500).json({
        error: 'Failed to create booking',
        message: error.message
      });
    }
  }
);

// ==========================
// GET BY ID
// ==========================
router.get('/:id', async (req, res) => {
  try {
    const booking = await Booking.getById(req.params.id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    res.json(booking);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch booking' });
  }
});

// ==========================
// CANCEL BOOKING (DELETE)
// ==========================
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const bookingId = parseInt(req.params.id, 10);
    if (Number.isNaN(bookingId)) {
      return res.status(400).json({ error: 'Invalid booking ID' });
    }

    const booking = await Booking.getById(bookingId);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const isAdmin = req.user.role === 'admin';
    const isCreator = booking.user_id === req.user.id;
    if (!isCreator && !isAdmin) {
      return res.status(403).json({
        error: 'You can only cancel your own bookings. Admins can cancel any booking.'
      });
    }

    if (booking.status === 'cancelled') {
      return res.status(400).json({
        error: 'Booking is already cancelled',
        currentStatus: booking.status
      });
    }

    const reason = req.body?.reason || 'Cancelled by user';
    const cancelled = await Booking.cancel(bookingId, reason);
    if (!cancelled) {
      return res.status(404).json({ error: 'Booking not found or cannot be cancelled' });
    }

    const room = await Room.getById(booking.room_id);
    if (room && booking.attendees) {
      const attendeeList = emailService.parseAttendees(booking.attendees);
      const bookingForEmail = {
        ...cancelled,
        user_name: booking.user_name,
        booking_date: booking.booking_date,
        cancellation_reason: reason
      };
      attendeeList.forEach(attendeeEmail =>
        emailService
          .sendCancellationNotification(bookingForEmail, room, attendeeEmail)
          .catch(err => console.error('[EMAIL] Cancellation notify failed:', err.message))
      );
    }

    res.json({
      ...cancelled,
      message: 'Booking cancelled successfully. Attendees have been notified.'
    });
  } catch (error) {
    console.error('Error cancelling booking:', error);
    res.status(500).json({
      error: 'Failed to cancel booking',
      message: error.message
    });
  }
});

module.exports = router;
