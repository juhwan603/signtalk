import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const child = spawn(
  process.execPath,
  ['node_modules/wrangler/bin/wrangler.js', 'dev', '--ip', '127.0.0.1', '--port', '8787'],
  { stdio: ['ignore', 'pipe', 'pipe'] },
);
let logs = '';
child.stdout.on('data', (b) => (logs += b));
child.stderr.on('data', (b) => (logs += b));
const origin = 'https://localhost',
  base = 'http://127.0.0.1:8787';
async function call(path, method = 'GET', body, token) {
  const r = await fetch(base + path, {
    method,
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: r.status, data: await r.json() };
}
try {
  let ready = false;
  for (let i = 0; i < 120; i++) {
    try {
      if ((await call('/api/health')).status === 200) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  if (!ready) throw new Error('Local Worker did not start\n' + logs);
  assert.equal((await call('/api/signs')).data.signs.length, 30);
  const health = (await call('/api/health')).data;
  assert.equal(typeof health.translationConfigured, 'boolean');
  assert.equal(
    (await call('/api/translate', 'POST', { text: '자전거 수리', consent: false })).status,
    400,
  );
  if (!health.translationConfigured)
    assert.equal(
      (await call('/api/translate', 'POST', { text: '자전거 수리', consent: true })).status,
      503,
    );
  const { data: a, status } = await call('/api/session', 'POST');
  assert.equal(status, 201);
  const { data: b } = await call('/api/session', 'POST');
  assert.equal(
    (await call('/api/progress', 'POST', { signId: 'food-01', correct: false }, a.token)).status,
    200,
  );
  assert.equal((await call('/api/reviews', 'GET', undefined, a.token)).data.scheduled.length, 1);
  assert.equal((await call('/api/reviews', 'GET', undefined, b.token)).data.scheduled.length, 0);
  for (const text of ['식당', '무한리필', '삼겹살']) {
    const id = (await call('/api/signs')).data.signs.find((s) => s.text === text).id;
    assert.equal(
      (await call('/api/progress', 'POST', { signId: id, correct: true }, a.token)).status,
      200,
    );
  }
  const missions = (await call('/api/missions', 'GET', undefined, a.token)).data.missions;
  assert.equal(missions.find((m) => m.id === 'food-reader').current, 3);
  assert.equal(
    (await call('/api/missions/progress', 'POST', { text: '영업 중', source: 'photo' }, a.token))
      .status,
    201,
  );
  assert.equal(
    (await call('/api/missions/progress', 'POST', { text: '영업중', source: 'photo' }, a.token))
      .status,
    409,
  );
  assert.equal((await call('/api/session', 'DELETE', undefined, a.token)).status, 200);
  assert.equal((await call('/api/reviews', 'GET', undefined, a.token)).status, 401);
  await call('/api/session', 'DELETE', undefined, b.token);
  console.log(
    'PASS: local D1 session isolation, progress, reviews, missions, duplicate handling, deletion.',
  );
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  child.kill('SIGTERM');
}
