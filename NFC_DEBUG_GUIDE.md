# NFC Debugging Guide

## ✅ Schema Verification (COMPLETE)

The diagnostic script confirmed:
- ✅ Table `nfc_events` exists
- ✅ Column `booking_id` exists (integer, nullable)
- ✅ Test insert works successfully
- ❌ Table has 0 rows (no real inserts happening)

## 🔍 What to Check Next

### Step 1: Check Backend Logs

After scanning NFC, look for these log messages in your backend console:

#### Expected Log Flow (if working):
```
[NFC] POST /api/nfc/scan { body: {...}, headers: {...} }
[NFC] /scan request received: { body: {...}, userId: X, userEmail: '...' }
[NFC] Processing scan: { bookingId: X, nfc_tag_id: '...', userId: X, userEmail: '...' }
[NFC] ✅ Booking found: { id: X, status: '...', room_id: X, user_id: X }
[NFC] Authorization check: { isHost: true/false, isAttendee: true/false, ... }
[NFC] ✅ Room found: { id: X, name: '...', nfc_tag_id: '...' }
[NFC] Time validation: { today: '...', bookingDate: '...', isToday: true/false, ... }
[NFC] ✅ All validations passed, starting transaction...
[NFC] Inserting nfc_event: { room_id: X, user_id: X, booking_id: X, event_type: 'check_in', nfc_tag_id: '...' }
[NfcEvent] createWithClient called with: { ... }
[NfcEvent] ✅ Insert successful, returned: { ... }
[NFC] ✅ nfc_event inserted: { ... }
[NFC] ✅ Transaction committed. Booking X: action=check_in, ...
```

#### If You See Errors:
- `[NFC] ❌ Validation errors:` → Check request body format
- `[NFC] ❌ Booking not found:` → booking_id doesn't exist
- `[NFC] ❌ User not authorized` → User is not host or attendee
- `[NFC] ❌ Room not found` → NFC tag doesn't match any room
- `[NFC] ❌ Room mismatch` → NFC tag belongs to different room
- `[NFC] ❌ No active time window` → Current time not in booking slot
- `[NfcEvent] ❌ Insert failed:` → Database error (check error details)

### Step 2: Check Frontend Logs

In Flutter console, look for:
```
[API] Calling NFC endpoint: http://.../api/nfc/scan booking_id=X nfc_tag_id=...
[API] Response status: 200
```

If you see:
- `Request timeout` → Backend not responding
- `Server returned an error page` → Backend crashed or wrong URL
- `Response status: 400/403/404/500` → Check error message in response body

### Step 3: Verify Request is Sent

Check if the request reaches the backend:
1. Look for `[NFC] POST /api/nfc/scan` in backend logs
2. If you don't see this → Frontend isn't calling the endpoint
3. If you see this but no `/scan request received` → Route not matching

### Step 4: Common Issues

#### Issue: No logs at all
**Possible causes:**
- Backend server not running
- Wrong API URL in Flutter (`ApiConfig.baseUrl`)
- Network connectivity issue
- Request not being sent from Flutter

**Fix:**
- Verify backend is running: `curl http://YOUR_SERVER:5000/api/health`
- Check `mobile_app/lib/config/api_config.dart` for correct URL
- Check Flutter console for network errors

#### Issue: Validation errors
**Possible causes:**
- `booking_id` is not a number
- `nfc_tag_id` is empty or null
- Request body format is wrong

**Fix:**
- Check Flutter sends: `{ "booking_id": 4, "nfc_tag_id": "NFC_ROOM_A_001" }`
- Verify `bookingId` is an integer (not string) in Flutter

#### Issue: Authorization error
**Possible causes:**
- User is not the booking host
- User email not in attendees list
- JWT token missing or invalid

**Fix:**
- Check booking `user_id` matches logged-in user
- If attendee, verify email is in `attendees` field (comma-separated or JSON)

#### Issue: Time window error
**Possible causes:**
- Booking date is not today
- Current time is outside booking slot range

**Fix:**
- Verify booking `booking_date` matches today's date
- Check `start_slot` and `end_slot` include current time
- Slot calculation: `(hours * 60 + minutes - 510) / 30` (08:30 = slot 0)

#### Issue: Transaction error
**Possible causes:**
- Foreign key constraint violation
- Database connection issue
- SQL syntax error

**Fix:**
- Check `[NfcEvent] ❌ Insert failed:` error details
- Verify `room_id`, `user_id`, `booking_id` exist in their tables
- Check database connection pool

## 🧪 Test Manually

### Test 1: Direct API Call
```bash
curl -X POST http://localhost:5000/api/nfc/scan \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{"booking_id": 4, "nfc_tag_id": "NFC_ROOM_A_001"}'
```

### Test 2: Check Database After Scan
```sql
-- Check if any events were inserted
SELECT * FROM nfc_events ORDER BY created_at DESC LIMIT 5;

-- Check booking status
SELECT id, status, checked_in_at, checked_out_at 
FROM bookings 
WHERE id = YOUR_BOOKING_ID;
```

## 📝 Next Steps

1. **Try scanning NFC again** and watch backend logs
2. **Copy all log output** from backend console
3. **Check Flutter console** for any errors
4. **Share the logs** so we can identify where it's failing

The schema is correct, so the issue is in the request flow or validation logic.
