import mongoose from 'mongoose';

const { Schema, model, Types } = mongoose;

/* ---------- users ---------- */
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    avatar: { type: String, default: '' }, // small square JPEG/PNG/WebP as a data URL
    role: { type: String, default: '', trim: true, maxlength: 60 },
    organization: { type: String, default: '', trim: true, maxlength: 80 },
    bio: { type: String, default: '', trim: true, maxlength: 200 },
  },
  { timestamps: true }
);
userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    avatar: this.avatar || '',
    role: this.role || '',
    organization: this.organization || '',
    bio: this.bio || '',
    createdAt: this.createdAt,
  };
};
export const User = model('User', userSchema);

/* ---------- refresh tokens ---------- */
const refreshTokenSchema = new Schema({
  userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
});
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL
export const RefreshToken = model('RefreshToken', refreshTokenSchema, 'refresh_tokens');

/* ---------- sessions ---------- */
export const SESSION_STATUS = ['draft', 'live', 'ended'];
const sessionSchema = new Schema(
  {
    ownerId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    code: { type: String, default: null },
    status: { type: String, enum: SESSION_STATUS, default: 'draft' },
    currentQuestionId: { type: Types.ObjectId, ref: 'Question', default: null },
    settings: {
      hideResultsUntilReveal: { type: Boolean, default: true },
      qnaEnabled: { type: Boolean, default: true },
      qnaPreModeration: { type: Boolean, default: false },
      shareResultsOnEnd: { type: Boolean, default: true }, // participants see final results and correct answers
    },
    startedAt: Date,
    endedAt: Date,
  },
  { timestamps: true }
);
// A join code must be unique only among live sessions.
sessionSchema.index(
  { code: 1 },
  { unique: true, partialFilterExpression: { status: 'live' } }
);
sessionSchema.index({ code: 1, endedAt: -1 });
export const Session = model('Session', sessionSchema);

/* ---------- questions ---------- */
export const QUESTION_TYPES = ['mcq', 'multi', 'rating', 'cloud', 'open'];
export const QUESTION_STATES = ['idle', 'open', 'closed', 'revealed'];
const optionSchema = new Schema(
  { id: { type: String, required: true }, label: { type: String, required: true, maxlength: 120 } },
  { _id: false }
);
const questionSchema = new Schema(
  {
    sessionId: { type: Types.ObjectId, ref: 'Session', required: true },
    type: { type: String, enum: QUESTION_TYPES, required: true },
    text: { type: String, required: true, trim: true, maxlength: 300 },
    options: { type: [optionSchema], default: [] },
    correctOptionIds: { type: [String], default: [] },
    order: { type: Number, required: true },
    state: { type: String, enum: QUESTION_STATES, default: 'idle' },
    timerSec: { type: Number, default: null, min: 5, max: 600 },
    closesAt: { type: Date, default: null },
  },
  { timestamps: true }
);
questionSchema.index({ sessionId: 1, order: 1 });
export const Question = model('Question', questionSchema);

/* ---------- participants ---------- */
const participantSchema = new Schema({
  sessionId: { type: Types.ObjectId, ref: 'Session', required: true },
  deviceToken: { type: String, required: true },
  nickname: { type: String, required: true, maxlength: 30 },
  banned: { type: Boolean, default: false },
  joinedAt: { type: Date, default: Date.now },
});
participantSchema.index({ sessionId: 1, deviceToken: 1 }, { unique: true });
export const Participant = model('Participant', participantSchema);

/* ---------- votes ---------- */
const voteSchema = new Schema({
  sessionId: { type: Types.ObjectId, ref: 'Session', required: true, index: true },
  questionId: { type: Types.ObjectId, ref: 'Question', required: true },
  participantId: { type: Types.ObjectId, ref: 'Participant', required: true },
  choice: { type: [String], required: true },
  createdAt: { type: Date, default: Date.now },
});
voteSchema.index({ questionId: 1, participantId: 1 }, { unique: true });
export const Vote = model('Vote', voteSchema);

/* ---------- Q&A items ---------- */
export const QNA_STATUS = ['pending', 'visible', 'hidden', 'answered'];
const qnaSchema = new Schema({
  sessionId: { type: Types.ObjectId, ref: 'Session', required: true },
  participantId: { type: Types.ObjectId, ref: 'Participant', required: true },
  authorName: { type: String, default: 'Anonymous' },
  text: { type: String, required: true, maxlength: 280 },
  upvotes: { type: [Types.ObjectId], default: [] },
  status: { type: String, enum: QNA_STATUS, default: 'visible' },
  pinned: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});
qnaSchema.index({ sessionId: 1, status: 1 });
export const QnaItem = model('QnaItem', qnaSchema, 'qna_items');
