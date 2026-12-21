const { test, expect } = require('@playwright/test');

const STORAGE_KEY = 'nightRoadHostGame_v3';

async function startFreshGame(page) {
  await page.goto('/play.html');
  await page.locator('#playerCount').selectOption('5');
  const roleSelects = page.locator('#playerSetupGrid .player-role-select');
  await expect(roleSelects).toHaveCount(5);
  for (let index = 0; index < 5; index += 1) {
    await roleSelects.nth(index).selectOption({ index: index + 1 });
  }
  await page.locator('#startGame').click();
  await expect(page.locator('#roundPanel')).toBeVisible();
}

test('EVENT-07 逐位執行符合條件玩家的心理干擾卡，重新整理後續接並進入下一階段', async ({ page }) => {
  await startFreshGame(page);

  // 只在此測試專用的隔離 Chromium context 建立可重現精神值組合；
  // EVENT-07 選卡、心理卡選擇、效果執行及回合推進均透過主持人 UI。
  await page.evaluate(key => {
    const game = JSON.parse(localStorage.getItem(key));
    [2, 0, 3, 4, 1].forEach((sanity, index) => {
      game.players[index].sanity = sanity;
    });
    localStorage.setItem(key, JSON.stringify(game));
  }, STORAGE_KEY);
  await page.reload();
  await expect(page.locator('#playerGrid .player-card')).toHaveCount(5);

  const eventSelect = page.locator('#eventCardPicker .card-picker select').first();
  await eventSelect.selectOption('EVENT-07');
  await page.locator('#eventCardPicker .card-picker button').first().click();

  const beforeMental = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  const eligibleIds = beforeMental.players.filter(player => player.sanity <= 2).map(player => player.id);
  expect(eligibleIds).toHaveLength(3);
  expect(beforeMental.eventResolution.queueKind).toBe('mental-card');
  expect(beforeMental.eventResolution.pendingPlayerIds).toEqual(eligibleIds);
  await expect(page.locator('#mentalCardPicker')).toBeVisible();

  const mentalSelect = page.locator('#mentalCardPicker .card-picker select');
  await mentalSelect.selectOption('MIND-04');
  await page.locator('#mentalCardPicker .card-picker button').click();

  const midQueue = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(midQueue.usedMentalCards).toEqual(['MIND-04']);
  expect(midQueue.players[0].mentalEffects.map(effect => effect.cardId)).toEqual(['MIND-04']);
  expect(midQueue.players[0].actions.filter(action => action.action === '心理干擾')).toHaveLength(1);
  expect(midQueue.eventResolution.currentPlayerIndex).toBe(1);
  expect(midQueue.pendingMentalPlayerId).toBe(eligibleIds[1]);
  expect(midQueue.players[2].mentalEffects).toHaveLength(0);
  expect(midQueue.players[3].mentalEffects).toHaveLength(0);

  await page.reload();
  await expect(page.locator('#mentalCardPicker')).toBeVisible();
  const resumed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(resumed.eventResolution.currentPlayerIndex).toBe(1);
  expect(resumed.pendingMentalPlayerId).toBe(eligibleIds[1]);
  expect(resumed.usedMentalCards).toEqual(['MIND-04']);
  expect(resumed.players[0].actions.filter(action => action.action === '心理干擾')).toHaveLength(1);
  await expect(page.locator('#mentalCardPicker select option[value="MIND-04"]')).toHaveCount(0);

  await page.locator('#mentalCardPicker .card-picker select').selectOption('MIND-01');
  await page.locator('#mentalCardPicker .card-picker button').click();

  const afterSecond = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(afterSecond.usedMentalCards).toEqual(['MIND-04', 'MIND-01']);
  expect(afterSecond.players[1].mentalEffects.map(effect => effect.cardId)).toEqual(['MIND-01']);
  expect(afterSecond.players[1].actions.filter(action => action.action === '心理干擾')).toHaveLength(1);
  expect(afterSecond.eventResolution.currentPlayerIndex).toBe(2);
  expect(afterSecond.pendingMentalPlayerId).toBe(eligibleIds[2]);

  await page.locator('#mentalCardPicker .card-picker select').selectOption('MIND-02');
  await page.locator('#mentalCardPicker .card-picker button').click();

  const completed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(completed.eventResolution.status).toBe('completed');
  expect(completed.pendingMentalPlayerId).toBe(null);
  expect(completed.usedMentalCards).toEqual(['MIND-04', 'MIND-01', 'MIND-02']);
  for (const playerId of eligibleIds) {
    const player = completed.players.find(item => item.id === playerId);
    expect(player.mentalEffects).toHaveLength(1);
    expect(player.actions.filter(action => action.action === '心理干擾')).toHaveLength(1);
    expect(completed.eventEffectsResolved).toContain(
      `EVENT-07-ROUND-1-TRIGGER-onReveal-PLAYER-${playerId}`
    );
  }
  expect(completed.players[2].mentalEffects).toHaveLength(0);
  expect(completed.players[3].mentalEffects).toHaveLength(0);

  await expect(page.locator('#nextPhase')).toBeEnabled();
  await page.locator('#nextPhase').click();
  await expect(page.locator('#actionArea')).toBeVisible();
  await page.locator('#activePlayer').selectOption('0');
  await page.locator('[data-action="explore"]').click();
  await expect(page.locator('#actionResult')).toContainText('無法執行此行動');
});

test('沒有精神值低於或等於 2 的玩家時 EVENT-07 正常完成並可推進階段', async ({ page }) => {
  await startFreshGame(page);

  const eventSelect = page.locator('#eventCardPicker .card-picker select').first();
  await eventSelect.selectOption('EVENT-07');
  await page.locator('#eventCardPicker .card-picker button').first().click();

  const completed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(completed.players.every(player => player.sanity > 2)).toBeTruthy();
  expect(completed.eventResolution.status).toBe('completed');
  expect(completed.eventResolution.queueKind).toBe(null);
  await expect(page.locator('#mentalCardPicker')).toBeHidden();
  await expect(page.locator('#nextPhase')).toBeEnabled();

  await page.locator('#nextPhase').click();
  await expect(page.locator('#actionArea')).toBeVisible();
});
