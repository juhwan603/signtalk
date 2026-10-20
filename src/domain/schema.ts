import { z } from 'zod';
const timestamp = z.string().datetime({ offset: true });
const progressSchema = z.object({
  signId: z.string().max(80),
  status: z.enum(['learned', 'review']),
  attempts: z.number().int().nonnegative(),
  successes: z.number().int().nonnegative(),
  reviewStep: z.number().int().min(0).max(3),
  nextReview: timestamp.nullable(),
  updatedAt: timestamp,
});
export const stateSchema = z
  .object({
    version: z.literal(1),
    deviceId: z.string().uuid(),
    onboarded: z.boolean(),
    settings: z.object({
      language: z.enum(['ko', 'en']),
      level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
      largeText: z.boolean(),
      reducedMotion: z.boolean(),
    }),
    progress: z.record(z.string(), progressSchema),
    cursors: z.record(z.string(), z.number().int().nonnegative()),
    collection: z
      .array(
        z.object({
          id: z.string().uuid(),
          text: z.string().min(1).max(500),
          signIds: z.array(z.string().max(80)).max(30),
          createdAt: timestamp,
          source: z.enum(['photo', 'manual']),
          photo: z
            .string()
            .max(1900000)
            .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/)
            .optional(),
        }),
      )
      .max(100),
    quizzes: z
      .array(
        z
          .object({
            id: z.string().uuid(),
            correct: z.number().int().nonnegative(),
            total: z.number().int().min(1).max(30),
            bestStreak: z.number().int().nonnegative(),
            createdAt: timestamp,
          })
          .refine((q) => q.correct <= q.total && q.bestStreak <= q.correct),
      )
      .max(200),
    badges: z.array(z.string().max(100)).max(2000),
  })
  .superRefine((s, ctx) => {
    for (const [id, p] of Object.entries(s.progress))
      if (id !== p.signId) ctx.addIssue({ code: 'custom', message: 'Progress key mismatch' });
  });
