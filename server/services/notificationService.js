// Simple in-memory notification service
// In production, this could integrate with email, SMS, or push notification services

class NotificationService {
  constructor() {
    this.notifications = new Map(); // user_id -> notifications[]
  }

  // Send reminder notification
  sendReminder(userId, booking) {
    const notification = {
      type: 'reminder',
      message: `Reminder: Your booking for ${booking.room_name} starts at ${this.getTimeFromSlot(booking.start_slot)}`,
      booking: booking,
      timestamp: new Date()
    };
    this.addNotification(userId, notification);
    console.log(`[NOTIFICATION] Reminder sent to user ${userId}:`, notification.message);
    return notification;
  }

  // Send cancellation notification
  sendCancellation(userId, booking) {
    const notification = {
      type: 'cancellation',
      message: `Your booking for ${booking.room_name} has been automatically cancelled due to no check-in`,
      booking: booking,
      timestamp: new Date()
    };
    this.addNotification(userId, notification);
    console.log(`[NOTIFICATION] Cancellation sent to user ${userId}:`, notification.message);
    return notification;
  }

  // Add notification to user's queue
  addNotification(userId, notification) {
    if (!this.notifications.has(userId)) {
      this.notifications.set(userId, []);
    }
    this.notifications.get(userId).push(notification);
    
    // Keep only last 50 notifications per user
    const userNotifications = this.notifications.get(userId);
    if (userNotifications.length > 50) {
      userNotifications.shift();
    }
  }

  // Get notifications for a user
  getNotifications(userId, limit = 20) {
    const userNotifications = this.notifications.get(userId) || [];
    return userNotifications.slice(-limit).reverse();
  }

  // Clear notifications for a user
  clearNotifications(userId) {
    this.notifications.delete(userId);
  }

  // Helper: Convert slot to time string
  getTimeFromSlot(slot) {
    const totalMinutes = 510 + (slot * 30);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  }
}

module.exports = new NotificationService();
