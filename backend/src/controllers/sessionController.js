import mongoose from 'mongoose';
import { Session, Question, Participant, Vote, QnaItem } from '../models/index.js';
import { AppError, notFound, forbidden } from '../utils/AppError.js';
import { normalizeCode, isValidCode } from '../utils/code.js';
import {
  getOwnedSession,
  sessionView,
  questionForHost,
  startSession,
  endSession,
  buildSummary,
  summaryToCsv,
} from '../services/sessionService.js';
import { notifySessionEnded, notifySessionChanged } from '../sockets/index.js';
import { dropSession } from '../sockets/aggregator.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* GET /api/sessions */
export async function listSessions(req, res) {
  const { page, limit, status, q } = req.validQuery;
  const filter = { ownerId: req.user.id };
  if (status) filter.status = status;
  if (q) filter.title = { $regex: escapeRegex(q), $options: 'i' };

  const [items, total] = await Promise.all([
    Session.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit),
    Session.countDocuments(filter),
  ]);
  const ids = items.map((s) => s._id);
  const [pCounts, qCounts] = await Promise.all([
    Participant.aggregate([{ $match: { sessionId: { $in: ids } } }, { $group: { _id: '$sessionId', n: { $sum: 1 } } }]),
    Question.aggregate([{ $match: { sessionId: { $in: ids } } }, { $group: { _id: '$sessionId', n: { $sum: 1 } } }]),
  ]);
  const pMap = new Map(pCounts.map((c) => [String(c._id), c.n]));
  const qMap = new Map(qCounts.map((c) => [String(c._id), c.n]));

  res.json({
    items: items.map((s) => ({
      ...sessionView(s),
      participantCount: pMap.get(String(s._id)) || 0,
      questionCount: qMap.get(String(s._id)) || 0,
    })),
    page,
    limit,
    total,
    pages: Math.max(1, Math.ceil(total / limit)),
  });
}

/* POST /api/sessions */
export async function createSession(req, res) {
  const session = await Session.create({ ownerId: req.user.id, title: req.body.title, settings: req.body.settings });
  res.status(201).json({ session: sessionView(session) });
}

/* GET /api/sessions/:id */
export async function getSession(req, res) {
  const session = await getOwnedSession(req.params.id, req.user.id);
  const questions = await Question.find({ sessionId: session._id }).sort({ order: 1 });
  res.json({ session: sessionView(session), questions: questions.map(questionForHost) });
}

/* PATCH /api/sessions/:id */
export async function updateSession(req, res) {
  const session = await getOwnedSession(req.params.id, req.user.id);
  if (req.body.title !== undefined) session.title = req.body.title;
  for (const [key, value] of Object.entries(req.body.settings || {})) session.set(`settings.${key}`, value);
  await session.save();
  if (session.status === 'live') await notifySessionChanged(session._id);
  res.json({ session: sessionView(session) });
}

/* DELETE /api/sessions/:id */
export async function deleteSession(req, res) {
  const session = await getOwnedSession(req.params.id, req.user.id);
  if (session.status === 'live') {
    notifySessionEnded(session._id);
    dropSession(session._id);
  }
  const qIds = (await Question.find({ sessionId: session._id }).select('_id')).map((q) => q._id);
  await Promise.all([
    Vote.deleteMany({ questionId: { $in: qIds } }),
    Question.deleteMany({ sessionId: session._id }),
    Participant.deleteMany({ sessionId: session._id }),
    QnaItem.deleteMany({ sessionId: session._id }),
  ]);
  await session.deleteOne();
  res.status(204).end();
}

/* POST /api/sessions/:id/duplicate */
export async function duplicateSession(req, res) {
  const src = await getOwnedSession(req.params.id, req.user.id);
  const copy = await Session.create({
    ownerId: req.user.id,
    title: `${src.title} (copy)`.slice(0, 120),
    settings: src.toObject().settings,
  });
  const questions = await Question.find({ sessionId: src._id }).sort({ order: 1 }).lean();
  if (questions.length) {
    await Question.insertMany(
      questions.map(({ type, text, options, correctOptionIds, order, timerSec }) => ({
        sessionId: copy._id, type, text, options, correctOptionIds, order, timerSec,
      }))
    );
  }
  res.status(201).json({ session: sessionView(copy) });
}

