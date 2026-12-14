import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import * as s from '../controllers/sessionController.js';
import { requireAuth, validate, validId, loginLimiter, joinLimiter } from '../middleware/index.js';
import {
  registerSchema,
  loginSchema,
  createSessionSchema,
  updateSessionSchema,
  listSessionsQuery,
  createQuestionSchema,
  updateQuestionSchema,
  reorderSchema,
  updateProfileSchema,
  changePasswordSchema,
  avatarSchema,
} from '../validators/schemas.js';

const router = Router();

/* auth */
router.post('/auth/register', validate(registerSchema), auth.register);
router.post('/auth/login', loginLimiter, validate(loginSchema), auth.login);
router.post('/auth/refresh', auth.refresh);
router.post('/auth/logout', auth.logout);
router.get('/auth/me', requireAuth, auth.me);
router.patch('/auth/me', requireAuth, validate(updateProfileSchema), auth.updateMe);
router.post('/auth/password', requireAuth, validate(changePasswordSchema), auth.changePassword);
router.get('/auth/profile', requireAuth, auth.profile);
router.put('/auth/avatar', requireAuth, validate(avatarSchema), auth.setAvatar);
router.delete('/auth/avatar', requireAuth, auth.removeAvatar);

/* public join */
router.get('/join/:code', joinLimiter, s.lookupJoinCode);

/* sessions (host only) */
router.get('/sessions', requireAuth, validate(listSessionsQuery, 'query'), s.listSessions);
router.post('/sessions', requireAuth, validate(createSessionSchema), s.createSession);
router.get('/sessions/:id', requireAuth, validId(), s.getSession);
router.patch('/sessions/:id', requireAuth, validId(), validate(updateSessionSchema), s.updateSession);
router.delete('/sessions/:id', requireAuth, validId(), s.deleteSession);
router.post('/sessions/:id/duplicate', requireAuth, validId(), s.duplicateSession);
router.post('/sessions/:id/questions', requireAuth, validId(), validate(createQuestionSchema), s.addQuestion);
router.put('/sessions/:id/order', requireAuth, validId(), validate(reorderSchema), s.reorderQuestions);
router.post('/sessions/:id/start', requireAuth, validId(), s.start);
router.post('/sessions/:id/end', requireAuth, validId(), s.end);
router.get('/sessions/:id/summary', requireAuth, validId(), s.summary);
router.get('/sessions/:id/export.csv', requireAuth, validId(), s.exportCsv);
router.get('/sessions/:id/my-results', joinLimiter, validId(), s.participantResults); // public, for participants

/* questions */
router.patch('/questions/:id', requireAuth, validId(), validate(updateQuestionSchema), s.updateQuestion);
router.delete('/questions/:id', requireAuth, validId(), s.deleteQuestion);

export default router;
