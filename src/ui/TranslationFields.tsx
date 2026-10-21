import { useState } from 'react';
import { useApp } from './context';
import type { Translation } from '../domain/translation';
import type { Lang } from '../domain/types';
export function TranslationFields({
  value,
  onChange,
  disabled = false,
}: {
  value: Translation;
  onChange: (v: Translation) => void;
  disabled?: boolean;
}) {
  const { t, language } = useApp();
  const [lang, setLang] = useState<Lang>(language);
  const setLocal = (key: 'meaning' | 'explanation' | 'culture' | 'phrase', text: string) =>
    onChange({ ...value, [key]: { ...value[key], [lang]: text } });
  return (
    <div className="translation-fields">
      <div
        className="field-language"
        role="group"
        aria-label={t('설명 언어', 'Explanation language')}
      >
        {(['en', 'ko'] as const).map((l) => (
          <button type="button" key={l} aria-pressed={lang === l} onClick={() => setLang(l)}>
            {l === 'en' ? 'English' : '한국어'}
          </button>
        ))}
      </div>
      <p className="muted field-hint">
        {t(
          '두 언어의 내용을 따로 수정할 수 있어요. 영어 뜻을 저장하면 학습에 포함돼요.',
          'Edit each language separately. Add an English meaning to include this sign in learning.',
        )}
      </p>
      <label>
        {lang === 'en' ? t('영어 번역', 'English translation') : t('한국어 뜻', 'Korean meaning')}
        <textarea
          rows={2}
          maxLength={300}
          disabled={disabled}
          aria-label={
            lang === 'en' ? t('영어 번역', 'English translation') : t('한국어 뜻', 'Korean meaning')
          }
          value={value.meaning[lang]}
          onChange={(e) => setLocal('meaning', e.target.value)}
        />
      </label>
      <label>
        {t('쉬운 설명', 'Simple explanation')}
        <textarea
          rows={3}
          maxLength={1500}
          disabled={disabled}
          aria-label={t('쉬운 설명', 'Simple explanation')}
          value={value.explanation[lang]}
          onChange={(e) => setLocal('explanation', e.target.value)}
        />
      </label>
      <label>
        {t('한국 문화 해설', 'Korean cultural context')}
        <textarea
          rows={3}
          maxLength={1500}
          disabled={disabled}
          aria-label={t('한국 문화 해설', 'Korean cultural context')}
          value={value.culture[lang]}
          onChange={(e) => setLocal('culture', e.target.value)}
        />
      </label>
      <fieldset disabled={disabled} className="vocabulary-editor">
        <legend>{t('단어별 뜻', 'Word meanings')}</legend>
        {value.vocabulary.map((v, i) => (
          <div className="vocabulary-input" key={i}>
            <label>
              {t(`한국어 단어 ${i + 1}`, `Korean word ${i + 1}`)}
              <input
                aria-label={t(`한국어 단어 ${i + 1}`, `Korean word ${i + 1}`)}
                value={v.word}
                maxLength={100}
                onChange={(e) =>
                  onChange({
                    ...value,
                    vocabulary: value.vocabulary.map((w, n) =>
                      n === i ? { ...w, word: e.target.value } : w,
                    ),
                  })
                }
              />
            </label>
            <label>
              {t(`뜻 ${i + 1}`, `Meaning ${i + 1}`)}
              <input
                aria-label={t(`뜻 ${i + 1}`, `Meaning ${i + 1}`)}
                value={v.meaning[lang]}
                maxLength={300}
                onChange={(e) =>
                  onChange({
                    ...value,
                    vocabulary: value.vocabulary.map((w, n) =>
                      n === i ? { ...w, meaning: { ...w.meaning, [lang]: e.target.value } } : w,
                    ),
                  })
                }
              />
            </label>
            <button
              type="button"
              className="text-link"
              aria-label={t(`단어 ${i + 1} 삭제`, `Remove word ${i + 1}`)}
              onClick={() =>
                onChange({ ...value, vocabulary: value.vocabulary.filter((_, n) => n !== i) })
              }
            >
              ×
            </button>
          </div>
        ))}
        <button
          type="button"
          className="soft-button"
          disabled={value.vocabulary.length >= 20}
          onClick={() =>
            onChange({
              ...value,
              vocabulary: [...value.vocabulary, { word: '', meaning: { ko: '', en: '' } }],
            })
          }
        >
          {t('단어 추가', 'Add word')}
        </button>
      </fieldset>
      <details className="extra-fields">
        <summary>{t('발음·표현·학습 수준', 'Pronunciation, phrase & learning level')}</summary>
        <label>
          {t('로마자 발음', 'Romanization')}
          <input
            disabled={disabled}
            maxLength={500}
            value={value.romanization}
            onChange={(e) => onChange({ ...value, romanization: e.target.value })}
          />
        </label>
        <label>
          {t('유용한 표현', 'Useful phrase')}
          <textarea
            disabled={disabled}
            rows={2}
            maxLength={500}
            value={value.phrase[lang]}
            onChange={(e) => setLocal('phrase', e.target.value)}
          />
        </label>
        <div className="form-columns">
          <label>
            {t('분류', 'Category')}
            <select
              disabled={disabled}
              value={value.category}
              onChange={(e) =>
                onChange({ ...value, category: e.target.value as Translation['category'] })
              }
            >
              {(['food', 'cafe', 'shopping', 'transport', 'daily'] as const).map((k, i) => (
                <option key={k} value={k}>
                  {t(
                    ['음식점', '카페', '쇼핑', '교통', '생활'][i],
                    ['Food', 'Cafés', 'Shopping', 'Transport', 'Everyday'][i],
                  )}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('학습 수준', 'Learning level')}
            <select
              disabled={disabled}
              value={value.level}
              onChange={(e) => onChange({ ...value, level: Number(e.target.value) as 1 | 2 | 3 })}
            >
              <option value="1">{t('초급', 'Beginner')}</option>
              <option value="2">{t('중급', 'Intermediate')}</option>
              <option value="3">{t('고급', 'Advanced')}</option>
            </select>
          </label>
        </div>
      </details>
    </div>
  );
}
