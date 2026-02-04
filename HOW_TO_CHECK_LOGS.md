# How to Check Backend Console Logs

## Step 1: Start Your Backend Server

Open a terminal/command prompt and navigate to the `server` folder:

```bash
cd server
```

Then start the server using one of these commands:

### Option A: Development Mode (with auto-restart)
```bash
npm run dev
```

### Option B: Production Mode
```bash
npm start
```

You should see output like:
```
Server running on http://0.0.0.0:5000
Environment: development
```

## Step 2: Keep the Terminal Open

**IMPORTANT:** Keep this terminal window open and visible. All logs will appear here.

## Step 3: Scan NFC from Your Flutter App

1. Open your Flutter app
2. Select a booking from "My Bookings"
3. Tap "Scan NFC"
4. Scan the NFC tag

## Step 4: Watch the Terminal

After scanning, you should see logs appear in the terminal. Look for lines starting with `[NFC]`:

### ✅ If Working Correctly:
```
[NFC] POST /api/nfc/scan { body: { booking_id: 4, nfc_tag_id: 'NFC_ROOM_A_001' }, headers: {...} }
[NFC] /scan request received: { body: { booking_id: 4, nfc_tag_id: 'NFC_ROOM_A_001' }, userId: 3, userEmail: 'user@example.com' }
[NFC] Processing scan: { bookingId: 4, nfc_tag_id: 'NFC_ROOM_A_001', userId: 3, userEmail: 'user@example.com' }
[NFC] ✅ Booking found: { id: 4, status: 'upcoming', room_id: 1, user_id: 3 }
[NFC] Authorization check: { isHost: true, isAttendee: false, attendeeEmails: [], userEmail: 'user@example.com' }
[NFC] ✅ Room found: { id: 1, name: 'Rouge', nfc_tag_id: 'NFC_ROOM_A_001' }
[NFC] Time validation: { today: '2026-01-28', bookingDate: '2026-01-28', isToday: true, currentSlot: 18, start_slot: 17, end_slot: 19, inTimeWindow: true }
[NFC] ✅ All validations passed, starting transaction...
[NFC] Inserting nfc_event: { room_id: 1, user_id: 3, booking_id: 4, event_type: 'check_in', nfc_tag_id: 'NFC_ROOM_A_001' }
[NfcEvent] createWithClient called with: { room_id: 1, user_id: 3, booking_id: 4, event_type: 'check_in', nfc_tag_id: 'NFC_ROOM_A_001' }
[NfcEvent] ✅ Insert successful, returned: { id: 1, room_id: 1, user_id: 3, booking_id: 4, event_type: 'check_in', ... }
[NFC] ✅ nfc_event inserted: { id: 1, ... }
[NFC] ✅ Transaction committed. Booking 4: action=check_in, checked_in_at=2026-01-28T..., status=ongoing
```

### ❌ If There's an Error:
```
[NFC] POST /api/nfc/scan { body: {...}, headers: {...} }
[NFC] /scan request received: { body: {...}, userId: 3, userEmail: '...' }
[NFC] ❌ Validation errors: [...]
```
OR
```
[NFC] ❌ Booking not found: 999
```
OR
```
[NFC] ❌ User not authorized for booking
```
OR
```
[NfcEvent] ❌ Insert failed: error: column "xxx" does not exist
```

## Step 5: Copy the Logs

1. **Select all the log text** in the terminal (Ctrl+A or Cmd+A)
2. **Copy it** (Ctrl+C or Cmd+C)
3. **Paste it here** so we can see what's happening

## Alternative: Check Logs in VS Code/Cursor

If you're running the server from VS Code/Cursor:

1. Look at the **bottom panel** (Terminal/Output)
2. Find the terminal tab running your Node.js server
3. The logs will appear there automatically

## Verify Server is Running

Before scanning, verify your server is running:

1. **Check terminal** - you should see "Server running on http://..."
2. **Test health endpoint**:
   ```bash
   curl http://localhost:5000/api/health
   ```
   Should return: `{"status":"ok","timestamp":"..."}`

## Troubleshooting

### No logs appear at all?
- ✅ Server might not be running → Start it with `npm start` or `npm run dev`
- ✅ Wrong terminal window → Make sure you're looking at the server terminal
- ✅ Request not reaching server → Check network/URL in Flutter

### Logs appear but stop at a certain point?
- ✅ Check the last log message - that's where it failed
- ✅ Look for `❌` symbols - those indicate errors
- ✅ Copy the error message and share it

### Can't find the terminal?
- ✅ In VS Code/Cursor: Press `` Ctrl+` `` (backtick) to toggle terminal
- ✅ Or go to: View → Terminal
- ✅ Or: Terminal → New Terminal

## Quick Test

To test if logging works, try this:

1. Start your server
2. Open browser and go to: `http://localhost:5000/api/health`
3. You should see logs in terminal (even if just connection logs)

If you see logs for the health check but not for NFC scans, the issue is that the NFC request isn't reaching the backend.
