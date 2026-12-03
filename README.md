# Laundry Lounge Laundromat — Website & Backend

Full marketing site + lead-capture + online drop-off booking backend for
Laundry Lounge Laundromat (60 Bay Street, Winslow, ME 04901). This is a
rebuild of the original site on the current build pattern — see "What
changed in this rebuild" below if you're comparing to the earlier version.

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

Clover (online payment at booking) and Twilio (automatic "ready for
pickup" text) are both optional — see their own sections below. Leave
them blank and the site still works fully; those two features just
degrade gracefully (booking saves as "pay in person," marking an order
ready just doesn't send a text).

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
- **Booking prices:** `routes/bookings.js` — `SERVICE_PRICES_CENTS`. These
  are **placeholder prices** (wash/dry/fold $30, dry cleaning $20,
  commercial $50) used only to drive the "pay now" Clover charge. Confirm
  real pricing with the client before this goes live — exact weigh-in
  pricing can still be reconciled in person regardless of what's charged
  at booking.
- **Images:** `public/images/` — currently used: `exterior-building.jpg`
  (Commercial section), `family-photo.jpg` (Our Story section).
  `exterior-sign.jpg` and `interior-lounge.jpg` are included but currently
  unused — good candidates for a future gallery. `washers-row.jpg` is the
  real photo of the client's machines that the hero background video
  (below) was generated from; it's no longer used directly as a static
  image but keep it on file as the source reference if the video is ever
  regenerated or re-cropped.

## Hero background video

The hero section's background is an AI-generated video built from the
client's own photo of his machines (`public/images/washers-row.jpg`) —
the washers animated running in sync with suds and tumbling clothes,
rather than a static photo.

- `public/video/hero-washers-web.mp4` — the delivered file: H.264,
  1280×720, no audio track, ~1.5MB, faststart-optimized for web streaming.
- `public/video/hero-poster.jpg` — a still frame used as the `poster`
  (shown while the video loads) and as the mobile fallback background.
- **Desktop/tablet** (≥761px): the video autoplays, muted, looped.
- **Mobile** (≤760px): the video is hidden by CSS and the poster image is
  shown instead, to avoid burning mobile data on an autoplaying video.
- **Note on resolution:** the video was generated at 1080p, then this
  1280×720 version was compressed for faster page loads. If you ever want
  a sharper source (e.g. for a different use), the original 1080p render
  is what to regenerate from — this repo only ships the compressed web
  copy.
- If you ever regenerate this video from a new source photo, the
  generation output from most AI video tools is HEVC (H.265), which
  **does not play in all browsers**. Transcode to H.264 first, e.g.:
  ```bash
  ffmpeg -i source.mp4 -vf scale=1280:-2 -c:v libx264 -crf 25 -preset slow \
    -profile:v main -pix_fmt yuv420p -an -movflags +faststart hero-washers-web.mp4
  ffmpeg -i hero-washers-web.mp4 -vf "select=eq(n\,0)" -vframes 1 hero-poster.jpg
  ```

## Book a Drop-Off (online booking + payment)

Customers can book a wash/dry/fold, dry-cleaning, or commercial drop-off
online (`#book` section): pick a service, a date, and a rough time window
(this is a simple reservation — not live slot/capacity scheduling).

- **If Clover is configured** (see below), the customer is sent to
  Clover's own hosted checkout page to pay right then. We never see or
  store card details — Clover handles that entirely, which keeps this
  site out of PCI scope.
- **If Clover isn't configured yet**, the booking still saves normally and
  the customer sees "you're booked, we'll collect payment when you drop
  off." Nothing is blocked on having Clover credentials.
- Either way, the booking shows up in the admin dashboard's **Bookings**
  tab (see below).

### Setting up Clover

1. Log in to the [Clover Dashboard](https://www.clover.com/dashboard) for
   the laundromat's existing Clover merchant account.
2. Go to **Setup → API Tokens** and create a new API token with
   **Ecommerce** / hosted-checkout permissions. This gives you a
   **Merchant ID** and a **Private API Token**.
3. Add to `.env`:
   ```
   CLOVER_MERCHANT_ID=your-merchant-id
   CLOVER_PRIVATE_TOKEN=your-private-token
   CLOVER_ENV=sandbox
   ```
   Use `CLOVER_ENV=sandbox` to test with Clover's sandbox first (test
   card numbers are in Clover's docs), then switch to
   `CLOVER_ENV=production` with a production token when ready to take
   real payments.
4. Set `SITE_URL` in `.env` to the real deployed URL (e.g.
   `https://laundryloungelaundry.com`) — Clover redirects the customer
   back here after payment, so this has to be correct for the payment
   flow to complete.
5. No code changes needed — the booking form automatically starts
   charging through Clover as soon as these are set.

### Setting up Twilio (automatic "ready for pickup" text)

When staff mark a booking **Ready** in the admin dashboard, the customer
gets an automatic text if Twilio is configured; if it's not, marking it
ready still works, it just skips the text (the dashboard will show a
small warning so staff know to call instead).

1. Create a [Twilio](https://www.twilio.com/) account (or use an existing
   one) and buy a phone number capable of sending SMS.
2. From the Twilio Console, grab the **Account SID** and **Auth Token**.
3. Add to `.env`:
   ```
   TWILIO_ACCOUNT_SID=your-account-sid
   TWILIO_AUTH_TOKEN=your-auth-token
   TWILIO_FROM_NUMBER=+12075551234
   ```
4. No code changes needed — marking a booking "Ready" in the dashboard
   will start texting customers automatically.

## Admin dashboard

Visit `/admin` — you'll be sent to a password-only login screen (no
username field). After logging in there are two tabs:

**Inquiries** (the original contact-form leads):
- View all inquiries, filter by status (new / contacted / scheduled / closed)
- Update a lead's status, delete a lead, export as CSV

**Bookings** (online drop-off reservations):
- See every booking with its service, date/window, payment status (paid /
  pay-in-person), and whether the "ready" text was sent
- Update a booking's status (received → in progress → ready → picked up).
  Moving a booking to **Ready** automatically sends the customer a text if
  Twilio is set up; if it fails or isn't configured, the dashboard flags
  it so staff can call instead
- Delete a booking, export as CSV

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
   - `SITE_URL` — the real production URL (required for Clover's payment
     return redirect to work)
   - `NOTIFY_EMAIL` — where lead notification emails should go
     (defaults to `info@laundryloungelaundry.com` if unset)
   - `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` —
     only needed for email notifications on new leads; fine to leave
     blank, leads still save to the database either way
   - `CLOVER_MERCHANT_ID` / `CLOVER_PRIVATE_TOKEN` / `CLOVER_ENV` — only
     needed once the client wants pay-at-booking live (see above)
   - `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM_NUMBER` —
     only needed once the client wants automatic ready-for-pickup texts
6. **Node version:** this project pins Node 20.x (`.node-version` +
   `package.json` → `engines`). `better-sqlite3` doesn't ship prebuilt
   binaries for newer Node releases, so leaving this pin in place avoids a
   failed build on Render's default Node version.
7. Deploy. First deploy will take a minute to compile `better-sqlite3`.

**Note on the database:** leads and bookings are stored in a SQLite file
at `db/laundry-lounge.db`. On Render's free tier, the filesystem is wiped
on every deploy/restart — fine for low volume, but if you want data to
persist across deploys, add a Render Disk mounted at `/db` (or export
to CSV periodically from the dashboard).

## Domain

Laundry Lounge's current domain (`laundryloungelaundry.com`) has had
SSL/connectivity issues — worth flagging to the client as something to fix
or re-register before pointing it at this new site.

## What changed in this rebuild

This version replaces the earlier build's admin login and routing with the
current standard pattern, and adds online booking:

- **Password-only admin login**, not a username+password HTTP Basic Auth
  prompt. A real login screen (`/admin/login`) with a signed, httpOnly
  session cookie (12-hour session) — easier to use and to log out of.
- **Admin routes are mounted before the public static file server** in
  `server.js`. In the previous build, the public static middleware was
  registered first, which meant a request to `/admin/` could be served
  directly from `public/admin/index.html` *before* it ever reached the
  password check — the dashboard was reachable without logging in. That's
  fixed here: `/admin` and `/admin/api` always hit auth first.
- **Login and booking attempts are rate-limited** (10/15min and 8/15min
  respectively), since a password-only login has lower entropy than a
  username+password pair.
- Every delete-able submission type (inquiries and bookings) has a delete
  button in the dashboard, backed by an authenticated delete route.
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
- **New:** AI-generated hero background video of the client's own washers
  running in sync (see "Hero background video" above) — replacing the
  earlier static hero photo.
- **New:** full online "Book a Drop-Off" flow with Clover pay-at-booking
  and automatic Twilio ready-for-pickup texts (see above) — both optional
  and gracefully degrade until credentials are added.

## Scope notes (for future reference)

- Pickup & delivery is **one unified service** for residential and
  commercial customers — same 10-mile radius, same booking flow. There is
  no separate signup path.
- The "local college students" and "boys & girls camps" community mentions
  are **acknowledgment copy only** — not a loyalty program or separate
  signup flow. They describe an existing community role the business
  already fills.
- Online booking is intentionally simple: a date + a rough time window,
  not live slot/capacity scheduling. No calendar-availability logic.
- Booking prices are **placeholders** — confirm real pricing with the
  client before launch (see "Editing content" above).

## Project structure

```
laundry-lounge-website/
├── server.js              # thin Express entry point
├── db/
│   └── database.js        # SQLite setup + schema (leads + bookings)
├── lib/
│   ├── auth.js             # password-only session auth
│   ├── clover.js           # Clover hosted-checkout wrapper (optional)
│   ├── sms.js               # Twilio ready-for-pickup text (optional)
│   └── mailer.js           # optional SMTP lead-notification email
├── routes/
│   ├── auth.js             # POST /admin/api/login, /admin/api/logout
│   ├── admin.js             # protected leads + bookings API
│   ├── inquiries.js        # public POST /api/inquiry
│   └── bookings.js         # public POST /api/booking, Clover return
└── public/
    ├── index.html
    ├── 404.html
    ├── booking-confirmed.html
    ├── css/style.css
    ├── js/main.js           # form handling + booking form + chat widget
    ├── images/
    ├── video/
    │   ├── hero-washers-web.mp4
    │   └── hero-poster.jpg
    └── admin/
        ├── login.html
        └── index.html       # dashboard (requires login) — Inquiries + Bookings tabs
```
