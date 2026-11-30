const { sign } = require('node:crypto');

const tokenUrl = 'https://oauth2.googleapis.com/token';

async function registerLead(req, res) {
  const field = name => typeof req.body?.[name] === 'string' ? req.body[name].trim() : '';
  const firstName = field('firstName');
  const email = field('email');
  const phone = field('phone');
  if (!firstName || firstName.length > 100 || email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.length > 50) {
    return res.status(400).json({ error: 'Enter a valid name, email and optional phone number.' });
  }

  const { GOOGLE_SHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY } = process.env;
  if (!GOOGLE_SHEET_ID || !GOOGLE_SERVICE_ACCOUNT_EMAIL || !GOOGLE_PRIVATE_KEY) {
    return res.status(503).json({ error: 'Registration is temporarily unavailable.' });
  }

  try {
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    const claims = encode({
      iss: GOOGLE_SERVICE_ACCOUNT_EMAIL,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: tokenUrl,
      iat: now,
      exp: now + 3600,
    });
    const jwt = `${encode({ alg: 'RS256', typ: 'JWT' })}.${claims}`;
    const signature = sign('RSA-SHA256', Buffer.from(jwt), GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'));
    const token = await fetch(tokenUrl, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: `${jwt}.${signature.toString('base64url')}`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!token.ok) throw new Error(`Google token request returned ${token.status}`);
    const { access_token: accessToken } = await token.json();
    const sheetId = encodeURIComponent(GOOGLE_SHEET_ID);
    const append = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/Leads!A%3AD:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ values: [[new Date().toISOString(), firstName, email, phone]] }),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!append.ok) throw new Error(`Google Sheets append returned ${append.status}`);
    return res.json({ ok: true });
  } catch (error) {
    console.error('Reserve lead submission failed', error.message);
    return res.status(502).json({ error: 'We could not confirm your registration. Please try again.' });
  }
}

module.exports = { registerLead };
