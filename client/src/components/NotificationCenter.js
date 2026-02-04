import React, { useState, useEffect } from 'react';
import { getSocket } from '../services/socket';
import './NotificationCenter.css';

function NotificationCenter({ userId }) {
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!userId) return;

    const socket = getSocket();
    if (!socket) return;

    // In a real implementation, you'd fetch notifications from the API
    // For now, we'll just listen for booking updates
    socket.on('booking-update', (booking) => {
      if (booking.user_id === userId) {
        addNotification({
          type: 'info',
          message: `Your booking for ${booking.room_name} has been updated`,
          timestamp: new Date()
        });
      }
    });

    return () => {
      socket.off('booking-update');
    };
  }, [userId]);

  const addNotification = (notification) => {
    setNotifications(prev => [notification, ...prev].slice(0, 20));
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  const removeNotification = (index) => {
    setNotifications(prev => prev.filter((_, i) => i !== index));
  };

  if (!userId) return null;

  const unreadCount = notifications.length;

  return (
    <div className="notification-center">
      <button
        className="notification-button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications"
      >
        🔔
        {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
      </button>

      {isOpen && (
        <div className="notification-dropdown">
          <div className="notification-header">
            <h3>Notifications</h3>
            {notifications.length > 0 && (
              <button onClick={clearNotifications} className="clear-btn">
                Clear All
              </button>
            )}
          </div>
          <div className="notification-list">
            {notifications.length === 0 ? (
              <div className="no-notifications">No notifications</div>
            ) : (
              notifications.map((notification, index) => (
                <div
                  key={index}
                  className={`notification-item ${notification.type}`}
                >
                  <div className="notification-message">{notification.message}</div>
                  <div className="notification-time">
                    {new Date(notification.timestamp).toLocaleTimeString()}
                  </div>
                  <button
                    className="notification-close"
                    onClick={() => removeNotification(index)}
                    aria-label="Close"
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationCenter;
