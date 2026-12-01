import { Router } from 'express';
import { pool } from '../config/db.js';
import { ah, HttpError, requireAuth } from '../middleware/auth.js';

const router = Router();
export const CAR_TYPES = ['hatchback', 'sedan', 'suv'];
export const SERVICE_TYPES = ['normal', 'deep'];
const PENDING_HOLD_MIN = 15; // unpaid bookings hold a slot for 15 minutes

const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const toHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** All 30-minute slots of the working day, e.g. ['08:00', '08:30', ...]. */
export function allSlots() {
  const out = [];
  for (let t = toMin(process.env.SLOT_START || '08:00'); t <= toMin(process.env.SLOT_END || '18:00'); t += 30) out.push(toHHMM(t));
  return out;
}

/** Today's date (YYYY-MM-DD) and minutes since midnight in IST. */
function nowIST() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date()).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

/** Returns [{ time, available, remaining }] for a date. Capacity = number of active staff. */
export async function slotAvailability(date, db = pool) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw new HttpError(400, 'date must be YYYY-MM-DD');
  const now = nowIST();
  if (date < now.date) throw new HttpError(400, 'Date is in the past');
  const [[{ capacity }]] = await db.execute("SELECT COUNT(*) AS capacity FROM staff WHERE status = 'active'");
  const [rows] = await db.execute(
    `SELECT time_slot, COUNT(*) AS taken FROM bookings
     WHERE booking_date = ? AND job_status <> 'cancelled'
       AND (payment_status = 'paid' OR created_at > NOW() - INTERVAL ${PENDING_HOLD_MIN} MINUTE)
     GROUP BY time_slot`, [date]);
  const taken = Object.fromEntries(rows.map((r) => [r.time_slot, r.taken]));
  return allSlots().map((time) => {
    const remaining = Math.max(0, capacity - (taken[time] || 0));
    const past = date === now.date && toMin(time) <= now.minutes + 60; // need 1h lead time
    return { time, remaining, available: remaining > 0 && !past };
  });
}

/** POST /api/check-pincode { pincode } */
router.post('/check-pincode', ah(async (req, res) => {
  const pincode = String(req.body.pincode || '').trim();
  if (!/^\d{6}$/.test(pincode)) throw new HttpError(400, 'Enter a valid 6-digit pincode');
  const [[area]] = await pool.execute('SELECT pincode, area_name FROM service_areas WHERE pincode = ? AND is_active = TRUE', [pincode]);
  res.json(area ? { serviceable: true, ...area } : { serviceable: false, pincode });
}));

/** GET /api/get-pricing?car_type=sedan  (omit car_type for the full matrix) */
router.get('/get-pricing', ah(async (req, res) => {
  const { car_type } = req.query;
  if (car_type && !CAR_TYPES.includes(car_type)) throw new HttpError(400, 'Invalid car_type');
  const [rows] = car_type
    ? await pool.execute('SELECT car_type, service_type, price FROM pricing WHERE car_type = ? ORDER BY price', [car_type])
    : await pool.execute('SELECT car_type, service_type, price FROM pricing ORDER BY FIELD(car_type,"hatchback","sedan","suv"), price');
  res.json({ pricing: rows });
}));

/** POST /api/check-slot-availability { date } */
router.post('/check-slot-availability', ah(async (req, res) => {
  res.json({ date: req.body.date, slots: await slotAvailability(req.body.date) });
}));

/** GET /api/my-bookings — customer's history (start OTP visible only to the owner). */
router.get('/my-bookings', requireAuth('customer'), ah(async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT b.id, b.booking_code, b.car_type, b.service_type, b.address, b.pincode, b.booking_date, b.time_slot,
            b.total_amount, b.payment_status, b.job_status, b.start_otp, b.otp_verified_at, b.before_photos,
            b.after_photos, b.staff_remarks, b.created_at, s.name AS staff_name, s.phone AS staff_phone
     FROM bookings b LEFT JOIN staff s ON s.id = b.staff_id
     WHERE b.user_id = ? AND b.payment_status <> 'pending'
     ORDER BY b.booking_date DESC, b.time_slot DESC LIMIT 50`, [req.auth.id]);
  res.json({ bookings: rows });
}));

export default router;
