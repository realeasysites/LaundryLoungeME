// lib/mailer.js
// Optional email notification whenever a new lead comes in.
// If SMTP settings aren't configured in .env, this quietly does nothing —
// leads are always saved to the database regardless of email.

const nodemailer = require('nodemailer');

function getTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

async function sendLeadNotification(lead) {
  const transporter = getTransporter();
  const to = process.env.NOTIFY_EMAIL;
  if (!transporter || !to) return;

  const subject = `New inquiry: ${lead.name} (${lead.inquiry_type || 'general'})`;
  const text = [
    `New lead from the Laundry Lounge website`,
    ``,
    `Name: ${lead.name}`,
    `Phone: ${lead.phone}`,
    `Email: ${lead.email || '-'}`,
    `Business: ${lead.business_name || '-'}`,
    `Request type: ${lead.inquiry_type || '-'}`,
    `Address: ${lead.address || '-'}`,
    `Message: ${lead.message || '-'}`,
    ``,
    `Submitted: ${lead.created_at}`,
  ].join('\n');

  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
  });
}

module.exports = { sendLeadNotification };
