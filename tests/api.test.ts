import { describe, it, expect, vi } from 'vitest';
import { handleRequest, type Env } from '../server/worker';
const jpeg = 'data:image/jpeg;base64,/9j/2Q==';
const req = (path: string, body?: unknown, headers = {}) =>
  new Request('https://signtalk.example' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://localhost', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const env: Env = { ALLOWED_ORIGINS: 'https://localhost' };
describe('API contract and OCR safety', () => {
  it('provides 30 offline-compatible signs and validates filters', async () => {
    expect(
      ((await (await handleRequest(req('/api/signs'), env)).json()) as any).signs,
    ).toHaveLength(30);
    expect((await handleRequest(req('/api/signs?level=abc'), env)).status).toBe(400);
  });
  it('returns CORS only for configured origins', async () => {
    const r = await handleRequest(req('/api/health'), env);
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('https://localhost');
    expect(
      (await handleRequest(req('/api/signs', undefined, { Origin: 'https://evil.example' }), env))
        .status,
    ).toBe(403);
  });
  it('requires consent, refuses non-images and fails closed without configuration', async () => {
    const upstream = vi.fn();
    expect(
      (await handleRequest(req('/api/ocr', { image: jpeg, consent: false }), env, upstream)).status,
    ).toBe(400);
    expect(
      (
        await handleRequest(
          req('/api/ocr', { image: 'data:image/jpeg;base64,SGVsbG8=', consent: true }),
          env,
          upstream,
        )
      ).status,
    ).toBe(400);
    expect(
      (await handleRequest(req('/api/ocr', { image: jpeg, consent: true }), env, upstream)).status,
    ).toBe(503);
    expect(upstream).not.toHaveBeenCalled();
  });
  it('rejects oversized body before upstream', async () => {
    expect(
      (await handleRequest(req('/api/ocr', { image: 'a'.repeat(1850001), consent: true }), env))
        .status,
    ).toBe(413);
  });
  it('never lets device IDs stand in for authentication', async () => {
    const r = await handleRequest(
      req('/api/reviews', undefined, { Authorization: 'Bearer victim-device-id' }),
      { ...env, DB: {} as D1Database },
    );
    expect(r.status).toBe(401);
  });
  it('returns plain not-found for unknown APIs, not the SPA', async () => {
    expect((await handleRequest(req('/api/unknown'), env)).status).toBe(404);
  });
  it('rate limits before the paid upstream call', async () => {
    const upstream = vi.fn(),
      e = {
        ...env,
        OCR_ENABLED: 'true',
        GOOGLE_VISION_API_KEY: 'test-only',
        DB: {} as D1Database,
        RATE_LIMITER: { limit: async () => ({ success: false }) },
      };
    expect(
      (await handleRequest(req('/api/ocr', { image: jpeg, consent: true }), e, upstream)).status,
    ).toBe(429);
    expect(upstream).not.toHaveBeenCalled();
  });
  it('forwards valid OCR and never reflects the provider key', async () => {
    const db = {
      prepare: () => ({ bind: () => ({ first: async () => ({ requests: 1 }) }) }),
    } as unknown as D1Database;
    const e = {
      ...env,
      DB: db,
      OCR_ENABLED: 'true',
      GOOGLE_VISION_API_KEY: 'test-only',
      RATE_LIMITER: { limit: async () => ({ success: true }) },
    };
    const upstream = vi.fn(async () =>
      Response.json({ responses: [{ fullTextAnnotation: { text: '영업 중' } }] }),
    );
    const r = await handleRequest(
      req('/api/ocr', { image: jpeg, consent: true }),
      e,
      upstream as typeof fetch,
    );
    expect(r.status).toBe(200);
    const text = await r.text();
    expect(text).toContain('영업 중');
    expect(text).not.toContain('test-only');
  });
  it('handles no text, provider error and daily quota exhaustion', async () => {
    const db = {
      prepare: () => ({ bind: () => ({ first: async () => ({ requests: 1 }) }) }),
    } as unknown as D1Database;
    const e = {
      ...env,
      DB: db,
      OCR_ENABLED: 'true',
      GOOGLE_VISION_API_KEY: 'test-only',
      RATE_LIMITER: { limit: async () => ({ success: true }) },
    };
    expect(
      (
        await handleRequest(req('/api/ocr', { image: jpeg, consent: true }), e, async () =>
          Response.json({ responses: [{}] }),
        )
      ).status,
    ).toBe(422);
    expect(
      (
        await handleRequest(req('/api/ocr', { image: jpeg, consent: true }), e, async () => {
          throw new Error('network');
        })
      ).status,
    ).toBe(502);
    const full = {
      ...e,
      DB: {
        prepare: () => ({ bind: () => ({ first: async () => null }) }),
      } as unknown as D1Database,
    };
    expect(
      (await handleRequest(req('/api/ocr', { image: jpeg, consent: true }), full)).status,
    ).toBe(429);
  });
});
