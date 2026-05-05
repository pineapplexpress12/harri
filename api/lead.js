import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isEmail(s) {
  return typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = req.body || {};
  const { type, name, email, business, trade, phone, honeypot } = body;

  if (honeypot) return res.status(200).json({ ok: true });

  if (!name || !isEmail(email)) {
    return res.status(400).json({ error: 'Invalid input' });
  }

  const FROM = process.env.RESEND_FROM_EMAIL;
  const TO = process.env.NOTIFICATION_EMAIL;
  const VIDEO_URL = process.env.DEMO_VIDEO_URL;

  if (!FROM || !TO) {
    console.error('Missing RESEND_FROM_EMAIL or NOTIFICATION_EMAIL env var');
    return res.status(500).json({ error: 'Server email not configured' });
  }

  const safe = {
    name: escapeHtml(name),
    email: escapeHtml(email),
    business: escapeHtml(business),
    trade: escapeHtml(trade),
    phone: escapeHtml(phone),
  };

  const isDemo = type === 'demo';
  const leadKind = isDemo ? 'demo' : 'discovery call';

  try {
    await resend.emails.send({
      from: FROM,
      to: TO,
      replyTo: email,
      subject: `New ${leadKind} lead: ${safe.name}`,
      html: `
        <h2>New ${leadKind} lead</h2>
        <table cellpadding="6" style="font-family:system-ui,sans-serif;font-size:14px;">
          <tr><td><b>Name</b></td><td>${safe.name}</td></tr>
          <tr><td><b>Email</b></td><td>${safe.email}</td></tr>
          ${safe.business ? `<tr><td><b>Business</b></td><td>${safe.business}</td></tr>` : ''}
          ${safe.trade ? `<tr><td><b>Trade</b></td><td>${safe.trade}</td></tr>` : ''}
          ${safe.phone ? `<tr><td><b>Phone</b></td><td>${safe.phone}</td></tr>` : ''}
        </table>
      `,
    });

    if (isDemo) {
      const videoLine = VIDEO_URL
        ? `<p><a href="${VIDEO_URL}" style="color:#E8A94C;">Watch the demo →</a></p>`
        : `<p><i>The demo link will be sent in a follow-up email shortly.</i></p>`;

      await resend.emails.send({
        from: FROM,
        to: email,
        subject: 'Your Harri demo',
        html: `
          <div style="font-family:system-ui,-apple-system,sans-serif;font-size:15px;line-height:1.6;color:#1A1C22;max-width:520px;">
            <p>Hey ${safe.name},</p>
            <p>Thanks for the interest in Harri. Here's the demo — Harri running a real contractor's day, all from a text message:</p>
            ${videoLine}
            <p>If anything in it sparks a question, just reply to this email — it goes straight to me.</p>
            <p>— Harri</p>
          </div>
        `,
      });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Lead error:', err);
    return res.status(500).json({ error: 'Failed to send' });
  }
}
