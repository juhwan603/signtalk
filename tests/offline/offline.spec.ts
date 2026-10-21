import { test, expect } from '@playwright/test';
test('production shell reloads without network, including Korean artwork and quiz', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Let’s explore' }).click();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.getByRole('button', { name: 'Got it', exact: true }).click();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('sign-card')).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Learning offline');
  const images = await page
    .locator('.sign-art img')
    .evaluateAll((imgs) => imgs.every((i) => (i as HTMLImageElement).naturalWidth > 0));
  expect(images).toBe(true);
  await page.getByRole('link', { name: 'Quiz', exact: true }).click();
  await page.getByRole('button', { name: 'Start challenge' }).click();
  await expect(page.locator('.option')).toHaveCount(4);
});

test('personal words can be saved, edited and studied after an offline reload', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Let’s explore' }).click();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.getByRole('link', { name: 'Translate', exact: true }).click();
  await page.getByLabel('Korean sign text', { exact: true }).fill('수선집');
  await page.getByLabel('English translation').fill('Repair shop');
  await page.getByLabel('I have checked the text and the content to save.').check();
  await page.getByRole('button', { name: 'Save to wordbook' }).click();
  await expect(page.locator('.toast')).toContainText('Saved');
  await page.reload();
  await page.getByRole('link', { name: 'Wordbook', exact: true }).click();
  await page.getByRole('button', { name: /수선집/ }).click();
  await page.getByLabel('Simple explanation', { exact: true }).fill('My offline note');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByRole('link', { name: 'Study my words' }).click();
  await expect(page.getByTestId('sign-card')).toContainText('수선집');
  await page.getByTestId('sign-card').click();
  await expect(page.getByText('My offline note', { exact: true })).toBeVisible();
});
