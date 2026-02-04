const express = require('express');
const router = express.Router();
const Room = require('../models/Room');
const Booking = require('../models/Booking');

// Get all rooms
router.get('/', async (req, res) => {
  try {
    const rooms = await Room.getAll();
    res.json(rooms);
  } catch (error) {
    console.error('Error fetching rooms:', error);
    res.status(500).json({ error: 'Failed to fetch rooms' });
  }
});

// Get room by ID
router.get('/:id', async (req, res) => {
  try {
    const room = await Room.getById(req.params.id);
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }
    res.json(room);
  } catch (error) {
    console.error('Error fetching room:', error);
    res.status(500).json({ error: 'Failed to fetch room' });
  }
});

// Get room current status with active booking
router.get('/:id/status', async (req, res) => {
  try {
    const room = await Room.getCurrentStatus(req.params.id);
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }
    res.json(room);
  } catch (error) {
    console.error('Error fetching room status:', error);
    res.status(500).json({ error: 'Failed to fetch room status' });
  }
});

// Get room availability for a date
router.get('/:id/availability', async (req, res) => {
  try {
    const { id } = req.params;
    const { date } = req.query;
    
    if (!date) {
      return res.status(400).json({ error: 'Date parameter is required' });
    }
    
    const availableSlots = await Booking.getAvailableSlots(id, date);
    const slotsWithTimes = availableSlots.map(slot => ({
      slot,
      time: Booking.getTimeFromSlot(slot),
      available: true
    }));
    
    // Get booked slots for context
    const bookings = await Booking.getByRoomAndDate(id, date);
    const bookedSlots = bookings
      .filter(b => b.status !== 'cancelled')
      .map(b => ({
        slot: b.start_slot,
        endSlot: b.end_slot,
        time: Booking.getTimeFromSlot(b.start_slot),
        endTime: Booking.getTimeFromSlot(b.end_slot),
        booking: {
          id: b.id,
          user_name: b.user_name,
          description: b.description
        }
      }));
    
    res.json({
      availableSlots: slotsWithTimes,
      bookedSlots
    });
  } catch (error) {
    console.error('Error fetching room availability:', error);
    res.status(500).json({ error: 'Failed to fetch availability' });
  }
});

module.exports = router;
