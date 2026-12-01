import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { pool } from './config/db.js';
import authRoutes from './routes/auth.js';
import bookingRoutes from './routes/bookings.js';
import paymentRoutes from './routes/payments.js';
import staffRoutes, { UPLOAD_DIR } from './routes/staff.js';
import adminRoutes from './routes/admin.js';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'change-me') {
  if (process.env.NODE_ENV === 'production') throw new Error('Set a strong JWT_SECRET');
  console.warn('⚠  JWT_SECRET is not set — using an insecure development secret');
  process.env.JWT_SECRET ||= 'dev-only-insecure-secret';
}

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',') }));
app.use(express.json({ limit: '100kb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/auth', rateLimit({ windowMs: 60 * 60_000, limit: 30, message: { error: 'Too many sign-in attempts, try later' } }));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' })); // dev-only fallback when R2 isn't configured

app.get('/api/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true });
});
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', bookingRoutes, paymentRoutes, staffRoutes);

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) return res.status(400).json({ error: `Upload error: ${err.message}` });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong, please try again' : err.message });
});

const port = Number(process.env.PORT || 5000);
app.listen(port, () => console.log(`Cleanova API listening on http://localhost:${port}`));
