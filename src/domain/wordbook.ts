import type { CollectionEntry, Sign, State } from './types';
import type { Translation, TranslationOrigin } from './translation';
import { blankTranslation, contentFromSign, translationSchema } from './translation';
import { matchSigns, normalize } from './learning';
export const personalId = (entry: CollectionEntry) => entry.baseSignId ?? `word-${entry.id}`;
export const findSaved = (state: State, text: string) =>
  state.collection.find((c) => normalize(c.text) === normalize(text));
export const isEdited = (entry: CollectionEntry, base: readonly Sign[]) => {
  const original = base.find((s) => s.id === entry.baseSignId);
  const baseline = original ? contentFromSign(original) : entry.original;
  return !!baseline && JSON.stringify(entry.content) !== JSON.stringify(baseline);
};
export function effectiveSigns(state: State, base: readonly Sign[]): Sign[] {
  const overrides = new Map(
    state.collection.filter((c) => c.baseSignId && c.content).map((c) => [c.baseSignId, c]),
  );
  const result = base.map((sign) => {
    const entry = overrides.get(sign.id);
    return entry?.content ? { ...sign, ...entry.content, personal: true } : sign;
  });
  for (const entry of state.collection) {
    if (entry.baseSignId || !entry.content?.meaning.en.trim()) continue;
    result.push({
      id: personalId(entry),
      text: entry.text,
      ...entry.content,
      essential: false,
      image: entry.photo ?? '',
      personal: true,
    });
  }
  return result;
}
export interface SaveWord {
  id?: string;
  text: string;
  content: Translation;
  original?: Translation;
  origin: TranslationOrigin;
  source: 'manual' | 'photo';
  photo?: string;
}
export function saveWord(
  state: State,
  input: SaveWord,
  base: readonly Sign[],
  now = new Date(),
): State {
  const text = input.text.trim(),
    norm = normalize(text);
  if (!norm || text.length > 500) throw new Error('INVALID_TEXT');
  const byId = input.id ? state.collection.find((c) => c.id === input.id) : undefined;
  if (input.id && !byId) throw new Error('ENTRY_NOT_FOUND');
  const same = findSaved(state, text);
  if (byId && same && byId.id !== same.id) throw new Error('DUPLICATE');
  const previous = byId ?? same;
  if (!previous && state.collection.length >= 100) throw new Error('COLLECTION_FULL');
  const curated = base.find((s) => normalize(s.text) === norm);
  const content = translationSchema.parse(input.content);
  if (curated && !content.meaning.en) throw new Error('ENGLISH_REQUIRED');
  // Existing IDs keep their learning/review history. Never overwrite a stored AI baseline.
  const entry: CollectionEntry = {
    id: previous?.id ?? crypto.randomUUID(),
    text,
    signIds: curated ? [curated.id] : matchSigns(text, base).map((s) => s.id),
    source: input.source === 'photo' || previous?.source === 'photo' ? 'photo' : 'manual',
    createdAt: previous?.createdAt ?? now.toISOString(),
    updatedAt: now.toISOString(),
    content,
    origin: curated
      ? 'curated'
      : previous?.content?.meaning.en
        ? (previous.origin ?? input.origin)
        : input.origin,
    ...(curated ? { baseSignId: curated.id } : {}),
    ...(!curated
      ? {
          original:
            (previous?.content?.meaning.en ? previous.original : undefined) ??
            input.original ??
            structuredClone(content),
        }
      : {}),
    ...((input.photo ?? previous?.photo) ? { photo: input.photo ?? previous?.photo } : {}),
  };
  const previousSign = previous ? personalId(previous) : undefined;
  const nextSign = personalId(entry);
  const progress = { ...state.progress };
  if (previousSign && previousSign !== nextSign && previousSign.startsWith('word-')) {
    if (progress[previousSign] && !progress[nextSign])
      progress[nextSign] = { ...progress[previousSign], signId: nextSign };
    delete progress[previousSign];
  }
  return {
    ...state,
    progress,
    collection: previous
      ? state.collection.map((c) => (c.id === entry.id ? entry : c))
      : [...state.collection, entry],
  };
}
export function restoreWord(state: State, id: string, base: readonly Sign[]): State {
  return {
    ...state,
    collection: state.collection.map((c) => {
      if (c.id !== id) return c;
      const original = base.find((s) => s.id === c.baseSignId);
      return {
        ...c,
        content: original
          ? contentFromSign(original)
          : structuredClone(c.original ?? blankTranslation()),
        updatedAt: new Date().toISOString(),
      };
    }),
  };
}
export function deleteWord(state: State, id: string): State {
  const entry = state.collection.find((c) => c.id === id);
  const progress = { ...state.progress };
  if (entry && !entry.baseSignId) delete progress[personalId(entry)];
  return {
    ...state,
    collection: state.collection.filter((c) => c.id !== id),
    progress,
    cursors: {},
  };
}
