import type { Progress, Sign, Question, State, Mission } from './types';
const intervals = [1, 3, 7, 14];
export const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export function applyAnswer(
  previous: Progress | undefined,
  signId: string,
  correct: boolean,
  now = new Date(),
): Progress {
  const base: Progress = previous ?? {
    signId,
    status: 'learned',
    attempts: 0,
    successes: 0,
    reviewStep: 0,
    nextReview: null,
    updatedAt: now.toISOString(),
  };
  const result = {
    ...base,
    attempts: base.attempts + 1,
    successes: base.successes + (correct ? 1 : 0),
    updatedAt: now.toISOString(),
  };
  if (!correct) {
    result.reviewStep = 0;
    result.status = 'review';
  } else if (base.nextReview && new Date(base.nextReview) <= now) {
    result.reviewStep = Math.min(3, base.reviewStep + 1);
    result.status = 'learned';
  } else return result;
  const next = new Date(now);
  next.setDate(next.getDate() + intervals[result.reviewStep]);
  result.nextReview = next.toISOString();
  return result;
}
export const dueReviews = (progress: Record<string, Progress>, now = new Date()) =>
  Object.values(progress)
    .filter((p) => p.nextReview && new Date(p.nextReview) <= now)
    .sort((a, b) => a.nextReview!.localeCompare(b.nextReview!));
export function shuffle<T>(items: readonly T[], random = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
export function makeQuiz(
  learned: readonly Sign[],
  all: readonly Sign[],
  random = Math.random,
): Question[] {
  return shuffle(learned, random)
    .slice(0, 5)
    .flatMap((s) => {
      const en = new Set([normalize(s.meaning.en)]),
        ko = new Set([normalize(s.meaning.ko || s.meaning.en)]);
      const distractors = shuffle(all, random)
        .filter((x) => {
          const e = normalize(x.meaning.en),
            k = normalize(x.meaning.ko || x.meaning.en);
          if (x.id === s.id || !e || en.has(e) || ko.has(k)) return false;
          en.add(e);
          ko.add(k);
          return true;
        })
        .slice(0, 3);
      return distractors.length === 3
        ? [
            {
              signId: s.id,
              correctId: s.id,
              options: shuffle([s.id, ...distractors.map((x) => x.id)], random),
            },
          ]
        : [];
    });
}
export function matchSigns(text: string, all: readonly Sign[]): Sign[] {
  const clean = normalize(text);
  return all.filter((s) => clean.includes(normalize(s.text)));
}
export function missionProgress(state: State, all: readonly Sign[], now = new Date()): Mission[] {
  const unique = [
    ...new Map(
      state.collection.filter((c) => c.source === 'photo').map((c) => [normalize(c.text), c]),
    ).values(),
  ];
  const today = unique.filter((c) => dayKey(new Date(c.createdAt)) === dayKey(now));
  const vocab = new Set(
    today.flatMap((c) =>
      all.filter((s) => c.signIds.includes(s.id)).flatMap((s) => s.vocabulary.map((v) => v.word)),
    ),
  );
  return [
    {
      id: 'food-reader',
      title: { ko: '맛있는 한국어', en: 'A taste of Korea' },
      description: { ko: '음식점 간판 3개 읽기', en: 'Learn 3 different food signs' },
      current: all.filter((s) => s.category === 'food' && state.progress[s.id]).length,
      target: 3,
      icon: '🍜',
    },
    {
      id: 'cafe-explorer',
      title: { ko: '골목의 카페 탐험가', en: 'Café explorer' },
      description: {
        ko: '사진으로 서로 다른 카페 간판 2개 확인하기',
        en: 'Confirm 2 different café signs from photos',
      },
      current: unique.filter((c) =>
        all.some((s) => s.category === 'cafe' && c.signIds.includes(s.id)),
      ).length,
      target: 2,
      icon: '☕',
    },
    {
      id: 'open-finder',
      title: { ko: '반가운 초록불', en: 'Open for discovery' },
      description: { ko: '사진에서 영업 중 표현 찾기', en: 'Find 영업 중 in a photo' },
      current: unique.some((c) => c.signIds.includes('daily-01')) ? 1 : 0,
      target: 1,
      icon: '🚪',
    },
    {
      id: `word-hunter-${dayKey(now)}`,
      title: { ko: '오늘의 단어 사냥꾼', en: 'Today’s word hunter' },
      description: {
        ko: '오늘 확인한 사진에서 서로 다른 단어 5개 수집',
        en: 'Collect 5 dictionary words from today’s photos',
      },
      current: vocab.size,
      target: 5,
      icon: '✨',
    },
  ];
}
export function withBadges(state: State, all: readonly Sign[], now = new Date()): State {
  return {
    ...state,
    badges: [
      ...new Set([
        ...state.badges,
        ...missionProgress(state, all, now)
          .filter((m) => m.current >= m.target)
          .map((m) => m.id),
      ]),
    ],
  };
}
