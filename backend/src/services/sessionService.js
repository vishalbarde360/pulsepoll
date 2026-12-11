import { Session, Question, Participant, Vote, QnaItem } from '../models/index.js';
import { AppError, notFound, forbidden } from '../utils/AppError.js';
import { generateCode } from '../utils/code.js';
import { emptyAggregate, applyVote, ratingAverage } from '../utils/choice.js';
import {
  ensureAggregate,
  getAggregateView,
  participantCount,
  areResultsPublic,
  setResultsPublic,
  view,
} from '../sockets/aggregator.js';

/* ---------- ownership ---------- */
export async function getOwnedSession(sessionId, userId) {
  const session = await Session.findById(sessionId);
  if (!session) throw notFound('Session');
  if (String(session.ownerId) !== String(userId)) throw forbidden();
  return session;
}

/* ---------- views ---------- */
export function questionForHost(q) {
  return {
    id: String(q._id),
    type: q.type,
    text: q.text,
    options: q.options,
    correctOptionIds: q.correctOptionIds,
    order: q.order,
    state: q.state,
    timerSec: q.timerSec,
    closesAt: q.closesAt,
  };
}

export function questionForParticipant(q) {
  if (!q) return null;
  return {
    id: String(q._id),
    type: q.type,
    text: q.text,
    options: q.options,
    state: q.state,
    timerSec: q.timerSec,
    closesAt: q.closesAt,
    correctOptionIds: q.state === 'revealed' ? q.correctOptionIds : [],
  };
}

export function sessionView(s) {
  return {
    id: String(s._id),
    title: s.title,
    code: s.code,
    status: s.status,
    settings: s.settings,
    currentQuestionId: s.currentQuestionId ? String(s.currentQuestionId) : null,
    createdAt: s.createdAt,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
  };
}

export function qnaView(item, participantId) {
  return {
    id: String(item._id),
    text: item.text,
    authorName: item.authorName,
    upvotes: item.upvotes.length,
    upvoted: participantId ? item.upvotes.some((u) => String(u) === String(participantId)) : undefined,
    status: item.status,
    pinned: item.pinned,
    createdAt: item.createdAt,
  };
}

/** Results are public to participants once revealed, or always when the host allows it. */
export function shouldResultsBePublic(session, question) {
  return question.state === 'revealed' || !session.settings?.hideResultsUntilReveal;
}

/* ---------- lifecycle ---------- */
export async function startSession(session) {
  if (session.status === 'ended') throw new AppError(409, 'SESSION_ENDED', 'This session has ended');
  if (session.status === 'live') return session;
  const count = await Question.countDocuments({ sessionId: session._id });
  if (count === 0) throw new AppError(400, 'NO_QUESTIONS', 'Add at least one question before going live');

  for (let attempt = 0; attempt < 8; attempt++) {
    session.code = generateCode();
    session.status = 'live';
    session.startedAt = new Date();
    try {
      await session.save();
      return session;
    } catch (err) {
      if (err?.code !== 11000) throw err; // code collision among live sessions: retry
    }
  }
  throw new AppError(503, 'CODE_EXHAUSTED', 'Could not generate a join code, try again');
}

export async function endSession(session) {
  if (session.status === 'ended') return session;
  await Question.updateMany({ sessionId: session._id, state: 'open' }, { $set: { state: 'closed', closesAt: null } });
  session.status = 'ended';
  session.endedAt = new Date();
  await session.save();
  return session;
}

/* ---------- snapshots (sent on join and on reconnect) ---------- */
export async function participantSnapshot(session, participant) {
  const question = session.currentQuestionId ? await Question.findById(session.currentQuestionId) : null;
  let myVote = null;
  let results = null;
  if (question) {
    const vote = await Vote.findOne({ questionId: question._id, participantId: participant._id }).lean();
    myVote = vote ? vote.choice : null;
    await ensureAggregate(session._id, question);
    const isPublic = shouldResultsBePublic(session, question);
    setResultsPublic(session._id, question._id, isPublic);
    if (isPublic) results = getAggregateView(session._id, question._id);
  }
  const qna = session.settings.qnaEnabled
    ? await QnaItem.find({ sessionId: session._id, status: { $in: ['visible', 'answered'] } })
        .sort({ createdAt: -1 })
        .limit(200)
    : [];
  return {
    session: { id: String(session._id), title: session.title, status: session.status, code: session.code, settings: session.settings },
    me: { participantId: String(participant._id), nickname: participant.nickname },
    question: questionForParticipant(question),
    myVote,
    results,
    participants: participantCount(session._id),
    qna: qna.map((i) => qnaView(i, participant._id)),
  };
}

