// Outbound email. Provider "none" (the default) cannot send anything: the
// enquiry workflow then offers "open in your email client" and a manual
// "mark as sent". Set EMAIL_PROVIDER=resend with RESEND_API_KEY and
// EMAIL_FROM (a verified sender domain) to send from the site. Sending is
// only ever called for an enquiry an owner or admin has approved.
export function emailConfig(env = process.env) {
  const provider = env.EMAIL_PROVIDER || 'none';
  if (provider === 'resend' && env.RESEND_API_KEY && env.EMAIL_FROM) return { provider, from: env.EMAIL_FROM, key: env.RESEND_API_KEY };
  if (provider === 'log') return { provider }; // development only: records instead of sending
  return { provider: 'none' };
}
export const emailConfigured = (cfg) => cfg.provider !== 'none';
export function emailStatus(cfg) {
  if (cfg.provider === 'resend') return `Resend, sending from ${cfg.from}`;
  if (cfg.provider === 'log') return 'Development log mode — messages are recorded, not delivered';
  return 'Not configured. Set EMAIL_PROVIDER, RESEND_API_KEY and EMAIL_FROM (README → Email).';
}
export async function sendEmail(cfg, { to, subject, text, replyTo, attachments = [] }, fetchImpl = fetch) {
  if (cfg.provider === 'log') { console.log(`[email:log] to=${to} subject=${subject} attachments=${attachments.length}`); return { id: 'log' }; }
  if (cfg.provider !== 'resend') throw new Error('No email provider configured');
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: cfg.from, to: [to], subject, text, reply_to: replyTo || undefined,
      attachments: attachments.map((a) => ({ filename: a.filename, content: a.content.toString('base64') })) }),
  });
  if (!res.ok) throw new Error(`Email provider responded ${res.status}`);
  return res.json();
}
