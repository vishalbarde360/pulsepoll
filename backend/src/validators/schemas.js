import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required').max(128),
});

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    role: z.string().trim().max(60, 'Role can be at most 60 characters'),
    organization: z.string().trim().max(80, 'Organisation can be at most 80 characters'),
    bio: z.string().trim().max(200, 'Bio can be at most 200 characters'),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

// Client resizes photos to 256 x 256 before upload, so ~120k characters is plenty.
export const avatarSchema = z.object({
  avatar: z
    .string()
    .max(120000, 'Photo is too large, please choose a smaller image')
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/, 'Unsupported image format'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password').max(128),
    newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
  })
  .refine((v) => v.currentPassword !== v.newPassword, { path: ['newPassword'], message: 'New password must be different' });

const settingsSchema = z
  .object({
    hideResultsUntilReveal: z.boolean(),
    qnaEnabled: z.boolean(),
    qnaPreModeration: z.boolean(),
    shareResultsOnEnd: z.boolean(),
  })
  .partial();

export const createSessionSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  settings: settingsSchema.optional(),
});

export const updateSessionSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    settings: settingsSchema.optional(),
  })
  .refine((v) => v.title !== undefined || v.settings !== undefined, 'Nothing to update');

export const listSessionsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  status: z.enum(['draft', 'live', 'ended']).optional(),
  q: z.string().trim().max(80).optional(),
});

const optionSchema = z.object({
  id: z.string().trim().min(1).max(10),
  label: z.string().trim().min(1, 'Option cannot be empty').max(120),
});

const baseQuestion = z.object({
  type: z.enum(['mcq', 'multi', 'rating', 'cloud', 'open']),
  text: z.string().trim().min(1, 'Question text is required').max(300),
  options: z.array(optionSchema).max(8).optional().default([]),
  correctOptionIds: z.array(z.string()).optional().default([]),
  timerSec: z.number().int().min(5).max(600).nullable().optional(),
});

function checkOptions(q, ctx) {
  if (q.type === 'mcq' || q.type === 'multi') {
    if (!q.options || q.options.length < 2 || q.options.length > 8) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: 'Choice questions need 2 to 8 options' });
    }
    const ids = new Set((q.options || []).map((o) => o.id));
    if (ids.size !== (q.options || []).length) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: 'Option ids must be unique' });
    }
    if ((q.correctOptionIds || []).some((id) => !ids.has(id))) {
      ctx.addIssue({ code: 'custom', path: ['correctOptionIds'], message: 'Correct answer must be one of the options' });
    }
  }
}

export const createQuestionSchema = baseQuestion.superRefine(checkOptions).transform((q) => {
  if (q.type !== 'mcq' && q.type !== 'multi') {
    q.options = [];
    q.correctOptionIds = [];
  }
  return q;
});

export const updateQuestionSchema = baseQuestion.partial();

export const reorderSchema = z.object({
  questionIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1),
});
