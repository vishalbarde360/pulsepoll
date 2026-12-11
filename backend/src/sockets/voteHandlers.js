import { Question, Vote } from '../models/index.js';
import { normalizeChoice } from '../utils/choice.js';
import { containsProfanity, cleanText } from '../utils/text.js';
import { ensureAggregate, recordVote } from './aggregator.js';
import { handler, SocketError, limit, ipStore, clientIp, isObjectId } from './helpers.js';

export function registerVoteHandlers(io, socket) {
  const store = socket.data.limits;

  /* vote:submit -> vote:ack (the ack callback is the vote:ack) */
  socket.on(
    'vote:submit',
    handler(async ({ questionId, choice }) => {
      const p = socket.data.participant;
      if (!p) throw new SocketError('NOT_JOINED', 'Join a session first');
      limit(store, 'vote', 30, 60_000, 'Too many votes, slow down');
      // Generous per-IP cap: a whole classroom often shares one Wi-Fi IP.
      limit(ipStore, `vote:${clientIp(socket)}`, 1200, 60_000, 'Too many votes from this network');
      if (!isObjectId(questionId)) throw new SocketError('NOT_FOUND', 'Question not found');

      const question = await Question.findById(questionId);
      if (!question || String(question.sessionId) !== p.sessionId) throw new SocketError('NOT_FOUND', 'Question not found');
      if (question.state !== 'open') throw new SocketError('QUESTION_CLOSED', 'Voting is closed for this question');

      const result = normalizeChoice(question, choice);
      if (!result.ok) throw new SocketError(result.reason, 'Invalid answer');
      let final = result.choice;
      if (question.type === 'cloud') {
        final = final.filter((w) => !containsProfanity(w));
        if (!final.length) throw new SocketError('NOT_ALLOWED', 'Please keep it friendly');
      }
      if (question.type === 'open') final = [cleanText(final[0])];

      // Load the aggregate BEFORE inserting, so this vote is counted exactly once.
      await ensureAggregate(p.sessionId, question);
      try {
        await Vote.create({ sessionId: p.sessionId, questionId: question._id, participantId: p.id, choice: final });
      } catch (err) {
        if (err?.code === 11000) throw new SocketError('ALREADY_VOTED', 'You already answered this question');
        throw err;
      }
      recordVote(p.sessionId, question._id, final);
      return { questionId: String(question._id), choice: final };
    })
  );
}
