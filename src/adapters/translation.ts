import { Capacitor } from '@capacitor/core';
import { aiTranslationSchema } from '../domain/translation';
export async function translateSign(text: string, consent: boolean) {
  if (!consent) throw new Error('CONSENT_REQUIRED');
  if (!navigator.onLine) throw new Error('OFFLINE');
  const base = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
  if (Capacitor.isNativePlatform() && !base) throw new Error('NOT_CONFIGURED');
  if (base && !/^https:\/\//.test(base) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base))
    throw new Error('CONFIGURATION');
  let response: Response;
  try {
    response = await fetch(`${base}/api/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, consent: true }),
      signal: AbortSignal.timeout(35000),
    });
  } catch {
    throw new Error('NETWORK');
  }
  const body = (await response.json().catch(() => ({ error: 'NOT_CONFIGURED' }))) as {
    text?: string;
    error?: string;
    translation?: unknown;
  };
  if (!response.ok || body.error) throw new Error(body.error ?? 'TRANSLATION_UNAVAILABLE');
  if (body.text !== text.trim()) throw new Error('INVALID_TRANSLATION');
  const result = aiTranslationSchema.safeParse(body.translation);
  if (!result.success) throw new Error('INVALID_TRANSLATION');
  return result.data;
}
