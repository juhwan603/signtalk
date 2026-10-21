import { useRef, useState } from 'react';
import { useApp } from './context';
import type { CollectionEntry, Sign } from '../domain/types';
import { blankTranslation, contentFromSign } from '../domain/translation';
import { saveWord, isEdited } from '../domain/wordbook';
import { signs as base } from '../data/signs';
import { TranslationFields } from './TranslationFields';
export function SourceLabel({ entry }: { entry?: CollectionEntry }) {
  const { t } = useApp();
  const edited = entry && isEdited(entry, base);
  return (
    <span className={`source-chip ${edited ? 'personal-source' : ''}`}>
      {edited
        ? t('내가 수정한 내용', 'My edits')
        : entry?.origin === 'ai'
          ? t('AI 자동 번역', 'AI translation')
          : entry?.origin === 'manual' || (entry && !entry.content)
            ? t('직접 입력', 'Written by me')
            : t('기본 설명', 'Original guide')}
    </span>
  );
}
export function WordEditor({
  entry,
  sign,
  onDone,
}: {
  entry?: CollectionEntry;
  sign?: Sign;
  onDone: () => void;
}) {
  const { t, update, notify } = useApp();
  const initial = entry?.content ?? (sign ? contentFromSign(sign) : blankTranslation());
  const [text, setText] = useState(entry?.text ?? sign?.text ?? ''),
    [content, setContent] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const lock = useRef(false);
  const baseSign = base.find((s) => s.id === (entry?.baseSignId ?? sign?.id));
  const original = baseSign ? contentFromSign(baseSign) : entry?.original;
  return (
    <form
      className="word-editor"
      onSubmit={(e) => {
        e.preventDefault();
        if (lock.current) return;
        if (baseSign && !content.meaning.en.trim()) {
          setError(
            t(
              '기본 간판의 영어 뜻은 비울 수 없어요.',
              'Please keep an English meaning for this sign.',
            ),
          );
          return;
        }
        lock.current = true;
        setBusy(true);
        setError('');
        void update((s) =>
          saveWord(
            s,
            {
              id: entry?.id,
              text,
              content: { ...content, vocabulary: content.vocabulary.filter((v) => v.word.trim()) },
              original: entry?.original,
              origin: entry?.origin ?? (baseSign ? 'curated' : 'manual'),
              source: entry?.source ?? 'manual',
              photo: entry?.photo,
            },
            base,
          ),
        )
          .then(() => {
            notify('내 단어장에 저장했어요.', 'Saved to your wordbook.');
            onDone();
          })
          .catch(() =>
            setError(
              t(
                '저장하지 못했어요. 같은 문구가 있는지, 저장 공간이 충분한지 확인해 주세요.',
                'Could not save. Check for duplicate text and available storage.',
              ),
            ),
          )
          .finally(() => {
            lock.current = false;
            setBusy(false);
          });
      }}
    >
      <SourceLabel entry={entry} />
      <label>
        {t('간판의 한국어', 'Korean sign text')}
        <textarea
          maxLength={500}
          rows={2}
          aria-label={t('간판의 한국어', 'Korean sign text')}
          value={text}
          disabled={busy || !!baseSign}
          onChange={(e) => setText(e.target.value)}
          required
        />
      </label>
      {baseSign && (
        <p className="muted">
          {t(
            '기본 원문은 유지되며 내 설명만 따로 저장돼요.',
            'The original sign is preserved. Your explanation is saved separately.',
          )}
        </p>
      )}
      <TranslationFields value={content} onChange={setContent} disabled={busy} />
      {original && (
        <details className="original-preview">
          <summary>{t('기본 설명 보기', 'View original explanation')}</summary>
          <p>{original.meaning.en}</p>
          <p>{original.explanation.en}</p>
          <p>{original.culture.en}</p>
          <p>{original.explanation.ko}</p>
        </details>
      )}
      {error && (
        <p role="alert" className="error-note">
          {error}
        </p>
      )}
      <div className="editor-actions">
        {original && (
          <button
            type="button"
            disabled={busy}
            className="soft-button"
            onClick={() => {
              if (
                confirm(
                  t(
                    '편집 중인 내용을 기본 설명으로 되돌릴까요? 저장 버튼을 누르면 반영돼요.',
                    'Restore the original explanation? Choose Save changes to apply it.',
                  ),
                )
              ) {
                setContent(structuredClone(original));
                setError('');
              }
            }}
          >
            {t('기본 설명으로 되돌리기', 'Restore original')}
          </button>
        )}
        <button type="submit" disabled={busy || !text.trim()} className="primary">
          {busy ? t('저장 중…', 'Saving…') : t('변경 내용 저장', 'Save changes')}
        </button>
      </div>
    </form>
  );
}
