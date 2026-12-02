# Laundry Lounge Laundromat — Website & Backend

Full marketing site + lead-capture backend for Laundry Lounge Laundromat
(60 Bay Street, Winslow, ME 04901). This is a rebuild of the original site
on the current build pattern — see "What changed in this rebuild" below if
you're comparing to the earlier version.

## Quick start (local)

```bash
npm install
cp .env.example .env
```

Edit `.env` and set at minimum:

```
ADMIN_PASSWORD=pick-a-real-password
SESSION_SECRET=a-long-random-string
```

Then:

```bash
npm start
```

- Site: http://localhost:3000
- Admin dashboard: http://localhost:3000/admin (password only — no username)

## Editing content

- **Copy, sections, photos:** `public/index.html`
- **Colors, fonts, layout:** `public/css/style.css` (all colors are CSS
  variables at the top of the file — change `--teal` / `--amber` etc. and
  the whole site updates)
- **Chat widget Q&A:** `public/js/main.js` — the `FAQ` array near the
  bottom. It's a simple built-in FAQ bot (no API, no external service, no
  ongoing cost) — edit the `q`/`a` pairs any time.
- **Images:** `public/images/` — currently used: `exterior-sign.jpg` (hero),
  `exterior-building.jpg` (Commercial section), `family-photo.jpg` (Our
  Story section). `washers-row.jpg` and `interior-lounge.jpg` are included
  but currently unused — good candidates for the Amenities section or a
  future gallery if you want to add one.

## Admin dashboard

Visit `/admin` — you'll be sent to a password-only login screen (no
username field). After logging in you can:

- View all inquiries, filter by status (new / contacted / scheduled / closed)
- Update a lead's status
- Delete a lead (e.g. spam or test submissions)
- Export everything as CSV

Session lasts 12 hours, then you'll need to log in again. "Log Out" is in
the dashboard header.

## Deploying to Render

1. Push this project to a new GitHub repo.
2. In Render: **New → Web Service**, connect the repo.
3. **Build Command:** `npm install`
4. **Start Command:** `npm start`
5. **Environment variables** (Render dashboard → Environment):
   - `ADMIN_PASSWORD` — the real admin password
   - `SESSION_SECRET` — a long random string (e.g. generate one with
     `openssl rand -hex 32`)
   - `NOTIFY_EMAIL` — where lead notification emails should go
     (defaults to `info@laundryloungelaundry.com` if unset)
   - `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` —
     only needed if you want email notifications on new leads; leaves are
     fine without them, leads still save to the database either way
6. **Node version:** this project pins Node 20.x (`.node-version` +
   `package.json` → `engines`). `better-sqlite3` doesn't ship prebuilt
   binaries for newer Node releases, so leaving this pin in place avoids a
   failed build on Render's default Node version.
7. Deploy. First deploy will take a minute to compile `better-sqlite3`.

**Note on the database:** leads are stored in a SQLite file at
`db/laundry-lounge.db`. On Render's free tier, the filesystem is wiped on
every deploy/restart — fine for a low-volume lead form, but if you want
leads to persist across deploys, add a Render Disk mounted at `/db` (or
export leads to CSV periodically from the dashboard).

## Domain

Laundry Lounge's current domain (`laundryloungelaundry.com`) has had
SSL/connectivity issues — worth flagging to the client as something to fix
or re-register before pointing it at this new site.

## What changed in this rebuild

This version replaces the earlier build's admin login and routing with the
current standard pattern:

- **Password-only admin login**, not a username+password HTTP Basic Auth
  prompt. A real login screen (`/admin/login`) with a signed, httpOnly
  session cookie (12-hour session) — easier to use and to log out of.
- **Admin routes are mounted before the public static file server** in
  `server.js`. In the previous build, the public static middleware was
  registered first, which meant a request to `/admin/` could be served
  directly from `public/admin/index.html` *before* it ever reached the
  password check — the dashboard was reachable without logging in. That's
  fixed here: `/admin` and `/admin/api` always hit auth first.
- **Login attempts are rate-limited** (10 per 15 minutes per IP), since a
  password-only login has lower entropy than a username+password pair.
- Every delete-able submission type (just inquiries, on this site) has a
  delete button in the dashboard, backed by an authenticated delete route.
- Content and design are rethemed as a laundromat-specific template rather
  than a generic local-service layout: a top utility bar surfaces today's
  hours/address/Facebook right away (the first thing a laundromat visitor
  wants to know), a 3-step "How Pickup & Delivery Works" section, a
  machine-specs strip (20–80 lb / ~23 min cycles / OZONE), and wave
  dividers between a few key sections as a water/wash visual motif. Colors
  are unchanged from the last approved palette (steel blue + amber on a
  warm cream).
- Facebook is now linked from three places (utility bar, header, footer)
  with the 1.3K-follower stat surfaced in the hero and reviews section.

## Scope notes (for future reference)

- Pickup & delivery is **one unified service** for residential and
  commercial customers — same 10-mile radius, same booking flow. There is
  no separate signup path.
- The "local college students" and "boys & girls camps" community mentions
  are **acknowledgment copy only** — not a loyalty program or separate
  signup flow. They describe an existing community role the business
  already fills.

## Project structure

```
laundry-lounge-website/
├── server.js              # thin Express entry point
├── db/
│   └── database.js        # SQLite setup + schema
├── lib/
│   ├── auth.js             # password-only session auth
│   └── mailer.js           # optional SMTP lead-notification email
├── routes/
│   ├── auth.js             # POST /admin/api/login, /admin/api/logout
│   ├── admin.js             # protected leads API (list/update/delete/csv/stats)
│   └── inquiries.js        # public POST /api/inquiry
└── public/
    ├── index.html
    ├── 404.html
    ├── css/style.css
    ├── js/main.js           # form handling + chat widget
    ├── images/
    └── admin/
        ├── login.html
        └── index.html       # dashboard (requires login)
```
