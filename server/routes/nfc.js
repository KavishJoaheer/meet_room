const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const db = require('../config/database');
const Room = require('../models/Room');
const Booking = require('../models/Booking');
const NfcEvent = require('../models/NfcEvent');
const { parseAttendees } = require('../services/emailService');

/**
 * POST /api/nfc/scan — NFC check-in/check-out with explicit meeting selection.
 *
 * Body: { "booking_id": 4, "nfc_tag_id": "NFC_ROOM_A_001" }
 * User from JWT. Validates: booking exists, user is host or attendee, booking not cancelled/completed,
 * room from nfc_tag_id matches booking's room, current time in [start_slot, end_slot).
 * Per-user toggle from nfc_events: none/check_out → CHECK-IN; check_in → CHECK-OUT.
 */
router.post('/scan',
  authenticate,
  [
    body('booking_id').isInt({ min: 1 }).withMessage('booking_id is required'),
    body('nfc_tag_id').notEmpty().withMessage('nfc_tag_id is required'),
  ],
  async (req, res) => {
    try {
      console.log('[NFC] ========== NFC SCAN REQUEST ==========');
      console.log('[NFC] Timestamp:', new Date().toISOString());
      console.log('[NFC] Request body:', JSON.stringify(req.body, null, 2));
      console.log('[NFC] User ID:', req.user?.id);
      console.log('[NFC] User email:', req.user?.email);
      console.log('[NFC] Headers:', {
        authorization: req.headers.authorization ? 'Bearer ***' : 'none',
        'content-type': req.headers['content-type'],
      });

      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        console.log('[NFC] ❌ Validation errors:', errors.array());
        return res.status(400).json({ error: 'Validation failed', errors: errors.array() });
      }
      const rawBookingId = req.body.booking_id;
      const bookingId = typeof rawBookingId === 'number' ? rawBookingId : parseInt(String(rawBookingId), 10);
      if (!Number.isInteger(bookingId) || bookingId < 1) {
        console.log('[NFC] ❌ Invalid booking_id:', rawBookingId);
        return res.status(400).json({ error: 'booking_id must be a positive integer' });
      }
      const { nfc_tag_id } = req.body;
      const userId = req.user.id;
      const userEmail = req.user.email || null;
      
      console.log('[NFC] Processing scan:', { bookingId, nfc_tag_id, userId, userEmail });

      const booking = await Booking.getById(bookingId);
      if (!booking) {
        console.log('[NFC] ❌ Booking not found:', bookingId);
        return res.status(404).json({ error: 'Booking not found' });
      }
      console.log('[NFC] ✅ Booking found:', { id: booking.id, status: booking.status, room_id: booking.room_id, user_id: booking.user_id });

      if (booking.status === 'cancelled' || booking.status === 'finished') {
        console.log('[NFC] ❌ Booking not available:', booking.status);
        return res.status(400).json({ error: 'This meeting is not available for check-in.' });
      }

      const isHost = booking.user_id === userId;
      const attendeeEmails = parseAttendees(booking.attendees || '');
      const isAttendee = userEmail && attendeeEmails.includes(userEmail);
      console.log('[NFC] Authorization check:', { isHost, isAttendee, attendeeEmails, userEmail });
      if (!isHost && !isAttendee) {
        console.log('[NFC] ❌ User not authorized for booking');
        return res.status(403).json({ error: 'You are not authorized for this meeting.' });
      }

      const room = await Room.getByNfcTag(nfc_tag_id);
      if (!room) {
        console.log('[NFC] ❌ Room not found for NFC tag:', nfc_tag_id);
        return res.status(400).json({ error: 'This NFC tag does not belong to the selected room.' });
      }
      console.log('[NFC] ✅ Room found:', { id: room.id, name: room.name, nfc_tag_id: room.nfc_tag_id });
      
      if (room.id !== booking.room_id) {
        console.log('[NFC] ❌ Room mismatch:', { booking_room_id: booking.room_id, scanned_room_id: room.id });
        return res.status(400).json({ error: 'This NFC tag does not belong to the selected room.' });
      }

      // Compare dates properly: handle timezone issues
      // Get today's date in local timezone (YYYY-MM-DD)
      const now = new Date();
      const todayLocal = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      
      // Convert booking_date to local date string (handle Date objects, strings, etc.)
      let bookingDateStr;
      if (booking.booking_date instanceof Date) {
        // Use local date components to avoid timezone issues
        const bd = booking.booking_date;
        bookingDateStr = `${bd.getFullYear()}-${String(bd.getMonth() + 1).padStart(2, '0')}-${String(bd.getDate()).padStart(2, '0')}`;
      } else if (typeof booking.booking_date === 'string') {
        // Extract YYYY-MM-DD from string (handle various formats)
        bookingDateStr = booking.booking_date.split('T')[0].split(' ')[0];
      } else {
        // Fallback: parse and use local date
        const bd = new Date(booking.booking_date);
        bookingDateStr = `${bd.getFullYear()}-${String(bd.getMonth() + 1).padStart(2, '0')}-${String(bd.getDate()).padStart(2, '0')}`;
      }
      const isToday = bookingDateStr === todayLocal;
      
      // Time window validation:
      // - Allow 15 minutes before booking starts (grace period)
      // - Allow check-in even if late (up to end time)
      // - Reject if meeting is completely over (past end time)
      const currentSlot = Booking.getSlotFromTime(now);
      
      // Calculate actual times for precise grace period check
      const startSlotMinutes = 510 + (booking.start_slot * 30); // 08:30 + slot * 30min
      const endSlotMinutes = 510 + (booking.end_slot * 30);
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      
      // Allow scanning 15 minutes before booking starts (grace period)
      const gracePeriodMinutes = 15;
      const earliestAllowedMinutes = startSlotMinutes - gracePeriodMinutes;
      
      // Allow check-in during booking window OR up to end time (even if late)
      // But reject if completely past end time
      // Note: Using <= endSlotMinutes to allow check-in up to the exact end time
      const inTimeWindow = currentMinutes >= earliestAllowedMinutes && currentMinutes <= endSlotMinutes;
      
      console.log('[NFC] Time validation:', { 
        todayLocal, 
        bookingDateRaw: booking.booking_date, 
        bookingDateStr, 
        isToday, 
        currentSlot, 
        currentMinutes,
        start_slot: booking.start_slot,
        startSlotMinutes,
        end_slot: booking.end_slot,
        endSlotMinutes,
        earliestAllowedMinutes,
        gracePeriodMinutes,
        inTimeWindow 
      });
      if (!isToday || !inTimeWindow) {
        let errorMessage;
        let reason;
        
        if (!isToday) {
          reason = `not today (booking: ${bookingDateStr}, today: ${todayLocal})`;
          errorMessage = `This meeting is scheduled for ${bookingDateStr}, but today is ${todayLocal}. Please select a meeting for today.`;
        } else if (currentMinutes < earliestAllowedMinutes) {
          reason = `too early (booking starts at ${Booking.getTimeFromSlot(booking.start_slot)}, grace period: ${gracePeriodMinutes}min)`;
          errorMessage = `Too early to check in. This meeting starts at ${Booking.getTimeFromSlot(booking.start_slot)}. You can check in ${gracePeriodMinutes} minutes before.`;
        } else {
          reason = 'booking has ended';
          errorMessage = `This meeting has ended (${Booking.getTimeFromSlot(booking.start_slot)} - ${Booking.getTimeFromSlot(booking.end_slot)}).`;
        }
        
        console.log('[NFC] ❌ No active time window', { 
          reason,
          bookingDateStr,
          todayLocal,
          currentSlot,
          currentMinutes,
          slotRange: `${booking.start_slot}-${booking.end_slot}`,
          timeRange: `${Booking.getTimeFromSlot(booking.start_slot)}-${Booking.getTimeFromSlot(booking.end_slot)}`
        });
        return res.status(400).json({ error: errorMessage });
      }
      
      console.log('[NFC] ✅ All validations passed, starting transaction...');

      // All database operations in a transaction for atomicity
      const client = await db.connect();
      try {
        await client.query('BEGIN');

        // Determine action: per-user toggle based on last NFC event for this user+booking
        // This allows each attendee to independently check in/out
        const lastRow = await NfcEvent.getLastEventForUserInBooking(bookingId, userId, client);
        const lastEventType = lastRow ? lastRow.event_type : null;
        // If last event was check_in → check_out; otherwise (none or check_out) → check_in
        const action = lastEventType === 'check_in' ? 'check_out' : 'check_in';

        // Always log the NFC event for audit trail
        console.log('[NFC] Inserting nfc_event:', {
          room_id: room.id,
          user_id: userId,
          booking_id: bookingId,
          event_type: action,
          nfc_tag_id,
        });
        const nfcEvent = await NfcEvent.createWithClient(client, {
          room_id: room.id,
          user_id: userId,
          booking_id: bookingId,
          event_type: action,
          nfc_tag_id,
        });
        console.log('[NFC] ✅ nfc_event inserted:', nfcEvent);

        if (action === 'check_in') {
          // CHECK-IN: Set checked_in_at if NULL, update status to 'ongoing' if 'upcoming'
          await client.query(
            `UPDATE bookings SET
               checked_in_at = COALESCE(checked_in_at, CURRENT_TIMESTAMP),
               updated_at = CURRENT_TIMESTAMP,
               status = CASE WHEN status = 'upcoming' THEN 'ongoing' ELSE status END
             WHERE id = $1`,
            [bookingId]
          );
        } else {
          // CHECK-OUT: Set checked_out_at if NULL
          await client.query(
            `UPDATE bookings SET
               checked_out_at = COALESCE(checked_out_at, CURRENT_TIMESTAMP),
               updated_at = CURRENT_TIMESTAMP
             WHERE id = $1`,
            [bookingId]
          );
          // If all users have checked out (occupancy = 0), mark booking as finished
          const occupancy = await NfcEvent.getOccupancyForBooking(bookingId, client);
          if (occupancy === 0) {
            await client.query(
              `UPDATE bookings SET status = 'finished', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
              [bookingId]
            );
          }
        }

        const occupancy = await NfcEvent.getOccupancyForBooking(bookingId, client);
        await client.query('COMMIT');

        // Verify the update by fetching the booking
        const updatedBooking = await Booking.getById(bookingId);
        console.log(`[NFC] ✅ Transaction committed. Booking ${bookingId}: action=${action}, checked_in_at=${updatedBooking?.checked_in_at}, checked_out_at=${updatedBooking?.checked_out_at}, status=${updatedBooking?.status}`);

        const timestamp = new Date().toISOString();
        // Return clear success message for UI feedback
        const message = action === 'check_in' 
          ? 'You have successfully checked in' 
          : 'You have successfully checked out';
        const payload = {
          action, // 'check_in' | 'check_out'
          message, // Clear success message for UI
          booking_id: bookingId,
          room: room.name,
          occupancy,
          timestamp,
        };
        console.log('[NFC] ✅ Sending success response:', JSON.stringify(payload, null, 2));
        res.json(payload);
        console.log('[NFC] ✅ Response sent successfully');
        console.log('[NFC] ========== NFC SCAN COMPLETE ==========');

        const io = req.app.get('io');
        if (io) {
          const emitPayload = { booking_id: bookingId, room: room.name, occupancy };
          console.log('[NFC] Emitting Socket.IO events:', emitPayload);
          io.to('rooms').emit('room-status-update', emitPayload);
          io.to('bookings').emit('booking-update', emitPayload);
          io.to('bookings').emit('occupancy-update', emitPayload);
        }
      } catch (txErr) {
        console.error('[NFC] ❌ Transaction error, rolling back:', txErr);
        console.error('[NFC] Error stack:', txErr.stack);
        await client.query('ROLLBACK').catch(rollbackErr => {
          console.error('[NFC] ❌ Rollback failed:', rollbackErr);
        });
        throw txErr;
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('[NFC] ========== NFC SCAN ERROR ==========');
      console.error('[NFC] Timestamp:', new Date().toISOString());
      console.error('[NFC] Error:', error);
      console.error('[NFC] Error message:', error.message);
      console.error('[NFC] Error code:', error.code);
      console.error('[NFC] Error stack:', error.stack);
      console.error('[NFC] Headers sent:', res.headersSent);
      if (!res.headersSent) {
        console.error('[NFC] Sending error response to client');
        res.status(500).json({
          error: 'Failed to process NFC scan',
          message: error.message,
        });
      } else {
        console.error('[NFC] ⚠️ Cannot send error response - headers already sent');
      }
      console.error('[NFC] =====================================');
    }
  }
);

/**
 * Legacy NFC check-in/check-out (booking-level; prefer POST /api/nfc/scan for per-user toggle).
 *
 * POST /api/nfc/checkin
 * Headers: Authorization: Bearer <jwt-token>
 * Body: { "nfc_tag_id": "NFC_ROOM_A_001" }
 */
router.post('/checkin',
  authenticate, // Require JWT authentication
  [
    body('nfc_tag_id').notEmpty().withMessage('NFC tag ID is required'),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ 
          success: false,
          error: 'Validation failed',
          errors: errors.array() 
        });
      }

      const { nfc_tag_id } = req.body;
      const userId = req.user.id; // From JWT token

      console.log(`[NFC] Check-in/out request from user ${userId} for NFC tag: ${nfc_tag_id}`);

      // Step 1: Find room by NFC tag
      const room = await Room.getByNfcTag(nfc_tag_id);
      if (!room) {
        console.log(`[NFC] ❌ Room not found for NFC tag: ${nfc_tag_id}`);
        return res.status(404).json({ 
          success: false,
          error: 'Room not found for this NFC tag',
          nfc_tag_id 
        });
      }
      console.log(`[NFC] ✅ Room found: ${room.name} (ID: ${room.id})`);

      // Step 2: Find active meeting for this room
      const activeBooking = await Booking.getActiveBookingForRoom(room.id);
      
      if (!activeBooking) {
        console.log(`[NFC] ❌ No active meeting found for room ${room.name}`);
        return res.status(404).json({ 
          success: false,
          error: 'No active meeting for this room',
          room: {
            id: room.id,
            name: room.name,
            status: room.status
          }
        });
      }
      console.log(`[NFC] ✅ Active meeting found: Booking ID ${activeBooking.id}, Status: ${activeBooking.status}, Checked in: ${!!activeBooking.checked_in_at}`);

      // Step 3: Determine if check-in or check-out
      let result;
      let eventType;
      let roomStatus;

      if (!activeBooking.checked_in_at && activeBooking.status === 'upcoming') {
        // Check-in: Meeting exists but not checked in yet
        console.log(`[NFC] Performing check-in for booking ${activeBooking.id}`);
        result = await Booking.checkIn(activeBooking.id);
        roomStatus = await Room.updateStatus(room.id, 'in_use');
        eventType = 'check_in';
        console.log(`[NFC] ✅ Check-in successful`);
      } else if (activeBooking.checked_in_at && activeBooking.status === 'ongoing') {
        // Check-out: Meeting is checked in, perform check-out
        console.log(`[NFC] Performing check-out for booking ${activeBooking.id}`);
        result = await Booking.checkOut(activeBooking.id);
        roomStatus = await Room.updateStatus(room.id, 'available');
        eventType = 'check_out';
        console.log(`[NFC] ✅ Check-out successful`);
      } else {
        console.log(`[NFC] ❌ Invalid booking state: status=${activeBooking.status}, checked_in_at=${activeBooking.checked_in_at}`);
        return res.status(400).json({ 
          success: false,
          error: 'Invalid booking state for check-in/check-out',
          booking: {
            id: activeBooking.id,
            status: activeBooking.status,
            checked_in_at: activeBooking.checked_in_at,
            checked_out_at: activeBooking.checked_out_at
          }
        });
      }

      // Step 4: Log NFC event
      await NfcEvent.create({
        room_id: room.id,
        user_id: userId,
        booking_id: activeBooking.id,
        event_type: eventType,
        nfc_tag_id: nfc_tag_id
      });
      console.log(`[NFC] ✅ NFC event logged: ${eventType}`);

      // Step 5: Return success response
      res.json({
        success: true,
        event: eventType,
        message: eventType === 'check_in' 
          ? `Checked in to ${room.name}` 
          : `Checked out of ${room.name}`,
        booking: {
          id: result.id,
          room_name: activeBooking.room_name,
          status: result.status,
          checked_in_at: result.checked_in_at,
          checked_out_at: result.checked_out_at
        },
        room: {
          id: room.id,
          name: room.name,
          status: roomStatus.status
        }
      });
    } catch (error) {
      console.error('[NFC] ❌ Error processing NFC check-in/out:', error);
      console.error('[NFC] Error stack:', error.stack);
      res.status(500).json({ 
        success: false,
        error: 'Failed to process NFC scan',
        message: error.message 
      });
    }
  }
);

// Get NFC events for a room
router.get('/events/room/:roomId', async (req, res) => {
  try {
    const { roomId } = req.params;
    const limit = parseInt(req.query.limit) || 50;
    const events = await NfcEvent.getByRoom(roomId, limit);
    res.json(events);
  } catch (error) {
    console.error('Error fetching NFC events:', error);
    res.status(500).json({ error: 'Failed to fetch NFC events' });
  }
});

// Get NFC events for a user
router.get('/events/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const limit = parseInt(req.query.limit) || 50;
    const events = await NfcEvent.getByUser(userId, limit);
    res.json(events);
  } catch (error) {
    console.error('Error fetching NFC events:', error);
    res.status(500).json({ error: 'Failed to fetch NFC events' });
  }
});

module.exports = router;
