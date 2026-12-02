// routes/auth.js
// Public (unauthenticated) login/logout endpoints for the admin dashboard.
// Mounted in server.js ahead of the protected /admin and /admin/api routes.

const express = require('express');
const rateLimit = require('express-rate-limit');
const { checkPassword, startSession, endSession, isConfigured } = require('../lib/auth');

const router = express.Router();

// A password-only login is lower-entropy than a username+password pair, so
// this is rate-limited harder than the public inquiry form.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Too many login attempts. Please wait a few minutes and try again.' },
});

router.post('/login', loginLimiter, (req, res) => {
  if (!isConfigured()) {
    return res.status(500).json({ ok: false, error: 'Admin login is not configured on the server.' });
  }

  const { password } = req.body || {};
  if (!checkPassword(password)) {
    return res.status(401).json({ ok: false, error: 'Incorrect password.' });
  }

  startSession(res);
  return res.json({ ok: true });
});

router.post('/logout', (req, res) => {
  endSession(res);
  res.json({ ok: true });
});

module.exports = router;
