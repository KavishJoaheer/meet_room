import React, { useState, useEffect } from 'react';
import { format, addDays } from 'date-fns';
import { getRooms, getRoomAvailability, createBooking, getBookings } from '../services/api';
import UserSelector from '../components/UserSelector';
import './BookingPage.css';

function BookingPage({ currentUser }) {
  const [rooms, setRooms] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [availableSlots, setAvailableSlots] = useState([]);
  const [startSlot, setStartSlot] = useState(null);
  const [endSlot, setEndSlot] = useState(null);
  const [description, setDescription] = useState('');
  const [attendees, setAttendees] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadRooms();
  }, []);

  useEffect(() => {
    if (selectedRoom) {
      loadAvailability();
    }
  }, [selectedRoom, selectedDate]);

  const loadRooms = async () => {
    try {
      const response = await getRooms();
      setRooms(response.data);
      if (response.data.length > 0 && !selectedRoom) {
        setSelectedRoom(response.data[0].id);
      }
    } catch (error) {
      console.error('Error loading rooms:', error);
    }
  };

  const loadAvailability = async () => {
    if (!selectedRoom || !selectedDate) return;

    try {
      setLoading(true);
      const response = await getRoomAvailability(selectedRoom, selectedDate);
      setAvailableSlots(response.data.availableSlots || []);
      setStartSlot(null);
      setEndSlot(null);
    } catch (error) {
      console.error('Error loading availability:', error);
      setError('Failed to load availability');
    } finally {
      setLoading(false);
    }
  };

  const handleSlotClick = (slot) => {
    if (!startSlot || (startSlot && endSlot)) {
      // Start new selection
      setStartSlot(slot);
      setEndSlot(null);
    } else if (slot > startSlot) {
      // Set end slot
      setEndSlot(slot);
    } else if (slot < startSlot) {
      // Reset and start new
      setStartSlot(slot);
      setEndSlot(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!selectedRoom || !startSlot || !endSlot) {
      setError('Please select a room, start time, and end time');
      return;
    }

    if (endSlot <= startSlot) {
      setError('End time must be after start time');
      return;
    }

    try {
      setLoading(true);
      await createBooking({
        room_id: selectedRoom,
        user_id: currentUser.id,
        booking_date: selectedDate,
        start_slot: startSlot,
        end_slot: endSlot,
        description: description.trim() || null,
        attendees: attendees.trim() || null
      });

      setSuccess('Booking created successfully!');
      setDescription('');
      setAttendees('');
      setStartSlot(null);
      setEndSlot(null);
      loadAvailability();
    } catch (error) {
      setError(error.response?.data?.error || 'Failed to create booking');
    } finally {
      setLoading(false);
    }
  };

  const getTimeFromSlot = (slot) => {
    const totalMinutes = 510 + (slot * 30);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  };

  const isSlotSelected = (slot) => {
    if (!startSlot) return false;
    if (!endSlot) return slot === startSlot;
    return slot >= startSlot && slot < endSlot;
  };

  const isSlotAvailable = (slot) => {
    return availableSlots.some(s => s.slot === slot);
  };

  if (!currentUser) {
    return <UserSelector />;
  }

  const minDate = format(new Date(), 'yyyy-MM-dd');
  const maxDate = format(addDays(new Date(), 30), 'yyyy-MM-dd');

  return (
    <div className="booking-page">
      <div className="booking-header">
        <h2>Book a Meeting Room</h2>
        <p>Select a room, date, and time slots for your meeting</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <form onSubmit={handleSubmit} className="booking-form">
        <div className="form-section">
          <label>Room</label>
          <select
            value={selectedRoom || ''}
            onChange={(e) => setSelectedRoom(parseInt(e.target.value))}
            required
          >
            <option value="">Select a room</option>
            {rooms.map(room => (
              <option key={room.id} value={room.id}>
                {room.name} (Capacity: {room.capacity})
              </option>
            ))}
          </select>
        </div>

        <div className="form-section">
          <label>Date</label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            min={minDate}
            max={maxDate}
            required
          />
        </div>

        <div className="form-section">
          <label>Time Slots (30-minute intervals from 08:30 to 20:00)</label>
          <div className="slots-grid">
            {Array.from({ length: 23 }, (_, i) => i).map(slot => {
              const time = getTimeFromSlot(slot);
              const available = isSlotAvailable(slot);
              const selected = isSlotSelected(slot);
              const isStart = slot === startSlot;
              const isEnd = slot === endSlot;

              return (
                <button
                  key={slot}
                  type="button"
                  className={`time-slot ${selected ? 'selected' : ''} ${available ? 'available' : 'unavailable'} ${isStart ? 'start' : ''} ${isEnd ? 'end' : ''}`}
                  onClick={() => available && handleSlotClick(slot)}
                  disabled={!available || loading}
                  title={available ? `Select ${time}` : 'Not available'}
                >
                  {time}
                </button>
              );
            })}
          </div>
          {startSlot && (
            <div className="selection-info">
              Selected: {getTimeFromSlot(startSlot)}
              {endSlot && ` - ${getTimeFromSlot(endSlot)}`}
            </div>
          )}
        </div>

        <div className="form-section">
          <label>Description (Optional)</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Meeting purpose, agenda, etc."
            rows={3}
          />
        </div>

        <div className="form-section">
          <label>Attendees (Optional)</label>
          <input
            type="text"
            value={attendees}
            onChange={(e) => setAttendees(e.target.value)}
            placeholder="Comma-separated list of attendees"
          />
        </div>

        <button type="submit" className="submit-booking-btn" disabled={loading || !startSlot || !endSlot}>
          {loading ? 'Creating...' : 'Create Booking'}
        </button>
      </form>
    </div>
  );
}

export default BookingPage;
