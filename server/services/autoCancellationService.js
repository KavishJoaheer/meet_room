const Booking = require('../models/Booking');
const Room = require('../models/Room');
const User = require('../models/User');
const notificationService = require('./notificationService');
const emailService = require('./emailService');

class AutoCancellationService {
  constructor(gracePeriodMinutes = 15) {
    this.gracePeriodMinutes = gracePeriodMinutes;
  }

  // Check and cancel bookings that haven't been checked in
  async processAutoCancellations() {
    try {
      const gracePeriod = parseInt(process.env.GRACE_PERIOD_MINUTES) || this.gracePeriodMinutes;
      const bookingsToCancel = await Booking.getUpcomingWithoutCheckIn(gracePeriod);

      const cancelledBookings = [];

      for (const booking of bookingsToCancel) {
        try {
          // Double-check: Verify booking still exists and hasn't been checked in
          // This prevents race conditions with NFC check-ins
          const currentBooking = await Booking.getById(booking.id);
          if (!currentBooking) {
            console.log(`[AUTO-CANCELLATION] Booking ${booking.id} no longer exists, skipping`);
            continue;
          }
          
          // Skip if booking has been checked in (either via booking.checked_in_at or NFC events)
          if (currentBooking.checked_in_at) {
            console.log(`[AUTO-CANCELLATION] Booking ${booking.id} already checked in (checked_in_at: ${currentBooking.checked_in_at}), skipping`);
            continue;
          }
          
          // Check for NFC check-in events
          const db = require('../config/database');
          const nfcCheck = await db.query(
            'SELECT 1 FROM nfc_events WHERE booking_id = $1 AND event_type = $2 LIMIT 1',
            [booking.id, 'check_in']
          );
          if (nfcCheck.rows.length > 0) {
            console.log(`[AUTO-CANCELLATION] Booking ${booking.id} has NFC check-in events, skipping`);
            continue;
          }
          
          // Cancel the booking
          const cancelled = await Booking.cancel(booking.id, 'No check-in within grace period');
          
          if (cancelled) {
            // Update room status
            await Room.updateStatus(booking.room_id, 'available');
            
            // Send notification
            notificationService.sendCancellation(booking.user_id, {
              ...booking,
              room_name: booking.room_name
            });

            // Send email notification
            if (booking.email) {
              const room = await Room.getById(booking.room_id);
              emailService.sendCancellationNotification(cancelled, room, booking.email)
                .catch(err => console.error('[EMAIL] Failed to send cancellation email:', err));
            }

            cancelledBookings.push(cancelled);
            console.log(`[AUTO-CANCELLATION] Cancelled booking ${booking.id} for room ${booking.room_name}`);
          }
        } catch (error) {
          console.error(`[AUTO-CANCELLATION] Error cancelling booking ${booking.id}:`, error);
        }
      }

      return cancelledBookings;
    } catch (error) {
      console.error('[AUTO-CANCELLATION] Error processing auto-cancellations:', error);
      throw error;
    }
  }

  // Send reminders for upcoming bookings
  async sendReminders() {
    try {
      const currentDate = new Date().toISOString().split('T')[0];
      const currentSlot = Booking.getSlotFromTime(new Date());
      const reminderSlot = currentSlot + 1; // Remind 30 minutes before

      // Get bookings starting in the next slot
      const upcomingBookings = await Booking.getActiveBookings(currentDate);
      const bookingsToRemind = upcomingBookings.filter(
        b => b.start_slot === reminderSlot && b.status === 'upcoming' && !b.checked_in_at
      );

      for (const booking of bookingsToRemind) {
        notificationService.sendReminder(booking.user_id, booking);
      }

      return bookingsToRemind.length;
    } catch (error) {
      console.error('[REMINDERS] Error sending reminders:', error);
      throw error;
    }
  }
}

module.exports = new AutoCancellationService();
