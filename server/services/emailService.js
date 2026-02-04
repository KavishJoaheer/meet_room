const nodemailer = require('nodemailer');

// Email configuration
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT) || 587,
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
});

// Send meeting invitation email
async function sendMeetingInvitation(booking, room, attendees) {
  try {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
      console.warn('[EMAIL] SMTP not configured, skipping email send');
      return { sent: false, reason: 'SMTP not configured' };
    }

    const startTime = getTimeFromSlot(booking.start_slot);
    const endTime = getTimeFromSlot(booking.end_slot);
    const date = new Date(booking.booking_date).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    const emailList = parseAttendees(attendees);
    if (emailList.length === 0) {
      return { sent: false, reason: 'No valid email addresses' };
    }

    const mailOptions = {
      from: `"Meeting Room System" <${process.env.SMTP_USER}>`,
      to: emailList.join(', '),
      subject: `Meeting Invitation: ${booking.description || 'Room Booking'}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #667eea;">Meeting Invitation</h2>
          <p>You have been invited to a meeting:</p>
          <div style="background: #f5f7fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <p><strong>Room:</strong> ${room.name}</p>
            <p><strong>Date:</strong> ${date}</p>
            <p><strong>Time:</strong> ${startTime} - ${endTime}</p>
            ${booking.description ? `<p><strong>Description:</strong> ${booking.description}</p>` : ''}
            <p><strong>Organizer:</strong> ${booking.user_name || 'N/A'}</p>
          </div>
          <div style="background: #fff3cd; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #f59e0b;">
            <p><strong>📱 NFC Check-In Reminder:</strong></p>
            <p>Please scan the NFC tag at the room entrance to check in when you arrive.</p>
            <p><strong>NFC Tag ID:</strong> ${room.nfc_tag_id}</p>
          </div>
          <p style="color: #666; font-size: 12px; margin-top: 30px;">
            This is an automated message from the Meeting Room Booking System.
          </p>
        </div>
      `,
      text: `
Meeting Invitation

Room: ${room.name}
Date: ${date}
Time: ${startTime} - ${endTime}
${booking.description ? `Description: ${booking.description}` : ''}
Organizer: ${booking.user_name || 'N/A'}

NFC Check-In Reminder:
Please scan the NFC tag at the room entrance to check in when you arrive.
NFC Tag ID: ${room.nfc_tag_id}

This is an automated message from the Meeting Room Booking System.
      `
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('[EMAIL] Meeting invitation sent:', info.messageId);
    return { sent: true, messageId: info.messageId };
  } catch (error) {
    console.error('[EMAIL] Error sending meeting invitation:', error);
    return { sent: false, error: error.message };
  }
}

// Send cancellation notification to a single recipient
async function sendCancellationNotification(booking, room, userEmail) {
  try {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
      console.warn('[EMAIL] SMTP not configured, skipping email send');
      return { sent: false, reason: 'SMTP not configured' };
    }

    const startTime = getTimeFromSlot(booking.start_slot);
    const endTime = getTimeFromSlot(booking.end_slot);
    const date = new Date(booking.booking_date).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    const mailOptions = {
      from: `"Meeting Room System" <${process.env.SMTP_USER}>`,
      to: userEmail,
      subject: `Meeting Cancelled: ${booking.description || 'Room Booking'}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #ef4444;">Meeting Cancelled</h2>
          <p>The following meeting has been cancelled:</p>
          <div style="background: #fee2e2; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #ef4444;">
            <p><strong>Room:</strong> ${room.name}</p>
            <p><strong>Date:</strong> ${date}</p>
            <p><strong>Time:</strong> ${startTime} - ${endTime}</p>
            ${booking.description ? `<p><strong>Description:</strong> ${booking.description}</p>` : ''}
            <p><strong>Organizer:</strong> ${booking.user_name || 'N/A'}</p>
            <p><strong>Reason:</strong> ${booking.cancellation_reason || 'Cancelled by organizer'}</p>
          </div>
          <p style="color: #666; font-size: 12px; margin-top: 30px;">
            This is an automated message from the Meeting Room Booking System.
          </p>
        </div>
      `,
      text: `
Meeting Cancelled

The following meeting has been cancelled:

Room: ${room.name}
Date: ${date}
Time: ${startTime} - ${endTime}
${booking.description ? `Description: ${booking.description}` : ''}
Organizer: ${booking.user_name || 'N/A'}
Reason: ${booking.cancellation_reason || 'Cancelled by organizer'}

This is an automated message from the Meeting Room Booking System.
      `
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('[EMAIL] Cancellation notification sent to:', userEmail);
    return { sent: true, messageId: info.messageId };
  } catch (error) {
    console.error('[EMAIL] Error sending cancellation notification:', error);
    return { sent: false, error: error.message };
  }
}

// Helper: Parse attendees string (comma-separated emails or JSON array)
function parseAttendees(attendees) {
  if (!attendees) return [];
  
  try {
    // Try parsing as JSON first
    const parsed = JSON.parse(attendees);
    if (Array.isArray(parsed)) {
      return parsed.filter(email => isValidEmail(email));
    }
  } catch (e) {
    // Not JSON, treat as comma-separated
  }
  
  // Split by comma and clean up
  return attendees
    .split(',')
    .map(email => email.trim())
    .filter(email => isValidEmail(email));
}

// Helper: Validate email
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// Helper: Convert slot to time string
function getTimeFromSlot(slot) {
  const totalMinutes = 510 + (slot * 30);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

module.exports = {
  sendMeetingInvitation,
  sendCancellationNotification,
  parseAttendees,
  isValidEmail,
  getTimeFromSlot
};
