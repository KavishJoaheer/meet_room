/**
 * Microsoft Graph (Outlook) integration for the Meeting Room Booking backend.
 * Used when a booking is created: creates an Outlook calendar event in the organizer's
 * mailbox and sends calendar invites to attendees. All Azure/Graph logic is isolated here;
 * the backend remains the single point of contact with Azure (Flutter does not call Graph).
 */
import dotenv from "dotenv";
import { ConfidentialClientApplication } from "@azure/msal-node";
import fetch from "node-fetch";

dotenv.config();

// ===============================
// Azure MSAL configuration
// ===============================
const msalClient = new ConfidentialClientApplication({
  auth: {
    clientId: process.env.AZURE_CLIENT_ID,
    authority: `https://login.microsoftonline.com/${process.env.AZURE_TENANT_ID}`,
    clientSecret: process.env.AZURE_CLIENT_SECRET,
  },
});

// ===============================
// Get Microsoft Graph access token
// ===============================
async function getAccessToken() {
  const result = await msalClient.acquireTokenByClientCredential({
    scopes: ["https://graph.microsoft.com/.default"],
  });

  return result.accessToken;
}

// ===============================
// Create Outlook calendar meeting
// (Creates event in organizer's mailbox; Graph sends invites to attendees.)
// ===============================
export async function createOutlookMeeting({
  organizerEmail,
  subject,
  description,
  startDateTime,
  endDateTime,
  attendees = [],
}) {
  if (!process.env.AZURE_CLIENT_ID || !process.env.AZURE_TENANT_ID || !process.env.AZURE_CLIENT_SECRET) {
    throw new Error('Azure credentials not configured; skipping Outlook invite');
  }
  const token = await getAccessToken();

  const eventPayload = {
    subject,
    body: {
      contentType: "HTML",
      content: description,
    },
    start: {
      dateTime: startDateTime,
      timeZone: "Indian/Mauritius",
    },
    end: {
      dateTime: endDateTime,
      timeZone: "Indian/Mauritius",
    },
    attendees: attendees.map((email) => ({
      emailAddress: {
        address: email,
      },
      type: "required",
    })),
  };

  const response = await fetch(
    `https://graph.microsoft.com/v1.0/users/${organizerEmail}/events`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(eventPayload),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    console.error('[GRAPH] Microsoft Graph API error:', response.status, errorText);
    throw new Error(`Graph API error: ${errorText}`);
  }

  const result = await response.json();
  console.log('[GRAPH] Outlook event created successfully, id:', result.id);
  return result;
}