/* POST /api/sessions/:id/questions */
export async function addQuestion(req, res) {
  const session = await getOwnedSession(req.params.id, req.user.id);
  if (session.status === 'ended') throw new AppError(409, 'SESSION_ENDED', 'Cannot edit an ended session');
  const last = await Question.findOne({ sessionId: session._id }).sort({ order: -1 }).select('order');
  const question = await Question.create({ ...req.body, sessionId: session._id, order: last ? last.order + 1 : 0 });
  await session.updateOne({ updatedAt: new Date() });
  if (session.status === 'live') await notifySessionChanged(session._id);
  res.status(201).json({ question: questionForHost(question) });
}

async function getOwnedQuestion(questionId, userId) {
  const question = await Question.findById(questionId);
  if (!question) throw notFound('Question');
  const session = await Session.findById(question.sessionId);
  if (!session || String(session.ownerId) !== String(userId)) throw forbidden();
  return { question, session };
}

/* PATCH /api/questions/:id */
export async function updateQuestion(req, res) {
  const { question, session } = await getOwnedQuestion(req.params.id, req.user.id);
  if (question.state !== 'idle') {
    throw new AppError(409, 'QUESTION_USED', 'This question already has votes and cannot be edited');
  }
  const next = { ...question.toObject(), ...req.body };
  const isChoice = next.type === 'mcq' || next.type === 'multi';
  if (isChoice) {
    if (!next.options || next.options.length < 2 || next.options.length > 8) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Choice questions need 2 to 8 options');
    }
    const ids = new Set(next.options.map((o) => o.id));
    next.correctOptionIds = (next.correctOptionIds || []).filter((id) => ids.has(id));
  } else {
    next.options = [];
    next.correctOptionIds = [];
  }
  Object.assign(question, {
    type: next.type,
    text: next.text,
    options: next.options,
    correctOptionIds: next.correctOptionIds,
    timerSec: next.timerSec ?? null,
  });
  await question.save();
  if (session.status === 'live') await notifySessionChanged(session._id);
  res.json({ question: questionForHost(question) });
}

/* DELETE /api/questions/:id */
export async function deleteQuestion(req, res) {
  const { question, session } = await getOwnedQuestion(req.params.id, req.user.id);
  if (question.state === 'open') throw new AppError(409, 'QUESTION_OPEN', 'Close the question before deleting it');
  await Vote.deleteMany({ questionId: question._id });
  await question.deleteOne();
  if (String(session.currentQuestionId) === String(question._id)) {
    session.currentQuestionId = null;
    await session.save();
  }
  if (session.status === 'live') await notifySessionChanged(session._id);
  res.status(204).end();
}

/* PUT /api/sessions/:id/order */
export async function reorderQuestions(req, res) {
  const session = await getOwnedSession(req.params.id, req.user.id);
  const existing = await Question.find({ sessionId: session._id }).select('_id');
  const existingIds = new Set(existing.map((q) => String(q._id)));
  const { questionIds } = req.body;
  if (questionIds.length !== existingIds.size || !questionIds.every((id) => existingIds.has(id))) {
    throw new AppError(400, 'BAD_ORDER', 'Order must contain every question of this session exactly once');
  }
  await Question.bulkWrite(
    questionIds.map((id, order) => ({
      updateOne: { filter: { _id: new mongoose.Types.ObjectId(id) }, update: { $set: { order } } },
    }))
  );
  if (session.status === 'live') await notifySessionChanged(session._id);
  res.json({ ok: true });
}

/* POST /api/sessions/:id/start */
export async function start(req, res) {
  const session = await getOwnedSession(req.params.id, req.user.id);
  await startSession(session);
  res.json({ session: sessionView(session) });
}

/* POST /api/sessions/:id/end */
export async function end(req, res) {
  const session = await getOwnedSession(req.params.id, req.user.id);
  await endSession(session);
  notifySessionEnded(session._id);
  dropSession(session._id);
  res.json({ session: sessionView(session) });
}

