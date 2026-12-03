// db/database.js
// SQLite database setup using better-sqlite3 (fast, synchronous, zero-config).
// The database file is created automatically on first run at db/laundry-lounge.db.

const path = require('path');
const Database = require('better-sqlite3');

const DB_PATH = path.join(__dirname, 'laundry-lounge.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    business_name TEXT,
    inquiry_type TEXT,
    address TEXT,
    message TEXT,
    status TEXT NOT NULL DEFAULT 'new',
    source TEXT DEFAULT 'website',
    ip_address TEXT
  );
`);

// Online booked drop-offs: a separate flow from general inquiries above.
// A booking records a scheduled drop-off (date + rough time window), an
// optional Clover payment taken at booking time, and the pickup-ready
// lifecycle (received -> in_progress -> ready -> picked_up). Marking a
// booking "ready" is what triggers the customer text alert (see
// lib/sms.js) — this table is what that trigger reads from.
db.exec(`
  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    business_name TEXT,
    service_type TEXT,
    dropoff_date TEXT,
    dropoff_window TEXT,
    address TEXT,
    notes TEXT,
    amount_cents INTEGER,
    payment_status TEXT NOT NULL DEFAULT 'unpaid',
    clover_session_id TEXT,
    clover_order_id TEXT,
    clover_payment_id TEXT,
    status TEXT NOT NULL DEFAULT 'received',
    ready_notified_at TEXT,
    ip_address TEXT
  );
`);

module.exports = db;
