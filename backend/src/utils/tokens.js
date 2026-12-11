import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { RefreshToken } from '../models/index.js';

export function signAccessToken(user) {
  return jwt.sign({ sub: String(user._id), name: user.name }, env.jwtSecret, {
    expiresIn: env.accessTokenTtl,
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');

export async function issueRefreshToken(userId) {
  const raw = crypto.randomBytes(48).toString('hex');
  const token = jwt.sign({ sub: String(userId), jti: raw }, env.refreshSecret, {
    expiresIn: `${env.refreshTokenDays}d`,
  });
  await RefreshToken.create({
    userId,
    tokenHash: hash(token),
    expiresAt: new Date(Date.now() + env.refreshTokenDays * 864e5),
  });
  return token;
}

/** Verifies a refresh token, revokes it (rotation) and returns the userId. */
export async function consumeRefreshToken(token) {
  const payload = jwt.verify(token, env.refreshSecret);
  const doc = await RefreshToken.findOneAndDelete({ tokenHash: hash(token) });
  if (!doc) throw new Error('Refresh token revoked');
  return payload.sub;
}

export async function revokeRefreshToken(token) {
  if (!token) return;
  await RefreshToken.deleteOne({ tokenHash: hash(token) });
}

export const refreshCookieOptions = () => ({
  httpOnly: true,
  secure: env.isProd,
  sameSite: env.isProd ? 'none' : 'lax',
  path: '/api/auth',
  maxAge: env.refreshTokenDays * 864e5,
});
