import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ImagePlus,
  Crop as CropIcon,
  ScanLine,
  ArrowRight,
  Check,
  BookmarkPlus,
  ShieldCheck,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useApp } from './context';
import { PageTitle, SignDetail, Speak } from './components';
import { matchSigns, normalize } from '../domain/learning';
import { RemoteOcrReader } from '../adapters/ocr';
import {
  cropPhoto,
  fromBlob,
  fullCrop,
  nativePhoto,
  consumeRestoredPhoto,
  type Crop,
} from '../adapters/photos';
import type { Sign } from '../domain/types';
const ocr = new RemoteOcrReader();
export function Detective() {
  const { state, signs, t, language, update, notify } = useApp();
  const [photo, setPhoto] = useState<string | null>(null),
    [crop, setCrop] = useState<Crop>(fullCrop),
    [cropping, setCropping] = useState(false),
    [text, setText] = useState(''),
    [consent, setConsent] = useState(false),
    [keepPhoto, setKeepPhoto] = useState(false),
    [confirmed, setConfirmed] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [detail, setDetail] = useState<Sign | null>(null);
  const file = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null),
    lock = useRef(false);
  const matches = matchSigns(text, signs);
  const errorMessage = (code: string) =>
    ({
      NOT_CONFIGURED: t(
        '사진 인식 서버가 아직 연결되지 않았어요. 문구를 직접 입력해서 계속할 수 있어요.',
        'The recognition service is not connected yet. You can still enter the sign manually.',
      ),
      OCR_DISABLED: t(
        '사진 인식 서비스가 준비 중이에요. 직접 입력을 이용해 주세요.',
        'Photo recognition is not enabled yet. Please enter the sign manually.',
      ),
      NO_TEXT: t(
        '글자를 찾지 못했어요. 간판 부분을 자르거나 직접 입력해 주세요.',
        'No text found. Crop closer to the sign or enter the text yourself.',
      ),
      RATE_LIMIT: t(
        '잠시 후 다시 시도해 주세요. 한 번에 너무 많은 요청을 보냈어요.',
        'Too many requests. Please wait a minute and try again.',
      ),
      DAILY_LIMIT: t(
        '오늘 사진 인식 한도에 도달했어요. 직접 입력은 계속 사용할 수 있어요.',
        'Today’s recognition limit was reached. Manual entry is still available.',
      ),
      OFFLINE: t(
        '사진 인식은 인터넷 연결이 필요해요.',
        'Photo recognition needs an internet connection.',
      ),
      NETWORK: t(
        '연결이 불안정하거나 응답 시간이 길어졌어요. 다시 시도해 주세요.',
        'The connection failed or timed out. Please try again.',
      ),
      PHOTO_SIZE: t(
        '사진이 너무 커요. 12MB 이하의 더 작은 사진을 선택해 주세요.',
        'Choose a smaller image under 12MB.',
      ),
      PHOTO_TYPE: t(
        'JPG, PNG, WebP 사진을 선택해 주세요.',
        'Please select a JPG, PNG, or WebP image.',
      ),
    })[code] ??
    t(
      '처리하지 못했어요. 권한과 연결을 확인하거나 직접 입력해 주세요.',
      'Could not process that photo. Check permissions and connection, or enter the sign manually.',
    );
  const setNewPhoto = (data: string) => {
    setPhoto(data);
    setCrop(fullCrop);
    setText('');
    setConfirmed(false);
    setConsent(false);
    setKeepPhoto(false);
    setError('');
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
      setBusy(false);
      lock.current = false;
    }
  }
  async function readFile(f: File) {
    setBusy(true);
    try {
      setNewPhoto(await fromBlob(f));
    } catch (e) {
      setError(errorMessage((e as Error).message));
    } finally {
      setBusy(false);
    }
  }
  async function recognize() {
    if (!photo || !consent || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      setText(await ocr.read(photo, true));
      setConfirmed(false);
    } catch (e) {
      setError(errorMessage((e as Error).message));
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  async function save() {
    if (!confirmed || !text.trim() || lock.current) return;
    if (state.collection.some((c) => normalize(c.text) === normalize(text))) {
      notify('이미 도감에 있는 간판이에요.', 'This sign is already in your collection.');
      return;
    }
    if (state.collection.length >= 100) {
      notify(
        '도감은 100개까지 저장할 수 있어요. 백업 후 정리해 주세요.',
        'Your collection holds up to 100 signs. Back up and remove an entry first.',
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      await update((s) => ({
        ...s,
        collection: [
          {
            id: crypto.randomUUID(),
            text: text.trim(),
            signIds: matches.map((m) => m.id),
            createdAt: new Date().toISOString(),
            source: photo ? 'photo' : 'manual',
            ...(photo && keepPhoto ? { photo } : {}),
          },
          ...s.collection,
        ],
      }));
      notify('도감에 저장했어요!', 'Added to your discoveries!');
      setConfirmed(false);
    } catch {
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return (
    <>
      <PageTitle
        kicker={t('거리에서 만난 한글의 비밀', 'CURIOUS ABOUT A SIGN?')}
        title={t('나만의 간판 탐정', 'Meet your sign detective')}
        description={t(
          '사진 속 글자를 확인하고, 뜻을 알아보고, 발견을 모아 보세요.',
          'Snap it. Read it. Keep the discovery.',
        )}
      />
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
              {t('사진 촬영', 'Take a photo')}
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
                          setText('');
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
                    '글자 인식을 위해 선택한 사진을 서버와 Google Cloud Vision에 보내는 데 동의해요. 서버는 사진을 별도로 저장하지 않아요.',
                    'I agree to send this image to the server and Google Cloud Vision for recognition. This app’s server does not store the photo.',
                  )}
                </span>
              </label>
              <button
                className="primary wide"
                disabled={!consent || busy || cropping}
                onClick={() => void recognize()}
              >
                <ScanLine size={18} />
                {busy ? t('처리 중…', 'Working…') : t('사진 속 글자 읽기', 'Read this sign')}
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
        <section className="detective-results">
          <span className="eyebrow">{t('발견한 글자', 'THE WORDS YOU FOUND')}</span>
          <label htmlFor="recognized-text">
            <h2>{t('읽고, 확인해 주세요.', 'Read it. Make it yours.')}</h2>
          </label>
          <p className="muted">
            {t(
              '인식한 글자를 고치거나 간판 문구를 직접 입력하세요.',
              'Correct the recognized words, or type a sign yourself.',
            )}
          </p>
          <textarea
            id="recognized-text"
            maxLength={500}
            rows={3}
            value={text}
            placeholder={t('예: 무한리필 삼겹살', 'Try: 무한리필 삼겹살')}
            onChange={(e) => {
              setText(e.target.value);
              setConfirmed(false);
            }}
          />
          {error && (
            <div className="error-note" role="alert">
              {error}
            </div>
          )}
          {text.trim() && (
            <>
              <div className="result-meta">
                <span>{t('등록된 간판 해설', 'Curated dictionary matches')}</span>
                <Speak text={text} compact />
              </div>
              {matches.length ? (
                matches.map((s) => (
                  <button className="match-row" key={s.id} onClick={() => setDetail(s)}>
                    <div>
                      <strong>{s.text}</strong>
                      <p>{s.meaning[language]}</p>
                    </div>
                    <ArrowRight size={18} />
                  </button>
                ))
              ) : (
                <p className="unmatched">
                  {t(
                    '아직 등록되지 않은 표현이에요. 추측해서 번역하지 않고 원문만 도감에 저장할 수 있어요.',
                    'This expression is not in our dictionary yet. You can save the original text without an unverified translation.',
                  )}
                </p>
              )}
              <p className="dictionary-note">
                {t(
                  '해설은 등록된 단어와 일치하는 부분만 제공하며, 전체 문장 번역이 아니에요.',
                  'Explanations cover matching dictionary entries, not a translation of the whole sentence.',
                )}
              </p>
              <label className="check-line">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                <span>
                  {t('간판의 글자를 직접 확인했어요.', 'I have checked the text on the sign.')}
                </span>
              </label>
              {photo && (
                <label className="check-line">
                  <input
                    type="checkbox"
                    checked={keepPhoto}
                    onChange={(e) => setKeepPhoto(e.target.checked)}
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
                disabled={!confirmed || busy || !text.trim()}
                onClick={() => void save()}
              >
                <BookmarkPlus size={18} />
                {t('내 도감에 저장', 'Save discovery')}
              </button>
            </>
          )}
        </section>
      </div>
      {detail && <SignDetail sign={detail} close={() => setDetail(null)} />}
    </>
  );
}
