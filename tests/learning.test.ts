import { describe, it, expect } from 'vitest';
import {
  applyAnswer,
  dueReviews,
  makeQuiz,
  normalize,
  matchSigns,
  missionProgress,
} from '../src/domain/learning';
import { signs } from '../src/data/signs';
import { newState } from '../src/application/state';
const day = (n: number) => new Date(`2026-10-${String(n).padStart(2, '0')}T10:00:00.000Z`);
describe('spaced review', () => {
  it('wrong → 1 day → 3 → 7 → 14 days, failure resets', () => {
    let p = applyAnswer(undefined, 'food-02', false, day(1));
    expect(p.nextReview).toBe(day(2).toISOString());
    p = applyAnswer(p, 'food-02', true, day(2));
    expect(p.nextReview).toBe(day(5).toISOString());
    p = applyAnswer(p, 'food-02', true, day(5));
    expect(p.nextReview).toBe(day(12).toISOString());
    p = applyAnswer(p, 'food-02', true, day(12));
    expect(p.nextReview).toBe(day(26).toISOString());
    p = applyAnswer(p, 'food-02', false, day(13));
    expect(p.nextReview).toBe(day(14).toISOString());
    expect(p.reviewStep).toBe(0);
  });
  it('same-day successes cannot advance future reviews', () => {
    const p = applyAnswer(undefined, 'food-01', false, day(1));
    expect(applyAnswer(p, 'food-01', true, day(1)).nextReview).toBe(p.nextReview);
  });
  it('a first understood card is learned without a review debt', () => {
    const p = applyAnswer(undefined, 'food-01', true, day(1));
    expect(p.status).toBe('learned');
    expect(p.nextReview).toBeNull();
  });
  it('only due reviews are returned, earliest first', () => {
    const s = newState();
    s.progress.a = applyAnswer(undefined, 'a', false, day(1));
    s.progress.b = applyAnswer(undefined, 'b', false, day(4));
    expect(dueReviews(s.progress, day(3)).map((p) => p.signId)).toEqual(['a']);
  });
});
describe('content and quiz', () => {
  it('has 30 distinct signs with reviewed explanations', () => {
    expect(signs).toHaveLength(30);
    expect(new Set(signs.map((s) => s.id)).size).toBe(30);
    for (const s of signs) {
      expect(s.vocabulary.length).toBeGreaterThan(0);
      expect(s.culture.en.length).toBeGreaterThan(15);
    }
  });
  it('creates four different choices, includes answer, uses learned questions only', () => {
    const quiz = makeQuiz(signs.slice(0, 3), signs, () => 0.4);
    expect(quiz).toHaveLength(3);
    for (const q of quiz) {
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.correctId);
      expect(signs.slice(0, 3).map((s) => s.id)).toContain(q.signId);
    }
  });
  it('empty learning does not silently become a quiz on unlearned cards', () =>
    expect(makeQuiz([], signs)).toEqual([]));
  it('matches spaces and compound expressions but does not invent unknown meanings', () => {
    expect(normalize('영업 중!')).toBe('영업중');
    expect(matchSigns('무한리필 삼겹살', signs)).toHaveLength(2);
    expect(matchSigns('외계언어', signs)).toEqual([]);
  });
});
describe('collection missions', () => {
  it('does not count manual input or repeated photos toward street missions', () => {
    const s = newState();
    const base = { text: '카페', signIds: ['cafe-01'], createdAt: day(1).toISOString() };
    s.collection = [
      { ...base, id: crypto.randomUUID(), source: 'manual' },
      { ...base, id: crypto.randomUUID(), source: 'photo' },
      { ...base, id: crypto.randomUUID(), source: 'photo' },
    ];
    expect(missionProgress(s, signs, day(1)).find((m) => m.id === 'cafe-explorer')?.current).toBe(
      1,
    );
  });
});
