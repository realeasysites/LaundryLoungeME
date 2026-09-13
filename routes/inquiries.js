// routes/inquiries.js
// Public-facing API for the "Get Started" form on the website.

const express = require('express');
const rateLimit = require('express-rate-limit');
const db = require('../db/database');
const { sendLeadNotification } = require('../lib/mailer');

const router = express.Router();

// Limit form submissions to reduce spam / abuse: 8 requests per 15 min per IP.
const inquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Too many requests. Please try again shortly, or just call us.' },
});

const INQUIRY_TYPES = new Set([
  'residential-pickup',
  'commercial-account',
  'dry-cleaning',
  'general',
]);

function isBlank(value) {
  return typeof value !== 'string' || value.trim().length === 0;
}

// Very small honeypot + basic field validation. No external validation
// library needed for a form this size.
router.post('/inquiry', inquiryLimiter, (req, res) => {
  const body = req.body || {};

  // Honeypot field: real users never fill this in (it's hidden via CSS).
  if (!isBlank(body.company_website)) {
    // Silently pretend success so bots don't learn the honeypot worked.
    return res.json({ ok: true });
  }

  const name = (body.name || '').trim();
  const phone = (body.phone || '').trim();
  const email = (body.email || '').trim();
  const businessName = (body.business_name || '').trim();
  const inquiryType = (body.inquiry_type || '').trim();
  const address = (body.address || '').trim();
  const message = (body.message || '').trim();

  const errors = [];
  if (isBlank(name) || name.length > 120) errors.push('Please enter your name.');
  if (isBlank(phone) || phone.replace(/\D/g, '').length < 7) {
    errors.push('Please enter a valid phone number.');
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.push('That email address doesn\'t look right.');
  }
  if (inquiryType && !INQUIRY_TYPES.has(inquiryType)) errors.push('Unrecognized request type.');
  if (message.length > 2000) errors.push('Message is too long.');

  if (errors.length > 0) {
    return res.status(400).json({ ok: false, error: errors[0], errors });
  }

  const stmt = db.prepare(`
    INSERT INTO leads (name, phone, email, business_name, inquiry_type, address, message, ip_address)
    VALUES (@name, @phone, @email, @business_name, @inquiry_type, @address, @message, @ip_address)
  `);

  const result = stmt.run({
    name,
    phone,
    email: email || null,
    business_name: businessName || null,
    inquiry_type: inquiryType || null,
    address: address || null,
    message: message || null,
    ip_address: req.ip || null,
  });

  const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(result.lastInsertRowid);

  // Fire-and-forget: never let a slow/broken mail server block the response
  // to the person on the site.
  sendLeadNotification(lead).catch((err) => {
    console.error('Failed to send lead notification email:', err.message);
  });

  return res.status(201).json({ ok: true, message: 'Thanks! We\'ll be in touch shortly.' });
});

module.exports = router;
