import React, { useState, useEffect } from 'react';
import { format, addDays, subDays } from 'date-fns';
import { getTimelineData } from '../services/api';
import { connectSocket, getSocket } from '../services/socket';
import './TimelineView.css';

function TimelineView() {
  const [timelineData, setTimelineData] = useState(null);
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTimeline();
    const socket = connectSocket();

    socket.on('booking-update', () => {
      loadTimeline();
    });

    return () => {
      socket.off('booking-update');
    };
  }, [selectedDate]);

  const loadTimeline = async () => {
    try {
      setLoading(true);
      const response = await getTimelineData(selectedDate);
      setTimelineData(response.data);
    } catch (error) {
      console.error('Error loading timeline:', error);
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

  const getSlotWidth = (startSlot, endSlot) => {
    return ((endSlot - startSlot) / 23) * 100;
  };

  const getSlotLeft = (startSlot) => {
    return (startSlot / 23) * 100;
  };

  if (loading) {
    return <div className="loading">Loading timeline...</div>;
  }

  if (!timelineData) {
    return <div className="error">Failed to load timeline data</div>;
  }

  const minDate = format(subDays(new Date(), 7), 'yyyy-MM-dd');
  const maxDate = format(addDays(new Date(), 30), 'yyyy-MM-dd');

  return (
    <div className="timeline-view">
      <div className="timeline-header">
        <h2>Room Timeline</h2>
        <div className="date-controls">
          <button
            onClick={() => setSelectedDate(format(subDays(new Date(selectedDate), 1), 'yyyy-MM-dd'))}
            disabled={selectedDate <= minDate}
          >
            ← Previous
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            min={minDate}
            max={maxDate}
          />
          <button
            onClick={() => setSelectedDate(format(addDays(new Date(selectedDate), 1), 'yyyy-MM-dd'))}
            disabled={selectedDate >= maxDate}
          >
            Next →
          </button>
        </div>
      </div>

      <div className="timeline-container">
        <div className="timeline-sidebar">
          <div className="timeline-header-cell">Room</div>
          {timelineData.rooms.map(room => (
            <div key={room.roomId} className="timeline-room-cell">
              <div className="room-name">{room.roomName}</div>
              <div className="room-status-badge" data-status={room.status}>
                {room.status}
              </div>
            </div>
          ))}
        </div>

        <div className="timeline-content">
          <div className="timeline-time-header">
            {timelineData.timeSlots.map(slot => (
              <div key={slot.slot} className="time-header-cell">
                {slot.time}
              </div>
            ))}
          </div>

          <div className="timeline-rows">
            {timelineData.rooms.map(room => (
              <div key={room.roomId} className="timeline-row">
                {timelineData.timeSlots.map(slot => (
                  <div key={slot.slot} className="timeline-cell" />
                ))}
                {room.bookings.map(booking => (
                  <div
                    key={booking.id}
                    className={`booking-block ${booking.status}`}
                    style={{
                      left: `${getSlotLeft(booking.startSlot)}%`,
                      width: `${getSlotWidth(booking.startSlot, booking.endSlot)}%`,
                    }}
                    title={`${booking.user_name} - ${booking.startTime} to ${booking.endTime}${booking.description ? `: ${booking.description}` : ''}`}
                  >
                    <div className="booking-content">
                      <div className="booking-user">{booking.user_name}</div>
                      <div className="booking-time">
                        {booking.startTime} - {booking.endTime}
                      </div>
                      {booking.description && (
                        <div className="booking-description">{booking.description}</div>
                      )}
                      {booking.checked_in_at && (
                        <div className="booking-checkin">✓ Checked In</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="timeline-legend">
        <div className="legend-item">
          <div className="legend-color upcoming"></div>
          <span>Upcoming</span>
        </div>
        <div className="legend-item">
          <div className="legend-color ongoing"></div>
          <span>Ongoing</span>
        </div>
        <div className="legend-item">
          <div className="legend-color finished"></div>
          <span>Finished</span>
        </div>
      </div>
    </div>
  );
}

export default TimelineView;
