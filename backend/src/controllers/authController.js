import bcrypt from 'bcryptjs';
import { User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import {
  signAccessToken,
  issueRefreshToken,
  consumeRefreshToken,
  revokeRefreshToken,
  refreshCookieOptions,
} from '../utils/tokens.js';

const COOKIE = 'pp_refresh';

async function sendTokens(res, user, status = 200) {
  const refresh = await issueRefreshToken(user._id);
  res.cookie(COOKIE, refresh, refreshCookieOptions());
  res.status(status).json({ user: user.toPublic(), accessToken: signAccessToken(user) });
}

export async function register(req, res) {
  const { name, email, password } = req.body;
  if (await User.exists({ email })) {
    throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, passwordHash });
  await sendTokens(res, user, 201);
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  // Generic message: never reveal whether the email exists.
  if (!ok) throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  await sendTokens(res, user);
}

export async function refresh(req, res) {
  const token = req.cookies?.[COOKIE];
  if (!token) throw new AppError(401, 'NO_REFRESH', 'Please log in');
  let userId;
  try {
    userId = await consumeRefreshToken(token);
  } catch {
    res.clearCookie(COOKIE, refreshCookieOptions());
    throw new AppError(401, 'REFRESH_INVALID', 'Please log in again');
  }
  const user = await User.findById(userId);
  if (!user) throw new AppError(401, 'REFRESH_INVALID', 'Please log in again');
  await sendTokens(res, user); // rotation: old token deleted, new one issued
}

export async function logout(req, res) {
  await revokeRefreshToken(req.cookies?.[COOKIE]);
  res.clearCookie(COOKIE, refreshCookieOptions());
  res.status(204).end();
}

export async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');
  res.json({ user: user.toPublic() });
}
