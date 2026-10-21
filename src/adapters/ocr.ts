import { Capacitor } from '@capacitor/core';
import type { OcrReader } from '../domain/ports';
export class RemoteOcrReader implements OcrReader {
  async read(image: string, consent: boolean) {
    if (!navigator.onLine) throw new Error('OFFLINE');
    if (!consent) throw new Error('CONSENT_REQUIRED');
    const base = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
    if (Capacitor.isNativePlatform() && !base) throw new Error('NOT_CONFIGURED');
    if (
      base &&
      !/^https:\/\//.test(base) &&
      !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)
    )
      throw new Error('CONFIGURATION');
    let response: Response;
    try {
      response = await fetch(`${base}/api/ocr`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image, consent: true }),
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      throw new Error('NETWORK');
    }
    const body = (await response.json().catch(() => ({ error: 'NOT_CONFIGURED' }))) as {
      text?: string;
      error?: string;
    };
    if (!response.ok || body.error) throw new Error(body.error ?? 'OCR_FAILED');
    if (typeof body.text !== 'string' || !body.text.trim()) throw new Error('NO_TEXT');
    return body.text.trim().slice(0, 500);
  }
}
