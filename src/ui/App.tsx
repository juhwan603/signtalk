import { useEffect, useState } from 'react';
import {
  BookOpen,
  Camera,
  Layers,
  Compass,
  UserRound,
  ArrowRight,
  WifiOff,
  Heart,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { App as NativeApp } from '@capacitor/app';
import { AppProvider, useApp } from './context';
import { Learn } from './Learn';
import { Quiz } from './Quiz';
import { Collection } from './Collection';
import { Profile } from './Profile';
import { Detective } from './Detective';
import { rememberRestoredPhoto } from '../adapters/photos';
import '../style.css';
const routes = ['learn', 'translate', 'quiz', 'collection', 'profile'] as const;
type Route = (typeof routes)[number];
function Onboarding() {
  const { state, t, update } = useApp();
  const [busy, setBusy] = useState(false);
  return (
    <div className="onboard">
      <div className="onboard-art">
        <a className="brand" href="#learn">
          <span className="logo-mark">간</span>
          <span>
            간판톡<small>SignTalk</small>
          </span>
        </a>
        <span className="eyebrow">READ THE SIGNS. DISCOVER KOREA.</span>
        <h1>{t('낯선 간판이,\n반가운 말이 되는 순간.', 'A new sign.\nA little more Korea.')}</h1>
        <div className="welcome-scene">
          <img src="/signs/food-01.svg" alt="식당" />
          <div className="welcome-note">
            <span>식당</span>
            <small>sikdang · restaurant</small>
            <Heart size={22} />
          </div>
          <span className="welcome-star">✦</span>
        </div>
        <p>
          {t('거리에서 만나는 살아 있는 한국어.', 'Real-life Korean, one discovery at a time.')}
        </p>
      </div>
      <div className="onboard-settings">
        <span className="eyebrow">{t('반가워요!', 'WELCOME, EXPLORER')}</span>
        <h2>{t('함께 읽어 볼까요?', 'Let’s find your rhythm.')}</h2>
        <p>
          {t(
            '가입 없이 바로 시작해요. 설정은 나중에 바꿀 수 있어요.',
            'No account, no pressure. You can change these later.',
          )}
        </p>
        <label htmlFor="welcome-language">{t('사용할 언어', 'Your app language')}</label>
        <select
          id="welcome-language"
          value={state.settings.language}
          onChange={(e) => {
            const value = e.target.value as 'en' | 'ko';
            void update((s) => ({ ...s, settings: { ...s.settings, language: value } })).catch(
              () => {},
            );
          }}
        >
          <option value="en">English</option>
          <option value="ko">한국어</option>
        </select>
        <label htmlFor="welcome-level">{t('한국어 학습 수준', 'Your Korean level')}</label>
        <select
          id="welcome-level"
          value={state.settings.level}
          onChange={(e) => {
            const value = Number(e.target.value) as 1 | 2 | 3;
            void update((s) => ({ ...s, settings: { ...s.settings, level: value } })).catch(
              () => {},
            );
          }}
        >
          <option value="1">
            {t('초급 · 쉬운 표현부터', 'Beginner · Start with the essentials')}
          </option>
          <option value="2">
            {t('중급 · 일상을 더 깊게', 'Intermediate · Explore everyday life')}
          </option>
          <option value="3">{t('고급 · 모든 간판 보기', 'Advanced · Explore every sign')}</option>
        </select>
        <button
          disabled={busy}
          className="primary wide"
          onClick={() => {
            setBusy(true);
            void update((s) => ({ ...s, onboarded: true }))
              .catch(() => {})
              .finally(() => setBusy(false));
          }}
        >
          {t('첫 간판 만나기', 'Let’s explore')}
          <ArrowRight size={19} />
        </button>
        <p className="privacy-note">
          {t(
            '기록은 이 기기에 저장됩니다. 카메라 사용은 선택이에요.',
            'Your progress stays on this device. Using the camera is optional.',
          )}
        </p>
      </div>
    </div>
  );
}
function Shell() {
  const { state, t } = useApp();
  const readRoute = (): Route => {
    const raw = location.hash.slice(1).split('/')[0];
    const r = raw === 'detective' ? 'translate' : raw;
    return routes.includes(r as Route) ? (r as Route) : 'learn';
  };
  const [route, setRoute] = useState<Route>(readRoute),
    [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const handler = () => {
      setRoute(readRoute());
      window.scrollTo(0, 0);
    };
    const connected = () => setOnline(navigator.onLine);
    window.addEventListener('hashchange', handler);
    window.addEventListener('online', connected);
    window.addEventListener('offline', connected);
    return () => {
      window.removeEventListener('hashchange', handler);
      window.removeEventListener('online', connected);
      window.removeEventListener('offline', connected);
    };
  }, []);
  useEffect(() => {
    document.documentElement.lang = state.settings.language;
    document.documentElement.classList.toggle('large-text', state.settings.largeText);
    document.documentElement.classList.toggle('reduce-motion', state.settings.reducedMotion);
  }, [state.settings]);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const restore = NativeApp.addListener('appRestoredResult', (event) => {
      if (event.pluginId === 'Camera' && event.success && event.data?.webPath) {
        rememberRestoredPhoto(event.data.webPath);
        location.hash = 'translate';
      }
    });
    const listener = NativeApp.addListener('backButton', () => {
      const dialog = document.querySelector('dialog[open]') as HTMLDialogElement | null;
      if (dialog) dialog.close();
      else if (location.hash && location.hash !== '#learn') location.hash = 'learn';
      else void NativeApp.exitApp();
    });
    return () => {
      void listener.then((l) => l.remove());
      void restore.then((l) => l.remove());
    };
  }, []);
  if (!state.onboarded) return <Onboarding />;
  const icons = [BookOpen, Camera, Compass, Layers, UserRound],
    labels = [
      t('학습', 'Learn'),
      t('간판 번역', 'Translate'),
      t('퀴즈', 'Quiz'),
      t('내 단어장', 'Wordbook'),
      t('나의 기록', 'My journey'),
    ];
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        {t('본문으로 이동', 'Skip to content')}
      </a>
      <header className="app-header">
        <a className="brand" href="#learn">
          <span className="logo-mark">간</span>
          <span>
            간판톡<small>SignTalk</small>
          </span>
        </a>
        <span className="header-note">
          {t('한국을 읽는 즐거움', 'Read the signs. Discover Korea.')}
        </span>
        <span className="avatar" aria-label={t('나의 기록', 'My journey')}>
          <UserRound size={21} />
        </span>
      </header>
      <nav className="app-nav" aria-label={t('주요 메뉴', 'Main navigation')}>
        {routes.map((r, i) => {
          const Icon = icons[i];
          return (
            <a
              key={r}
              href={`#${r}`}
              className={route === r ? 'active' : ''}
              aria-current={route === r ? 'page' : undefined}
            >
              <Icon size={21} />
              <span>{labels[i]}</span>
              {route === r && <span className="nav-indicator" />}
            </a>
          );
        })}
        <div className="nav-note">
          <span>✦</span>
          <p>
            {t(
              '오늘의 작은 발견이\n내일의 자신감으로.',
              'Today’s little discovery.\nTomorrow’s confidence.',
            )}
          </p>
        </div>
      </nav>
      <main id="main-content" className="main-content">
        {!online && (
          <div className="offline-note" role="status">
            <WifiOff size={17} />
            {t(
              '오프라인 학습 중 · 사진 인식은 연결 후 이용해 주세요.',
              'Learning offline · Reconnect for photo recognition and AI translation.',
            )}
          </div>
        )}
        {route === 'learn' ? (
          <Learn />
        ) : route === 'quiz' ? (
          <Quiz />
        ) : route === 'collection' ? (
          <Collection />
        ) : route === 'profile' ? (
          <Profile />
        ) : (
          <Detective />
        )}
      </main>
    </div>
  );
}
export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
