# Meeting Room Booking - Flutter Android App

Native Android application for the Meeting Room Booking System.

## Prerequisites

- Flutter SDK (3.0.0 or higher)
- Android Studio
- Android device or emulator with NFC support (for NFC features)
- Backend server running and accessible

## Setup

1. **Install dependencies:**
   ```bash
   cd mobile_app
   flutter pub get
   ```

2. **Configure API endpoint:**
   Edit `lib/config/api_config.dart` and update the base URL:
   ```dart
   static const String baseUrl = 'http://YOUR_SERVER_IP:5000/api';
   static const String socketUrl = 'http://YOUR_SERVER_IP:5000';
   ```

3. **Run the app:**
   ```bash
   flutter run
   ```

## Features

- ✅ JWT-based authentication
- ✅ Role-based access (Admin, Organizer, User)
- ✅ Room booking with time slot selection
- ✅ NFC check-in/check-out
- ✅ Real-time updates via Socket.IO
- ✅ Dashboard with room status
- ✅ Timeline view
- ✅ Analytics dashboard
- ✅ Admin panel

## Default Credentials

After running the database migration, you can create users via the registration endpoint or directly in the database.

To set up a default admin user, run:
```sql
UPDATE users 
SET password_hash = '$2b$10$rOzJ8X8qK8qK8qK8qK8qK.8qK8qK8qK8qK8qK8qK8qK8qK8qK8qK',
    role = 'admin'
WHERE email = 'admin@example.com';
```

Default password hash is for: `password123`

## NFC Configuration

The app uses `nfc_manager` package to read NFC tags. Ensure:
- Device has NFC hardware
- NFC is enabled in device settings
- NFC tags are formatted with plain text containing the room NFC tag ID (e.g., `NFC_ROOM_A_001`)

## Building APK

```bash
flutter build apk --release
```

The APK will be generated at: `build/app/outputs/flutter-apk/app-release.apk`

## Backend Requirements

Ensure the backend server:
- Is running and accessible from your device
- Has CORS enabled for mobile app
- Has authentication endpoints configured
- Has email service configured (for meeting invitations)

## Troubleshooting

**NFC not working:**
- Check device has NFC hardware
- Ensure NFC is enabled
- Verify NFC tag format matches expected format

**Connection errors:**
- Verify server IP address in `api_config.dart`
- Check device and server are on same network
- Ensure backend is running and accessible

**Authentication fails:**
- Verify user exists in database
- Check password hash is set correctly
- Ensure JWT_SECRET matches backend configuration
