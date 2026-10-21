import { useRef, useState } from 'react';
import { Check, ChevronRight, RotateCcw, Trophy, X } from 'lucide-react';
import { useApp } from './context';
import { Empty, PageTitle, Speak } from './components';
import { applyAnswer, makeQuiz } from '../domain/learning';
import type { Question } from '../domain/types';
export function Quiz() {
  const { state, signs, t, language, update } = useApp();
  const [questions, setQuestions] = useState<Question[]>([]),
    [index, setIndex] = useState(0),
    [chosen, setChosen] = useState<string | null>(null),
    [score, setScore] = useState(0),
    [streak, setStreak] = useState(0),
    [best, setBest] = useState(0),
    [done, setDone] = useState(false),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const eligible = signs.filter((s) => state.progress[s.id] && s.level <= state.settings.level);
  const begin = () => {
    setQuestions(makeQuiz(eligible, signs));
    setIndex(0);
    setChosen(null);
    setScore(0);
    setStreak(0);
    setBest(0);
    setDone(false);
    lock.current = false;
  };
  const q = questions[index],
    sign = signs.find((s) => s.id === q?.signId);
  async function answer(id: string) {
    if (!q || chosen || lock.current) return;
    lock.current = true;
    setBusy(true);
    const correct = id === q.correctId,
      nextScore = score + (correct ? 1 : 0),
      nextStreak = correct ? streak + 1 : 0,
      nextBest = Math.max(best, nextStreak);
    try {
      await update((s) => ({
        ...s,
        progress: {
          ...s.progress,
          [q.signId]: applyAnswer(s.progress[q.signId], q.signId, correct),
        },
        quizzes:
          index === questions.length - 1
            ? [
                {
                  id: crypto.randomUUID(),
                  correct: nextScore,
                  total: questions.length,
                  bestStreak: nextBest,
                  createdAt: new Date().toISOString(),
                },
                ...s.quizzes,
              ].slice(0, 200)
            : s.quizzes,
      }));
      setChosen(id);
      setScore(nextScore);
      setStreak(nextStreak);
      setBest(nextBest);
    } catch {
      lock.current = false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageTitle
        kicker={t('배운 만큼, 한 걸음 더', 'PUT YOUR DISCOVERIES TO THE TEST')}
        title={t('간판 해독 챌린지', 'The sign challenge')}
        description={t(
          '사진만 보고 뜻을 맞혀 보세요. 틀린 간판은 복습으로 이어져요.',
          'Read the sign. Pick the meaning. Make your Korean stick.',
        )}
      />
      {!questions.length ? (
        <div className="quiz-intro">
          <span className="quiz-symbol">
            가<span>?</span>
          </span>
          <h2>{t('오늘 배운 간판, 기억하나요?', 'How many can you decode?')}</h2>
          <p>
            {t(
              `학습한 간판 ${eligible.length}개 중 최대 5문제에 도전하세요.`,
              `Try up to 5 questions from your ${eligible.length} learned signs.`,
            )}
          </p>
          {eligible.length ? (
            <button className="primary" onClick={begin}>
              {t('퀴즈 시작', 'Start challenge')}
              <ChevronRight size={18} />
            </button>
          ) : (
            <button className="primary" onClick={() => (location.hash = 'learn')}>
              {t('간판부터 학습하기', 'Learn your first sign')}
            </button>
          )}
          <div className="quiz-facts">
            <span>4 {t('개의 선택지', 'choices')}</span>
            <span>+10 {t('정답 점수', 'per correct answer')}</span>
            <span>{t('연속 정답 보너스', 'Streak bonus')}</span>
          </div>
        </div>
      ) : done ? (
        <Empty
          symbol="🏅"
          title={t(
            `${score} / ${questions.length}개 정답!`,
            `${score} / ${questions.length} decoded!`,
          )}
          body={t(
            `점수 ${score * 10 + best * 5} · 최대 연속 정답 ${best}. 학습 결과를 저장했어요.`,
            `Score ${score * 10 + best * 5} · Best streak ${best}. Your results are saved.`,
          )}
          action={
            <button className="primary" onClick={begin}>
              <RotateCcw size={18} />
              {t('다시 도전하기', 'Try another round')}
            </button>
          }
        />
      ) : (
        sign && (
          <section className="quiz-body">
            <div className="card-meta">
              <span>
                {t('문제', 'Question')} {index + 1} / {questions.length}
              </span>
              <span>
                <Trophy size={15} /> {score * 10 + best * 5}
              </span>
            </div>
            <div className="progress-track">
              <span style={{ width: `${(index / questions.length) * 100}%` }} />
            </div>
            <div className="quiz-image">
              {sign.image ? (
                <img src={sign.image} alt={sign.text} />
              ) : (
                <div className="personal-sign-art">{sign.text}</div>
              )}
              <span className="image-tag">
                {sign.personal
                  ? t('내 단어장', 'My wordbook')
                  : t('연습용 재현 간판', 'Illustrated practice sign')}
              </span>
            </div>
            <h2>{t('이 간판은 무슨 뜻일까요?', 'What does this sign mean?')}</h2>
            <div className="options">
              {q.options.map((id, i) => {
                const option = signs.find((s) => s.id === id)!;
                return (
                  <button
                    key={id}
                    disabled={!!chosen || busy}
                    className={`option ${chosen ? (id === q.correctId ? 'correct' : id === chosen ? 'wrong' : 'muted') : ''}`}
                    onClick={() => void answer(id)}
                  >
                    <span>{String.fromCharCode(65 + i)}</span>
                    <strong>{option.meaning[language] || option.meaning.en}</strong>
                    {chosen && id === q.correctId ? (
                      <Check size={20} />
                    ) : chosen && id === chosen ? (
                      <X size={20} />
                    ) : null}
                  </button>
                );
              })}
            </div>
            {chosen && (
              <div className="quiz-feedback" role="status">
                <h3>
                  {chosen === q.correctId
                    ? t('정답이에요!', 'You got it!')
                    : t('괜찮아요, 내일 다시 만나요.', 'A new word for tomorrow’s review.')}
                </h3>
                <div className="feedback-title">
                  <strong>{sign.text}</strong>
                  <Speak text={sign.text} compact />
                </div>
                <p>{sign.culture[language]}</p>
                <button
                  className="primary wide"
                  onClick={() => {
                    if (index === questions.length - 1) setDone(true);
                    else {
                      setIndex(index + 1);
                      setChosen(null);
                      lock.current = false;
                    }
                  }}
                >
                  {index === questions.length - 1
                    ? t('결과 보기', 'See results')
                    : t('다음 문제', 'Next sign')}
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
          </section>
        )
      )}
    </>
  );
}
