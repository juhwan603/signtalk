import { useEffect, useRef, type ReactNode } from 'react';
import { Volume2, X, ArrowUpRight } from 'lucide-react';
import type { Sign, Category } from '../domain/types';
import { useApp } from './context';
import { services } from '../application/services';
export const categoryNames: Record<Category, { ko: string; en: string }> = {
  food: { ko: '음식점', en: 'Food' },
  cafe: { ko: '카페', en: 'Cafés' },
  shopping: { ko: '쇼핑', en: 'Shopping' },
  transport: { ko: '교통', en: 'Transport' },
  daily: { ko: '생활', en: 'Everyday' },
};
export function Speak({ text, compact = false }: { text: string; compact?: boolean }) {
  const { t, notify } = useApp();
  return (
    <button
      className={compact ? 'icon-button' : 'soft-button'}
      aria-label={t(`${text} 발음 듣기`, `Listen to ${text}`)}
      onClick={() =>
        void services.speech
          .speak(text)
          .catch(() =>
            notify(
              '한국어 음성을 재생할 수 없어요. 기기의 한국어 TTS 음성을 설치해 주세요.',
              'Korean speech is unavailable. Install a Korean text-to-speech voice on your device.',
            ),
          )
      }
    >
      <Volume2 size={18} />
      {!compact && t('발음 듣기', 'Listen')}
    </button>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useApp();
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      onCancel={close}
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      aria-label={title}
    >
      <div className="modal-inner">
        <div className="modal-heading">
          <h2>{title}</h2>
          <button className="icon-button" aria-label={t('닫기', 'Close')} onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function SignDetail({ sign, close }: { sign: Sign; close: () => void }) {
  const { t, language } = useApp();
  return (
    <Modal title={t('간판 해설', 'Behind the sign')} close={close}>
      <img className="detail-image" src={sign.image} alt={sign.text} />
      <div className="detail-title">
        <div>
          <span className="eyebrow">{categoryNames[sign.category][language]}</span>
          <h2>{sign.text}</h2>
          <p className="roman">{sign.romanization}</p>
        </div>
        <Speak text={sign.text} compact />
      </div>
      <h3 className="translation">{sign.meaning[language]}</h3>
      <div className="word-list">
        {sign.vocabulary.map((v) => (
          <div key={v.word}>
            <strong>{v.word}</strong>
            <span>{v.meaning[language]}</span>
          </div>
        ))}
      </div>
      <details className="culture" open>
        <summary>{t('한국에서는 이렇게 사용해요', 'A little cultural context')}</summary>
        <p>{sign.culture[language]}</p>
      </details>
      <div className="phrase">
        <span className="eyebrow">{t('이럴 때, 한국어 한마디', 'TRY SAYING THIS')}</span>
        <div>
          <h3>{sign.phrase.ko}</h3>
          <Speak text={sign.phrase.ko} compact />
        </div>
        <p>{sign.phrase.en}</p>
      </div>
    </Modal>
  );
}
export function Empty({
  symbol = '✦',
  title,
  body,
  action,
}: {
  symbol?: string;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span>{symbol}</span>
      <h2>{title}</h2>
      <p>{body}</p>
      {action}
    </div>
  );
}
export function PageTitle({
  kicker,
  title,
  description,
  action,
}: {
  kicker: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-title">
      <div>
        <span className="eyebrow">{kicker}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
export function TextLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button className="text-link" onClick={onClick}>
      {children}
      <ArrowUpRight size={16} />
    </button>
  );
}
