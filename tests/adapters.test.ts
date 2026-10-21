import { afterEach, it, expect, vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { RemoteOcrReader } from '../src/adapters/ocr';
import { translateSign } from '../src/adapters/translation';
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it('an APK without a public server URL explains setup before sending anything', async () => {
  vi.stubGlobal('navigator', { onLine: true });
  vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  await expect(new RemoteOcrReader().read('data:image/jpeg;base64,/9j/2Q==', true)).rejects.toThrow(
    'NOT_CONFIGURED',
  );
  await expect(translateSign('수선집', true)).rejects.toThrow('NOT_CONFIGURED');
  expect(fetcher).not.toHaveBeenCalled();
});
it('a Vite SPA fallback is reported as missing service, not an invalid sign or AI answer', async () => {
  vi.stubGlobal('navigator', { onLine: true });
  vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);
  vi.stubGlobal('fetch', async () => new Response('<html>app</html>', { status: 200 }));
  await expect(new RemoteOcrReader().read('data:image/jpeg;base64,/9j/2Q==', true)).rejects.toThrow(
    'NOT_CONFIGURED',
  );
  await expect(translateSign('수선집', true)).rejects.toThrow('NOT_CONFIGURED');
});
