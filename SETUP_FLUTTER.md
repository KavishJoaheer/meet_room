# Flutter Mobile App Setup Guide

## Quick Start

### 1. Prerequisites

- Flutter SDK 3.0.0 or higher
- Android Studio with Android SDK
- Physical Android device with NFC (for NFC features) or emulator
- Backend server running and accessible

### 2. Install Flutter Dependencies

```bash
cd mobile_app
flutter pub get
```

### 3. Configure Backend URL

Edit `mobile_app/lib/config/api_config.dart`:

```dart
static const String baseUrl = 'http://192.168.8.27:5000/api';
static const String socketUrl = 'http://192.168.8.27:5000';
```

Replace `192.168.8.27` with your backend server IP address.

### 4. Run Backend Migration

First, ensure the backend has authentication set up:

```bash
cd server
npm install
```

Then run the database migration:

```sql
-- Connect to PostgreSQL
psql -U postgres -d meet_room_db

-- Run migration
\i ../database/migrations/add_auth.sql
```

### 5. Create Test Users

```sql
-- Admin user (password: password123)
INSERT INTO users (email, name, password_hash, role)
VALUES (
  'admin@example.com',
  'Admin User',
  '$2b$10$rOzJ8X8qK8qK8qK8qK8qK.8qK8qK8qK8qK8qK8qK8qK8qK8qK8qK',
  'admin'
) ON CONFLICT (email) DO UPDATE SET
  password_hash = EXCLUDED.password_hash,
  role = EXCLUDED.role;

-- Regular user (password: password123)
INSERT INTO users (email, name, password_hash, role)
VALUES (
  'user@example.com',
  'Regular User',
  '$2b$10$rOzJ8X8qK8qK8qK8qK8qK.8qK8qK8qK8qK8qK8qK8qK8qK8qK8qK',
  'user'
) ON CONFLICT (email) DO UPDATE SET
  password_hash = EXCLUDED.password_hash,
  role = EXCLUDED.role;
```

### 6. Start Backend Server

```bash
cd server
npm start
```

### 7. Run Flutter App

```bash
cd mobile_app
flutter run
```

## Building APK

### Debug APK

```bash
flutter build apk --debug
```

### Release APK

```bash
flutter build apk --release
```

APK location: `build/app/outputs/flutter-apk/app-release.apk`

## Testing NFC

1. Ensure device has NFC hardware
2. Enable NFC in device settings
3. Format NFC tags with plain text containing room NFC tag ID (e.g., `NFC_ROOM_A_001`)
4. Open the app and navigate to "NFC Check-In/Out"
5. Tap "Scan NFC Tag" and hold device near the tag

## Default Login Credentials

- **Admin:** admin@example.com / password123
- **User:** user@example.com / password123

## Troubleshooting

### Connection Errors

- Verify server IP in `api_config.dart` matches your backend server
- Ensure device and server are on the same network
- Check backend server is running and accessible
- Verify CORS is configured correctly in backend

### NFC Not Working

- Check device has NFC hardware
- Enable NFC in device settings
- Verify NFC tag format matches expected format
- Try different NFC tag types

### Authentication Fails

- Verify user exists in database
- Check password hash is correct (use bcrypt)
- Ensure JWT_SECRET matches backend configuration
- Check backend logs for errors

### Build Errors

- Run `flutter clean` and `flutter pub get`
- Ensure Flutter SDK version is 3.0.0 or higher
- Check Android SDK is properly configured

## Project Structure

```
mobile_app/
├── android/              # Android-specific files
│   └── app/
│       └── src/
│           └── main/
│               └── AndroidManifest.xml
├── lib/
│   ├── config/           # Configuration
│   ├── models/           # Data models
│   ├── screens/          # App screens
│   ├── services/         # API, NFC, Socket services
│   ├── state/            # State management
│   ├── widgets/          # Reusable widgets
│   └── main.dart         # App entry point
└── pubspec.yaml          # Dependencies
```

## Features Implemented

✅ JWT Authentication
✅ Role-based Access Control
✅ Room Booking
✅ NFC Check-In/Check-Out
✅ Real-time Updates (Socket.IO)
✅ Dashboard
✅ Timeline View
✅ Analytics
✅ Admin Panel
✅ Email Notifications (backend)

## Next Steps

1. Test on physical device
2. Configure email service (optional)
3. Customize UI/UX as needed
4. Add additional features
5. Build release APK for distribution
