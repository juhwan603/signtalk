import { z } from 'zod';
import type { Sign } from './types';
const local = (max: number) =>
  z.object({ ko: z.string().trim().max(max), en: z.string().trim().max(max) });
export const translationSchema = z.object({
  meaning: local(300),
  explanation: local(1500),
  culture: local(1500),
  romanization: z.string().trim().max(500),
  vocabulary: z
    .array(z.object({ word: z.string().trim().min(1).max(100), meaning: local(300) }))
    .max(20),
  phrase: local(500),
  category: z.enum(['food', 'cafe', 'shopping', 'transport', 'daily']),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});
export type Translation = z.infer<typeof translationSchema>;
export type TranslationOrigin = 'ai' | 'curated' | 'manual';
export const blankTranslation = (): Translation => ({
  meaning: { ko: '', en: '' },
  explanation: { ko: '', en: '' },
  culture: { ko: '', en: '' },
  romanization: '',
  vocabulary: [],
  phrase: { ko: '', en: '' },
  category: 'daily',
  level: 1,
});
export const contentFromSign = (s: Sign): Translation => ({
  meaning: { ...s.meaning },
  explanation: { ...(s.explanation ?? s.meaning) },
  culture: { ...s.culture },
  romanization: s.romanization,
  vocabulary: s.vocabulary.map((v) => ({ word: v.word, meaning: { ...v.meaning } })),
  phrase: { ...s.phrase },
  category: s.category,
  level: s.level,
});
export const aiTranslationSchema = translationSchema.superRefine((t, ctx) => {
  if (!t.meaning.en || !t.explanation.en || !t.culture.en || !t.vocabulary.length)
    ctx.addIssue({ code: 'custom', message: 'Incomplete translation' });
});
