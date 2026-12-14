import bcrypt from 'bcryptjs';
import { User, Session, Question, Participant, Vote, QnaItem, RefreshToken } from '../models/index.js';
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

/* PATCH /api/auth/me  — change display name */
export async function updateMe(req, res) {
  const user = await User.findByIdAndUpdate(req.user.id, { $set: req.body }, { new: true, runValidators: true });
  if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');
  res.json({ user: user.toPublic(), accessToken: signAccessToken(user) });
}

/* POST /api/auth/password — signs out every other device */
export async function changePassword(req, res) {
  const user = await User.findById(req.user.id).select('+passwordHash');
  if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');
  const ok = await bcrypt.compare(req.body.currentPassword, user.passwordHash);
  if (!ok) throw new AppError(400, 'WRONG_PASSWORD', 'Current password is incorrect');
  user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
  await user.save();
  await RefreshToken.deleteMany({ userId: user._id });
  await sendTokens(res, user); // fresh tokens for this device only
}

/* GET /api/auth/profile — account details plus lifetime stats */
export async function profile(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');

  const sessions = await Session.find({ ownerId: user._id }).select('_id title status code createdAt startedAt endedAt updatedAt').sort({ updatedAt: -1 }).lean();
  const ids = sessions.map((s) => s._id);
  const [questions, participants, votes, qnaItems, perSession] = await Promise.all([
    Question.countDocuments({ sessionId: { $in: ids } }),
    Participant.countDocuments({ sessionId: { $in: ids } }),
    Vote.countDocuments({ sessionId: { $in: ids } }),
    QnaItem.countDocuments({ sessionId: { $in: ids } }),
    Participant.aggregate([{ $match: { sessionId: { $in: ids } } }, { $group: { _id: '$sessionId', n: { $sum: 1 } } }]),
  ]);
  const pMap = new Map(perSession.map((p) => [String(p._id), p.n]));
  const byStatus = { draft: 0, live: 0, ended: 0 };
  for (const s of sessions) byStatus[s.status] += 1;
  const ran = sessions.filter((s) => s.startedAt);
  const biggest = sessions.reduce((best, s) => ((pMap.get(String(s._id)) || 0) > (best?.n || 0) ? { title: s.title, n: pMap.get(String(s._id)) } : best), null);

  // Sessions per month for the last 6 months
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleString('en', { month: 'short' }), count: 0 });
  }
  for (const s of sessions) {
    const d = new Date(s.createdAt);
    const m = months.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
    if (m) m.count += 1;
  }

  res.json({
    user: user.toPublic(),
    stats: {
      sessions: sessions.length,
      ...byStatus,
      questions,
      participants,
      votes,
      qnaItems,
      avgParticipants: ran.length ? Math.round(participants / ran.length) : 0,
      biggestSession: biggest,
    },
    activity: months.map(({ label, count }) => ({ label, count })),
    recent: sessions.slice(0, 5).map((s) => ({
      id: String(s._id),
      title: s.title,
      status: s.status,
      code: s.code,
      createdAt: s.createdAt,
      participantCount: pMap.get(String(s._id)) || 0,
    })),
  });
}

/* PUT /api/auth/avatar — set or replace the profile photo */
export async function setAvatar(req, res) {
  const user = await User.findByIdAndUpdate(req.user.id, { avatar: req.body.avatar }, { new: true });
  if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');
  res.json({ user: user.toPublic() });
}

/* DELETE /api/auth/avatar — remove the profile photo */
export async function removeAvatar(req, res) {
  const user = await User.findByIdAndUpdate(req.user.id, { avatar: '' }, { new: true });
  if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');
  res.json({ user: user.toPublic() });
}
