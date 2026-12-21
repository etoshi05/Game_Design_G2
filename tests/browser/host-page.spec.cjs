const { test, expect } = require('@playwright/test');

test('主持人操作台載入且沒有未處理的 JavaScript 錯誤', async ({ page }) => {
  const runtimeErrors = [];
  page.on('pageerror', error => runtimeErrors.push(`pageerror: ${error.message}`));
  page.on('console', message => {
    if (message.type() === 'error') runtimeErrors.push(`console: ${message.text()}`);
  });

  const response = await page.goto('/play.html');
  expect(response && response.ok()).toBeTruthy();
  await expect(page).toHaveTitle(/主持人操作台/);
  await expect(page.getByRole('heading', { name: '主持人操作台' })).toBeVisible();
  await expect(page.locator('#playersPanel')).toBeAttached();
  await expect(page.locator('#setupPanel')).toBeVisible();

  expect(runtimeErrors).toEqual([]);
});
