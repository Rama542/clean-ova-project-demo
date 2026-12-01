import { Router } from 'express';
import { pool, withTransaction } from '../config/db.js';
import { ah, HttpError, requireAuth } from '../middleware/auth.js';
import { CAR_TYPES, SERVICE_TYPES } from './bookings.js';

const router = Router();
router.use(requireAuth('admin')); // mounted at /api/admin, so this only guards admin routes

/** GET /api/admin/bookings?status=pending|assigned|in_progress|completed|cancelled&date=YYYY-MM-DD&q= */
router.get('/bookings', ah(async (req, res) => {
  const where = ["b.payment_status <> 'pending'"];
  const args = [];
  if (req.query.status) { where.push('b.job_status = ?'); args.push(req.query.status); }
  if (req.query.date) { where.push('b.booking_date = ?'); args.push(req.query.date); }
  if (req.query.q) {
    where.push('(b.booking_code LIKE ? OR u.name LIKE ? OR u.phone LIKE ? OR b.pincode LIKE ?)');
    args.push(...Array(4).fill(`%${req.query.q}%`));
  }
  const [rows] = await pool.execute(
    `SELECT b.id, b.booking_code, b.car_type, b.service_type, b.pincode, b.address, b.booking_date, b.time_slot,
            b.total_amount, b.payment_status, b.job_status, b.staff_id, b.before_photos, b.after_photos, b.staff_remarks,
            b.created_at, u.name AS customer_name, u.phone AS customer_phone, u.email AS customer_email, s.name AS staff_name
     FROM bookings b JOIN users u ON u.id = b.user_id LEFT JOIN staff s ON s.id = b.staff_id
     WHERE ${where.join(' AND ')} ORDER BY b.booking_date DESC, b.time_slot ASC LIMIT 500`, args);
  res.json({ bookings: rows });
}));

/** GET /api/admin/stats */
router.get('/stats', ah(async (_req, res) => {
  const [[s]] = await pool.execute(
    `SELECT SUM(job_status = 'pending') AS pending, SUM(job_status = 'assigned') AS assigned,
            SUM(job_status = 'in_progress') AS in_progress,
            SUM(job_status = 'completed' AND DATE(completed_at) = CURDATE()) AS completed_today,
            COALESCE(SUM(CASE WHEN booking_date = CURDATE() THEN total_amount END), 0) AS revenue_today
     FROM bookings WHERE payment_status = 'paid'`);
  res.json({ stats: Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Number(v || 0)])) });
}));

/**
 * POST /api/admin/assign-staff { booking_id, staff_id }
 * Locks the booking and the staff row, then refuses (409) if that staff already has a job in the same slot.
 */
router.post('/assign-staff', ah(async (req, res) => {
  const { booking_id, staff_id } = req.body;
  const result = await withTransaction(async (conn) => {
    const [[booking]] = await conn.execute('SELECT * FROM bookings WHERE id = ? FOR UPDATE', [booking_id]);
    if (!booking) throw new HttpError(404, 'Booking not found');
    if (booking.payment_status !== 'paid') throw new HttpError(400, 'Booking is not paid');
    if (!['pending', 'assigned'].includes(booking.job_status)) throw new HttpError(409, `Cannot reassign a ${booking.job_status} job`);

    const [[staff]] = await conn.execute('SELECT id, name, status FROM staff WHERE id = ? FOR UPDATE', [staff_id]);
    if (!staff) throw new HttpError(404, 'Staff not found');
    if (staff.status !== 'active') throw new HttpError(400, `${staff.name} is inactive`);

    const [[clash]] = await conn.execute(
      `SELECT booking_code FROM bookings WHERE staff_id = ? AND booking_date = ? AND time_slot = ?
         AND job_status IN ('assigned', 'in_progress') AND id <> ? LIMIT 1 FOR UPDATE`,
      [staff_id, booking.booking_date, booking.time_slot, booking_id]);
    if (clash) throw new HttpError(409, `${staff.name} is already booked at ${booking.time_slot} on ${booking.booking_date} (${clash.booking_code})`);

    await conn.execute("UPDATE bookings SET staff_id = ?, job_status = 'assigned' WHERE id = ?", [staff_id, booking_id]);
    return { booking_id, staff_id, staff_name: staff.name };
  });
  res.json({ ok: true, ...result });
}));

