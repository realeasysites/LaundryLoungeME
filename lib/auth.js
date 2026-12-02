// lib/auth.js
// Password-only admin login (no username field) using a signed, httpOnly
// session cookie. Replaces HTTP Basic Auth from earlier builds — a browser
// "Basic Auth" prompt is clunky and hard to log out of; a real login screen
// with a proper session is friendlier and no harder to run.
//
// Required env vars (set in .env / Render):
//   ADMIN_PASSWORD  - the password the owner types in at /admin/login
//   SESSION_SECRET  - a long random string used to sign the session cookie
//
// Until both are set, the admin area refuses to serve anything (fails
// closed, not open).

const crypto = require('crypto');

const SESSION_COOKIE = 'll_admin_session';
const SESSION_VALUE = 'ok';
const SESSION_MAX_AGE_MS = 12 * 60 * 60 * 1000; // 12 hours

function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.SESSION_SECRET);
}

function checkPassword(suppliedPassword) {
  const pass = process.env.ADMIN_PASSWORD;
  if (!pass) return false;
  return timingSafeEqualStr(suppliedPassword || '', pass);
}

function startSession(res) {
  res.cookie(SESSION_COOKIE, SESSION_VALUE, {
    signed: true,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_MAX_AGE_MS,
  });
}

function endSession(res) {
  res.clearCookie(SESSION_COOKIE);
}

function isLoggedIn(req) {
  return Boolean(req.signedCookies && req.signedCookies[SESSION_COOKIE] === SESSION_VALUE);
}

// For page requests under /admin (the dashboard itself): send a signed-out
// visitor to the login screen instead of a blank 401.
function requirePageAuth(req, res, next) {
  if (!isConfigured()) {
    return res
      .status(500)
      .send('Admin login is not configured on the server. Set ADMIN_PASSWORD and SESSION_SECRET in the environment.');
  }
  if (isLoggedIn(req)) return next();
  return res.redirect('/admin/login');
}

// For JSON API calls under /admin/api: a signed-out caller gets a plain 401,
// never a redirect (there's no browser navigation to redirect).
function requireApiAuth(req, res, next) {
  if (!isConfigured()) {
    return res.status(500).json({ ok: false, error: 'Admin login is not configured on the server.' });
  }
  if (isLoggedIn(req)) return next();
  return res.status(401).json({ ok: false, error: 'Not authenticated.' });
}

module.exports = {
  SESSION_COOKIE,
  isConfigured,
  checkPassword,
  startSession,
  endSession,
  isLoggedIn,
  requirePageAuth,
  requireApiAuth,
};
