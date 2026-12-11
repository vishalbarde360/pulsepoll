import { Session, Question, Participant } from '../models/index.js';
import { normalizeCode, isValidCode } from '../utils/code.js';
import { containsProfanity, randomNickname } from '../utils/text.js';
import {
  participantSnapshot,
  hostSnapshot,
  questionForHost,
  questionForParticipant,
  shouldResultsBePublic,
} from '../services/sessionService.js';
import {
  hostRoom,
  participantRoom,
  addPresence,
  removePresence,
  ensureAggregate,
  getAggregateView,
  setResultsPublic,
} from './aggregator.js';
import { handler, SocketError, limit, ipStore, clientIp, isObjectId } from './helpers.js';

const timers = new Map(); // questionId -> timeout

function clearTimer(questionId) {
  const t = timers.get(String(questionId));
  if (t) clearTimeout(t);
  timers.delete(String(questionId));
}

function scheduleAutoClose(io, sessionId, question) {
  clearTimer(question._id);
  if (!question.closesAt) return;
  const ms = Math.max(0, new Date(question.closesAt).getTime() - Date.now());
  const expected = new Date(question.closesAt).getTime();
  const t = setTimeout(async () => {
    timers.delete(String(question._id));
    try {
      const q = await Question.findById(question._id);
      // Only auto-close if nothing changed since the timer started.
      if (q && q.state === 'open' && q.closesAt && q.closesAt.getTime() === expected) {
        await setQuestionState(io, sessionId, q._id, 'closed');
      }
    } catch (err) {
      console.error('[timer]', err);
    }
  }, ms);
  t.unref?.();
  timers.set(String(question._id), t);
}

/** After a restart, re-arm timers of questions that were open with a countdown. */
export async function recoverTimers(io) {
  const open = await Question.find({ state: 'open', closesAt: { $ne: null } });
  for (const q of open) scheduleAutoClose(io, String(q.sessionId), q);
}

/** Sends one question's new state to hosts (full view) and participants (safe view). */
export function broadcastQuestion(io, session, question) {
  const sid = String(session._id);
  const isPublic = shouldResultsBePublic(session, question);
  setResultsPublic(sid, question._id, isPublic);
  const results = getAggregateView(sid, question._id);

  io.to(hostRoom(sid)).emit('question:update', {
    question: questionForHost(question),
    results,
    currentQuestionId: session.currentQuestionId ? String(session.currentQuestionId) : null,
    resultsPublic: isPublic,
  });

  const isCurrent = String(session.currentQuestionId) === String(question._id);
  if (!isCurrent) return;
  const event = { open: 'question:open', closed: 'question:close', revealed: 'question:reveal' }[question.state];
  if (event) {
    io.to(participantRoom(sid)).emit(event, {
      question: questionForParticipant(question),
      results: isPublic ? results : null,
    });
  }
}

/** Server-authoritative state machine for a question: idle -> open -> closed -> revealed. */
export async function setQuestionState(io, sessionId, questionId, nextState) {
  const session = await Session.findById(sessionId);
  if (!session || session.status !== 'live') throw new SocketError('SESSION_NOT_LIVE', 'Session is not live');
  const question = await Question.findOne({ _id: questionId, sessionId });
  if (!question) throw new SocketError('NOT_FOUND', 'Question not found');

  if (nextState === 'open') {
    // Only one question may be open at a time.
    const others = await Question.find({ sessionId, state: 'open', _id: { $ne: question._id } });
    for (const o of others) {
      o.state = 'closed';
      o.closesAt = null;
      clearTimer(o._id);
      await o.save();
      broadcastQuestion(io, session, o);
    }
    question.state = 'open';
    question.closesAt = question.timerSec ? new Date(Date.now() + question.timerSec * 1000) : null;
    session.currentQuestionId = question._id;
    await session.save();
    await ensureAggregate(sessionId, question);
  } else if (nextState === 'closed') {
    if (question.state === 'idle') throw new SocketError('BAD_STATE', 'Open the question first');
    question.state = 'closed';
    question.closesAt = null;
  } else if (nextState === 'revealed') {
    if (question.state === 'idle') throw new SocketError('BAD_STATE', 'Open the question first');
    question.state = 'revealed';
    question.closesAt = null;
    await ensureAggregate(sessionId, question);
  } else {
    throw new SocketError('BAD_STATE', 'Unknown state');
  }

  await question.save();
  if (question.state === 'open') scheduleAutoClose(io, sessionId, question);
  else clearTimer(question._id);
  broadcastQuestion(io, session, question);
  return { question: questionForHost(question) };
}

