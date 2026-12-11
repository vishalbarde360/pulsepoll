// In-memory live state per session: vote aggregates, participant presence,
// and a 200 ms broadcast tick so 200 simultaneous voters don't flood clients.
import { Vote } from '../models/index.js';
import { emptyAggregate, applyVote, ratingAverage } from '../utils/choice.js';

const TICK_MS = 200;
const live = new Map(); // sessionId -> entry
let io = null;
let ticker = null;

function entry(sessionId) {
  const id = String(sessionId);
  if (!live.has(id)) {
    live.set(id, {
      aggs: new Map(), // questionId -> aggregate
      loading: new Map(), // questionId -> Promise
      dirty: new Set(), // questionIds changed since last tick
      publicResults: new Set(), // questionIds whose results participants may see
      presence: new Map(), // participantId -> open socket count
      countDirty: false,
    });
  }
  return live.get(id);
}

export const hostRoom = (sessionId) => `s:${sessionId}:host`;
export const participantRoom = (sessionId) => `s:${sessionId}:p`;

export function initAggregator(ioInstance) {
  io = ioInstance;
  if (ticker) clearInterval(ticker);
  ticker = setInterval(flush, TICK_MS);
  ticker.unref?.();
}

/** Serialises an aggregate for the wire. */
export function view(agg) {
  if (!agg) return null;
  const out = { questionId: agg.questionId, type: agg.type, total: agg.total, counts: agg.counts };
  if (agg.type === 'open') out.responses = agg.responses.slice(0, 50);
  if (agg.type === 'rating') out.average = ratingAverage(agg);
  return out;
}

/**
 * Loads (once) the aggregate of a question from MongoDB. Every vote handler
 * awaits this BEFORE inserting its vote, so a vote is never counted twice.
 */
export function ensureAggregate(sessionId, question) {
  const e = entry(sessionId);
  const qid = String(question._id);
  if (e.aggs.has(qid)) return Promise.resolve(e.aggs.get(qid));
  if (e.loading.has(qid)) return e.loading.get(qid);
  const p = Vote.find({ questionId: question._id })
    .select('choice')
    .lean()
    .then((votes) => {
      const agg = emptyAggregate(question);
      for (const v of votes) applyVote(agg, v.choice);
      e.aggs.set(qid, agg);
      e.loading.delete(qid);
      return agg;
    })
    .catch((err) => {
      e.loading.delete(qid);
      throw err;
    });
  e.loading.set(qid, p);
  return p;
}

export function recordVote(sessionId, questionId, choice) {
  const e = entry(sessionId);
  const agg = e.aggs.get(String(questionId));
  if (!agg) return;
  applyVote(agg, choice);
  e.dirty.add(String(questionId));
}

export function getAggregateView(sessionId, questionId) {
  const e = live.get(String(sessionId));
  return e ? view(e.aggs.get(String(questionId))) : null;
}

export function setResultsPublic(sessionId, questionId, isPublic) {
  const e = entry(sessionId);
  if (isPublic) e.publicResults.add(String(questionId));
  else e.publicResults.delete(String(questionId));
}

export function areResultsPublic(sessionId, questionId) {
  const e = live.get(String(sessionId));
  return !!e && e.publicResults.has(String(questionId));
}

/* ---------- presence ---------- */
export function addPresence(sessionId, participantId) {
  const e = entry(sessionId);
  const pid = String(participantId);
  e.presence.set(pid, (e.presence.get(pid) || 0) + 1);
  e.countDirty = true;
}

export function removePresence(sessionId, participantId) {
  const e = live.get(String(sessionId));
  if (!e) return;
  const pid = String(participantId);
  const n = (e.presence.get(pid) || 1) - 1;
  if (n <= 0) e.presence.delete(pid);
  else e.presence.set(pid, n);
  e.countDirty = true;
}

export function participantCount(sessionId) {
  const e = live.get(String(sessionId));
  return e ? e.presence.size : 0;
}

export function dropSession(sessionId) {
  live.delete(String(sessionId));
}

/* ---------- 200 ms broadcast tick ---------- */
function flush() {
  if (!io) return;
  for (const [sessionId, e] of live) {
    if (e.dirty.size) {
      for (const qid of e.dirty) {
        const payload = view(e.aggs.get(qid));
        io.to(hostRoom(sessionId)).emit('results:update', payload);
        if (e.publicResults.has(qid)) io.to(participantRoom(sessionId)).emit('results:update', payload);
      }
      e.dirty.clear();
    }
    if (e.countDirty) {
      const count = e.presence.size;
      io.to(hostRoom(sessionId)).to(participantRoom(sessionId)).emit('participants:count', count);
      e.countDirty = false;
    }
  }
}
