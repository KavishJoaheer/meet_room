# NFC Behavior

## "Open with" dialog (Android)

On Android, the app is set up so the **"Open with"** dialog can appear when an NFC tag is scanned. The user can then choose **Meeting Room Booking** to handle the tag.

### Flow on Android

1. User goes to the NFC Scan screen and taps **"Scan NFC Tag"**.
2. App waits for a tag (e.g. shows “Hold your device near the NFC tag...”).
3. User holds the device near the room’s NFC tag.
4. The system shows the **"Open with"** dialog.
5. User selects **Meeting Room Booking**.
6. The app receives the NFC intent, reads the NDEF Text record (e.g. `NFC_ROOM_A_001`), and sends `{ nfc_tag_id }` to the backend.

### How it works

- **AndroidManifest.xml** includes an intent-filter for `android.nfc.action.TAG_DISCOVERED`, so “Meeting Room Booking” appears in the “Open with” list when a tag is scanned.
- When the user picks the app, `MainActivity` gets the intent, reads the first NDEF Well-Known Text record, and passes that string to Flutter via the `waitForNfcTag` method channel.
- The NFC scan screen instructs the user to choose “Meeting Room Booking” from the “Open with” dialog.

Scanning only runs after the user has tapped “Scan NFC Tag”; there is no background NFC.

## Other platforms

On non-Android platforms the app uses **nfc_manager** `startSession` (foreground only), with no intent-filters.
