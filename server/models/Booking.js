const db = require('../config/database');

class Booking {
  static async create(bookingData) {
    const { room_id, user_id, booking_date, start_slot, end_slot, description, attendees } = bookingData;
    const result = await db.query(
      `INSERT INTO bookings (room_id, user_id, booking_date, start_slot, end_slot, description, attendees, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'upcoming')
       RETURNING *`,
      [room_id, user_id, booking_date, start_slot, end_slot, description, attendees]
    );
    return result.rows[0];
  }

  static async getById(id) {
    const result = await db.query(`
      SELECT b.*, r.name as room_name, r.nfc_tag_id, u.name as user_name, u.email
      FROM bookings b
      JOIN rooms r ON b.room_id = r.id
      JOIN users u ON b.user_id = u.id
      WHERE b.id = $1
    `, [id]);
    return result.rows[0];
  }

  static async getByUser(userId, date = null) {
    // Get user email for attendee matching
    const userResult = await db.query('SELECT email FROM users WHERE id = $1', [userId]);
    const userEmail = userResult.rows[0]?.email || '';
    
    // Include per-user check-in status from nfc_events
    // A user is checked in if they have a check_in event without a later check_out event
    let query = `
      SELECT 
        b.*, 
        r.name as room_name, 
        u.name as user_name,
        CASE 
          WHEN EXISTS (
            SELECT 1 FROM nfc_events e1
            WHERE e1.booking_id = b.id 
              AND e1.user_id = $1
              AND e1.event_type = 'check_in'
              AND NOT EXISTS (
                SELECT 1 FROM nfc_events e2
                WHERE e2.booking_id = e1.booking_id
                  AND e2.user_id = e1.user_id
                  AND e2.created_at > e1.created_at
                  AND e2.event_type = 'check_out'
              )
          ) THEN true
          ELSE false
        END as user_checked_in
      FROM bookings b
      JOIN rooms r ON b.room_id = r.id
      JOIN users u ON b.user_id = u.id
      WHERE (b.user_id = $1
    `;
    const params = [userId];
    
    // Also include bookings where user is an attendee (if attendees field contains user's email)
    if (userEmail) {
      query += ` OR (b.attendees IS NOT NULL AND b.attendees LIKE $${params.length + 1})`;
      params.push(`%${userEmail}%`);
    }
    query += ')';
    
    if (date) {
      query += ` AND b.booking_date = $${params.length + 1}`;
      params.push(date);
    }
    
    query += ' ORDER BY b.booking_date DESC, b.start_slot ASC';
    const result = await db.query(query, params);
    return result.rows;
  }

  static async getByRoomAndDate(roomId, date) {
    const result = await db.query(
      `SELECT b.*, u.name as user_name, u.email
       FROM bookings b
       JOIN users u ON b.user_id = u.id
       WHERE b.room_id = $1 AND b.booking_date = $2
       ORDER BY b.start_slot ASC`,
      [roomId, date]
    );
    return result.rows;
  }

  static async getActiveBookings(date = null) {
    const targetDate = date || new Date().toISOString().split('T')[0];
    const result = await db.query(
      `SELECT b.*, r.name as room_name, r.nfc_tag_id, u.name as user_name, u.email
       FROM bookings b
       JOIN rooms r ON b.room_id = r.id
       JOIN users u ON b.user_id = u.id
       WHERE b.booking_date = $1 AND b.status IN ('upcoming', 'ongoing')
       ORDER BY b.start_slot ASC`,
      [targetDate]
    );
    return result.rows;
  }

  static async checkIn(bookingId) {
    const result = await db.query(
      `UPDATE bookings 
       SET status = 'ongoing', checked_in_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND status = 'upcoming'
       RETURNING *`,
      [bookingId]
    );
    return result.rows[0];
  }

  static async checkOut(bookingId) {
    const result = await db.query(
      `UPDATE bookings 
       SET status = 'finished', checked_out_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND status = 'ongoing'
       RETURNING *`,
      [bookingId]
    );
    return result.rows[0];
  }

  static async cancel(bookingId, reason = 'Cancelled by organizer') {
    const result = await db.query(
      `UPDATE bookings 
       SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP, 
           cancellation_reason = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND status IN ('upcoming', 'ongoing', 'finished')
       RETURNING *`,
      [bookingId, reason]
    );
    return result.rows[0];
  }

