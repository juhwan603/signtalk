import { version } from '../../package.json';
import { useRef, useState } from 'react';
import { Award, Download, Upload, Trash2, Globe, Settings, Check } from 'lucide-react';
import { useApp } from './context';
import { PageTitle } from './components';
import { missionProgress } from '../domain/learning';
import { stateSchema } from '../domain/schema';
import { exportBackup } from '../adapters/backup';
export function Profile() {
  const { state, signs, t, language, update, reset, now, notify } = useApp();
  const file = useRef<HTMLInputElement>(null),
    [busy, setBusy] = useState(false);
  const missions = missionProgress(state, signs, now);
  const total = state.quizzes.reduce((n, q) => n + q.total, 0),
    correct = state.quizzes.reduce((n, q) => n + q.correct, 0);
  async function restore(f: File) {
    if (f.size > 20000000) {
      notify('백업 파일은 20MB 이하여야 해요.', 'Backup files must be under 20MB.');
      return;
    }
    try {
      const imported = stateSchema.parse(JSON.parse(await f.text()));
      if (
        !confirm(
          t(
            '현재 기록을 이 백업으로 교체할까요?',
            'Replace current learning records with this backup?',
          ),
        )
      )
        return;
      await update(() => imported);
      notify('기록을 복원했어요.', 'Your records have been restored.');
    } catch {
      notify(
        '백업을 읽지 못했어요. 올바른 간판톡 백업인지 확인하세요.',
        'Could not restore. Choose a valid SignTalk backup.',
      );
    }
  }
  return (
    <>
      <PageTitle
        kicker={t('작은 성취를 차곡차곡', 'LITTLE STEPS, REAL PROGRESS')}
        title={t('나의 학습 여정', 'Your learning journey')}
        description={t(
          '기록을 돌아보고 다음 발견을 준비해요.',
          'Look at how far you’ve come. There’s more to discover.',
        )}
      />
      <div className="stat-grid">
        <div>
          <span>{t('학습한 간판', 'Signs learned')}</span>
          <strong>
            {Object.keys(state.progress).length}
            <small> / {signs.length}</small>
          </strong>
        </div>
        <div>
          <span>{t('퀴즈 정답률', 'Quiz accuracy')}</span>
          <strong>
            {total ? Math.round((correct / total) * 100) : 0}
            <small>%</small>
          </strong>
        </div>
        <div>
          <span>{t('획득한 배지', 'Badges earned')}</span>
          <strong>
            {state.badges.length}
            <Award size={22} />
          </strong>
        </div>
      </div>
      <section className="panel">
        <div className="section-heading">
          <h2>{t('거리 탐험 미션', 'Neighborhood missions')}</h2>
          <span className="chip">{t('위치정보 없이', 'No location tracking')}</span>
        </div>
        <div className="mission-list">
          {missions.map((m) => {
            const achieved = state.badges.includes(m.id);
            return (
              <div className={`mission ${achieved ? 'achieved' : ''}`} key={m.id}>
                <span className="mission-icon">{m.icon}</span>
                <div>
                  <h3>
                    {m.title[language]}
                    {achieved && <Check size={15} />}
                  </h3>
                  <p>{m.description[language]}</p>
                  <div className="progress-track">
                    <span style={{ width: `${Math.min((m.current / m.target) * 100, 100)}%` }} />
                  </div>
                </div>
                <strong>
                  {Math.min(m.current, m.target)}/{m.target}
                </strong>
              </div>
            );
          })}
        </div>
      </section>
      <section className="panel settings">
        <h2>
          <Settings size={21} />
          {t('나에게 맞게 설정', 'Make it yours')}
        </h2>
        <label>
          <span>
            <Globe size={19} />
            {t('표시 언어', 'App language')}
          </span>
          <select
            value={language}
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
        </label>
        <label>
          <span>{t('큰 글씨', 'Larger text')}</span>
          <input
            type="checkbox"
            checked={state.settings.largeText}
            onChange={(e) => {
              const value = e.target.checked;
              void update((s) => ({ ...s, settings: { ...s.settings, largeText: value } })).catch(
                () => {},
              );
            }}
          />
        </label>
        <label>
          <span>{t('움직임 줄이기', 'Reduce motion')}</span>
          <input
            type="checkbox"
            checked={state.settings.reducedMotion}
            onChange={(e) => {
              const value = e.target.checked;
              void update((s) => ({
                ...s,
                settings: { ...s.settings, reducedMotion: value },
              })).catch(() => {});
            }}
          />
        </label>
      </section>
      <section className="panel">
        <h2>{t('내 기록 관리', 'Your data, your choice')}</h2>
        <p className="muted">
          {t(
            '학습 기록과 선택 저장한 사진은 이 기기에 보관해요. 앱을 지우기 전에 백업하세요. 백업에는 사진도 포함될 수 있어요.',
            'Your learning and optional photos stay on this device. Back up before uninstalling. Backups may include your saved photos.',
          )}
        </p>
        <div className="data-actions">
          <button
            className="soft-button"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void exportBackup(state)
                .catch(() => notify('백업을 내보내지 못했어요.', 'Could not export your backup.'))
                .finally(() => setBusy(false));
            }}
          >
            <Download size={17} />
            {t('백업 내보내기', 'Export backup')}
          </button>
          <button className="soft-button" onClick={() => file.current?.click()}>
            <Upload size={17} />
            {t('백업 가져오기', 'Import backup')}
          </button>
          <input
            hidden
            ref={file}
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              if (e.target.files?.[0]) void restore(e.target.files[0]);
              e.target.value = '';
            }}
          />
        </div>
        <button
          className="danger"
          disabled={busy}
          onClick={() => {
            if (
              confirm(
                t(
                  '학습, 단어장 사진, 퀴즈, 설정을 모두 삭제할까요? 되돌릴 수 없어요.',
                  'Delete all local learning, photos, quizzes and settings? This cannot be undone.',
                ),
              )
            ) {
              setBusy(true);
              void reset()
                .catch(() => notify('삭제에 실패했어요.', 'Could not delete records.'))
                .finally(() => setBusy(false));
            }
          }}
        >
          <Trash2 size={17} />
          {t('이 기기의 모든 기록 삭제', 'Delete all local data')}
        </button>
      </section>
      <p className="version-note">
        SignTalk · {version} ·{' '}
        {t('연습 간판 30개 · 오프라인 학습', '30 illustrated signs · Offline learning')}
      </p>
    </>
  );
}
