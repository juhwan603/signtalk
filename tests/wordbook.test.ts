import { describe, it, expect } from 'vitest';
import { newState } from '../src/application/state';
import { signs } from '../src/data/signs';
import { blankTranslation, contentFromSign } from '../src/domain/translation';
import { stateSchema } from '../src/domain/schema';
import {
  saveWord,
  findSaved,
  effectiveSigns,
  deleteWord,
  restoreWord,
  personalId,
  isEdited,
} from '../src/domain/wordbook';
import { applyAnswer, dueReviews, makeQuiz } from '../src/domain/learning';
const content = () => ({
  ...blankTranslation(),
  meaning: { ko: '자전거 수리', en: 'Bicycle repairs' },
});
const save = (s = newState(), text = '자전거 수리', c = content()) =>
  saveWord(s, { text, content: c, origin: 'ai', original: c, source: 'manual' }, signs);
describe('personal wordbook', () => {
  it('migrates v0.2 backups without changing original progress, photos or IDs', () => {
    const old = {
      ...newState(),
      version: 1,
      collection: [
        {
          id: crypto.randomUUID(),
          text: '식당',
          signIds: ['food-01'],
          source: 'photo',
          createdAt: new Date().toISOString(),
          photo: 'data:image/jpeg;base64,/9j/2Q==',
        },
      ],
    };
    const migrated = stateSchema.parse(old);
    expect(migrated.version).toBe(2);
    expect(migrated.collection[0]).toMatchObject(old.collection[0]);
    expect(migrated.collection[0].baseSignId).toBe('food-01');
    expect(migrated.collection[0].content?.meaning.en).toBe('restaurant');
    expect(migrated.progress).toEqual(old.progress);
  });
  it('keeps raw legacy text editable without inventing study answers', () => {
    const s = stateSchema.parse({
      ...newState(),
      version: 1,
      collection: [
        {
          id: crypto.randomUUID(),
          text: '새로운말',
          signIds: [],
          source: 'manual',
          createdAt: new Date().toISOString(),
        },
      ],
    });
    expect(effectiveSigns(s, signs)).toHaveLength(30);
    expect(s.collection[0].text).toBe('새로운말');
  });
  it('prioritizes personal meanings while preserving the 30 original signs', () => {
    const original = JSON.stringify(signs);
    const c = {
      ...contentFromSign(signs[0]),
      explanation: { ko: '내 설명', en: 'My explanation' },
    };
    const s = save(newState(), signs[0].text, c);
    expect(effectiveSigns(s, signs)[0].explanation?.en).toBe('My explanation');
    expect(JSON.stringify(signs)).toBe(original);
    expect(isEdited(s.collection[0], signs)).toBe(true);
    expect(effectiveSigns(restoreWord(s, s.collection[0].id, signs), signs)[0].meaning).toEqual(
      signs[0].meaning,
    );
    expect(isEdited(restoreWord(s, s.collection[0].id, signs).collection[0], signs)).toBe(false);
  });
  it('upserts normalized duplicates and preserves IDs, AI original and learning', () => {
    let s = save();
    const id = personalId(s.collection[0]);
    s.progress[id] = applyAnswer(undefined, id, false);
    s = save(s, '자전거수리!', { ...content(), explanation: { ko: '', en: 'My own words' } });
    expect(s.collection).toHaveLength(1);
    expect(personalId(s.collection[0])).toBe(id);
    expect(findSaved(s, '자전거 수리')?.content?.explanation.en).toBe('My own words');
    expect(s.collection[0].original).toEqual(content());
    expect(s.progress[id]).toBeDefined();
    expect(restoreWord(s, s.collection[0].id, signs).collection[0].content).toEqual(content());
  });
  it('new words enter cards, quizzes and scheduled reviews, and deletion removes their schedule', () => {
    const s = save(),
      entry = s.collection[0],
      id = personalId(entry);
    const all = effectiveSigns(s, signs),
      word = all.find((x) => x.id === id)!;
    expect(all).toHaveLength(31);
    expect(word.text).toBe('자전거 수리');
    expect(makeQuiz([word], all)[0].correctId).toBe(id);
    s.progress[id] = applyAnswer(undefined, id, false, new Date('2026-10-21T09:00:00Z'));
    expect(dueReviews(s.progress, new Date('2026-10-23T09:00:00Z'))[0].signId).toBe(id);
    const removed = deleteWord(s, entry.id);
    expect(effectiveSigns(removed, signs)).toHaveLength(30);
    expect(removed.progress[id]).toBeUndefined();
  });
  it('deleting a curated override preserves learned progress and restores the default', () => {
    const s = save(newState(), signs[0].text, contentFromSign(signs[0]));
    s.progress[signs[0].id] = applyAnswer(undefined, signs[0].id, true);
    const next = deleteWord(s, s.collection[0].id);
    expect(next.progress).toEqual(s.progress);
    expect(effectiveSigns(next, signs)[0]).toEqual(signs[0]);
  });
  it('rejects rename collisions and malformed backup duplicates', () => {
    const s = save(save(), '수선집');
    expect(() =>
      saveWord(
        s,
        {
          id: s.collection[1].id,
          text: '자전거수리',
          content: content(),
          origin: 'manual',
          source: 'manual',
        },
        signs,
      ),
    ).toThrow('DUPLICATE');
    expect(
      stateSchema.safeParse({ ...s, collection: [...s.collection, s.collection[0]] }).success,
    ).toBe(false);
    expect(stateSchema.safeParse({ ...s, version: 99 }).success).toBe(false);
  });
  it('round-trips personal content and AI baselines through a validated backup', () => {
    const s = save();
    expect(stateSchema.parse(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
});

it('does not allow blanking a curated answer and correctly labels translated legacy raw entries', () => {
  expect(() => save(newState(), signs[0].text, blankTranslation())).toThrow('ENGLISH_REQUIRED');
  let s = saveWord(
    newState(),
    { text: '자전거 수리', content: blankTranslation(), origin: 'manual', source: 'manual' },
    signs,
  );
  s = save(s);
  expect(s.collection[0].origin).toBe('ai');
  expect(s.collection[0].original).toEqual(content());
});
it('uses four distinct meanings even after users create synonymous translations', () => {
  const custom = [signs[0], { ...signs[1], meaning: signs[0].meaning }, ...signs.slice(2)];
  for (const q of makeQuiz([custom[0]], custom)) {
    const meanings = q.options.map((id) => custom.find((s) => s.id === id)!.meaning.en);
    expect(new Set(meanings).size).toBe(4);
  }
});
