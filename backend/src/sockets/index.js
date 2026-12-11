import { Server } from 'socket.io';
import { Session, Question } from '../models/index.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { hostSnapshot, shouldResultsBePublic } from '../services/sessionService.js';
import { initAggregator, hostRoom, participantRoom, setResultsPublic, getAggregateView, ensureAggregate } from './aggregator.js';
import { registerSessionHandlers, recoverTimers } from './sessionHandlers.js';
import { registerVoteHandlers } from './voteHandlers.js';
import { registerQnaHandlers } from './qnaHandlers.js';

let io = null;

export function initSockets(httpServer, allowedOrigins) {
  io = new Server(httpServer, {
    cors: { origin: allowedOrigins, credentials: true },
    maxHttpBufferSize: 16 * 1024, // payload size limit
    pingInterval: 20_000,
    pingTimeout: 20_000,
  });

  initAggregator(io);

  // Optional JWT: present for hosts, absent for anonymous participants.
  io.use((socket, next) => {
    socket.data.limits = new Map();
    socket.data.hostSessions = new Set();
    const token = socket.handshake.auth?.token;
    if (token) {
      try {
        socket.data.userId = verifyAccessToken(token).sub;
      } catch {
        return next(new Error('TOKEN_EXPIRED'));
      }
    }
    next();
  });

  io.on('connection', (socket) => {
    registerSessionHandlers(io, socket);
    registerVoteHandlers(io, socket);
    registerQnaHandlers(io, socket);
  });

  recoverTimers(io).catch((err) => console.error('[timers]', err));
  return io;
}

/** Tells everyone in a session that it ended. */
export function notifySessionEnded(sessionId) {
  if (!io) return;
  io.to(hostRoom(String(sessionId))).to(participantRoom(String(sessionId))).emit('session:ended');
}

/** Called after REST edits on a live session (settings, questions, order). */
export async function notifySessionChanged(sessionId) {
  if (!io) return;
  const sid = String(sessionId);
  const session = await Session.findById(sid);
  if (!session) return;
  io.to(hostRoom(sid)).emit('host:snapshot', await hostSnapshot(session));
  io.to(participantRoom(sid)).emit('session:settings', { settings: session.settings, title: session.title });

  // Results visibility may have changed for the current question.
  if (session.currentQuestionId) {
    const q = await Question.findById(session.currentQuestionId);
    if (q && q.state !== 'idle') {
      await ensureAggregate(sid, q);
      const isPublic = shouldResultsBePublic(session, q);
      setResultsPublic(sid, q._id, isPublic);
      io.to(participantRoom(sid)).emit('results:visibility', {
        questionId: String(q._id),
        results: isPublic ? getAggregateView(sid, q._id) : null,
      });
    }
  }
}
