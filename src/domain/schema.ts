import { z } from 'zod';
import { translationSchema, contentFromSign } from './translation';
import { signs } from '../data/signs';
import { normalize } from './learning';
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
const version2Schema = z
  .object({
    version: z.literal(2),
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
          baseSignId: z.string().max(80).optional(),
          content: translationSchema.optional(),
          original: translationSchema.optional(),
          origin: z.enum(['ai', 'curated', 'manual']).optional(),
          updatedAt: timestamp.optional(),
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
    const ids = new Set<string>(),
      texts = new Set<string>();
    for (const c of s.collection) {
      const norm = normalize(c.text);
      if (!norm || ids.has(c.id) || texts.has(norm))
        ctx.addIssue({ code: 'custom', message: 'Duplicate or invalid wordbook entry' });
      ids.add(c.id);
      texts.add(norm);
      if (
        c.baseSignId &&
        !signs.some((sign) => sign.id === c.baseSignId && normalize(sign.text) === norm)
      )
        ctx.addIssue({ code: 'custom', message: 'Invalid base sign' });
      if (c.origin === 'ai' && !c.original)
        ctx.addIssue({ code: 'custom', message: 'Missing AI original' });
    }
    for (const [id, p] of Object.entries(s.progress))
      if (id !== p.signId) ctx.addIssue({ code: 'custom', message: 'Progress key mismatch' });
  });

// Keep the existing storage key. v0.2 backups and installed app data migrate without deleting history.
export const stateSchema = z.preprocess((input) => {
  if (!input || typeof input !== 'object' || !('version' in input) || input.version !== 1)
    return input;
  const legacy = input as Record<string, unknown>;
  if (!Array.isArray(legacy.collection)) return input;
  return {
    ...legacy,
    version: 2,
    collection: legacy.collection.map((entry: any) => {
      if (!entry || typeof entry.text !== 'string') return entry;
      const base = signs.find((s) => normalize(s.text) === normalize(entry.text));
      return base
        ? { ...entry, baseSignId: base.id, content: contentFromSign(base), origin: 'curated' }
        : entry;
    }),
  };
}, version2Schema);
export const MAX_STATE_BYTES = 20_000_000;
