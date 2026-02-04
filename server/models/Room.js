const db = require('../config/database');

class Room {
  static async getAll() {
    const result = await db.query('SELECT * FROM rooms ORDER BY name');
    return result.rows;
  }

  static async getById(id) {
    const result = await db.query('SELECT * FROM rooms WHERE id = $1', [id]);
    return result.rows[0];
  }

  static async getByNfcTag(nfcTagId) {
    const result = await db.query('SELECT * FROM rooms WHERE nfc_tag_id = $1', [nfcTagId]);
    return result.rows[0];
  }

  static async updateStatus(id, status) {
    const result = await db.query(
      'UPDATE rooms SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *',
      [status, id]
    );
    return result.rows[0];
  }

  static async getCurrentStatus(id) {
    // Get current booking status for a room
    const result = await db.query(`
      SELECT 
        r.*,
        b.id as booking_id,
        b.status as booking_status,
        b.start_slot,
        b.end_slot,
        b.checked_in_at,
        u.name as user_name
      FROM rooms r
      LEFT JOIN bookings b ON r.id = b.room_id 
        AND b.booking_date = CURRENT_DATE 
        AND b.status IN ('upcoming', 'ongoing')
        AND (
          (EXTRACT(HOUR FROM CURRENT_TIME) * 2 + FLOOR(EXTRACT(MINUTE FROM CURRENT_TIME) / 30)) 
          BETWEEN b.start_slot AND b.end_slot - 1
        )
      LEFT JOIN users u ON b.user_id = u.id
      WHERE r.id = $1
      ORDER BY b.start_slot DESC
      LIMIT 1
    `, [id]);
    return result.rows[0];
  }
}

module.exports = Room;
