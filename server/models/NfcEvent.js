const db = require('../config/database');

class NfcEvent {
  static async create(eventData) {
    const { room_id, user_id, booking_id, event_type, nfc_tag_id } = eventData;
    const result = await db.query(
      `INSERT INTO nfc_events (room_id, user_id, booking_id, event_type, nfc_tag_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [room_id, user_id, booking_id, event_type, nfc_tag_id]
    );
    return result.rows[0];
  }

  static async getByRoom(roomId, limit = 50) {
    const result = await db.query(
      `SELECT e.*, u.name as user_name, r.name as room_name
       FROM nfc_events e
       JOIN users u ON e.user_id = u.id
       JOIN rooms r ON e.room_id = r.id
       WHERE e.room_id = $1
       ORDER BY e.created_at DESC
       LIMIT $2`,
      [roomId, limit]
    );
    return result.rows;
  }

  static async getByUser(userId, limit = 50) {
    const result = await db.query(
      `SELECT e.*, r.name as room_name
       FROM nfc_events e
       JOIN rooms r ON e.room_id = r.id
       WHERE e.user_id = $1
       ORDER BY e.created_at DESC
       LIMIT $2`,
      [userId, limit]
    );
    return result.rows;
  }

  /**
   * Get the last NFC event for a user in a booking (for per-user toggle logic).
   * Returns { event_type } or null.
   */
  static async getLastEventForUserInBooking(bookingId, userId, client = null) {
    const q = client ? client.query.bind(client) : db.query.bind(db);
    const result = await q(
      `SELECT event_type FROM nfc_events
       WHERE booking_id = $1 AND user_id = $2
       ORDER BY created_at DESC LIMIT 1`,
      [bookingId, userId]
    );
    return result.rows[0] || null;
  }

  /**
   * Live occupancy = count of users who have check_in and no subsequent check_out for this booking.
   */
  static async getOccupancyForBooking(bookingId, client = null) {
    const q = client ? client.query.bind(client) : db.query.bind(db);
    const result = await q(
      `SELECT COUNT(*) AS occupancy
       FROM nfc_events e1
       WHERE e1.booking_id = $1 AND e1.event_type = 'check_in'
         AND NOT EXISTS (
           SELECT 1 FROM nfc_events e2
           WHERE e2.booking_id = e1.booking_id
             AND e2.user_id = e1.user_id
             AND e2.created_at > e1.created_at
             AND e2.event_type = 'check_out'
         )`,
      [bookingId]
    );
    return parseInt(result.rows[0].occupancy, 10);
  }

  /**
   * Insert nfc_event (for use inside transaction with client).
   */
  static async createWithClient(client, eventData) {
    const { room_id, user_id, booking_id, event_type, nfc_tag_id } = eventData;
    try {
      console.log('[NfcEvent] createWithClient called with:', { room_id, user_id, booking_id, event_type, nfc_tag_id });
      const result = await client.query(
        `INSERT INTO nfc_events (room_id, user_id, booking_id, event_type, nfc_tag_id)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [room_id, user_id, booking_id, event_type, nfc_tag_id]
      );
      console.log('[NfcEvent] ✅ Insert successful, returned:', result.rows[0]);
      return result.rows[0];
    } catch (error) {
      console.error('[NfcEvent] ❌ Insert failed:', error);
      console.error('[NfcEvent] Error code:', error.code);
      console.error('[NfcEvent] Error detail:', error.detail);
      console.error('[NfcEvent] Error hint:', error.hint);
      throw error;
    }
  }
}

module.exports = NfcEvent;
