import { useState } from 'react';
import { Camera, Search, Trash2, BookOpen, ArrowRight } from 'lucide-react';
import { useApp } from './context';
import { Empty, Modal, PageTitle, SignDetail, Speak } from './components';
import type { CollectionEntry, Sign } from '../domain/types';
export function Collection() {
  const { state, signs, t, language, update } = useApp();
  const [query, setQuery] = useState(''),
    [selected, setSelected] = useState<CollectionEntry | null>(null),
    [detail, setDetail] = useState<Sign | null>(null);
  const items = state.collection.filter((c) => c.text.toLowerCase().includes(query.toLowerCase()));
  return (
    <>
      <PageTitle
        kicker={t('발견을 모아, 나의 한국어로', 'YOUR OWN LITTLE FIELD GUIDE')}
        title={t('나의 간판 도감', 'Your discoveries')}
        description={t(
          '직접 발견하고 확인한 간판들을 모았어요.',
          'A collection of signs you found, read, and made your own.',
        )}
        action={<span className="count-pill">{state.collection.length} / 100</span>}
      />
      <div className="search-field">
        <Search size={19} />
        <input
          aria-label={t('도감 검색', 'Search collection')}
          placeholder={t('수집한 간판 검색', 'Search your discoveries')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {!items.length ? (
        <Empty
          symbol="🔎"
          title={
            query
              ? t('일치하는 간판이 없어요', 'No matching discoveries')
              : t('첫 발견을 기다리고 있어요', 'Your first discovery is waiting')
          }
          body={t(
            '간판 탐정에서 사진을 읽거나 문구를 직접 입력하고 도감에 저장하세요.',
            'Use the detective to read a photo or enter a sign, then save it here.',
          )}
          action={
            <button className="primary" onClick={() => (location.hash = 'detective')}>
              <Camera size={18} />
              {t('간판 찾으러 가기', 'Find a sign')}
            </button>
          }
        />
      ) : (
        <div className="collection-grid">
          {items.map((c) => (
            <button className="collection-card" key={c.id} onClick={() => setSelected(c)}>
              <div className="collection-image">
                {c.photo ? (
                  <img src={c.photo} alt={c.text} />
                ) : (
                  <div className="text-sign">{c.text}</div>
                )}
                <span className="collection-type">
                  {c.source === 'photo' ? <Camera size={15} /> : <BookOpen size={15} />}
                </span>
              </div>
              <div>
                <h3>{c.text}</h3>
                <p>
                  {new Date(c.createdAt).toLocaleDateString(language === 'ko' ? 'ko-KR' : 'en-US', {
                    month: 'short',
                    day: 'numeric',
                  })}{' '}
                  <span>↗</span>
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
      {selected && (
        <Modal title={t('내가 찾은 간판', 'A sign you found')} close={() => setSelected(null)}>
          {selected.photo && (
            <img className="detail-image" src={selected.photo} alt={selected.text} />
          )}
          <div className="detail-title">
            <h2>{selected.text}</h2>
            <Speak text={selected.text} compact />
          </div>
          {selected.signIds.length ? (
            signs
              .filter((s) => selected.signIds.includes(s.id))
              .map((s) => (
                <button
                  className="match-row"
                  key={s.id}
                  onClick={() => {
                    setSelected(null);
                    setDetail(s);
                  }}
                >
                  <div>
                    <strong>{s.text}</strong>
                    <p>{s.meaning[language]}</p>
                  </div>
                  <ArrowRight size={18} />
                </button>
              ))
          ) : (
            <p>
              {t(
                '아직 사전에 없는 표현이에요. 원문을 저장했어요.',
                'This expression is not in the dictionary yet. The original text is saved.',
              )}
            </p>
          )}
          <button
            className="danger"
            onClick={() => {
              if (confirm(t('이 간판을 도감에서 삭제할까요?', 'Delete this discovery?')))
                void update((s) => ({
                  ...s,
                  collection: s.collection.filter((c) => c.id !== selected.id),
                }))
                  .then(() => setSelected(null))
                  .catch(() => {});
            }}
          >
            <Trash2 size={16} />
            {t('도감에서 삭제', 'Remove discovery')}
          </button>
        </Modal>
      )}
      {detail && <SignDetail sign={detail} close={() => setDetail(null)} />}
    </>
  );
}
