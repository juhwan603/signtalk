import { test, expect, type Page } from '@playwright/test';
import { blankTranslation } from '../../src/domain/translation';
export const image = {
  name: 'test.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+kD1sAAAAASUVORK5CYII=',
    'base64',
  ),
};
const translation = {
  ...blankTranslation(),
  meaning: { ko: '자전거 수리', en: 'Bicycle repairs' },
  explanation: { ko: '자전거를 고치는 곳', en: 'A shop that repairs bicycles.' },
  culture: { ko: '가격을 먼저 물어보세요.', en: 'Ask about the price before a repair.' },
  vocabulary: [{ word: '수리', meaning: { ko: '고침', en: 'repair' } }],
};
async function start(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Let’s explore' }).click();
  await page.getByRole('link', { name: 'Translate', exact: true }).click();
}
const state = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('signtalk.state.v1')!));
async function save(page: Page) {
  await page.getByLabel('I have checked the text and the content to save.').check();
  await page.getByRole('button', { name: 'Save to wordbook', exact: true }).click();
  await expect(page.locator('.toast')).toBeVisible();
}
test('manual entry, exact curated translation, duplicates and raw fallback', async ({ page }) => {
  await start(page);
  await page.getByLabel('Korean sign text', { exact: true }).fill('식당');
  await expect(page.getByLabel('English translation')).toHaveValue('restaurant');
  await expect(page.getByRole('button', { name: 'Save to wordbook' })).toBeDisabled();
  await save(page);
  await expect(page.locator('.toast')).toContainText('Saved');
  await save(page);
  await expect(page.locator('.toast')).toContainText('Updated');
  await page.getByLabel('Korean sign text', { exact: true }).fill('외계언어');
  await expect(page.getByLabel('English translation')).toHaveValue('');
  await expect(
    page.getByText('You can save the original text now.', { exact: false }),
  ).toBeVisible();
  await save(page);
  await page.getByRole('link', { name: 'Wordbook', exact: true }).click();
  await expect(page.getByRole('heading', { name: '외계언어', exact: true })).toBeVisible();
  const s = await state(page);
  expect(s.collection).toHaveLength(2);
  expect(s.collection[0].source).toBe('manual');
  expect(s.badges).not.toContain('cafe-explorer');
});
test('photo consent, automatic new-sign translation, edits, reload and saved-first reuse', async ({
  page,
}) => {
  let ocrCalls = 0,
    aiCalls = 0;
  await page.route('**/api/ocr', (r) => {
    ocrCalls++;
    expect(r.request().postDataJSON().consent).toBe(true);
    return r.fulfill({ json: { text: '자전거 수리' } });
  });
  await page.route('**/api/translate', (r) => {
    aiCalls++;
    expect(r.request().postDataJSON()).toEqual({ text: '자전거 수리', consent: true });
    return r.fulfill({ json: { text: '자전거 수리', translation } });
  });
  await start(page);
  await page.getByTestId('photo-file').setInputFiles(image);
  await expect(page.getByRole('button', { name: 'Read & translate photo' })).toBeDisabled();
  expect(ocrCalls + aiCalls).toBe(0);
  await page.getByLabel(/I agree to send this image/).check();
  await page.getByRole('button', { name: 'Read & translate photo' }).click();
  await expect(page.getByLabel('English translation')).toHaveValue('Bicycle repairs');
  await expect(page.getByText('AI translation', { exact: true })).toBeVisible();
  await page.getByLabel('Simple explanation', { exact: true }).fill('My bike can be fixed here.');
  await expect(page.getByText('My edits', { exact: true })).toBeVisible();
  await save(page);
  const before = await state(page);
  expect(before.collection[0].photo).toBeUndefined();
  expect(before.collection[0].original.explanation.en).toBe(translation.explanation.en);
  await page.reload();
  await page.getByTestId('photo-file').setInputFiles(image);
  await page.getByLabel(/I agree to send this image/).check();
  await page.getByRole('button', { name: 'Read & translate photo' }).click();
  await expect(page.getByLabel('Simple explanation', { exact: true })).toHaveValue(
    'My bike can be fixed here.',
  );
  await expect(page.getByText(/Your saved translation takes priority/)).toBeVisible();
  expect(ocrCalls).toBe(2);
  expect(aiCalls).toBe(1);
});
test('OCR correction discards stale AI result, curated fallback and photo mission work', async ({
  page,
}) => {
  await page.route('**/api/ocr', (r) => r.fulfill({ json: { text: '영업 즁' } }));
  await page.route('**/api/translate', (r) =>
    r.fulfill({ status: 503, json: { error: 'TRANSLATION_DISABLED' } }),
  );
  await start(page);
  await page.getByTestId('photo-file').setInputFiles(image);
  await page.getByLabel(/I agree to send this image/).check();
  await page.getByRole('button', { name: 'Read & translate photo' }).click();
  await expect(page.getByRole('alert')).toContainText('not enabled');
  await page.getByLabel('Korean sign text', { exact: true }).fill('영업 중');
  await expect(page.getByLabel('English translation')).toHaveValue('open for business');
  await save(page);
  expect((await state(page)).badges).toContain('open-finder');
});
test('OCR outage retains manual entry; deleting data clears optional photos and progress', async ({
  page,
}) => {
  await page.route('**/api/ocr', (r) =>
    r.fulfill({ status: 503, json: { error: 'OCR_DISABLED' } }),
  );
  await start(page);
  await page.getByTestId('photo-file').setInputFiles(image);
  await page.getByLabel(/I agree to send this image/).check();
  await page.getByRole('button', { name: 'Read & translate photo' }).click();
  await expect(page.getByRole('alert')).toContainText('not enabled');
  await page.getByLabel('Korean sign text', { exact: true }).fill('카페');
  await page.getByLabel('Also keep this photo on my device (optional)').check();
  await save(page);
  expect((await state(page)).collection[0].photo).toMatch(/^data:image\/jpeg/);
  await page.getByRole('link', { name: 'My journey', exact: true }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Delete all local data' }).click();
  await expect(page.getByRole('button', { name: 'Let’s explore' })).toBeVisible();
  expect((await state(page)).collection).toEqual([]);
});
test('AI failure allows manual translation, and new words appear in learning, quiz and review', async ({
  page,
}) => {
  await page.route('**/api/translate', (r) =>
    r.fulfill({ status: 502, json: { error: 'TRANSLATION_UNAVAILABLE' } }),
  );
  await start(page);
  await page.getByLabel('Korean sign text', { exact: true }).fill('자전거 수리');
  await page.getByLabel(/I agree to send this Korean text/).check();
  await page.getByRole('button', { name: 'Translate with AI' }).click();
  await expect(page.getByRole('alert')).toContainText('AI translation failed');
  await expect(page.getByLabel('Korean sign text', { exact: true })).toHaveValue('자전거 수리');
  await page.getByLabel('English translation').fill('Bicycle repairs');
  await page.getByLabel('Simple explanation', { exact: true }).fill('Fix your bike here.');
  await save(page);
  await page.getByRole('link', { name: 'Wordbook', exact: true }).click();
  await page.getByRole('link', { name: 'Study my words' }).click();
  await expect(page.getByTestId('sign-card')).toContainText('자전거 수리');
  await page.getByRole('button', { name: 'Study again', exact: true }).click();
  await page.getByRole('link', { name: 'Quiz', exact: true }).click();
  await page.getByRole('button', { name: 'Start challenge' }).click();
  await expect(page.locator('.quiz-image')).toContainText('자전거 수리');
  await expect(page.locator('.option')).toHaveCount(4);
  await page.getByRole('button', { name: /Bicycle repairs/ }).click();
  await page.getByRole('button', { name: 'See results' }).click();
  const s = await state(page),
    id = 'word-' + s.collection[0].id;
  expect(s.progress[id].nextReview).toBeTruthy();
  // Advance only the saved due date: the actual review deck must resolve the personal sign ID.
  await page.evaluate((id) => {
    const s = JSON.parse(localStorage.getItem('signtalk.state.v1')!);
    s.progress[id].nextReview = '2020-01-01T00:00:00.000Z';
    localStorage.setItem('signtalk.state.v1', JSON.stringify(s));
  }, id);
  await page.goto('/#learn');
  await page.reload();
  await page.getByRole('button', { name: 'Review 1', exact: true }).click();
  await expect(page.getByTestId('sign-card')).toContainText('자전거 수리');
});
test('built-in signs can be personalized and reset without changing the original catalog', async ({
  page,
}) => {
  await start(page);
  await page.getByRole('link', { name: 'Learn', exact: true }).click();
  await page.getByTestId('sign-card').click();
  await page.getByRole('button', { name: 'Edit translation & explanation' }).click();
  await page.getByLabel('English translation').fill('A place to eat');
  await page.getByLabel('Simple explanation', { exact: true }).fill('My easy restaurant note');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'A place to eat', exact: true })).toBeVisible();
  await expect(page.getByText('My edits', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Got it', exact: true }).click();
  await page.getByRole('link', { name: 'Quiz', exact: true }).click();
  await page.getByRole('button', { name: 'Start challenge' }).click();
  await expect(page.getByRole('button', { name: /A place to eat/ })).toBeVisible();
  await page.getByRole('link', { name: 'Wordbook', exact: true }).click();
  await page.getByRole('button', { name: /식당/ }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Restore original', exact: true }).click();
  await expect(page.getByLabel('English translation')).toHaveValue('restaurant');
  await page.getByRole('button', { name: 'Save changes' }).click();
  expect((await state(page)).collection[0].content.meaning.en).toBe('restaurant');
});
test('personal edits survive backup/export/import and deletion', async ({ page }) => {
  await start(page);
  await page.getByLabel('Korean sign text', { exact: true }).fill('수선집');
  await page.getByLabel('English translation').fill('Repair shop');
  await save(page);
  await page.getByRole('link', { name: 'My journey', exact: true }).click();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const download = await downloaded,
    path = await download.path();
  expect(path).toBeTruthy();
  await page.getByRole('link', { name: 'Wordbook', exact: true }).click();
  await page.getByRole('button', { name: /수선집/ }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Delete word', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Make your first word yours' })).toBeVisible();
  await page.getByRole('link', { name: 'My journey', exact: true }).click();
  page.once('dialog', (d) => d.accept());
  await page.locator('input[type=file]').setInputFiles(path!);
  await expect(page.locator('.toast')).toContainText('restored');
  await page.getByRole('link', { name: 'Wordbook', exact: true }).click();
  await expect(page.getByRole('heading', { name: '수선집', exact: true })).toBeVisible();
  await page.getByRole('button', { name: /수선집/ }).click();
  await expect(page.getByLabel('English translation')).toHaveValue('Repair shop');
});
test('translation editor fits a 360px screen with larger text and Korean navigation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await start(page);
  await page.getByRole('link', { name: 'My journey', exact: true }).click();
  await page.getByLabel('Larger text').check();
  await page.getByLabel('App language').selectOption('ko');
  await page.getByRole('link', { name: '간판 번역', exact: true }).click();
  await expect(page.getByRole('heading', { name: '간판 번역·저장', exact: true })).toBeVisible();
  await page.getByLabel('간판의 한국어', { exact: true }).fill('새로운 간판');
  await page.getByRole('button', { name: '단어 추가', exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('an installed v0.2 state migrates on first write without losing previous progress', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('signtalk.state.v1')) return;
    localStorage.setItem(
      'signtalk.state.v1',
      JSON.stringify({
        version: 1,
        deviceId: '11111111-1111-4111-8111-111111111111',
        onboarded: true,
        settings: { language: 'en', level: 1, largeText: false, reducedMotion: false },
        cursors: {},
        progress: {
          'food-01': {
            signId: 'food-01',
            status: 'review',
            attempts: 2,
            successes: 1,
            reviewStep: 0,
            nextReview: '2026-10-22T00:00:00.000Z',
            updatedAt: '2026-10-21T00:00:00.000Z',
          },
        },
        collection: [
          {
            id: '22222222-2222-4222-8222-222222222222',
            text: '식당',
            signIds: ['food-01'],
            source: 'photo',
            createdAt: '2026-10-21T00:00:00.000Z',
          },
        ],
        quizzes: [],
        badges: [],
      }),
    );
  });
  await page.goto('/#collection');
  await page.getByRole('button', { name: /식당/ }).click();
  await expect(page.getByLabel('English translation')).toHaveValue('restaurant');
  await page.getByLabel('Simple explanation', { exact: true }).fill('Migrated personal note');
  await page.getByRole('button', { name: 'Save changes' }).click();
  const s = await state(page);
  expect(s.version).toBe(2);
  expect(s.progress['food-01'].attempts).toBe(2);
  expect(s.collection[0].id).toBe('22222222-2222-4222-8222-222222222222');
  expect(s.collection[0].content.explanation.en).toBe('Migrated personal note');
});
test('storage failure never reports success or destroys existing wordbook data', async ({
  page,
}) => {
  await start(page);
  await page.getByLabel('Korean sign text', { exact: true }).fill('수선집');
  await page.getByLabel('English translation').fill('Repair shop');
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'signtalk.state.v1')
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      return original.call(this, key, value);
    };
  });
  await page.getByLabel('I have checked the text and the content to save.').check();
  await page.getByRole('button', { name: 'Save to wordbook' }).click();
  await expect(page.getByRole('alert')).toContainText('Could not save');
  expect((await state(page)).collection).toHaveLength(0);
  await expect(page.getByRole('button', { name: 'Save to wordbook' })).toBeEnabled();
});
