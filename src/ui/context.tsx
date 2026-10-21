import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { State, Lang, Sign } from '../domain/types';
import { services } from '../application/services';
import { newState } from '../application/state';
import { withBadges } from '../domain/learning';
import { effectiveSigns } from '../domain/wordbook';
type Updater = (state: State) => State;
interface Store {
  state: State;
  signs: readonly Sign[];
  update: (fn: Updater) => Promise<void>;
  notify: (ko: string, en: string) => void;
  t: (ko: string, en: string) => string;
  language: Lang;
  now: Date;
  reset: () => Promise<void>;
}
const Context = createContext<Store | null>(null);
export const useApp = () => {
  const c = useContext(Context);
  if (!c) throw new Error('App context missing');
  return c;
};
export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null),
    [loadError, setLoadError] = useState(false),
    [toast, setToast] = useState(''),
    [now, setNow] = useState(new Date());
  const ref = useRef<State | null>(null),
    queue = useRef<Promise<unknown>>(Promise.resolve());
  const load = () =>
    services.progress
      .load()
      .then((s) => {
        const next = s ?? newState();
        ref.current = next;
        setState(next);
        setLoadError(false);
      })
      .catch(() => setLoadError(true));
  useEffect(() => {
    void load();
    const interval = setInterval(() => setNow(new Date()), 60000);
    const refresh = () => setNow(new Date());
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(''), 6000);
    return () => clearTimeout(id);
  }, [toast]);
  const update = (fn: Updater) => {
    const task = queue.current
      .catch(() => {})
      .then(async () => {
        const changed = fn(ref.current!);
        const next = withBadges(changed, effectiveSigns(changed, services.signs.all()));
        await services.progress.save(next);
        ref.current = next;
        setState(next);
      });
    queue.current = task;
    return task.catch(() => {
      setToast(
        ref.current?.settings.language === 'ko'
          ? '저장하지 못했어요. 저장 공간을 확인하고 다시 시도해 주세요.'
          : 'Could not save. Check available storage and try again.',
      );
      throw new Error('SAVE_FAILED');
    });
  };
  const reset = async () => {
    await queue.current.catch(() => {});
    await services.progress.clear();
    const next = newState();
    await services.progress.save(next);
    ref.current = next;
    setState(next);
  };
  if (loadError)
    return (
      <main className="boot">
        <h1>
          저장 기록을 열 수 없어요
          <br />
          Cannot read saved data
        </h1>
        <p>
          기존 데이터를 덮어쓰지 않았습니다.
          <br />
          Your saved data has not been overwritten.
        </p>
        <button onClick={() => void load()}>다시 시도 · Retry</button>
        <button
          className="danger"
          onClick={() => {
            if (confirm('이 기기의 기록을 모두 삭제할까요? Delete all local records?'))
              void reset()
                .then(() => setLoadError(false))
                .catch(() => {});
          }}
        >
          초기화 · Reset
        </button>
      </main>
    );
  if (!state)
    return (
      <main className="boot">
        <span className="logo-mark">간</span>
        <p>간판톡 · SignTalk</p>
      </main>
    );
  const language = state.settings.language;
  return (
    <Context.Provider
      value={{
        state,
        signs: effectiveSigns(state, services.signs.all()),
        update,
        notify: (ko, en) => setToast(language === 'ko' ? ko : en),
        t: (ko, en) => (language === 'ko' ? ko : en),
        language,
        now,
        reset,
      }}
    >
      {children}
      {toast && (
        <div className="toast" role="status">
          {toast}
          <button aria-label="Dismiss" onClick={() => setToast('')}>
            ×
          </button>
        </div>
      )}
    </Context.Provider>
  );
}
