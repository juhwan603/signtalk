import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ImagePlus,
  Crop as CropIcon,
  ScanLine,
  BookmarkPlus,
  ShieldCheck,
  BookOpen,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useApp } from './context';
import { PageTitle, Speak } from './components';
import { normalize } from '../domain/learning';
import { findSaved, saveWord } from '../domain/wordbook';
import {
  blankTranslation,
  contentFromSign,
  type Translation,
  type TranslationOrigin,
} from '../domain/translation';
import { signs as base } from '../data/signs';
import { RemoteOcrReader } from '../adapters/ocr';
import { translateSign } from '../adapters/translation';
import { TranslationFields } from './TranslationFields';
import {
  cropPhoto,
  fromBlob,
  fullCrop,
  nativePhoto,
  consumeRestoredPhoto,
  type Crop,
} from '../adapters/photos';
const ocr = new RemoteOcrReader();
export function Detective() {
  const { state, t, update, notify } = useApp();
  const [photo, setPhoto] = useState<string | null>(null),
    [crop, setCrop] = useState<Crop>(fullCrop),
    [cropping, setCropping] = useState(false),
    [text, setText] = useState(''),
    [consent, setConsent] = useState(false),
    [textConsent, setTextConsent] = useState(false),
    [keepPhoto, setKeepPhoto] = useState(false),
    [confirmed, setConfirmed] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [phase, setPhase] = useState<'ocr' | 'translate' | ''>(''),
    [draft, setDraft] = useState<Translation>(blankTranslation),
    [original, setOriginal] = useState<Translation | undefined>(),
    [origin, setOrigin] = useState<TranslationOrigin>('manual'),
    [reused, setReused] = useState(false);
  const file = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null),
    lock = useRef(false);
  const edited = original && JSON.stringify(draft) !== JSON.stringify(original);
  const errorMessage = (code: string) =>
    ({
      NOT_CONFIGURED: t(
        '인식·번역 서버가 아직 연결되지 않았어요. 아래에서 직접 입력해 저장할 수 있어요.',
        'The service is not connected yet. You can enter a translation below and save it.',
      ),
      OCR_DISABLED: t(
        '사진 인식이 아직 활성화되지 않았어요. 글자를 직접 입력해 주세요.',
        'Photo recognition is not enabled yet. Please enter the Korean text below.',
      ),
      TRANSLATION_DISABLED: t(
        'AI 번역이 아직 활성화되지 않았어요. 번역과 설명을 직접 입력해 저장하세요.',
        'AI translation is not enabled yet. Write your own translation and save it below.',
      ),
      NO_TEXT: t(
        '글자를 찾지 못했어요. 간판 부분을 자르거나 직접 입력해 주세요.',
        'No text found. Crop closer to the sign or type it below.',
      ),
      RATE_LIMIT: t(
        '요청이 많아요. 잠시 후 다시 시도하거나 직접 입력하세요.',
        'Too many requests. Wait a minute or enter your own translation.',
      ),
      DAILY_LIMIT: t(
        '오늘의 자동 처리 한도에 도달했어요. 직접 입력은 계속 사용할 수 있어요.',
        'Today’s service limit was reached. Manual entry is still available.',
      ),
      OFFLINE: t(
        '자동 인식·번역은 인터넷이 필요해요. 내 단어장과 직접 입력은 이용할 수 있어요.',
        'Auto recognition and translation need internet. Your wordbook and manual entry still work.',
      ),
      NETWORK: t(
        '연결에 실패했어요. 다시 시도하거나 직접 입력해 주세요.',
        'The request failed or timed out. Retry or write your own translation.',
      ),
      PHOTO_SIZE: t('12MB 이하의 사진을 선택해 주세요.', 'Choose an image under 12MB.'),
      PHOTO_TYPE: t('JPG, PNG, WebP 사진을 선택해 주세요.', 'Choose a JPG, PNG or WebP image.'),
      TRANSLATION_UNAVAILABLE: t(
        'AI 번역에 실패했어요. 인식한 글자는 남아 있어요. 직접 작성해 저장하거나 다시 시도하세요.',
        'AI translation failed. Your Korean text is still here. Write your own meaning or try again.',
      ),
      INVALID_TRANSLATION: t(
        'AI 응답을 확인하지 못했어요. 직접 작성하거나 다시 시도하세요.',
        'The AI result was incomplete. Write your own meaning or try again.',
      ),
    })[code] ??
    t(
      '처리하지 못했어요. 권한과 연결을 확인하거나 직접 입력해 주세요.',
      'Could not process this. Check permissions and connection, or enter the sign manually.',
    );
  function loadLocal(raw: string) {
    setText(raw);
    setConfirmed(false);
    setError('');
    const saved = findSaved(state, raw);
    const curated = base.find((s) => normalize(s.text) === normalize(raw));
    if (saved?.content?.meaning.en) {
      setDraft(structuredClone(saved.content));
      setOrigin(saved.origin ?? 'manual');
      setOriginal(curated ? contentFromSign(curated) : saved.original);
      setReused(true);
      return true;
    }
    if (curated) {
      const c = contentFromSign(curated);
      setDraft(c);
      setOriginal(c);
      setOrigin('curated');
      setReused(false);
      return true;
    }
    setDraft(saved?.content ?? blankTranslation());
    setOriginal(saved?.original);
    setOrigin(saved?.origin ?? 'manual');
    setReused(false);
    return false;
  }
  const setNewPhoto = (data: string) => {
    setPhoto(data);
    setCrop(fullCrop);
    setCropping(false);
    loadLocal('');
    setConsent(false);
    setTextConsent(false);
    setKeepPhoto(false);
  };
  useEffect(() => {
    const path = consumeRestoredPhoto();
    if (path)
      void fetch(path)
        .then((r) => r.blob())
        .then(fromBlob)
        .then(setNewPhoto)
        .catch(() => setError(errorMessage('PHOTO_FAILED')));
  }, []);
  async function pick(source: 'camera' | 'gallery') {
    if (!Capacitor.isNativePlatform()) {
      (source === 'camera' ? camera : file).current?.click();
      return;
    }
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      setNewPhoto(await nativePhoto(source));
    } catch (e) {
      if (!/cancel/i.test(String(e))) setError(errorMessage((e as Error).message));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function readFile(f: File) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      setNewPhoto(await fromBlob(f));
    } catch (e) {
      setError(errorMessage((e as Error).message));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function generate(raw: string) {
    setPhase('translate');
    const result = await translateSign(raw, true);
    setDraft(result);
    setOriginal(structuredClone(result));
    setOrigin('ai');
    setReused(false);
  }
  async function recognize() {
    if (!photo || !consent || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setPhase('ocr');
    try {
      const raw = await ocr.read(photo, true);
      if (!loadLocal(raw)) await generate(raw);
    } catch (e) {
      setError(errorMessage((e as Error).message));
    } finally {
      lock.current = false;
      setBusy(false);
      setPhase('');
    }
  }
  async function translate() {
    if (!normalize(text) || !(textConsent || (photo && consent)) || lock.current) return;
    // Explicitly requesting a new draft must not silently overwrite unsaved personal edits.
    if (
      edited &&
      !confirm(
        t(
          '지금 편집한 내용을 새 AI 번역으로 바꿀까요?',
          'Replace your current edits with a new AI draft?',
        ),
      )
    )
      return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (!loadLocal(text)) await generate(text);
    } catch (e) {
      setError(errorMessage((e as Error).message));
    } finally {
      lock.current = false;
      setBusy(false);
      setPhase('');
    }
  }
  async function save() {
    if (!confirmed || !normalize(text) || lock.current) return;
    const wasSaved = !!findSaved(state, text);
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await update((s) =>
        saveWord(
          s,
          {
            text,
            content: { ...draft, vocabulary: draft.vocabulary.filter((v) => v.word.trim()) },
            original,
            origin,
            source: photo ? 'photo' : 'manual',
            ...(photo && keepPhoto ? { photo } : {}),
          },
          base,
        ),
      );
      notify(
        wasSaved
          ? '기존 단어를 수정했어요. 중복으로 추가하지 않았어요.'
          : '내 단어장에 저장했어요!',
        wasSaved
          ? 'Updated your saved word without creating a duplicate.'
          : 'Saved to your wordbook!',
      );
      setConfirmed(false);
    } catch {
      setError(
        t(
          '저장하지 못했어요. 단어장 100개 한도나 기기 저장 공간을 확인해 주세요.',
          'Could not save. Check the 100-word limit and available device storage.',
        ),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <PageTitle
        kicker={t('사진 한 장으로 배우는 한국어', 'FROM STREET SIGN TO YOUR OWN WORDS')}
        title={t('간판 번역·저장', 'Translate & save signs')}
        description={t(
          '찍고, 번역하고, 내 말로 고쳐서 기억해요.',
          'Take a photo. Understand the sign. Save it in your own words.',
        )}
        action={
          <a className="soft-button" href="#collection">
            <BookOpen size={18} />
            {t('내 단어장', 'My wordbook')}
          </a>
        }
      />
      <ol className="translation-steps">
        <li>
          <b>1</b>
          {t('촬영 또는 입력', 'Photo or type')}
        </li>
        <li>
          <b>2</b>
          {t('번역·수정', 'Translate & edit')}
        </li>
        <li>
          <b>3</b>
          {t('저장·학습', 'Save & learn')}
        </li>
      </ol>
      <div className="detective-layout">
        <section>
          <div className="photo-stage">
            {photo ? (
              <>
                <img src={photo} alt={t('선택한 간판 사진', 'Selected sign photo')} />
                {cropping && (
                  <div
                    className="crop-box"
                    style={{
                      left: `${crop.x}%`,
                      top: `${crop.y}%`,
                      width: `${crop.width}%`,
                      height: `${crop.height}%`,
                    }}
                  />
                )}
              </>
            ) : (
              <div className="photo-empty">
                <span>
                  <ScanLine size={40} />
                </span>
                <h2>{t('어떤 간판을 발견했나요?', 'What caught your eye?')}</h2>
                <p>
                  {t(
                    '글자가 잘 보이도록 가까이 찍어 주세요.',
                    'Get close, keep it steady, and fill the frame.',
                  )}
                </p>
                <div className="corner tl" />
                <div className="corner tr" />
                <div className="corner bl" />
                <div className="corner br" />
              </div>
            )}
          </div>
          <div className="photo-actions">
            <button className="primary" disabled={busy} onClick={() => void pick('camera')}>
              <Camera size={18} />
              {t('간판 촬영', 'Take a photo')}
            </button>
            <button className="soft-button" disabled={busy} onClick={() => void pick('gallery')}>
              <ImagePlus size={18} />
              {t('사진 선택', 'Choose image')}
            </button>
          </div>
          <input
            hidden
            ref={camera}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            onChange={(e) => {
              if (e.target.files?.[0]) void readFile(e.target.files[0]);
              e.target.value = '';
            }}
          />
          <input
            hidden
            ref={file}
            data-testid="photo-file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              if (e.target.files?.[0]) void readFile(e.target.files[0]);
              e.target.value = '';
            }}
          />
          {photo && (
            <>
              <button className="text-link" disabled={busy} onClick={() => setCropping(!cropping)}>
                <CropIcon size={16} />
                {t('간판 부분 자르기', 'Crop to the sign')}
              </button>
              {cropping && (
                <div className="crop-controls">
                  {(['x', 'y', 'width', 'height'] as const).map((key, i) => (
                    <label key={key}>
                      {t(
                        ['가로 위치', '세로 위치', '가로 크기', '세로 크기'][i],
                        ['Horizontal position', 'Vertical position', 'Width', 'Height'][i],
                      )}
                      <input
                        type="range"
                        min={key === 'x' || key === 'y' ? 0 : 15}
                        max={
                          key === 'x'
                            ? 100 - crop.width
                            : key === 'y'
                              ? 100 - crop.height
                              : key === 'width'
                                ? 100 - crop.x
                                : 100 - crop.y
                        }
                        value={crop[key]}
                        onChange={(e) => setCrop({ ...crop, [key]: Number(e.target.value) })}
                      />
                    </label>
                  ))}
                  <button
                    className="soft-button"
                    disabled={busy}
                    onClick={() => {
                      setBusy(true);
                      void cropPhoto(photo, crop)
                        .then((data) => {
                          setPhoto(data);
                          setCrop(fullCrop);
                          setCropping(false);
                          loadLocal('');
                          setConfirmed(false);
                          setConsent(false);
                        })
                        .catch(() => setError(errorMessage('PHOTO_FAILED')))
                        .finally(() => setBusy(false));
                    }}
                  >
                    {t('이 영역 사용', 'Use this crop')}
                  </button>
                </div>
              )}
              <label className="check-line">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                <span>
                  {t(
                    '사진은 Google Cloud Vision으로, 인식한 글자는 Google Gemini로 보내 인식·번역하는 데 동의해요. 앱 서버는 사진과 번역 내용을 저장하지 않아요.',
                    'I agree to send this image to Google Cloud Vision and its recognized text to Google Gemini for translation. The app server does not store the photo or translation.',
                  )}
                </span>
              </label>
              <button
                className="primary wide"
                disabled={!consent || busy || cropping}
                onClick={() => void recognize()}
              >
                <ScanLine size={18} />
                {phase === 'ocr'
                  ? t('글자 인식 중…', 'Reading the text…')
                  : phase === 'translate'
                    ? t('AI 번역 중…', 'Translating…')
                    : t('사진 인식·자동 번역', 'Read & translate photo')}
              </button>
            </>
          )}
          <p className="photo-privacy">
            <ShieldCheck size={16} />
            {t(
              '위치정보를 사용하지 않아요. 공유 전 얼굴이나 개인정보가 보이지 않도록 잘라 주세요.',
              'No location tracking. Crop out faces and personal details before uploading.',
            )}
          </p>
        </section>
        <section className="detective-results" aria-busy={busy}>
          <span className="eyebrow">{t('내가 이해하는 표현으로', 'MAKE IT YOURS')}</span>
          <label htmlFor="recognized-text">
            <h2>{t('간판의 한국어', 'Korean sign text')}</h2>
          </label>
          <p className="muted">
            {t(
              '인식한 글자를 고치거나 직접 입력하세요. 문구를 바꾸면 번역을 다시 확인해 주세요.',
              'Correct the recognized text or type a sign. Check the translation again after changing the Korean.',
            )}
          </p>
          <textarea
            id="recognized-text"
            maxLength={500}
            rows={3}
            value={text}
            disabled={busy}
            placeholder={t('예: 자전거 수리', 'Try: 자전거 수리')}
            onChange={(e) => loadLocal(e.target.value)}
          />
          {error && (
            <div className="error-note" role="alert">
              {error}
            </div>
          )}
          {text.trim() && (
            <>
              <div className="result-meta">
                <span className={`source-chip ${edited ? 'personal-source' : ''}`}>
                  {edited
                    ? t('내가 수정한 내용', 'My edits')
                    : origin === 'ai'
                      ? t('AI 자동 번역', 'AI translation')
                      : origin === 'curated'
                        ? t('기본 설명', 'Original guide')
                        : t('직접 입력', 'Written by me')}
                </span>
                <Speak text={text} compact />
              </div>
              {reused && (
                <p className="saved-note" role="status">
                  {t(
                    '내 단어장에 있는 번역을 먼저 불러왔어요.',
                    'Your saved translation takes priority. Loaded from your wordbook.',
                  )}
                </p>
              )}
              {origin === 'ai' && (
                <p className="dictionary-note">
                  {t(
                    'AI가 작성한 초안이에요. 뜻과 문화 설명을 확인하고 내 말로 고칠 수 있어요.',
                    'This is an AI draft. Check its meaning and cultural notes, then edit them in your own words.',
                  )}
                </p>
              )}
              {!reused && origin !== 'curated' && (
                <>
                  {!(photo && consent) && (
                    <label className="check-line">
                      <input
                        type="checkbox"
                        checked={textConsent}
                        onChange={(e) => setTextConsent(e.target.checked)}
                        disabled={busy}
                      />
                      <span>
                        {t(
                          '이 한국어 문구를 Google Gemini에 보내 번역하는 데 동의해요.',
                          'I agree to send this Korean text to Google Gemini for translation.',
                        )}
                      </span>
                    </label>
                  )}
                  <button
                    className="soft-button wide"
                    disabled={busy || !(textConsent || (photo && consent)) || !normalize(text)}
                    onClick={() => void translate()}
                  >
                    {phase === 'translate'
                      ? t('AI 번역 중…', 'Translating…')
                      : t('AI로 번역하기', 'Translate with AI')}
                  </button>
                </>
              )}
              <TranslationFields value={draft} onChange={setDraft} disabled={busy} />
              {!draft.meaning.en.trim() && (
                <p className="unmatched">
                  {t(
                    '지금은 원문만 저장할 수 있어요. 영어 뜻을 추가하면 학습·퀴즈·복습에 포함됩니다.',
                    'You can save the original text now. Add an English meaning to include it in cards, quizzes and reviews.',
                  )}
                </p>
              )}
              <label className="check-line">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  disabled={busy}
                />
                <span>
                  {t(
                    '간판 글자와 저장할 내용을 확인했어요.',
                    'I have checked the text and the content to save.',
                  )}
                </span>
              </label>
              {photo && (
                <label className="check-line">
                  <input
                    type="checkbox"
                    checked={keepPhoto}
                    onChange={(e) => setKeepPhoto(e.target.checked)}
                    disabled={busy}
                  />
                  <span>
                    {t(
                      '이 사진도 내 기기에 저장하기 (선택)',
                      'Also keep this photo on my device (optional)',
                    )}
                  </span>
                </label>
              )}
              <button
                className="primary wide"
                disabled={!confirmed || busy || !normalize(text)}
                onClick={() => void save()}
              >
                <BookmarkPlus size={18} />
                {t('내 단어장에 저장', 'Save to wordbook')}
              </button>
            </>
          )}
        </section>
      </div>
    </>
  );
}
