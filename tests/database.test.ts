import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { handleRequest, type Env } from '../server/worker';
// Real SQLite executes the D1 SQL; only the asynchronous D1 transport is adapted.
function database() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync('server/migrations/0001_initial.sql', 'utf8'));
  db.exec(readFileSync('server/migrations/0002_catalog.sql', 'utf8'));
  db.exec(readFileSync('server/migrations/0003_translation_usage.sql', 'utf8'));
  const wrap = (sql: string, values: any[] = []): any => ({
    bind: (...v: any[]) => wrap(sql, v),
    first: async () => db.prepare(sql).get(...values) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...values) }),
    run: async () => db.prepare(sql).run(...values),
  });
  return {
    DB: {
      prepare: (sql: string) => wrap(sql),
      batch: async (statements: any[]) => {
        db.exec('BEGIN');
        try {
          const result = [];
          for (const s of statements) result.push(await s.run());
          db.exec('COMMIT');
          return result;
        } catch (e) {
          db.exec('ROLLBACK');
          throw e;
        }
      },
    } as unknown as D1Database,
    close: () => db.close(),
  };
}
async function call(env: Env, path: string, method = 'GET', body?: unknown, token?: string) {
  const response = await handleRequest(
    new Request('https://test.example' + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }),
    env,
  );
  return { status: response.status, data: (await response.json()) as any };
}
describe('database-backed API integration', () => {
  it('isolates sessions, persists progress, awards missions, deduplicates and deletes', async () => {
    const db = database(),
      env: Env = { DB: db.DB, RATE_LIMITER: { limit: async () => ({ success: true }) } };
    try {
      const a = (await call(env, '/api/session', 'POST')).data.token,
        b = (await call(env, '/api/session', 'POST')).data.token;
      expect(
        (await call(env, '/api/progress', 'POST', { signId: 'food-01', correct: false }, a)).status,
      ).toBe(200);
      expect((await call(env, '/api/reviews', 'GET', undefined, a)).data.scheduled).toHaveLength(1);
      expect((await call(env, '/api/reviews', 'GET', undefined, b)).data.scheduled).toHaveLength(0);
      for (const signId of ['food-01', 'food-02', 'food-05'])
        expect(
          (await call(env, '/api/progress', 'POST', { signId, correct: true }, a)).status,
        ).toBe(200);
      expect(
        (await call(env, '/api/missions', 'GET', undefined, a)).data.missions.find(
          (m: any) => m.id === 'food-reader',
        ).current,
      ).toBe(3);
      expect(
        (await call(env, '/api/missions/progress', 'POST', { text: '영업 중', source: 'photo' }, a))
          .status,
      ).toBe(201);
      expect(
        (await call(env, '/api/missions/progress', 'POST', { text: '영업중', source: 'photo' }, a))
          .status,
      ).toBe(409);
      expect(
        (await call(env, '/api/missions', 'GET', undefined, a)).data.missions.find(
          (m: any) => m.id === 'open-finder',
        ).current,
      ).toBe(1);
      expect((await call(env, '/api/session', 'DELETE', undefined, a)).status).toBe(200);
      expect((await call(env, '/api/reviews', 'GET', undefined, a)).status).toBe(401);
      expect((await call(env, '/api/reviews', 'GET', undefined, b)).status).toBe(200);
    } finally {
      db.close();
    }
  });
  it('enforces a daily paid OCR budget with the actual SQL', async () => {
    const db = database(),
      env: Env = {
        DB: db.DB,
        RATE_LIMITER: { limit: async () => ({ success: true }) },
        OCR_ENABLED: 'true',
        OCR_DAILY_LIMIT: '1',
        GOOGLE_VISION_API_KEY: 'test',
      };
    const request = () =>
      new Request('https://test.example/api/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consent: true, image: 'data:image/jpeg;base64,/9j/2Q==' }),
      });
    try {
      const upstream = async () =>
        Response.json({ responses: [{ fullTextAnnotation: { text: '식당' } }] });
      expect((await handleRequest(request(), env, upstream)).status).toBe(200);
      expect((await handleRequest(request(), env, upstream)).status).toBe(429);
    } finally {
      db.close();
    }
  });
  it('consumes translation budget on upstream failures without storing text', async () => {
    const db = database(),
      env: Env = {
        DB: db.DB,
        RATE_LIMITER: { limit: async () => ({ success: true }) },
        TRANSLATION_ENABLED: 'true',
        TRANSLATION_DAILY_LIMIT: '1',
        GEMINI_API_KEY: 'test',
      };
    const request = () =>
      new Request('https://test.example/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: '새로운 간판', consent: true }),
      });
    try {
      expect(
        (await handleRequest(request(), env, async () => new Response('down', { status: 503 })))
          .status,
      ).toBe(502);
      expect(
        (
          await handleRequest(request(), env, async () => {
            throw new Error('must not call');
          })
        ).status,
      ).toBe(429);
      expect(
        ((await db.DB.prepare('SELECT requests FROM TranslationUsage').first()) as any).requests,
      ).toBe(1);
      expect(
        ((await db.DB.prepare('SELECT COUNT(*) AS n FROM Discoveries').first()) as any).n,
      ).toBe(0);
    } finally {
      db.close();
    }
  });
});
