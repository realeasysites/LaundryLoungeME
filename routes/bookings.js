// routes/bookings.js
// Public-facing "Book a Drop-Off" flow: pick a date + rough time window,
// pay now via Clover if it's configured, or reserve now and pay in person
// if it isn't (so this feature works today even before Clover API keys
// exist — see lib/clover.js).

const express = require('express');
const rateLimit = require('express-rate-limit');
const db = require('../db/database');
const clover = require('../lib/clover');

const router = express.Router();

const bookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Too many requests. Please try again shortly, or just call us.' },
});

const SERVICE_TYPES = new Set(['wash-dry-fold', 'dry-cleaning', 'commercial']);
const SERVICE_PRICES_CENTS = {
  // Placeholder starting prices — confirm real pricing with the client
  // before this goes live. A rough per-bag/base price lets the "pay now"
  // flow work; exact weigh-in pricing can still be reconciled in person.
  'wash-dry-fold': 3000,
  'dry-cleaning': 2000,
  commercial: 5000,
};

function isBlank(value) {
  return typeof value !== 'string' || value.trim().length === 0;
}

// Create a booking. If Clover is configured, respond with a checkout_url
// to redirect the customer to for payment. If not, the booking is saved
// as "reserved, pay in person" and we say so in the response.
router.post('/booking', bookingLimiter, async (req, res) => {
  const body = req.body || {};

  if (!isBlank(body.company_website)) {
    // Honeypot — pretend success so bots don't learn it worked.
    return res.json({ ok: true });
  }

  const name = (body.name || '').trim();
  const phone = (body.phone || '').trim();
  const email = (body.email || '').trim();
  const businessName = (body.business_name || '').trim();
  const serviceType = (body.service_type || '').trim();
  const dropoffDate = (body.dropoff_date || '').trim();
  const dropoffWindow = (body.dropoff_window || '').trim();
  const address = (body.address || '').trim();
  const notes = (body.notes || '').trim();

  const errors = [];
  if (isBlank(name) || name.length > 120) errors.push('Please enter your name.');
  if (isBlank(phone) || phone.replace(/\D/g, '').length < 7) errors.push('Please enter a valid phone number.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('That email address doesn\'t look right.');
  if (!SERVICE_TYPES.has(serviceType)) errors.push('Please choose a service type.');
  if (isBlank(dropoffDate)) errors.push('Please choose a drop-off date.');
  if (isBlank(dropoffWindow)) errors.push('Please choose a time window.');

  if (errors.length > 0) {
    return res.status(400).json({ ok: false, error: errors[0], errors });
  }

  const amountCents = SERVICE_PRICES_CENTS[serviceType] || null;

  const stmt = db.prepare(`
    INSERT INTO bookings (name, phone, email, business_name, service_type, dropoff_date, dropoff_window, address, notes, amount_cents, ip_address)
    VALUES (@name, @phone, @email, @business_name, @service_type, @dropoff_date, @dropoff_window, @address, @notes, @amount_cents, @ip_address)
  `);
  const result = stmt.run({
    name,
    phone,
    email: email || null,
    business_name: businessName || null,
    service_type: serviceType,
    dropoff_date: dropoffDate,
    dropoff_window: dropoffWindow,
    address: address || null,
    notes: notes || null,
    amount_cents: amountCents,
    ip_address: req.ip || null,
  });
  const bookingId = result.lastInsertRowid;

  if (!clover.isConfigured()) {
    return res.status(201).json({
      ok: true,
      paymentRequired: false,
      message: "You're booked! We'll confirm by text and collect payment when you drop off.",
    });
  }

  try {
    const session = await clover.createCheckoutSession({
      amountCents,
      bookingId,
      customerName: name,
      customerEmail: email || undefined,
    });
    db.prepare('UPDATE bookings SET clover_session_id = ? WHERE id = ?').run(session.sessionId, bookingId);
    return res.status(201).json({ ok: true, paymentRequired: true, checkoutUrl: session.checkoutUrl });
  } catch (err) {
    console.error('Clover checkout session failed:', err.message);
    // Don't lose the booking just because payment setup failed — fall back
    // to "we'll collect payment in person" and let staff sort it out.
    return res.status(201).json({
      ok: true,
      paymentRequired: false,
      message: "You're booked! We'll confirm by text and collect payment when you drop off.",
    });
  }
});

// Clover redirects the customer back here after a hosted checkout attempt.
// We verify the session server-side (never trust redirect params alone)
// before marking the booking paid, then bounce the browser back to the site.
router.get('/booking/clover-return', async (req, res) => {
  const bookingId = Number(req.query.booking);
  const booking = bookingId ? db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId) : null;

  if (!booking || !booking.clover_session_id || !clover.isConfigured()) {
    return res.redirect('/#book');
  }

  try {
    const session = await clover.getCheckoutSession(booking.clover_session_id);
    const paid = session.status === 'COMPLETED' || session.paymentStatus === 'PAID';
    if (paid) {
      db.prepare('UPDATE bookings SET payment_status = ?, clover_order_id = ?, clover_payment_id = ? WHERE id = ?').run(
        'paid',
        session.orderId || null,
        session.paymentId || null,
        bookingId
      );
    }
  } catch (err) {
    console.error('Clover session verification failed:', err.message);
  }

  res.redirect('/booking-confirmed.html');
});

module.exports = router;
