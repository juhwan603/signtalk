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
