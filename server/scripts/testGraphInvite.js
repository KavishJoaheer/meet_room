/**
 * Standalone Microsoft Graph test
 * Creates Outlook / Teams meeting via SERVICE MAILBOX
 */

const path = require('path');
require('dotenv').config({
  path: path.resolve(__dirname, '../.env'),
});

const axios = require('axios');

/* ───────────────────── ENV ───────────────────── */

const {
  AZURE_CLIENT_ID,
  AZURE_TENANT_ID,
  AZURE_CLIENT_SECRET,
} = process.env;

if (!AZURE_CLIENT_ID || !AZURE_TENANT_ID || !AZURE_CLIENT_SECRET) {
  console.error('❌ Missing Azure environment variables');
  process.exit(1);
}

/* ───────────────────── TOKEN ───────────────────── */

async function getAccessToken() {
  const tokenUrl = `https://login.microsoftonline.com/${AZURE_TENANT_ID}/oauth2/v2.0/token`;

  const params = new URLSearchParams({
    client_id: AZURE_CLIENT_ID,
    client_secret: AZURE_CLIENT_SECRET,
    scope: 'https://graph.microsoft.com/.default',
    grant_type: 'client_credentials',
  });

  const { data } = await axios.post(tokenUrl, params.toString(), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });

  return data.access_token;
}

/* ───────────────────── MEETING ───────────────────── */

async function createMeeting(accessToken) {
  // ✅ REAL mailbox user
  const ORGANIZER = 'neelesh.bahadoor@emtm365.onmicrosoft.com';

  const graphUrl = `https://graph.microsoft.com/v1.0/users/${ORGANIZER}/events`;

  const event = {
    subject: 'Meeting Room Booking (App Test)',
    body: {
      contentType: 'HTML',
      content: `
        <b>Meeting booked via internal app</b><br/>
        Room: Meeting Room 1
      `,
    },
    start: {
      dateTime: '2026-03-02T20:00:00',
      timeZone: 'UTC',
    },
    end: {
      dateTime: '2026-03-02T21:00:00',
      timeZone: 'UTC',
    },
    attendees: [
      {
        emailAddress: {
          address: 'khalef.codabaccus@telecom.mu',
          name: 'Khalef',
        },
        type: 'required',
      },
    ],
    isOnlineMeeting: false, // physical meeting
  };

  const { data } = await axios.post(graphUrl, event, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });

  return data;
}

/* ───────────────────── RUN ───────────────────── */

(async () => {
  try {
    console.log('🔐 Getting access token...');
    const token = await getAccessToken();

    console.log('📅 Creating Outlook meeting...');
    const meeting = await createMeeting(token);

    console.log('\n🎉 SUCCESS!');
    console.log('Organizer:', meeting.organizer.emailAddress.address);
    console.log('Meeting ID:', meeting.id);
    console.log('Outlook link:', meeting.webLink);
  } catch (err) {
    console.error('\n❌ Graph API test failed');
    if (err.response) {
      console.error('Status:', err.response.status);
      console.error(JSON.stringify(err.response.data, null, 2));
    } else {
      console.error(err.message);
    }
  }
})();
