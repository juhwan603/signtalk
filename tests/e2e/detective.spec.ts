import { test, expect } from '@playwright/test';
async function start(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Let’s explore' }).click();
  await page.getByRole('link', { name: 'Detective', exact: true }).click();
}
const image = {
  name: 'test.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+kD1sAAAAASUVORK5CYII=',
    'base64',
  ),
};
test('manual interpretation, no invented translation, collection and duplicate protection', async ({
  page,
}) => {
  await start(page);
  await page.getByLabel('Read it. Make it yours.').fill('무한리필 삼겹살');
  await expect(page.getByText('all-you-can-eat', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save discovery' })).toBeDisabled();
  await page.getByLabel('I have checked the text on the sign.').check();
  await page.getByRole('button', { name: 'Save discovery' }).click();
  await expect(page.getByRole('status')).toContainText('Added');
  await page.getByLabel('I have checked the text on the sign.').check();
  await page.getByRole('button', { name: 'Save discovery' }).click();
  await expect(page.getByRole('status')).toContainText('already');
  await page.getByLabel('Read it. Make it yours.').fill('외계언어');
  await expect(page.getByText(/not in our dictionary/)).toBeVisible();
  await page.getByRole('link', { name: 'Collection', exact: true }).click();
  await expect(page.getByRole('heading', { name: '무한리필 삼겹살' })).toBeVisible();
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('signtalk.state.v1')!));
  expect(state.collection).toHaveLength(1);
  expect(state.collection[0].source).toBe('manual');
  expect(state.badges).not.toContain('cafe-explorer');
});
test('photo consent, OCR correction and local photo storage default', async ({ page }) => {
  let count = 0;
  await page.route('**/api/ocr', (route) => {
    count++;
    expect(route.request().postDataJSON().consent).toBe(true);
    return route.fulfill({ json: { text: '영업 즁' } });
  });
  await start(page);
  await page.getByTestId('photo-file').setInputFiles(image);
  await expect(page.getByRole('button', { name: 'Read this sign', exact: true })).toBeVisible();
  expect(count).toBe(0);
  await expect(page.getByRole('button', { name: 'Read this sign', exact: true })).toBeDisabled();
  await page.getByLabel(/I agree to send this image/).check();
  await page.getByRole('button', { name: 'Read this sign', exact: true }).click();
  await expect(page.getByLabel('Read it. Make it yours.')).toHaveValue('영업 즁');
  await page.getByLabel('Read it. Make it yours.').fill('영업 중');
  await page.getByLabel('I have checked the text on the sign.').check();
  await page.getByRole('button', { name: 'Save discovery' }).click();
  await expect(page.getByRole('status')).toContainText('Added');
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('signtalk.state.v1')!));
  expect(state.collection[0].photo).toBeUndefined();
  expect(state.collection[0].source).toBe('photo');
  expect(state.badges).toContain('open-finder');
  expect(count).toBe(1);
});
test('OCR outage retains manual entry and data deletion clears photos and progress', async ({
  page,
}) => {
  await page.route('**/api/ocr', (route) =>
    route.fulfill({ status: 503, json: { error: 'OCR_DISABLED' } }),
  );
  await start(page);
  await page.getByTestId('photo-file').setInputFiles(image);
  await page.getByLabel(/I agree to send this image/).check();
  await page.getByRole('button', { name: 'Read this sign', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('not enabled');
  await page.getByLabel('Read it. Make it yours.').fill('카페');
  await page.getByLabel('I have checked the text on the sign.').check();
  await page.getByLabel('Also keep this photo on my device (optional)').check();
  await page.getByRole('button', { name: 'Save discovery' }).click();
  await expect(page.getByRole('status')).toContainText('Added');
  await page.getByRole('link', { name: 'My journey', exact: true }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Delete all local data' }).click();
  await expect(page.getByRole('button', { name: 'Let’s explore' })).toBeVisible();
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('signtalk.state.v1')!));
  expect(state.collection).toEqual([]);
  expect(state.progress).toEqual({});
});
