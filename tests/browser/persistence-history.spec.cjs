const { test, expect } = require('@playwright/test');

const STORAGE_KEY = 'nightRoadHostGame_v3';

async function startFreshGame(page) {
  await page.goto('/play.html');
  await expect(page.locator('#setupPanel')).toBeVisible();
  await page.locator('#playerCount').selectOption('5');

  const roleSelects = page.locator('#playerSetupGrid .player-role-select');
  await expect(roleSelects).toHaveCount(5);
  for (let index = 0; index < 5; index += 1) {
    await roleSelects.nth(index).selectOption({ index: index + 1 });
  }

  await page.locator('#startGame').click();
  await expect(page.locator('#roundPanel')).toBeVisible();
  await expect(page.locator('#playerGrid .player-card')).toHaveCount(5);
}

async function reachActionPhaseThroughHostUI(page) {
  const eventSelect = page.locator('#eventCardPicker .card-picker select').first();
  await expect(eventSelect).toBeVisible();
  await eventSelect.selectOption('EVENT-08');
  await page.locator('#eventCardPicker .card-picker button').first().click();

  await expect(page.locator('#eventTitle')).not.toHaveText('等待事件抽取');
  await page.locator('#nextPhase').click();
  await expect(page.locator('#actionArea')).toBeVisible();
}

test('新局透過主持人介面建立，玩家精神值為 4', async ({ page }) => {
  await startFreshGame(page);

  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(saved.players).toHaveLength(5);
  expect(saved.players.map(player => player.sanity)).toEqual([4, 4, 4, 4, 4]);
  await expect(page.locator('#playerGrid')).toContainText('4 點');
});

test('主持人操作會存檔並留下歷史；重新整理後狀態及操作紀錄仍顯示', async ({ page }) => {
  await startFreshGame(page);
  await reachActionPhaseThroughHostUI(page);

  const savedBeforeAction = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  const player = savedBeforeAction.players[0];
  await page.locator('#activePlayer').selectOption('0');
  await page.locator('[data-action="rest"]').click();

  await expect.poll(async () => {
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
    return saved.players[0].actions.length;
  }).toBe(1);

  const afterAction = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(afterAction.players[0].sanity).toBe(4);
  expect(afterAction.players[0].actions[0].action).toBe('休息');
  expect(afterAction.history.length).toBeGreaterThan(0);
  expect(afterAction.logs.some(log => log.message.includes(player.name))).toBeTruthy();
  await expect(page.locator('#undoLastAction')).toBeEnabled();

  page.once('dialog', dialog => dialog.accept());
  await page.locator('#undoLastAction').click();

  await expect.poll(async () => {
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
    return saved.players[0].actions.length;
  }).toBe(0);

  const afterUndo = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(afterUndo.players[0].sanity).toBe(4);
  expect(afterUndo.history).toHaveLength(afterAction.history.length - 1);
  expect(afterUndo.logs.at(-1).message).toContain('撤銷');
  expect(await page.locator('#undoLastAction').isEnabled()).toBe(afterUndo.history.length > 0);

  await page.reload();
  await expect(page.locator('#roundPanel')).toBeVisible();
  await expect(page.locator('#gameLog')).toContainText('撤銷');

  const afterReload = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(afterReload.players[0].actions).toEqual([]);
  expect(afterReload.players[0].sanity).toBe(4);
  expect(afterReload.history).toEqual(afterUndo.history);
  expect(afterReload.logs).toEqual(afterUndo.logs);
});

test('復原完所有歷史紀錄後按鈕停用', async ({ page }) => {
  await startFreshGame(page);

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
    if (saved.history.length === 0) break;

    await expect(page.locator('#undoLastAction')).toBeEnabled();
    page.once('dialog', dialog => dialog.accept());
    await page.locator('#undoLastAction').click();
  }

  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(saved.history).toHaveLength(0);
  await expect(page.locator('#undoLastAction')).toBeDisabled();
  await expect(page.locator('#undoLastAction')).toHaveAttribute('title', '目前沒有可復原的操作。');
});
