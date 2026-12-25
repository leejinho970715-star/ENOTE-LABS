const SITE = 'ENOTE-LABS';

async function runSql(query, params) {
  const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!dbUrl) throw new Error('DATABASE_URL is not set');
  const host = new URL(dbUrl).hostname.replace('-pooler', '');
  const response = await fetch('https://' + host + '/sql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Neon-Connection-String': dbUrl },
    body: JSON.stringify({ query, params }),
  });
  if (!response.ok) throw new Error('DB query failed: ' + response.status);
  return response.json();
}

async function notifyByEmail(payload) {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    const to = process.env.NOTIFY_EMAIL;
    if (!apiKey || !to) return;
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: SITE + ' <onboarding@resend.dev>',
        to: [to],
        subject: '[' + SITE + '] 새 문의',
        text: JSON.stringify(payload, null, 2),
      }),
    });
  } catch (error) {
    console.error('Failed to send notification email', error);
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });
  try {
    const payload = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    if (payload.website) return res.status(200).json({ ok: true });
    await runSql('CREATE TABLE IF NOT EXISTS portfolio_inquiries (id SERIAL PRIMARY KEY, site TEXT NOT NULL, payload JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())', []);
    await runSql('INSERT INTO portfolio_inquiries (site, payload) VALUES ($1, $2::jsonb)', [SITE, JSON.stringify(payload)]);
    await notifyByEmail(payload);
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ ok: false, error: 'Failed to save inquiry' });
  }
};
