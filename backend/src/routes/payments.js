import crypto from 'node:crypto';
import { Router } from 'express';
import { pool, withTransaction } from '../config/db.js';
import { ah, HttpError, requireAuth } from '../middleware/auth.js';
import { CAR_TYPES, SERVICE_TYPES, slotAvailability } from './bookings.js';

const router = Router();
const mockPayments = () => process.env.PAYMENT_MOCK === 'true' && process.env.NODE_ENV !== 'production';

async function createRazorpayOrder(amountRupees, receipt) {
  if (mockPayments()) return { id: `order_mock_${crypto.randomBytes(8).toString('hex')}` };
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const r = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: Math.round(amountRupees * 100), currency: 'INR', receipt }),
  });
  if (!r.ok) throw new HttpError(502, 'Payment gateway unavailable, please try again');
  return r.json();
}

/**
 * POST /api/create-razorpay-order
 * { car_type, service_type, pincode, address, booking_date, time_slot }
 * Price is always computed server-side. Creates a pending booking with a 4-digit start OTP.
 */
router.post('/create-razorpay-order', requireAuth('customer'), ah(async (req, res) => {
  const { car_type, service_type, pincode, address, booking_date, time_slot } = req.body;
  if (!CAR_TYPES.includes(car_type) || !SERVICE_TYPES.includes(service_type)) throw new HttpError(400, 'Choose a vehicle and wash type');
  if (!address || String(address).trim().length < 10) throw new HttpError(400, 'Enter your full address');

  const [[user]] = await pool.execute('SELECT phone FROM users WHERE id = ?', [req.auth.id]);
  if (!user?.phone) throw new HttpError(400, 'Add your mobile number before booking');

  const booking = await withTransaction(async (conn) => {
    const [[area]] = await conn.execute('SELECT 1 FROM service_areas WHERE pincode = ? AND is_active = TRUE', [pincode]);
    if (!area) throw new HttpError(400, 'We do not serve this pincode yet');
    const [[price]] = await conn.execute('SELECT price FROM pricing WHERE car_type = ? AND service_type = ?', [car_type, service_type]);
    if (!price) throw new HttpError(400, 'Pricing not configured');

    // Serialize concurrent checkouts so two customers can't take the last spot in a slot.
    await conn.execute("SELECT id FROM staff WHERE status = 'active' FOR UPDATE");
    const slot = (await slotAvailability(booking_date, conn)).find((s) => s.time === time_slot);
    if (!slot?.available) throw new HttpError(409, 'That slot was just taken. Please pick another time.');

    const startOtp = String(crypto.randomInt(1000, 10000));
    const [r] = await conn.execute(
      `INSERT INTO bookings (booking_code, user_id, car_type, service_type, pincode, address, booking_date, time_slot, total_amount, start_otp)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [`TMP-${crypto.randomBytes(6).toString('hex')}`, req.auth.id, car_type, service_type, pincode, String(address).trim(),
        booking_date, time_slot, price.price, startOtp]);
    const code = `BK-${10000 + r.insertId}`;
    await conn.execute('UPDATE bookings SET booking_code = ? WHERE id = ?', [code, r.insertId]);
    return { id: r.insertId, booking_code: code, total_amount: price.price };
  });

  const order = await createRazorpayOrder(booking.total_amount, booking.booking_code);
  await pool.execute('UPDATE bookings SET razorpay_order_id = ? WHERE id = ?', [order.id, booking.id]);
  res.json({
    booking_id: booking.id,
    booking_code: booking.booking_code,
    amount: booking.total_amount,
    razorpay_order_id: order.id,
    razorpay_key_id: process.env.RAZORPAY_KEY_ID || null,
    mock: mockPayments(),
  });
}));

/** POST /api/verify-payment { razorpay_order_id, razorpay_payment_id, razorpay_signature } */
router.post('/verify-payment', requireAuth('customer'), ah(async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) throw new HttpError(400, 'Missing payment details');

  let valid = false;
  if (mockPayments()) {
    valid = razorpay_signature === 'mock';
  } else {
    const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
    valid = expected.length === razorpay_signature.length
      && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(razorpay_signature));
  }
  if (!valid) throw new HttpError(400, 'Payment verification failed');

  const [r] = await pool.execute(
    `UPDATE bookings SET payment_status = 'paid', razorpay_payment_id = ?
     WHERE razorpay_order_id = ? AND user_id = ? AND payment_status = 'pending'`,
    [razorpay_payment_id, razorpay_order_id, req.auth.id]);
  const [[booking]] = await pool.execute(
    `SELECT id, booking_code, car_type, service_type, booking_date, time_slot, total_amount, payment_status, job_status, start_otp, address
     FROM bookings WHERE razorpay_order_id = ? AND user_id = ?`, [razorpay_order_id, req.auth.id]);
  if (!booking) throw new HttpError(404, 'Booking not found');
  if (!r.affectedRows && booking.payment_status !== 'paid') throw new HttpError(409, 'Booking is not awaiting payment');
  res.json({ booking });
}));

export default router;
