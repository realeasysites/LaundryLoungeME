// server.js
// Laundry Lounge Laundromat — website + backend.
// Serves the static site and exposes a small API for inquiry submissions and
// a password-protected admin dashboard for managing incoming leads.

require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');

const { requirePageAuth, requireApiAuth } = require('./lib/auth');
const authRouter = require('./routes/auth');
const inquiriesRouter = require('./routes/inquiries');
const bookingsRouter = require('./routes/bookings');
const adminRouter = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('trust proxy', 1); // needed for correct req.ip behind a host's proxy (Render, Railway, etc.)

app.use(helmet({
  contentSecurityPolicy: false, // the public site uses inline styles/scripts kept simple on purpose; tighten this if you add a CSP later
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser(process.env.SESSION_SECRET || 'dev-only-insecure-secret-change-me'));

// ---------------------------------------------------------------------------
// Admin area — mounted BEFORE the public static middleware below, so a
// request for /admin always hits auth first and can never be served as a
// plain static file by accident. Signed-out API calls get a clean 401;
// signed-out page loads get sent to the login screen.
// ---------------------------------------------------------------------------
app.get('/admin/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/admin/login.html'));
});
app.use('/admin/api', authRouter); // POST /admin/api/login, /admin/api/logout — unauthenticated by design
app.use('/admin/api', requireApiAuth, adminRouter);
app.use('/admin', requirePageAuth, express.static(path.join(__dirname, 'public/admin'), { extensions: ['html'] }));

// Public site
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

// Public API
app.use('/api', inquiriesRouter);
app.use('/api', bookingsRouter);

app.get('/healthz', (req, res) => res.json({ ok: true }));

// 404 fallback
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'public', '404.html'), (err) => {
    if (err) res.status(404).send('Not found');
  });
});

// Basic error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ ok: false, error: 'Something went wrong. Please try again.' });
});

app.listen(PORT, () => {
  console.log(`Laundry Lounge site running on http://localhost:${PORT}`);
  console.log(`Admin dashboard at http://localhost:${PORT}/admin`);
});
