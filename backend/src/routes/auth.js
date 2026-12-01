import { Router } from 'express';
import { OAuth2Client } from 'google-auth-library';
import { pool } from '../config/db.js';
import { ah, HttpError, requireAuth, signToken } from '../middleware/auth.js';

const router = Router();
const google = new OAuth2Client();
const audiences = () => (process.env.GOOGLE_CLIENT_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
const adminEmails = () => (process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);

async function verifyGoogle(idToken) {
  if (!idToken) throw new HttpError(400, 'id_token is required');
  try {
    const ticket = await google.verifyIdToken({ idToken, audience: audiences() });
    const p = ticket.getPayload();
    if (!p.email_verified) throw new Error('unverified');
    return { uid: p.sub, email: p.email.toLowerCase(), name: p.name || null, picture: p.picture || null };
  } catch {
    throw new HttpError(401, 'Google sign-in could not be verified');
  }
}

/**
 * POST /api/auth/google { id_token, role: 'customer' | 'staff' | 'admin' }
 * Verifies a Google ID token and returns a Cleanova JWT for the requested role.
 */
router.post('/google', ah(async (req, res) => {
  const role = req.body.role || 'customer';
  const g = await verifyGoogle(req.body.id_token);

  if (role === 'customer') {
    await pool.execute(
      `INSERT INTO users (google_uid, email, name, avatar_url) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE google_uid = VALUES(google_uid), name = COALESCE(users.name, VALUES(name)),
         avatar_url = VALUES(avatar_url)`,
      [g.uid, g.email, g.name, g.picture],
    );
    const [[user]] = await pool.execute('SELECT id, name, email, phone, avatar_url FROM users WHERE email = ?', [g.email]);
    return res.json({ token: signToken({ id: user.id, role }), user: { ...user, role } });
  }

  if (role === 'staff') {
    const [[staff]] = await pool.execute('SELECT id, name, email, phone, status FROM staff WHERE email = ?', [g.email]);
    if (!staff) throw new HttpError(403, 'This Google account is not registered as Cleanova staff');
    if (staff.status !== 'active') throw new HttpError(403, 'Your staff account is inactive. Contact your admin.');
    await pool.execute('UPDATE staff SET google_uid = ? WHERE id = ?', [g.uid, staff.id]);
    return res.json({ token: signToken({ id: staff.id, role }), user: { ...staff, role } });
  }

  if (role === 'admin') {
    if (!adminEmails().includes(g.email)) throw new HttpError(403, 'Not an admin account');
    return res.json({ token: signToken({ id: 0, email: g.email, role }), user: { email: g.email, name: g.name, role } });
  }

  throw new HttpError(400, 'Invalid role');
}));

/**
 * POST /api/auth/demo { role: 'customer' | 'staff' }
 * Testing shortcut so APKs work before Google OAuth is configured.
 * Only enabled when DEMO_LOGIN=true AND NODE_ENV is not production.
 */
router.post('/demo', ah(async (req, res) => {
  if (process.env.DEMO_LOGIN !== 'true' || process.env.NODE_ENV === 'production') throw new HttpError(404, 'Not found');
  const role = req.body.role === 'staff' ? 'staff' : 'customer';
  if (role === 'customer') {
    await pool.execute(
      `INSERT INTO users (google_uid, email, name) VALUES ('demo-customer', 'demo.customer@cleanova.dev', 'Demo Customer')
       ON DUPLICATE KEY UPDATE id = id`);
    const [[user]] = await pool.execute("SELECT id, name, email, phone, avatar_url FROM users WHERE email = 'demo.customer@cleanova.dev'");
    return res.json({ token: signToken({ id: user.id, role }), user: { ...user, role } });
  }
  await pool.execute(
    `INSERT INTO staff (name, email, phone) VALUES ('Demo Partner', 'demo.partner@cleanova.dev', '+919999900000')
     ON DUPLICATE KEY UPDATE status = 'active'`);
  const [[staff]] = await pool.execute("SELECT id, name, email, phone, status FROM staff WHERE email = 'demo.partner@cleanova.dev'");
  res.json({ token: signToken({ id: staff.id, role }), user: { ...staff, role } });
}));

/** GET /api/auth/me */
router.get('/me', requireAuth('customer'), ah(async (req, res) => {
  const [[user]] = await pool.execute('SELECT id, name, email, phone, avatar_url FROM users WHERE id = ?', [req.auth.id]);
  if (!user) throw new HttpError(404, 'User not found');
  res.json({ user: { ...user, role: 'customer' } });
}));

/** PATCH /api/auth/profile { name?, phone? } — phone is required before the first booking. */
router.patch('/profile', requireAuth('customer'), ah(async (req, res) => {
  const { name, phone } = req.body;
  if (phone !== undefined && !/^[6-9]\d{9}$/.test(String(phone))) throw new HttpError(400, 'Enter a valid 10-digit mobile number');
  try {
    await pool.execute('UPDATE users SET name = COALESCE(?, name), phone = COALESCE(?, phone) WHERE id = ?',
      [name ?? null, phone ? `+91${phone}` : null, req.auth.id]);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'This mobile number is linked to another account');
    throw e;
  }
  const [[user]] = await pool.execute('SELECT id, name, email, phone, avatar_url FROM users WHERE id = ?', [req.auth.id]);
  res.json({ user: { ...user, role: 'customer' } });
}));

/** POST /api/auth/fcm-token { token } — customers register their device for push. */
router.post('/fcm-token', requireAuth('customer'), ah(async (req, res) => {
  await pool.execute('UPDATE users SET fcm_token = ? WHERE id = ?', [req.body.token || null, req.auth.id]);
  res.json({ ok: true });
}));

export default router;
