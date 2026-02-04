import React from 'react';
import { format } from 'date-fns';
import './RoomCard.css';

function RoomCard({ room, currentUser, activeBookings }) {
  const getStatusColor = (status) => {
    switch (status) {
      case 'available':
        return '#10b981';
      case 'booked':
        return '#f59e0b';
      case 'occupied':
        return '#ef4444';
      default:
        return '#6b7280';
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 'available':
        return 'Available';
      case 'booked':
        return 'Booked';
      case 'occupied':
        return 'Occupied';
      default:
        return 'Unknown';
    }
  };

  const currentBooking = activeBookings.find(
    b => b.status === 'ongoing' || (b.status === 'upcoming' && !b.checked_in_at)
  );

  return (
    <div className="room-card">
      <div className="room-card-header">
        <h3>{room.name || `Room ${room.id}`}</h3>
        <span
          className="status-badge"
          style={{ backgroundColor: getStatusColor(room.status) }}
        >
          {getStatusLabel(room.status)}
        </span>
      </div>

      <div className="room-card-body">
        <div className="room-info">
          <div className="info-item">
            <span className="info-label">Capacity:</span>
            <span className="info-value">{room.capacity || 'N/A'}</span>
          </div>
          <div className="info-item">
            <span className="info-label">NFC Tag:</span>
            <span className="info-value">{room.nfc_tag_id}</span>
          </div>
        </div>

        {currentBooking && (
          <div className="current-booking">
            <div className="booking-header">Current Booking</div>
            <div className="booking-details">
              <div className="booking-user">{currentBooking.user_name}</div>
              <div className="booking-time">
                {getTimeFromSlot(currentBooking.start_slot)} - {getTimeFromSlot(currentBooking.end_slot)}
              </div>
              {currentBooking.description && (
                <div className="booking-description">{currentBooking.description}</div>
              )}
              {currentBooking.checked_in_at ? (
                <div className="booking-status checked-in">Checked In</div>
              ) : (
                <div className="booking-status pending">Pending Check-in</div>
              )}
            </div>
          </div>
        )}

        {!currentBooking && room.status === 'available' && (
          <div className="room-available">
            <p>Room is available for booking</p>
          </div>
        )}
      </div>
    </div>
  );
}

function getTimeFromSlot(slot) {
  const totalMinutes = 510 + (slot * 30);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

export default RoomCard;
