# How to Generate Launcher Icons

The purple icon is appearing because `flutter_launcher_icons` hasn't been run yet to generate the icons from `icon.png`.

## Steps to Fix:

1. **Open a terminal/PowerShell in the `mobile_app` folder**

2. **Run the icon generation command:**
   ```bash
   flutter pub run flutter_launcher_icons
   ```
   
   This will:
   - Generate `ic_launcher.png` files in all mipmap folders (hdpi, mdpi, xhdpi, xxhdpi, xxxhdpi)
   - Generate `ic_launcher_foreground.png` files for adaptive icons
   - Update the adaptive icon XML files

3. **Clean the build:**
   ```bash
   flutter clean
   ```

4. **Get dependencies:**
   ```bash
   flutter pub get
   ```

5. **Completely uninstall the app from your device/emulator:**
   - Go to Settings → Apps → Meeting Room Booking → Uninstall
   - OR use: `adb uninstall com.example.meet_room_app`

6. **Rebuild and install:**
   ```bash
   flutter run
   ```

## If the icon still doesn't update:

- Clear the launcher cache on your device (some Android launchers cache icons)
- Restart your device/emulator
- Try installing on a different device/emulator to verify

## What was changed:

1. ✅ Updated `colors.xml` - Changed background from purple (`#667eea`) to white (`#FFFFFF`)
2. ✅ Updated `pubspec.yaml` - Added explicit adaptive icon configuration
3. ✅ Updated adaptive icon XML - Added foreground reference

The icon generation command must be run to create the actual icon files from `assets/images/icon.png`.
