// lib/sms.js
// Sends the "your laundry is ready" text via Twilio, triggered when staff
// mark a booking "ready" in the admin dashboard.
//
// Required env vars (see README for how to get these from Twilio):
//   TWILIO_ACCOUNT_SID
//   TWILIO_AUTH_TOKEN
//   TWILIO_FROM_NUMBER   - the Twilio phone number texts are sent from
//
// Until these are set, isConfigured() returns false and sendReadyText()
// quietly no-ops (the booking still gets marked ready in the dashboard —
// staff just won't get an automatic text sent on their behalf).

function isConfigured() {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER
  );
}

// Twilio's REST API is called directly here (no SDK dependency) — it's a
// single authenticated POST, so pulling in the full twilio npm package
// isn't worth the extra weight for one call site.
async function sendReadyText(booking) {
  if (!isConfigured()) return { sent: false, reason: 'not_configured' };

  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;

  const body = `Laundry Lounge: Hi ${booking.name.split(' ')[0]}, your ${booking.service_type || 'laundry'} is ready for pickup! 60 Bay Street, Winslow. Questions? Call/text (207) 616-3426.`;

  const params = new URLSearchParams({ To: booking.phone, From: from, Body: body });

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params,
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Twilio send failed (${res.status}): ${errBody}`);
  }

  return { sent: true };
}

module.exports = { isConfigured, sendReadyText };
