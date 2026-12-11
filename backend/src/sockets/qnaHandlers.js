import { Session, Participant, QnaItem } from '../models/index.js';
import { cleanText } from '../utils/text.js';
import { qnaView } from '../services/sessionService.js';
import { hostRoom, participantRoom, removePresence } from './aggregator.js';
import { handler, SocketError, limit, isObjectId } from './helpers.js';

const PUBLIC_STATUSES = ['visible', 'answered'];

/** Hosts always see the item; participants only see it while it is visible or answered. */
function broadcastItem(io, sessionId, item, isNew = false) {
  const view = qnaView(item);
  io.to(hostRoom(sessionId)).emit(isNew ? 'qna:new' : 'qna:update', view);
  if (PUBLIC_STATUSES.includes(item.status)) io.to(participantRoom(sessionId)).emit(isNew ? 'qna:new' : 'qna:update', view);
  else io.to(participantRoom(sessionId)).emit('qna:remove', { id: view.id });
}

export function registerQnaHandlers(io, socket) {
  const store = socket.data.limits;

  socket.on(
    'qna:submit',
    handler(async ({ text, anonymous }) => {
      const p = socket.data.participant;
      if (!p) throw new SocketError('NOT_JOINED', 'Join a session first');
      const body = typeof text === 'string' ? text.trim().replace(/\s+/g, ' ') : '';
      if (!body) throw new SocketError('EMPTY', 'Write a question first');
      if (body.length > 280) throw new SocketError('TOO_LONG', 'Questions can be at most 280 characters');
      limit(store, 'qna', 3, 60_000, 'You can ask 3 questions per minute');

      const session = await Session.findById(p.sessionId);
      if (!session || session.status !== 'live') throw new SocketError('SESSION_ENDED', 'This session has ended');
      if (!session.settings.qnaEnabled) throw new SocketError('QNA_DISABLED', 'Q&A is turned off for this session');

      const item = await QnaItem.create({
        sessionId: session._id,
        participantId: p.id,
        authorName: anonymous ? 'Anonymous' : p.nickname,
        text: cleanText(body),
        status: session.settings.qnaPreModeration ? 'pending' : 'visible',
      });
      broadcastItem(io, p.sessionId, item, true);
      return { item: qnaView(item, p.id), pending: item.status === 'pending' };
    })
  );

  socket.on(
    'qna:upvote',
    handler(async ({ itemId }) => {
      const p = socket.data.participant;
      if (!p) throw new SocketError('NOT_JOINED', 'Join a session first');
      if (!isObjectId(itemId)) throw new SocketError('NOT_FOUND', 'Question not found');
      limit(store, 'upvote', 30, 60_000);
      const item = await QnaItem.findOneAndUpdate(
        { _id: itemId, sessionId: p.sessionId, status: { $in: PUBLIC_STATUSES } },
        { $addToSet: { upvotes: p.id } }, // once per participant
        { new: true }
      );
      if (!item) throw new SocketError('NOT_FOUND', 'Question not found');
      broadcastItem(io, p.sessionId, item);
      return { item: qnaView(item, p.id) };
    })
  );

  socket.on(
    'qna:moderate',
    handler(async ({ sessionId, itemId, action }) => {
      if (!socket.data.hostSessions.has(String(sessionId))) throw new SocketError('NOT_HOST', 'Host access required');
      if (!isObjectId(itemId)) throw new SocketError('NOT_FOUND', 'Question not found');
      const item = await QnaItem.findOne({ _id: itemId, sessionId });
      if (!item) throw new SocketError('NOT_FOUND', 'Question not found');

      switch (action) {
        case 'approve': item.status = 'visible'; break;
        case 'hide': item.status = 'hidden'; item.pinned = false; break;
        case 'answered': item.status = 'answered'; item.pinned = false; break;
        case 'pin': item.pinned = true; if (item.status !== 'visible') item.status = 'visible'; break;
        case 'unpin': item.pinned = false; break;
        case 'ban': {
          await Participant.updateOne({ _id: item.participantId }, { $set: { banned: true } });
          const theirs = await QnaItem.find({ sessionId, participantId: item.participantId });
          for (const t of theirs) {
            t.status = 'hidden';
            t.pinned = false;
            await t.save();
            broadcastItem(io, String(sessionId), t);
          }
          // Kick the banned participant's open sockets.
          const room = `p:${item.participantId}`;
          io.to(room).emit('participant:banned');
          for (const s of await io.in(room).fetchSockets()) {
            const p = s.data.participant;
            if (p) removePresence(p.sessionId, p.id);
            s.data.participant = null;
            s.leave(participantRoom(String(sessionId)));
            s.leave(room);
          }
          return { banned: true };
        }
        default:
          throw new SocketError('BAD_ACTION', 'Unknown moderation action');
      }
      await item.save();
      broadcastItem(io, String(sessionId), item);
      return { item: qnaView(item) };
    })
  );
}