/** POST /api/admin/cancel-booking { booking_id } — marks cancelled; refund is handled in the Razorpay dashboard. */
router.post('/cancel-booking', ah(async (req, res) => {
  const [r] = await pool.execute(
    "UPDATE bookings SET job_status = 'cancelled' WHERE id = ? AND job_status IN ('pending', 'assigned')", [req.body.booking_id]);
  if (!r.affectedRows) throw new HttpError(409, 'Only pending or assigned bookings can be cancelled');
  res.json({ ok: true });
}));

/** POST /api/admin/pricing { car_type, service_type, price } */
router.post('/pricing', ah(async (req, res) => {
  const { car_type, service_type } = req.body;
  const price = Number(req.body.price);
  if (!CAR_TYPES.includes(car_type) || !SERVICE_TYPES.includes(service_type)) throw new HttpError(400, 'Invalid car or service type');
  if (!Number.isFinite(price) || price < 1 || price > 100000) throw new HttpError(400, 'Price must be between ₹1 and ₹1,00,000');
  await pool.execute(
    'INSERT INTO pricing (car_type, service_type, price) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE price = VALUES(price)',
    [car_type, service_type, price]);
  res.json({ ok: true, car_type, service_type, price });
}));

/** GET /api/admin/staff */
router.get('/staff', ah(async (_req, res) => {
  const [rows] = await pool.execute(
    `SELECT s.id, s.name, s.email, s.phone, s.status, s.created_at,
            (SELECT COUNT(*) FROM bookings b WHERE b.staff_id = s.id AND b.job_status = 'completed') AS jobs_completed
     FROM staff s ORDER BY s.status, s.name`);
  res.json({ staff: rows });
}));

/** POST /api/admin/staff { name, email, phone } */
router.post('/staff', ah(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  if (!name || !/^\S+@\S+\.\S+$/.test(email) || !/^\+?\d{10,13}$/.test(phone)) throw new HttpError(400, 'Name, valid Google email and phone are required');
  try {
    const [r] = await pool.execute('INSERT INTO staff (name, email, phone) VALUES (?, ?, ?)', [name, email, phone]);
    res.status(201).json({ ok: true, id: r.insertId });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'A staff member with this email already exists');
    throw e;
  }
}));

/** POST /api/admin/staff/toggle { staff_id, status: 'active' | 'inactive' } — soft (de)activate. */
router.post('/staff/toggle', ah(async (req, res) => {
  const { staff_id, status } = req.body;
  if (!['active', 'inactive'].includes(status)) throw new HttpError(400, 'Invalid status');
  const [r] = await pool.execute('UPDATE staff SET status = ? WHERE id = ?', [status, staff_id]);
  if (!r.affectedRows) throw new HttpError(404, 'Staff not found');
  res.json({ ok: true, staff_id, status });
}));

/** GET /api/admin/service-areas · POST /api/admin/service-areas { pincode, area_name, is_active } */
router.get('/service-areas', ah(async (_req, res) => {
  const [rows] = await pool.execute('SELECT id, pincode, area_name, is_active FROM service_areas ORDER BY area_name');
  res.json({ areas: rows });
}));
router.post('/service-areas', ah(async (req, res) => {
  const { pincode, area_name, is_active = true } = req.body;
  if (!/^\d{6}$/.test(pincode || '') || !area_name) throw new HttpError(400, 'Valid pincode and area name are required');
  await pool.execute(
    `INSERT INTO service_areas (pincode, area_name, is_active) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE area_name = VALUES(area_name), is_active = VALUES(is_active)`, [pincode, area_name, !!is_active]);
  res.json({ ok: true });
}));

export default router;