export function registerSessionHandlers(io, socket) {
  const store = socket.data.limits;

  const leaveParticipantSession = () => {
    const p = socket.data.participant;
    if (!p) return;
    socket.leave(participantRoom(p.sessionId));
    removePresence(p.sessionId, p.id);
    socket.data.participant = null;
  };

  /* Participant joins by code (also re-sent automatically after every reconnect). */
  socket.on(
    'session:join',
    handler(async ({ code, nickname, deviceToken }) => {
      limit(store, 'join', 10, 60_000, 'Too many join attempts');
      limit(ipStore, `join:${clientIp(socket)}`, 600, 60_000, 'Too many join attempts from this network');

      const c = normalizeCode(code);
      if (!isValidCode(c)) throw new SocketError('INVALID_CODE', 'That code does not look right');
      if (typeof deviceToken !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(deviceToken)) {
        throw new SocketError('BAD_DEVICE', 'Invalid device token');
      }
      const session = await Session.findOne({ code: c, status: 'live' });
      if (!session) {
        const ended = await Session.exists({ code: c, status: 'ended' });
        throw new SocketError(ended ? 'SESSION_ENDED' : 'CODE_NOT_FOUND', ended ? 'This session has ended' : 'No live session with that code');
      }

      let nick = typeof nickname === 'string' ? nickname.trim().replace(/\s+/g, ' ').slice(0, 30) : '';
      if (nick && containsProfanity(nick)) throw new SocketError('NICKNAME_NOT_ALLOWED', 'Please choose a different nickname');

      let participant = await Participant.findOne({ sessionId: session._id, deviceToken });
      if (!participant) {
        try {
          participant = await Participant.create({ sessionId: session._id, deviceToken, nickname: nick || randomNickname() });
        } catch (err) {
          if (err?.code !== 11000) throw err;
          participant = await Participant.findOne({ sessionId: session._id, deviceToken });
        }
      } else if (nick && nick !== participant.nickname) {
        participant.nickname = nick;
        await participant.save();
      }
      if (participant.banned) throw new SocketError('BANNED', 'You have been removed from this session');

      const sid = String(session._id);
      const already = socket.data.participant;
      if (!already || already.sessionId !== sid || already.id !== String(participant._id)) {
        leaveParticipantSession();
        socket.join(participantRoom(sid));
        socket.join(`p:${participant._id}`); // personal room, used for bans
        socket.data.participant = { id: String(participant._id), sessionId: sid, nickname: participant.nickname };
        addPresence(sid, participant._id);
      }
      return { snapshot: await participantSnapshot(session, participant) };
    })
  );

  /* Participant asks for a fresh state snapshot. */
  socket.on(
    'session:sync',
    handler(async () => {
      const p = socket.data.participant;
      if (!p) throw new SocketError('NOT_JOINED', 'Join a session first');
      const [session, participant] = await Promise.all([Session.findById(p.sessionId), Participant.findById(p.id)]);
      if (!session || session.status !== 'live') throw new SocketError('SESSION_ENDED', 'This session has ended');
      return { snapshot: await participantSnapshot(session, participant) };
    })
  );

  /* Host (or the host's presenter screen) joins the privileged room. */
  socket.on(
    'host:join',
    handler(async ({ sessionId }) => {
      if (!socket.data.userId) throw new SocketError('UNAUTHENTICATED', 'Login required');
      if (!isObjectId(sessionId)) throw new SocketError('NOT_FOUND', 'Session not found');
      const session = await Session.findById(sessionId);
      if (!session) throw new SocketError('NOT_FOUND', 'Session not found');
      if (String(session.ownerId) !== socket.data.userId) throw new SocketError('FORBIDDEN', 'Not your session');
      socket.join(hostRoom(sessionId));
      socket.data.hostSessions.add(String(sessionId));
      return { snapshot: await hostSnapshot(session) };
    })
  );

  const hostAction = (state) =>
    handler(async ({ sessionId, questionId }) => {
      if (!socket.data.hostSessions.has(String(sessionId))) throw new SocketError('NOT_HOST', 'Host access required');
      if (!isObjectId(questionId)) throw new SocketError('NOT_FOUND', 'Question not found');
      limit(store, 'host', 60, 10_000);
      return setQuestionState(io, String(sessionId), questionId, state);
    });

  socket.on('question:open', hostAction('open'));
  socket.on('question:close', hostAction('closed'));
  socket.on('question:reveal', hostAction('revealed'));

  socket.on('disconnect', () => {
    const p = socket.data.participant;
    if (p) removePresence(p.sessionId, p.id);
  });
}
