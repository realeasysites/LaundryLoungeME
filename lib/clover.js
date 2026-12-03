// lib/clover.js
// Clover Hosted Checkout integration for "book & pay now" drop-offs.
//
// This uses Clover's Ecommerce Hosted Checkout, NOT a custom card form:
// the customer is redirected to a Clover-hosted payment page, so card
// numbers never touch this server (keeps us out of PCI scope). After
// payment, Clover redirects back to CLOVER_RETURN_URL with a session id,
// which we verify server-side before marking a booking paid.
//
// Required env vars (see README for how to get these from Clover):
//   CLOVER_MERCHANT_ID   - the merchant's Clover Merchant ID
//   CLOVER_PRIVATE_TOKEN - a private API token (Ecommerce API), server-side only
//   CLOVER_ENV           - "sandbox" or "production" (defaults to sandbox)
//
// Until these are set, isConfigured() returns false and the booking flow
// falls back to "reserve now, pay in person" instead of hard-failing.

const SANDBOX_BASE = 'https://scl-sandbox.dev.clover.com';
const PRODUCTION_BASE = 'https://scl.clover.com';

function isConfigured() {
  return Boolean(process.env.CLOVER_MERCHANT_ID && process.env.CLOVER_PRIVATE_TOKEN);
}

function apiBase() {
  return process.env.CLOVER_ENV === 'production' ? PRODUCTION_BASE : SANDBOX_BASE;
}

// Creates a Hosted Checkout session for the given amount and returns the
// URL to redirect the customer to, plus Clover's session id (store this on
// the booking so the return handler can verify it).
async function createCheckoutSession({ amountCents, bookingId, customerName, customerEmail }) {
  if (!isConfigured()) {
    throw new Error('Clover is not configured (missing CLOVER_MERCHANT_ID / CLOVER_PRIVATE_TOKEN).');
  }

  const returnUrl = `${process.env.SITE_URL || ''}/api/booking/clover-return?booking=${bookingId}`;
  const cancelUrl = `${process.env.SITE_URL || ''}/#book`;

  const res = await fetch(`${apiBase()}/invoicingcheckoutservice/v1/checkouts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.CLOVER_PRIVATE_TOKEN}`,
    },
    body: JSON.stringify({
      merchantId: process.env.CLOVER_MERCHANT_ID,
      shoppingCart: {
        lineItems: [
          {
            name: `Laundry Lounge drop-off #${bookingId}`,
            price: amountCents,
            unitQty: 1,
          },
        ],
      },
      customer: {
        name: customerName,
        email: customerEmail || undefined,
      },
      redirectUrls: {
        success: returnUrl,
        failure: cancelUrl,
        cancel: cancelUrl,
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Clover checkout session failed (${res.status}): ${body}`);
  }

  const data = await res.json();
  return {
    sessionId: data.checkoutSessionId || data.id,
    checkoutUrl: data.href || data.checkoutUrl || data.url,
  };
}

// Verifies a completed checkout session before we trust it and mark a
// booking paid. Call this from the return route, never trust the redirect
// query params alone.
async function getCheckoutSession(sessionId) {
  if (!isConfigured()) {
    throw new Error('Clover is not configured (missing CLOVER_MERCHANT_ID / CLOVER_PRIVATE_TOKEN).');
  }

  const res = await fetch(`${apiBase()}/invoicingcheckoutservice/v1/checkouts/${sessionId}`, {
    headers: { Authorization: `Bearer ${process.env.CLOVER_PRIVATE_TOKEN}` },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Clover session lookup failed (${res.status}): ${body}`);
  }

  return res.json();
}

module.exports = { isConfigured, createCheckoutSession, getCheckoutSession };
