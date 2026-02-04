const express = require('express');
const router = express.Router();
const db = require('../config/database');
const Booking = require('../models/Booking');

// Get dashboard analytics
router.get('/dashboard', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const dateFilter = startDate && endDate 
      ? `WHERE b.booking_date BETWEEN $1 AND $2`
      : `WHERE b.booking_date >= CURRENT_DATE - INTERVAL '30 days'`;
    
    const params = startDate && endDate ? [startDate, endDate] : [];

    // Total rooms
    const roomsResult = await db.query('SELECT COUNT(*) as total FROM rooms');
    const totalRooms = parseInt(roomsResult.rows[0].total);

    // Active/Occupied rooms (today)
    const activeRoomsResult = await db.query(`
      SELECT COUNT(DISTINCT r.id) as active_count
      FROM rooms r
      JOIN bookings b ON r.id = b.room_id
      WHERE b.booking_date = CURRENT_DATE
        AND b.status IN ('upcoming', 'ongoing')
    `);
    const activeRooms = parseInt(activeRoomsResult.rows[0].active_count);

    const occupiedRoomsResult = await db.query(`
      SELECT COUNT(DISTINCT r.id) as occupied_count
      FROM rooms r
      JOIN bookings b ON r.id = b.room_id
      WHERE b.booking_date = CURRENT_DATE
        AND b.status = 'ongoing'
        AND b.checked_in_at IS NOT NULL
    `);
    const occupiedRooms = parseInt(occupiedRoomsResult.rows[0].occupied_count);

    // Room utilization
    const utilizationResult = await db.query(`
      SELECT 
        r.id,
        r.name,
        COUNT(b.id) as total_bookings,
        COUNT(CASE WHEN b.status = 'cancelled' THEN 1 END) as cancelled_count,
        COUNT(CASE WHEN b.status IN ('ongoing', 'finished') AND b.checked_in_at IS NOT NULL THEN 1 END) as used_count
      FROM rooms r
      LEFT JOIN bookings b ON r.id = b.room_id ${dateFilter.replace('b.', 'b.')}
      GROUP BY r.id, r.name
      ORDER BY r.name
    `, params);

    // Peak usage times
    const peakTimesResult = await db.query(`
      SELECT 
        b.start_slot,
        COUNT(*) as booking_count
      FROM bookings b
      ${dateFilter}
      AND b.status != 'cancelled'
      GROUP BY b.start_slot
      ORDER BY booking_count DESC
      LIMIT 5
    `, params);

    const peakTimes = peakTimesResult.rows.map(row => ({
      slot: row.start_slot,
      time: Booking.getTimeFromSlot(row.start_slot),
      count: parseInt(row.booking_count)
    }));

    // Cancellation rate
    const cancellationResult = await db.query(`
      SELECT 
        COUNT(*) FILTER (WHERE b.status = 'cancelled') as cancelled,
        COUNT(*) as total
      FROM bookings b
      ${dateFilter}
    `, params);

    const cancellationRate = cancellationResult.rows[0].total > 0
      ? (parseInt(cancellationResult.rows[0].cancelled) / parseInt(cancellationResult.rows[0].total)) * 100
      : 0;

    res.json({
      totalRooms,
      activeRooms,
      occupiedRooms,
      roomUtilization: utilizationResult.rows.map(row => ({
        roomId: row.id,
        roomName: row.name,
        totalBookings: parseInt(row.total_bookings),
        cancelledCount: parseInt(row.cancelled_count),
        usedCount: parseInt(row.used_count),
        utilizationRate: row.total_bookings > 0 
          ? ((parseInt(row.used_count) / parseInt(row.total_bookings)) * 100).toFixed(2)
          : 0
      })),
      peakUsageTimes: peakTimes,
      cancellationRate: cancellationRate.toFixed(2)
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

// Get timeline data for a specific date
router.get('/timeline', async (req, res) => {
  try {
    const { date } = req.query;
    const targetDate = date || new Date().toISOString().split('T')[0];

    // Get all rooms
    const roomsResult = await db.query('SELECT * FROM rooms ORDER BY name');
    const rooms = roomsResult.rows;

    // Get all bookings for the date
    const bookingsResult = await db.query(`
      SELECT b.*, u.name as user_name, u.email
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      WHERE b.booking_date = $1
      ORDER BY b.room_id, b.start_slot
    `, [targetDate]);

    const bookings = bookingsResult.rows;

    // Structure data for timeline view
    const timelineData = rooms.map(room => {
      const roomBookings = bookings
        .filter(b => b.room_id === room.id && b.status !== 'cancelled')
        .map(b => ({
          id: b.id,
          startSlot: b.start_slot,
          endSlot: b.end_slot,
          startTime: Booking.getTimeFromSlot(b.start_slot),
          endTime: Booking.getTimeFromSlot(b.end_slot),
          user_name: b.user_name,
          description: b.description,
          status: b.status,
          checked_in_at: b.checked_in_at
        }));

      return {
        roomId: room.id,
        roomName: room.name,
        capacity: room.capacity,
        status: room.status,
        bookings: roomBookings
      };
    });

    res.json({
      date: targetDate,
      rooms: timelineData,
      timeSlots: Array.from({ length: 23 }, (_, i) => ({
        slot: i,
        time: Booking.getTimeFromSlot(i)
      }))
    });
  } catch (error) {
    console.error('Error fetching timeline:', error);
    res.status(500).json({ error: 'Failed to fetch timeline data' });
  }
});

module.exports = router;
