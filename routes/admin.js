// routes/admin.js
// Protected API for viewing and managing leads. Everything here sits behind
// requireApiAuth, mounted in server.js.

const express = require('express');
const db = require('../db/database');
const { sendReadyText } = require('../lib/sms');

const router = express.Router();

// List leads, newest first. Optional ?status=new|contacted|scheduled|closed filter.
router.get('/leads', (req, res) => {
  const { status } = req.query;
  let leads;
  if (status) {
    leads = db.prepare('SELECT * FROM leads WHERE status = ? ORDER BY id DESC').all(status);
  } else {
    leads = db.prepare('SELECT * FROM leads ORDER BY id DESC').all();
  }
  res.json({ ok: true, leads });
});

// Update a lead's status (new, contacted, scheduled, closed).
const VALID_STATUSES = new Set(['new', 'contacted', 'scheduled', 'closed']);
router.patch('/leads/:id', (req, res) => {
  const { id } = req.params;
  const { status } = req.body || {};

  if (!VALID_STATUSES.has(status)) {
    return res.status(400).json({ ok: false, error: 'Invalid status.' });
  }

  const result = db.prepare('UPDATE leads SET status = ? WHERE id = ?').run(status, id);
  if (result.changes === 0) {
    return res.status(404).json({ ok: false, error: 'Lead not found.' });
  }
  res.json({ ok: true });
});

// Delete a lead (e.g. spam or test submissions). Every submission type this
// site collects gets a delete path — this is the only one, for inquiries.
router.delete('/leads/:id', (req, res) => {
  const { id } = req.params;
  const result = db.prepare('DELETE FROM leads WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ ok: false, error: 'Lead not found.' });
  }
  res.json({ ok: true });
});

// Export all leads as CSV for spreadsheets / mail merges.
router.get('/leads.csv', (req, res) => {
  const leads = db.prepare('SELECT * FROM leads ORDER BY id DESC').all();
  const headers = ['id', 'created_at', 'name', 'phone', 'email', 'business_name', 'inquiry_type', 'address', 'message', 'status'];

  const escapeCsv = (value) => {
    if (value === null || value === undefined) return '';
    const str = String(value);
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };

  const rows = [headers.join(',')];
  for (const lead of leads) {
    rows.push(headers.map((h) => escapeCsv(lead[h])).join(','));
  }

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="laundry-lounge-leads.csv"');
  res.send(rows.join('\n'));
});

// Simple dashboard stats.
router.get('/stats', (req, res) => {
  const total = db.prepare('SELECT COUNT(*) AS n FROM leads').get().n;
  const newCount = db.prepare("SELECT COUNT(*) AS n FROM leads WHERE status = 'new'").get().n;
  const thisWeek = db.prepare("SELECT COUNT(*) AS n FROM leads WHERE created_at >= datetime('now', '-7 days')").get().n;
  res.json({ ok: true, stats: { total, new: newCount, thisWeek } });
});

// ---------------------------------------------------------------------------
// Online booked drop-offs (date + time window, optionally paid via Clover).
// ---------------------------------------------------------------------------

const VALID_BOOKING_STATUSES = new Set(['received', 'in_progress', 'ready', 'picked_up']);

router.get('/bookings', (req, res) => {
  const { status } = req.query;
  const bookings = status
    ? db.prepare('SELECT * FROM bookings WHERE status = ? ORDER BY id DESC').all(status)
    : db.prepare('SELECT * FROM bookings ORDER BY id DESC').all();
  res.json({ ok: true, bookings });
});

// Updating a booking's status to "ready" is what fires the automatic text
// to the customer (lib/sms.js) — this is the one trigger point for that.
router.patch('/bookings/:id', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body || {};

  if (!VALID_BOOKING_STATUSES.has(status)) {
    return res.status(400).json({ ok: false, error: 'Invalid status.' });
  }

  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);
  if (!booking) {
    return res.status(404).json({ ok: false, error: 'Booking not found.' });
  }

  db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, id);

  let textResult = null;
  if (status === 'ready' && !booking.ready_notified_at) {
    try {
      textResult = await sendReadyText(booking);
      if (textResult.sent) {
        db.prepare('UPDATE bookings SET ready_notified_at = datetime(\'now\') WHERE id = ?').run(id);
      }
    } catch (err) {
      console.error('Failed to send ready-for-pickup text:', err.message);
      textResult = { sent: false, reason: 'send_failed' };
    }
  }

  res.json({ ok: true, textResult });
});

router.delete('/bookings/:id', (req, res) => {
  const { id } = req.params;
  const result = db.prepare('DELETE FROM bookings WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ ok: false, error: 'Booking not found.' });
  }
  res.json({ ok: true });
});

router.get('/bookings.csv', (req, res) => {
  const bookings = db.prepare('SELECT * FROM bookings ORDER BY id DESC').all();
  const headers = ['id', 'created_at', 'name', 'phone', 'email', 'business_name', 'service_type', 'dropoff_date', 'dropoff_window', 'address', 'amount_cents', 'payment_status', 'status'];

  const escapeCsv = (value) => {
    if (value === null || value === undefined) return '';
    const str = String(value);
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };

  const rows = [headers.join(',')];
  for (const b of bookings) {
    rows.push(headers.map((h) => escapeCsv(b[h])).join(','));
  }

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="laundry-lounge-bookings.csv"');
  res.send(rows.join('\n'));
});

module.exports = router;
