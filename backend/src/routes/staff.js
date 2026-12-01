import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { pool } from '../config/db.js';
import { ah, HttpError, requireAuth } from '../middleware/auth.js';

const router = Router();
const staffOnly = requireAuth('staff');

export const UPLOAD_DIR = path.resolve('uploads');
const PHOTOS_PER_PHASE = 4;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: PHOTOS_PER_PHASE },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp|heic)$/.test(file.mimetype)),
});

// ---- Storage: Cloudflare R2 when configured, local disk in development ----
const r2 = process.env.R2_ACCOUNT_ID ? new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY },
}) : null;

async function storePhoto(file, key) {
  if (r2) {
    await r2.send(new PutObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key, Body: file.buffer, ContentType: file.mimetype }));
    return `${process.env.R2_PUBLIC_URL}/${key}`;
  }
  const dest = path.join(UPLOAD_DIR, key);
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.writeFile(dest, file.buffer);
  return `${process.env.PUBLIC_BASE_URL || 'http://localhost:5000'}/uploads/${key}`;
}

// ---- FCM push (optional) ----
let messaging;
async function sendPush(token, title, body, data = {}) {
  if (!token) return;
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_PATH) return console.log(`[push:dev] ${title} — ${body}`);
  try {
    if (!messaging) {
      const admin = (await import('firebase-admin')).default;
      const sa = JSON.parse(await fs.readFile(process.env.FIREBASE_SERVICE_ACCOUNT_PATH, 'utf8'));
      if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.cert(sa) });
      messaging = admin.messaging();
    }
    await messaging.send({ token, notification: { title, body }, data });
  } catch (e) {
    console.warn('[push] failed:', e.message); // never fail the request because of a push
  }
}

async function ownJob(staffId, bookingId) {
  const [[job]] = await pool.execute('SELECT * FROM bookings WHERE id = ? AND staff_id = ?', [bookingId, staffId]);
  if (!job) throw new HttpError(404, 'Job not found');
  return job;
}

/** GET /api/staff/jobs?status=upcoming|in_progress|completed */
router.get('/staff/jobs', staffOnly, ah(async (req, res) => {
  const map = { upcoming: ['assigned'], in_progress: ['in_progress'], completed: ['completed'] };
  const statuses = map[req.query.status] || ['assigned', 'in_progress', 'completed'];
  const [rows] = await pool.query(
    `SELECT b.id, b.booking_code, b.car_type, b.service_type, b.address, b.pincode, b.booking_date, b.time_slot,
            b.job_status, b.otp_verified_at, b.before_photos, b.after_photos, b.staff_remarks,
            u.name AS customer_name, u.phone AS customer_phone
     FROM bookings b JOIN users u ON u.id = b.user_id
     WHERE b.staff_id = ? AND b.payment_status = 'paid' AND b.job_status IN (?)
     ORDER BY b.booking_date ${req.query.status === 'completed' ? 'DESC' : 'ASC'}, b.time_slot ASC LIMIT 100`,
    [req.auth.id, statuses]);
  res.json({ jobs: rows });
}));

/** POST /api/partner/verify-otp { booking_id, entered_otp } — 5 attempts / 15 min per staff+booking. */
router.post('/partner/verify-otp', staffOnly,
  rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, keyGenerator: (req) => `${req.auth.id}:${req.body.booking_id}`,
    message: { error: 'Too many wrong attempts. Try again in 15 minutes.' } }),
  ah(async (req, res) => {
    const job = await ownJob(req.auth.id, req.body.booking_id);
    if (job.job_status !== 'assigned') throw new HttpError(409, 'This job has already been started');
    const entered = String(req.body.entered_otp || '');
    const ok = entered.length === job.start_otp.length && crypto.timingSafeEqual(Buffer.from(entered), Buffer.from(job.start_otp));
    if (!ok) throw new HttpError(400, 'Incorrect OTP. Ask the customer to check the Cleanova app.');
    await pool.execute("UPDATE bookings SET job_status = 'in_progress', otp_verified_at = NOW() WHERE id = ?", [job.id]);
    const [[u]] = await pool.execute('SELECT fcm_token FROM users WHERE id = ?', [job.user_id]);
    sendPush(u?.fcm_token, 'Your car wash has started', `Booking ${job.booking_code} is now in progress.`, { booking_id: String(job.id) });
    res.json({ ok: true, job_status: 'in_progress' });
  }));

/** POST /api/upload-photos (multipart) booking_id, phase=before|after, photos[4] */
router.post('/upload-photos', staffOnly, upload.array('photos', PHOTOS_PER_PHASE), ah(async (req, res) => {
  const { booking_id, phase } = req.body;
  if (!['before', 'after'].includes(phase)) throw new HttpError(400, 'phase must be before or after');
  if ((req.files || []).length !== PHOTOS_PER_PHASE) throw new HttpError(400, `Exactly ${PHOTOS_PER_PHASE} photos are required`);
  const job = await ownJob(req.auth.id, booking_id);
  if (job.job_status !== 'in_progress') throw new HttpError(409, 'Verify the customer OTP before uploading photos');
  if (phase === 'after' && !job.before_photos) throw new HttpError(409, 'Upload before photos first');

  const urls = await Promise.all(req.files.map((f, i) => {
    const ext = f.mimetype.split('/')[1].replace('jpeg', 'jpg');
    return storePhoto(f, `bookings/${job.booking_code}/${phase}-${i + 1}-${crypto.randomBytes(4).toString('hex')}.${ext}`);
  }));
  await pool.execute(`UPDATE bookings SET ${phase === 'before' ? 'before_photos' : 'after_photos'} = ? WHERE id = ?`,
    [JSON.stringify(urls), job.id]);
  res.json({ ok: true, phase, urls });
}));

/** POST /api/complete-job { booking_id, remarks } */
router.post('/complete-job', staffOnly, ah(async (req, res) => {
  const job = await ownJob(req.auth.id, req.body.booking_id);
  if (job.job_status !== 'in_progress') throw new HttpError(409, 'Job is not in progress');
  if (!job.before_photos || !job.after_photos) throw new HttpError(409, 'Upload all before and after photos first');
  await pool.execute("UPDATE bookings SET job_status = 'completed', completed_at = NOW(), staff_remarks = ? WHERE id = ?",
    [String(req.body.remarks || '').slice(0, 1000) || null, job.id]);
  const [[u]] = await pool.execute('SELECT fcm_token FROM users WHERE id = ?', [job.user_id]);
  sendPush(u?.fcm_token, 'Your car is sparkling clean ✨', `Booking ${job.booking_code} is complete. View before/after photos in the app.`,
    { booking_id: String(job.id) });
  res.json({ ok: true, job_status: 'completed' });
}));

export default router;