  static async getUpcomingWithoutCheckIn(gracePeriodMinutes = 15) {
    const currentTime = new Date();
    const currentHours = currentTime.getHours();
    const currentMinutes = currentTime.getMinutes();
    const currentTotalMinutes = currentHours * 60 + currentMinutes;
    
    // Calculate the cutoff time: booking start time + grace period
    // Booking start time = 510 (08:30) + start_slot * 30 minutes
    // We only cancel if current time > (booking start time + grace period)
    // This means: currentTotalMinutes > (510 + start_slot * 30 + gracePeriodMinutes)
    
    // Check for bookings without check-in:
    // 1. Booking-level checked_in_at is NULL
    // 2. AND no NFC check-in events exist for this booking (to handle NFC check-ins)
    // 3. AND current time is past booking start time + grace period
    // 4. AND booking was created at least 2 minutes ago (prevent cancelling brand new bookings)
    const twoMinutesAgo = new Date(currentTime.getTime() - 2 * 60 * 1000);
    const result = await db.query(
      `SELECT b.*, r.name as room_name, u.name as user_name, u.email
       FROM bookings b
       JOIN rooms r ON b.room_id = r.id
       JOIN users u ON b.user_id = u.id
       WHERE b.booking_date = CURRENT_DATE
         AND b.status = 'upcoming'
         AND b.checked_in_at IS NULL
         AND NOT EXISTS (
           SELECT 1 FROM nfc_events e
           WHERE e.booking_id = b.id
             AND e.event_type = 'check_in'
         )
         AND ($1 > (510 + b.start_slot * 30 + $2))
         AND b.created_at < $3`,
      [currentTotalMinutes, gracePeriodMinutes, twoMinutesAgo]
    );
    
    // Log which bookings are being considered for cancellation
    if (result.rows.length > 0) {
      console.log(`[AUTO-CANCELLATION] Found ${result.rows.length} booking(s) without check-in:`, 
        result.rows.map(b => {
          const startTime = this.getTimeFromSlot(b.start_slot);
          const startTotalMinutes = 510 + b.start_slot * 30;
          const graceEndMinutes = startTotalMinutes + gracePeriodMinutes;
          const graceEndTime = `${Math.floor(graceEndMinutes / 60)}:${String(graceEndMinutes % 60).padStart(2, '0')}`;
          return `Booking ${b.id} (${b.room_name}, ${startTime}, grace until ${graceEndTime}, current: ${currentHours}:${String(currentMinutes).padStart(2, '0')})`;
        }).join(', ')
      );
    }
    
    return result.rows;
  }

  static async getActiveBookingForUser(userId, roomId) {
    const currentDate = new Date().toISOString().split('T')[0];
    const currentSlot = this.getSlotFromTime(new Date());
    
    const result = await db.query(
      `SELECT b.*, r.name as room_name
       FROM bookings b
       JOIN rooms r ON b.room_id = r.id
       WHERE b.user_id = $1 
         AND b.room_id = $2
         AND b.booking_date = $3
         AND b.status IN ('upcoming', 'ongoing')
         AND $4 BETWEEN b.start_slot AND b.end_slot - 1
       ORDER BY b.start_slot DESC
       LIMIT 1`,
      [userId, roomId, currentDate, currentSlot]
    );
    return result.rows[0];
  }

  /**
   * Get the current active booking for a room (any user)
   * Used for NFC check-in/check-out
   */
  static async getActiveBookingForRoom(roomId) {
    const currentDate = new Date().toISOString().split('T')[0];
    const currentSlot = this.getSlotFromTime(new Date());
    
    const result = await db.query(
      `SELECT b.*, r.name as room_name, r.nfc_tag_id, u.name as user_name, u.email
       FROM bookings b
       JOIN rooms r ON b.room_id = r.id
       JOIN users u ON b.user_id = u.id
       WHERE b.room_id = $1
         AND b.booking_date = $2
         AND b.status IN ('upcoming', 'ongoing')
         AND $3 BETWEEN b.start_slot AND b.end_slot - 1
       ORDER BY b.start_slot DESC
       LIMIT 1`,
      [roomId, currentDate, currentSlot]
    );
    return result.rows[0];
  }

  // Helper: Convert time to slot index (08:30 = 0, 09:00 = 1, etc.)
  static getSlotFromTime(time) {
    const hours = time.getHours();
    const minutes = time.getMinutes();
    // First slot is 08:30, so we subtract 8.5 hours worth of slots
    const totalMinutes = hours * 60 + minutes;
    const slot = Math.floor((totalMinutes - 510) / 30); // 510 = 8.5 * 60
    return Math.max(0, slot);
  }

  // Helper: Convert slot index to time string
  static getTimeFromSlot(slot) {
    const totalMinutes = 510 + (slot * 30); // 08:30 + slot * 30min
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  }

  // Get all available time slots for a room on a given date
  static async getAvailableSlots(roomId, date) {
    const bookings = await this.getByRoomAndDate(roomId, date);
    const bookedSlots = new Set();
    
    bookings.forEach(booking => {
      if (booking.status !== 'cancelled') {
        for (let i = booking.start_slot; i < booking.end_slot; i++) {
          bookedSlots.add(i);
        }
      }
    });

    // All slots from 08:30 (0) to 20:00 (23 slots total: 0-22)
    const allSlots = Array.from({ length: 23 }, (_, i) => i);
    const availableSlots = allSlots.filter(slot => !bookedSlots.has(slot));
    
    return availableSlots;
  }
}

module.exports = Booking;
