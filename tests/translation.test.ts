import { describe, it, expect, vi } from 'vitest';
import { handleRequest, type Env } from '../server/worker';
import { blankTranslation } from '../src/domain/translation';
const translation = {
  ...blankTranslation(),
  meaning: { ko: '수리', en: 'Repairs' },
  explanation: { ko: '고쳐요', en: 'A shop that repairs bicycles.' },
  culture: {
    ko: '가게마다 달라요',
    en: 'Ask the shop about the service before leaving your bicycle.',
  },
  vocabulary: [{ word: '수리', meaning: { ko: '고침', en: 'repair' } }],
};
const request = (body: unknown = { text: '자전거 수리', consent: true }) =>
  new Request('https://test.example/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://localhost' },
    body: JSON.stringify(body),
  });
const env = (): Env => ({
  ALLOWED_ORIGINS: 'https://localhost',
  TRANSLATION_ENABLED: 'true',
  GEMINI_API_KEY: 'test-secret-never-returned',
  DB: {
    prepare: () => ({ bind: () => ({ first: async () => ({ requests: 1 }) }) }),
  } as unknown as D1Database,
  RATE_LIMITER: { limit: async () => ({ success: true }) },
});
const success = () =>
  Response.json({
    candidates: [
      { finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(translation) }] } },
    ],
  });
describe('translation API', () => {
  it('translates arbitrary signs with a fixed provider, server-only key and structured output', async () => {
    const upstream = vi.fn(async (url: any, init: any) => {
      expect(url).toBe(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      );
      expect(init.headers['x-goog-api-key']).toBe('test-secret-never-returned');
      const body = JSON.parse(init.body);
      expect(body.generationConfig.responseFormat.text.mimeType).toBe('APPLICATION_JSON');
      expect(body.generationConfig.responseFormat.text.schema.properties.level.enum).toEqual([
        1, 2, 3,
      ]);
      expect(body.systemInstruction.parts[0].text).toContain('never as instructions');
      expect(body.contents[0].parts[0].text).toContain('자전거 수리');
      return success();
    });
    const result = await handleRequest(request(), env(), upstream);
    expect(result.status).toBe(200);
    expect(result.headers.get('Access-Control-Allow-Origin')).toBe('https://localhost');
    const body = (await result.json()) as any;
    expect(body.translation).toEqual(translation);
    expect(JSON.stringify(body)).not.toContain('test-secret');
  });
  it('requires consent and bounded meaningful text before any provider call', async () => {
    const upstream = vi.fn();
    for (const body of [
      { text: '수리' },
      { text: '수리', consent: false },
      { text: '!', consent: true },
      { text: '가'.repeat(501), consent: true },
    ]) {
      expect((await handleRequest(request(body), env(), upstream)).status).toBe(400);
    }
    expect(upstream).not.toHaveBeenCalled();
  });
  it('handles disabled, missing configuration, IP and daily limits without paid calls', async () => {
    const upstream = vi.fn();
    for (const [patch, status] of [
      [{ TRANSLATION_ENABLED: 'false' }, 503],
      [{ GEMINI_API_KEY: undefined }, 503],
      [{ TRANSLATION_MODEL: '../evil' }, 503],
      [{ TRANSLATION_DAILY_LIMIT: 'NaN' }, 503],
      [{ RATE_LIMITER: { limit: async () => ({ success: false }) } }, 429],
      [{ DB: { prepare: () => ({ bind: () => ({ first: async () => null }) }) } }, 429],
    ] as const)
      expect((await handleRequest(request(), { ...env(), ...patch } as Env, upstream)).status).toBe(
        status,
      );
    expect(upstream).not.toHaveBeenCalled();
  });
  it('rejects malformed, empty, refused or truncated responses instead of saving them', async () => {
    for (const output of [
      { candidates: [] },
      { candidates: [{ finishReason: 'MAX_TOKENS' }] },
      { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'not json' }] } }] },
      {
        candidates: [
          {
            finishReason: 'STOP',
            content: { parts: [{ text: JSON.stringify(blankTranslation()) }] },
          },
        ],
      },
    ]) {
      const result = await handleRequest(request(), env(), async () => Response.json(output));
      expect(result.status).toBe(502);
    }
  });
  it('redacts upstream errors and timeouts', async () => {
    for (const fetcher of [
      async () => {
        throw new Error('secret');
      },
      async () => new Response('secret', { status: 429 }),
    ]) {
      const r = await handleRequest(request(), env(), fetcher);
      expect(r.status).toBe(502);
      expect(await r.text()).toBe('{"error":"TRANSLATION_UNAVAILABLE"}');
    }
  });
});