/* GET /api/join/:code  (public) */
export async function lookupJoinCode(req, res) {
  const code = normalizeCode(req.params.code);
  if (!isValidCode(code)) throw new AppError(400, 'INVALID_CODE', 'That code does not look right. Codes have 6 characters.');
  const live = await Session.findOne({ code, status: 'live' });
  if (live) {
    return res.json({ session: { id: String(live._id), title: live.title, status: 'live', code } });
  }
  const ended = await Session.findOne({ code, status: 'ended' }).sort({ endedAt: -1 });
  if (ended) throw new AppError(410, 'SESSION_ENDED', 'This session has ended. Thanks for taking part!');
  throw new AppError(404, 'CODE_NOT_FOUND', 'No live session with that code. Check the code and try again.');
}

/* GET /api/sessions/:id/summary */
export async function summary(req, res) {
  const session = await getOwnedSession(req.params.id, req.user.id);
  res.json(await buildSummary(session));
}

/* GET /api/sessions/:id/export.csv */
export async function exportCsv(req, res) {
  const session = await getOwnedSession(req.params.id, req.user.id);
  const csv = summaryToCsv(await buildSummary(session));
  const safeName = session.title.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'session';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="pulsepoll-${safeName}.csv"`);
  res.send(csv);
}

/* GET /api/sessions/:id/my-results  (public, identified by the X-Device-Token header)
   After a session ends, a participant gets the final results, the correct
   answers, their own answers, their score and their rank. */
export async function participantResults(req, res) {
  const deviceToken = String(req.get('x-device-token') || '');
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(deviceToken)) throw new AppError(400, 'BAD_DEVICE', 'Invalid device token');

  const session = await Session.findById(req.params.id);
  if (!session) throw notFound('Session');
  if (session.status !== 'ended') throw new AppError(409, 'NOT_ENDED', 'Results are shown when the session ends');
  if (session.settings?.shareResultsOnEnd === false) throw new AppError(403, 'RESULTS_PRIVATE', 'The host has kept the results private');

  const participant = await Participant.findOne({ sessionId: session._id, deviceToken });
  if (!participant) throw new AppError(404, 'NOT_A_PARTICIPANT', 'You did not take part in this session');

  const summary = await buildSummary(session);
  const allVotes = await Vote.find({ sessionId: session._id }).select('participantId questionId choice').lean();

  // Graded questions are choice questions where the host marked correct answers.
  const graded = new Map(
    summary.items
      .filter((it) => (it.question.type === 'mcq' || it.question.type === 'multi') && it.question.correctOptionIds.length)
      .map((it) => [it.question.id, it.question.correctOptionIds])
  );
  const isCorrect = (choice, correctIds) => choice.length === correctIds.length && choice.every((c) => correctIds.includes(c));

  const scores = new Map(); // participantId -> correct answers
  const mine = new Map(); // questionId -> my choice
  for (const v of allVotes) {
    const pid = String(v.participantId);
    if (!scores.has(pid)) scores.set(pid, 0);
    const correctIds = graded.get(String(v.questionId));
    if (correctIds && isCorrect(v.choice, correctIds)) scores.set(pid, scores.get(pid) + 1);
    if (pid === String(participant._id)) mine.set(String(v.questionId), v.choice);
  }
  const myScore = scores.get(String(participant._id)) || 0;
  const rank = 1 + [...scores.values()].filter((n) => n > myScore).length;

  res.json({
    session: { id: String(session._id), title: session.title, endedAt: session.endedAt },
    me: { nickname: participant.nickname },
    score: {
      correct: myScore,
      graded: graded.size,
      answered: mine.size,
      questions: summary.items.length,
      rank: graded.size ? rank : null,
      participants: summary.stats.participants,
    },
    items: summary.items.map((it) => {
      const choice = mine.get(it.question.id) || null;
      const correctIds = graded.get(it.question.id);
      return {
        question: {
          id: it.question.id,
          type: it.question.type,
          text: it.question.text,
          options: it.question.options,
          correctOptionIds: it.question.correctOptionIds,
        },
        results: {
          ...it.results,
          responses: it.results.responses ? it.results.responses.slice(0, 30) : undefined,
        },
        myAnswer: choice,
        correct: correctIds ? (choice ? isCorrect(choice, correctIds) : false) : null,
      };
    }),
  });
}
