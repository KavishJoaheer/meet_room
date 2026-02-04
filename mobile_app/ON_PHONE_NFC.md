# Getting the "Open with" Dialog on Your Android Phone

If the **"Open with"** dialog does not appear when you scan an NFC tag (and another app opens instead), do this on your phone so Android asks you each time.

---

## 1. Turn NFC on

- **Settings** → **Connected devices** (or **Connections**) → **Connection preferences** → **NFC**  
  or  
- **Settings** → search for **NFC** → turn **NFC** on.

---

## 2. Clear the default app that opens for NFC

Android remembers which app was used last for NFC. Clear that so it shows "Open with" again.

### Option A – Clear defaults for the app that opens

1. Open **Settings** → **Apps** (or **Apps & notifications**).
2. Find the app that opens when you scan (e.g. **Touch 'n Go**, **Tags**, **NFC Tools**, or similar).
3. Tap that app → **Open by default** (or **Set as default** / **Defaults**).
4. Tap **Clear defaults** (or **Clear default preferences**).

Next time you scan a tag, Android should show **"Open with"** and list **Meeting Room Booking** as an option.

### Option B – Default apps (Android 12+)

1. **Settings** → **Apps** → **Default apps**.
2. Look for anything related to **NFC** or **"Opening links"** / **"Supported links"**.
3. If an app is set as default for NFC-related actions, open it and **Clear defaults**.

---

## 3. Scan with Meeting Room Booking in the foreground

For the smoothest behaviour:

1. Open **Meeting Room Booking**.
2. Go to the **NFC Scan** screen for a room.
3. Tap **"Scan NFC Tag"**.
4. Then hold the phone to the room’s NFC tag.

If a default was set before, Android might still open another app. After you **Clear defaults** for that app (step 2), scanning again in this way should bring up **"Open with"** and **Meeting Room Booking**.

---

## 4. If "Meeting Room Booking" is not in the list

- Make sure **Meeting Room Booking** is installed (e.g. `flutter run` or install the APK).
- Reboot the phone and try again.
- Confirm the tag has **plain text** (e.g. `NFC_ROOM_A_001`), written with **NFC Tools** or similar as a **Text** record.

---

## 5. When the dialog appears

1. When **"Open with"** appears, choose **Meeting Room Booking** (or **Meeting Room Booking** / **meet_room_app**).
2. If you see **"Just once"** vs **"Always"**, use **"Just once"** so the dialog appears again next time.
3. The app will read the tag (e.g. `NFC_ROOM_A_001`) and send it to the backend for check-in/check-out.

---

## Summary

| Goal | Action |
|------|--------|
| See "Open with" when scanning | Clear defaults for the app that currently opens (Touch 'n Go, Tags, etc.). |
| See "Meeting Room Booking" in the list | Install/open the app, go to NFC Scan, tap "Scan NFC Tag", then scan. |
| Be asked again next time | When the dialog appears, choose **"Just once"** instead of **"Always"**. |
