import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  RotateCcw,
  Sparkles,
  Compass,
  ChevronRight,
} from 'lucide-react';
import { useApp } from './context';
import { categoryNames, Empty, PageTitle, SignDetail, Speak } from './components';
import { applyAnswer, dueReviews } from '../domain/learning';
import type { Category, Sign } from '../domain/types';
export function Learn() {
  const { state, signs, t, language, update, now, notify } = useApp();
  const [category, setCategory] = useState<Category | 'all'>('all'),
    [mode, setMode] = useState<'learn' | 'travel' | 'review' | 'personal'>(
      location.hash.endsWith('/personal') ? 'personal' : 'learn',
    ),
    [detail, setDetail] = useState<Sign | null>(null),
    [busy, setBusy] = useState(false),
    [drag, setDrag] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null),
    swiped = useRef(false),
    lock = useRef(false);
  const due = dueReviews(state.progress, now)
    .map((p) => p.signId)
    .filter((id) => signs.some((s) => s.id === id));
  const deck = useMemo(
    () =>
      signs.filter(
        (s) =>
          (mode === 'review' ? due.includes(s.id) : s.level <= state.settings.level) &&
          (mode !== 'travel' || s.essential) &&
          (mode !== 'personal' || !!s.personal) &&
          (category === 'all' || s.category === category),
      ),
    [signs, mode, category, state.settings.level, due.join(',')],
  );
  const key = `${mode}:${category}:${state.settings.level}`,
    cursor = mode === 'review' ? 0 : Math.min(state.cursors[key] ?? 0, deck.length),
    sign = deck[cursor];
  const totalLearned = Object.keys(state.progress).length;
  const answer = async (correct: boolean) => {
    if (!sign || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await update((s) => ({
        ...s,
        progress: { ...s.progress, [sign.id]: applyAnswer(s.progress[sign.id], sign.id, correct) },
        cursors: mode === 'review' ? s.cursors : { ...s.cursors, [key]: cursor + 1 },
      }));
    } catch {
    } finally {
      setBusy(false);
      lock.current = false;
      setDrag(0);
    }
  };
  return (
    <>
      <PageTitle
        kicker={t('하루 한 장, 한국과 가까이', 'A LITTLE KOREAN, EVERY DAY')}
        title={
          mode === 'review'
            ? t('기억을 한 번 더.', 'Make it stick.')
            : mode === 'travel'
              ? t('여행의 순간을 읽어요.', 'Ready for your trip.')
              : t('오늘은 어떤 간판일까요?', 'What will you discover?')
        }
        description={t(
          '간판을 읽고, 뜻을 알아보고, 나만의 한국어로 만들어요.',
          'A sign, a new word, a little more of Korea.',
        )}
        action={
          <span className="count-pill">
            <Sparkles size={16} />
            {totalLearned} / {signs.length}
          </span>
        }
      />
      <div className="mode-tabs" aria-label={t('학습 모드', 'Study mode')}>
        {(['learn', 'travel', 'review', 'personal'] as const).map((m) => (
          <button
            key={m}
            className={mode === m ? 'active' : ''}
            onClick={() => {
              setMode(m);
              setCategory('all');
            }}
          >
            {m === 'learn'
              ? t('간판 학습', 'Discover')
              : m === 'travel'
                ? t('여행 필수', 'Travel essentials')
                : m === 'personal'
                  ? t('내 단어장', 'My words')
                  : t(`복습 ${due.length}`, `Review ${due.length}`)}
          </button>
        ))}
      </div>
      <div className="study-layout">
        <section>
          <div className="filters">
            <label className="sr-only" htmlFor="category">
              {t('카테고리', 'Category')}
            </label>
            <select
              id="category"
              value={category}
              onChange={(e) => setCategory(e.target.value as Category | 'all')}
            >
              <option value="all">{t('모든 거리', 'All neighborhoods')}</option>
              {Object.entries(categoryNames).map(([k, v]) => (
                <option key={k} value={k}>
                  {v[language]}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="level">
              {t('학습 수준', 'Learning level')}
            </label>
            <select
              id="level"
              value={state.settings.level}
              onChange={(e) => {
                const value = Number(e.target.value) as 1 | 2 | 3;
                void update((s) => ({ ...s, settings: { ...s.settings, level: value } })).catch(
                  () => {},
                );
              }}
            >
              <option value="1">{t('초급', 'Beginner')}</option>
              <option value="2">{t('중급까지', 'Up to intermediate')}</option>
              <option value="3">{t('모든 수준', 'All levels')}</option>
            </select>
          </div>
          {sign ? (
            <>
              <div className="card-meta">
                <span>
                  {categoryNames[sign.category][language]} <span className="dot">·</span>{' '}
                  {t(
                    ['초급', '중급', '고급'][sign.level - 1],
                    ['Beginner', 'Intermediate', 'Advanced'][sign.level - 1],
                  )}
                </span>
                <span>{mode === 'review' ? due.length : `${cursor + 1} / ${deck.length}`}</span>
              </div>
              <div
                className="sign-card"
                data-testid="sign-card"
                role="button"
                tabIndex={0}
                aria-label={t(`${sign.text} 상세 보기`, `Explore ${sign.text}`)}
                style={{
                  transform: `translateX(${state.settings.reducedMotion ? 0 : drag * 0.3}px) rotate(${state.settings.reducedMotion ? 0 : drag * 0.025}deg)`,
                }}
                onPointerDown={(e) => {
                  if ((e.target as HTMLElement).closest('button') || busy) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  start.current = { x: e.clientX, y: e.clientY };
                  swiped.current = false;
                }}
                onPointerMove={(e) => {
                  if (
                    start.current &&
                    Math.abs(e.clientX - start.current.x) > Math.abs(e.clientY - start.current.y)
                  )
                    setDrag(e.clientX - start.current.x);
                }}
                onPointerCancel={() => {
                  start.current = null;
                  setDrag(0);
                }}
                onPointerUp={(e) => {
                  if (!start.current) return;
                  const dx = e.clientX - start.current.x,
                    dy = e.clientY - start.current.y;
                  start.current = null;
                  setDrag(0);
                  if (Math.abs(dx) > 85 && Math.abs(dx) > Math.abs(dy) * 1.4) {
                    swiped.current = true;
                    void answer(dx > 0);
                  }
                }}
                onClick={() => {
                  if (!swiped.current && !busy) setDetail(sign);
                  swiped.current = false;
                }}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setDetail(sign);
                  }
                  if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    void answer(true);
                  }
                  if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    void answer(false);
                  }
                }}
              >
                <div className="sign-art">
                  {sign.image ? (
                    <img src={sign.image} alt={sign.text} draggable={false} />
                  ) : (
                    <div className="personal-sign-art">{sign.text}</div>
                  )}
                  <span className="image-tag">
                    {sign.personal
                      ? t('내 단어장', 'My wordbook')
                      : t('연습용 재현 간판', 'Illustrated practice sign')}
                  </span>
                  {Math.abs(drag) > 40 && (
                    <span className={`swipe-label ${drag > 0 ? 'yes' : 'no'}`}>
                      {drag > 0 ? t('이해했어요', 'Got it') : t('다시 볼게요', 'Review')}
                    </span>
                  )}
                </div>
                <div className="card-copy">
                  <span className="eyebrow">
                    {t('이 간판, 읽을 수 있나요?', 'CAN YOU READ THIS SIGN?')}
                  </span>
                  <div>
                    <h2>{sign.text}</h2>
                    <ChevronRight size={26} />
                  </div>
                  <p>
                    {t(
                      '카드를 눌러 뜻과 이야기를 확인하세요',
                      'Tap to uncover the meaning and the story',
                    )}
                  </p>
                </div>
              </div>
              <div className="swipe-hint">
                <ArrowLeft size={14} />
                {t('다시 공부할래요', 'Study again')}
                <span />
                {t('이해했어요', 'Got it')}
                <ArrowRight size={14} />
              </div>
              <div className="study-actions">
                <button
                  disabled={busy}
                  className="review-button"
                  onClick={() => void answer(false)}
                >
                  <RotateCcw size={20} />
                  {t('다시 볼게요', 'Study again')}
                </button>
                <Speak text={sign.text} compact />
                <button disabled={busy} className="primary" onClick={() => void answer(true)}>
                  <Check size={20} />
                  {t('이해했어요', 'Got it')}
                </button>
              </div>
              <div className="progress-track">
                <span style={{ width: `${(cursor / deck.length) * 100}%` }} />
              </div>
            </>
          ) : (
            <Empty
              title={
                mode === 'review'
                  ? t('지금은 복습을 마쳤어요!', 'All caught up!')
                  : t('이 거리를 모두 둘러봤어요!', 'Neighborhood complete!')
              }
              body={
                mode === 'review'
                  ? t(
                      '예정된 날짜에 복습 간판이 다시 나타나요.',
                      'Your next review will appear when it is due.',
                    )
                  : t(
                      '다른 주제를 선택하거나 다시 읽어 보세요.',
                      'Choose another neighborhood or revisit these signs.',
                    )
              }
              action={
                <button
                  className="primary"
                  onClick={() => {
                    if (mode === 'review') setMode('learn');
                    else
                      void update((s) => ({ ...s, cursors: { ...s.cursors, [key]: 0 } })).catch(
                        () => {},
                      );
                  }}
                >
                  {t('계속 학습하기', 'Keep exploring')}
                </button>
              }
            />
          )}
        </section>
        <aside className="study-aside">
          <div className="daily-note">
            <span className="eyebrow">{t('작은 발견, 큰 변화', 'SMALL DISCOVERIES')}</span>
            <h2>{t('간판 너머의\n한국을 만나요.', 'There’s a story\nbehind every sign.')}</h2>
            <p>
              {t(
                '뜻만 외우지 마세요. 문화와 상황을 함께 알면 거리가 더 친숙해져요.',
                'Learn the words, discover the culture, and feel a little more at home.',
              )}
            </p>
            <div className="note-illustration">
              <span>안녕!</span>
              <span className="tiny-star">✦</span>
            </div>
          </div>
          <button
            className="aside-link"
            onClick={() => {
              location.hash = 'translate';
            }}
          >
            <Compass size={24} />
            <span>
              <strong>{t('거리에서 발견했나요?', 'Spotted something outside?')}</strong>
              <small>{t('내 사진으로 번역·저장', 'Translate and save a sign')}</small>
            </span>
            <ArrowUpRightIcon />
          </button>
          <p className="privacy-note">
            {t(
              '회원가입 없이 · 학습 기록은 이 기기에',
              'No account needed · Your learning stays on this device',
            )}
          </p>
        </aside>
      </div>
      {detail && <SignDetail sign={detail} close={() => setDetail(null)} />}
    </>
  );
}
function ArrowUpRightIcon() {
  return <Compass size={16} />;
}
