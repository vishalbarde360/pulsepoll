import rateLimit from 'express-rate-limit';
import { ZodError } from 'zod';
import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/tokens.js';

/* ---------- auth ---------- */
export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new AppError(401, 'UNAUTHENTICATED', 'Login required'));
  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, name: payload.name };
    next();
  } catch {
    next(new AppError(401, 'TOKEN_EXPIRED', 'Session expired, please refresh'));
  }
}

/* ---------- validation (Zod) ---------- */
export const validate = (schema, where = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[where]);
  if (!result.success) return next(result.error);
  if (where === 'query') req.validQuery = result.data;
  else req[where] = result.data;
  next();
};

export const validId = (param = 'id') => (req, _res, next) => {
  if (!mongoose.isValidObjectId(req.params[param])) {
    return next(new AppError(400, 'INVALID_ID', `Invalid ${param}`));
  }
  next();
};

/* ---------- NoSQL injection protection ---------- */
function stripOperators(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) delete obj[key];
    else stripOperators(obj[key]);
  }
  return obj;
}
export function sanitize(req, _res, next) {
  stripOperators(req.body);
  stripOperators(req.params);
  next();
}

/* ---------- rate limits ---------- */
const envelope = (message) => ({ error: { code: 'RATE_LIMITED', message } });

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true, // only failures count
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: envelope('Too many failed login attempts. Try again in 15 minutes.'),
});

export const joinLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: envelope('Too many join attempts. Slow down a little.'),
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: envelope('Too many requests'),
});

/* ---------- errors ---------- */
export function notFoundHandler(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` } });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: err.issues[0]?.message || 'Invalid input',
        details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
    });
  }
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ error: { code: 'DUPLICATE', message: 'Already exists' } });
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
}