export async function hostSnapshot(session) {
  const questions = await Question.find({ sessionId: session._id }).sort({ order: 1 });
  const results = {};
  for (const q of questions) {
    if (q.state !== 'idle') {
      const agg = await ensureAggregate(session._id, q);
      results[String(q._id)] = view(agg);
      setResultsPublic(session._id, q._id, shouldResultsBePublic(session, q));
    }
  }
  const qna = await QnaItem.find({ sessionId: session._id }).sort({ createdAt: -1 }).limit(500);
  return {
    session: sessionView(session),
    questions: questions.map(questionForHost),
    results,
    participants: participantCount(session._id),
    qna: qna.map((i) => qnaView(i)),
    resultsPublic: Object.fromEntries(questions.map((q) => [String(q._id), areResultsPublic(session._id, q._id)])),
  };
}

/* ---------- summary and export (computed from MongoDB) ---------- */
export async function buildSummary(session) {
  const [questions, votes, participants, qnaCount] = await Promise.all([
    Question.find({ sessionId: session._id }).sort({ order: 1 }).lean(),
    Vote.find({ sessionId: session._id }).select('questionId choice').lean(),
    Participant.countDocuments({ sessionId: session._id }),
    QnaItem.countDocuments({ sessionId: session._id }),
  ]);
  const byQ = new Map(questions.map((q) => [String(q._id), emptyAggregate(q)]));
  const allOpen = new Map(); // keep every open-text answer for the export
  for (const v of votes) {
    const agg = byQ.get(String(v.questionId));
    if (!agg) continue;
    applyVote(agg, v.choice);
    if (agg.type === 'open') {
      const list = allOpen.get(agg.questionId) || [];
      list.push(v.choice[0]);
      allOpen.set(agg.questionId, list);
    }
  }
  for (const [qid, list] of allOpen) byQ.get(qid).responses = list;
  const items = questions.map((q) => {
    const agg = byQ.get(String(q._id));
    let top = null;
    const entries = Object.entries(agg.counts).sort((a, b) => b[1] - a[1]);
    if (entries.length && entries[0][1] > 0) {
      const label = q.options.find((o) => o.id === entries[0][0])?.label || entries[0][0];
      top = { label, count: entries[0][1] };
    }
    return {
      question: questionForHost(q),
      results: {
        total: agg.total,
        counts: agg.counts,
        responses: agg.type === 'open' ? agg.responses : undefined,
        average: agg.type === 'rating' ? ratingAverage(agg) : undefined,
      },
      top,
    };
  });
  return {
    session: sessionView(session),
    stats: { participants, votes: votes.length, questions: questions.length, qnaItems: qnaCount },
    items,
  };
}

const csvCell = (v) => {
  const s = String(v ?? '');
  // Escape quotes and neutralise spreadsheet formula injection.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function summaryToCsv(summary) {
  const rows = [['Question #', 'Question', 'Type', 'Option / Answer', 'Votes', 'Percent', 'Correct']];
  summary.items.forEach((item, idx) => {
    const { question: q, results } = item;
    const total = results.total || 0;
    const pct = (n) => (total ? `${Math.round((n / total) * 1000) / 10}%` : '0%');
    if (q.type === 'mcq' || q.type === 'multi') {
      for (const o of q.options) {
        const n = results.counts[o.id] || 0;
        rows.push([idx + 1, q.text, q.type, o.label, n, pct(n), q.correctOptionIds.includes(o.id) ? 'yes' : '']);
      }
    } else if (q.type === 'rating') {
      for (const r of ['1', '2', '3', '4', '5']) {
        const n = results.counts[r] || 0;
        rows.push([idx + 1, q.text, q.type, `${r} star`, n, pct(n), '']);
      }
      rows.push([idx + 1, q.text, q.type, 'Average', results.average, '', '']);
    } else if (q.type === 'cloud') {
      const words = Object.entries(results.counts).sort((a, b) => b[1] - a[1]);
      if (!words.length) rows.push([idx + 1, q.text, q.type, '(no responses)', 0, '', '']);
      for (const [w, n] of words) rows.push([idx + 1, q.text, q.type, w, n, pct(n), '']);
    } else {
      if (!results.responses?.length) rows.push([idx + 1, q.text, q.type, '(no responses)', 0, '', '']);
      for (const r of results.responses || []) rows.push([idx + 1, q.text, q.type, r, 1, '', '']);
    }
  });
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}
