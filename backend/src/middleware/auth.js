import jwt from 'jsonwebtoken';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const signToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '30d' });

/** requireAuth('customer'), requireAuth('staff'), requireAuth('admin') */
export const requireAuth = (...roles) => (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Not signed in'));
  try {
    req.auth = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return next(new HttpError(401, 'Session expired, please sign in again'));
  }
  if (roles.length && !roles.includes(req.auth.role)) return next(new HttpError(403, 'Forbidden'));
  next();
};

/** Wrap async handlers so thrown errors reach the error middleware. */
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
