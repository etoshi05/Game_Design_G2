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

async function revealEvent02(page) {
  await page.locator('#eventCardPicker .card-picker select').first().selectOption('EVENT-02');
  await page.locator('#eventCardPicker .card-picker button').first().click();
}

test('EVENT-02 中 RULE-01 尚未驗證時不扣精神、不抽心理卡，仍可推進階段', async ({ page }) => {
  await startFreshGame(page);
  await revealEvent02(page);

  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(saved.hiddenRules.find(rule => rule.id === 'RULE-01').verified).toBe(false);
  expect(saved.players.map(player => player.sanity)).toEqual([4, 4, 4, 4, 4]);
  expect(saved.eventResolution.status).toBe('completed');
  expect(saved.usedMentalCards).toEqual([]);
  expect(saved.pendingMentalPlayerId).toBe(null);
  await expect(page.locator('#mentalCardPicker')).toBeHidden();
  await expect(page.locator('#nextPhase')).toBeEnabled();

  await page.locator('#nextPhase').click();
  await expect(page.locator('#actionArea')).toBeVisible();
});

test('EVENT-02 違規扣精神後心理卡逐位執行，重整後續接且不重複扣除', async ({ page }) => {
  await startFreshGame(page);

  // 測試專用隔離 context 只用來建立已驗證規則與精神值樣本；後續事件選擇、心理卡處理及行動限制都由 UI 操作。
  await page.evaluate(key => {
    const game = JSON.parse(localStorage.getItem(key));
    const rule = game.hiddenRules.find(item => item.id === 'RULE-01');
    rule.verified = true;
    game.verifiedRules = ['RULE-01'];
    [3, 3, 4, 4, 4].forEach((sanity, index) => {
      game.players[index].sanity = sanity;
    });
    localStorage.setItem(key, JSON.stringify(game));
  }, STORAGE_KEY);
  await page.reload();
  await revealEvent02(page);

  const playerChoices = ['violated', 'violated', 'complied', 'complied', 'complied'];
  for (const choice of playerChoices) {
    await expect(page.locator('#eventCardResult .card-picker select')).toBeVisible();
    await page.locator('#eventCardResult .card-picker select').selectOption(choice);
    await page.locator('#eventCardResult .card-picker button').click();
  }

  const beforeCards = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(beforeCards.players.map(player => player.sanity)).toEqual([2, 2, 4, 4, 4]);
  expect(beforeCards.eventResolution.queueKind).toBe('mental-card');
  expect(beforeCards.eventResolution.pendingPlayerIds).toEqual([1, 2]);
  await expect(page.locator('#mentalCardPicker')).toBeVisible();

  await page.locator('#mentalCardPicker select').selectOption('MIND-04');
  await page.locator('#mentalCardPicker .card-picker button').click();
  const afterFirstCard = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(afterFirstCard.players.map(player => player.sanity)).toEqual([2, 2, 4, 4, 4]);
  expect(afterFirstCard.usedMentalCards).toEqual(['MIND-04']);
  expect(afterFirstCard.players[0].mentalEffects.map(effect => effect.cardId)).toEqual(['MIND-04']);
  expect(afterFirstCard.players[0].actions.filter(action => action.action === '心理干擾')).toHaveLength(1);
  expect(afterFirstCard.eventResolution.currentPlayerIndex).toBe(1);
  expect(afterFirstCard.pendingMentalPlayerId).toBe(2);

  await page.reload();
  await expect(page.locator('#mentalCardPicker')).toBeVisible();
  const resumed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(resumed.players.map(player => player.sanity)).toEqual([2, 2, 4, 4, 4]);
  expect(resumed.eventResolution.currentPlayerIndex).toBe(1);
  expect(resumed.pendingMentalPlayerId).toBe(2);
  expect(resumed.usedMentalCards).toEqual(['MIND-04']);
  expect(resumed.players[0].actions.filter(action => action.action === '心理干擾')).toHaveLength(1);
  await expect(page.locator('#mentalCardPicker select option[value="MIND-04"]')).toHaveCount(0);

  await page.locator('#mentalCardPicker select').selectOption('MIND-01');
  await page.locator('#mentalCardPicker .card-picker button').click();
  const completed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(completed.players.map(player => player.sanity)).toEqual([2, 2, 4, 4, 4]);
  expect(completed.eventResolution.status).toBe('completed');
  expect(completed.pendingMentalPlayerId).toBe(null);
  expect(completed.usedMentalCards).toEqual(['MIND-04', 'MIND-01']);
  for (const playerId of [1, 2]) {
    const player = completed.players.find(item => item.id === playerId);
    expect(player.mentalEffects).toHaveLength(1);
    expect(player.actions.filter(action => action.action === '心理干擾')).toHaveLength(1);
    expect(completed.eventEffectsResolved).toContain(
      `EVENT-02-ROUND-1-TRIGGER-onReveal-PLAYER-${playerId}`
    );
  }

  await expect(page.locator('#nextPhase')).toBeEnabled();
  await page.locator('#nextPhase').click();
  await expect(page.locator('#actionArea')).toBeVisible();
  await page.locator('#activePlayer').selectOption('0');
  await page.locator('[data-action="explore"]').click();
  await expect(page.locator('#actionResult')).toContainText('無法執行此行動');
});
