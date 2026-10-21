import { useState } from 'react';
import { Camera, Search, Trash2, BookOpen } from 'lucide-react';
import { useApp } from './context';
import { Empty, Modal, PageTitle } from './components';
import { WordEditor, SourceLabel } from './WordEditor';
import { deleteWord } from '../domain/wordbook';
export function Collection() {
  const { state, t, language, update, notify } = useApp();
  const [query, setQuery] = useState(''),
    [selectedId, setSelectedId] = useState<string | null>(null),
    [busy, setBusy] = useState(false);
  const selected = state.collection.find((c) => c.id === selectedId);
  const items = state.collection.filter((c) =>
    `${c.text} ${c.content?.meaning.en ?? ''} ${c.content?.meaning.ko ?? ''}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <>
      <PageTitle
        kicker={t('내 설명으로 배우는 한국어', 'YOUR WORDS, YOUR WAY')}
        title={t('내 단어장', 'My wordbook')}
        description={t(
          '번역과 설명을 고치고, 저장한 간판으로 다시 학습해요.',
          'Edit meanings in your own words, then learn and review your saved signs.',
        )}
        action={<span className="count-pill">{state.collection.length} / 100</span>}
      />
      <div className="quick-actions">
        <a className="primary" href="#translate">
          <Camera size={18} />
          {t('간판 촬영·번역', 'Translate a sign')}
        </a>
        <a className="soft-button" href="#learn/personal">
          <BookOpen size={18} />
          {t('단어장 학습', 'Study my words')}
        </a>
      </div>
      <div className="search-field">
        <Search size={19} />
        <input
          aria-label={t('단어장 검색', 'Search wordbook')}
          placeholder={t('한국어 또는 영어 뜻 검색', 'Search Korean or English')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {!items.length ? (
        <Empty
          title={
            query
              ? t('일치하는 단어가 없어요', 'No matching words')
              : t('첫 간판을 저장해 보세요', 'Make your first word yours')
          }
          body={t(
            '간판 번역에서 사진이나 직접 입력으로 단어를 추가하세요. 기본 학습 카드의 설명도 수정할 수 있어요.',
            'Translate a photo or type a sign to add it. You can also edit any of the 30 learning cards.',
          )}
          action={
            <a className="primary" href="#translate">
              {t('간판 번역 열기', 'Open sign translation')}
            </a>
          }
        />
      ) : (
        <div className="collection-grid">
          {items.map((c) => (
            <button className="collection-card" key={c.id} onClick={() => setSelectedId(c.id)}>
              <div className="collection-image">
                {c.photo ? (
                  <img src={c.photo} alt={c.text} />
                ) : (
                  <span className="saved-sign-text">{c.text}</span>
                )}
              </div>
              <div>
                <SourceLabel entry={c} />
                <h3>{c.text}</h3>
                <p>
                  {c.content?.meaning[language] ||
                    c.content?.meaning.en ||
                    t('뜻을 추가해 학습에 포함하세요', 'Add a meaning to start learning')}
                </p>
                <small>{t('눌러서 수정', 'Tap to edit')}</small>
              </div>
            </button>
          ))}
        </div>
      )}
      {selected && (
        <Modal title={t('내 단어 수정', 'Edit my word')} close={() => setSelectedId(null)}>
          <WordEditor key={selected.id} entry={selected} onDone={() => setSelectedId(null)} />
          <button
            disabled={busy}
            className="danger"
            onClick={() => {
              if (
                !confirm(
                  t(
                    '단어장에서 삭제할까요? 기본 간판은 원래 설명으로 돌아가고, 새 단어의 복습 기록은 삭제돼요.',
                    'Remove this word? Original signs return to their default explanation. New words also lose their review history.',
                  ),
                )
              )
                return;
              setBusy(true);
              void update((s) => deleteWord(s, selected.id))
                .then(() => {
                  setSelectedId(null);
                  notify('단어장에서 삭제했어요.', 'Removed from your wordbook.');
                })
                .catch(() => {})
                .finally(() => setBusy(false));
            }}
          >
            <Trash2 size={17} />
            {t('단어장에서 삭제', 'Delete word')}
          </button>
        </Modal>
      )}
    </>
  );
}
