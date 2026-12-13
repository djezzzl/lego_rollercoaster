import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toBeHidden();
});

test('builder adds pieces, changes color, and supports undo, redo and reload', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const count = Number(await page.locator('#piece-count').textContent());
  await page.getByRole('button', { name: 'Climb', exact: true }).click();
  await page.getByRole('button', { name: 'Ocean blue', exact: true }).click();
  await page.getByRole('button', { name: 'Add piece', exact: true }).click();
  await expect(page.locator('#piece-count')).toHaveText(String(count + 1));
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.locator('#piece-count')).toHaveText(String(count));
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(page.locator('#piece-count')).toHaveText(String(count + 1));
  await page.reload();
  await expect(page.locator('#piece-count')).toHaveText(String(count + 1));
  expect(errors).toEqual([]);
});

test('first-flight ride jumps, finishes, and returns to an intact build', async ({ page }) => {
  await page.getByRole('button', { name: 'Starter tracks' }).click();
  await page.getByRole('button', { name: /First flight/ }).click();
  await page.getByRole('button', { name: 'Start ride' }).click();
  await expect(page.locator('#ride-hud')).toBeVisible();
  await expect(page.locator('#result-title')).toHaveText('What a ride!', { timeout: 60000 });
  await expect(page.locator('#result-jumps')).not.toHaveText('0');
  await page.getByRole('button', { name: 'Back to building' }).click();
  await expect(page.getByRole('button', { name: 'Add piece', exact: true })).toBeVisible();
  await expect(page.locator('#piece-count')).toHaveText('11');
});

test('vehicle selection persists and an empty build cannot start', async ({ page }) => {
  await page.getByRole('button', { name: 'Choose car' }).click();
  await page.getByRole('button', { name: /Bigfoot/ }).click();
  await expect(page.locator('#car-name')).toHaveText('Bigfoot');
  await page.reload();
  await expect(page.locator('#car-name')).toHaveText('Bigfoot');
  await page.getByRole('button', { name: 'Starter tracks' }).click();
  await page.getByRole('button', { name: /Your big idea/ }).click();
  await expect(page.getByRole('button', { name: 'Start ride' })).toBeDisabled();
  await page.getByRole('button', { name: 'Add piece', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Start ride' })).toBeEnabled();
});

test('small screens keep construction and ride controls accessible', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('button', { name: 'Add piece', exact: true })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Start ride' })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Help' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Let’s build' }).click();
  await page.getByRole('button', { name: 'Start ride' }).click();
  await page.getByRole('button', { name: 'Pause ride' }).click();
  await expect(page.getByRole('button', { name: 'Resume ride' })).toBeVisible();
  await page.getByRole('button', { name: 'Stop ride' }).click();
  await expect(page.locator('#piece-count')).toHaveText('10');
});
