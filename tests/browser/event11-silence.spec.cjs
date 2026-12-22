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

async function revealEvent11(page) {
  await page.locator('#eventCardPicker .card-picker select').first().selectOption('EVENT-11');
  await page.locator('#eventCardPicker .card-picker button').first().click();
}

async function chooseMentalCard(page, cardId) {
  await expect(page.locator('#mentalCardPicker')).toBeVisible();
  await page.locator('#mentalCardPicker .card-picker select').selectOption(cardId);
  await page.locator('#mentalCardPicker .card-picker button').click();
}

test('EVENT-11 公開正式線索名稱，逐一執行心理卡，重整後恢復公開結果及隊列', async ({ page }) => {
  await startFreshGame(page);
  await page.evaluate(key => {
    const game = JSON.parse(localStorage.getItem(key));
    [0, 1, 2, 3, 4].forEach((sanity, index) => {
      game.players[index].sanity = sanity;
      game.players[index].clues = [];
    });
    game.players[0].clues = ['CLUE-01', 'CLUE-02', 'CLUE-03', 'CLUE-04', 'CLUE-05', 'CLUE-06', 'ITEM-01', 'MIND-01'];
    game.players[1].clues = ['CLUE-07', 'CLUE-08'];
    localStorage.setItem(key, JSON.stringify(game));
  }, STORAGE_KEY);
  await page.reload();
  await revealEvent11(page);

  const started = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(started.eventResolution.queueKind).toBe('mental-card');
  expect(started.eventResolution.pendingPlayerIds).toEqual([1, 2, 3]);
  expect(started.eventResolution.event11PublicClues.map(entry => entry.playerName)).toHaveLength(5);
  expect(started.eventResolution.event11PublicClues[0].clues.map(clue => clue.id)).toEqual(['CLUE-01', 'CLUE-02', 'CLUE-03', 'CLUE-04', 'CLUE-05', 'CLUE-06']);
  expect(started.eventResolution.event11PublicClues[1].clues.map(clue => clue.id)).toEqual(['CLUE-07', 'CLUE-08']);
  expect(started.eventResolution.event11PublicClues.slice(2).every(entry => entry.clues.length === 0)).toBeTruthy();
  expect(JSON.stringify(started.eventResolution.event11PublicClues)).not.toContain('ITEM-01');
  expect(JSON.stringify(started.eventResolution.event11PublicClues)).not.toContain('MIND-01');

  const publicRows = page.locator('#eventCardResult [data-event11-public] .event11-public-player');
  await expect(publicRows).toHaveCount(5);
  for (const clue of started.eventResolution.event11PublicClues[0].clues) {
    await expect(publicRows.nth(0)).toContainText(clue.name);
  }
  for (const clue of started.eventResolution.event11PublicClues[1].clues) {
    await expect(publicRows.nth(1)).toContainText(clue.name);
  }
  await expect(publicRows.nth(2)).toContainText('目前沒有持有線索卡');
  await expect(page.locator('#eventCardResult [data-event11-public]')).not.toContainText('CLUE-01');
  await expect(page.locator('#eventCardResult [data-event11-public]')).not.toContainText('紅線');

  await chooseMentalCard(page, 'MIND-01');
  let mid = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(mid.players[0].mentalEffects.map(effect => effect.cardId)).toEqual(['MIND-01']);
  expect(mid.eventResolution.currentPlayerIndex).toBe(1);
  expect(mid.usedMentalCards).toContain('MIND-01');

  await page.reload();
  await expect(page.locator('#eventCardResult [data-event11-public] .event11-public-player')).toHaveCount(5);
  await expect(page.locator('#mentalCardPicker')).toBeVisible();
  mid = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(mid.eventResolution.currentPlayerIndex).toBe(1);
  expect(mid.eventResolution.event11PublicClues[0].clues.map(clue => clue.id)).toEqual(['CLUE-01', 'CLUE-02', 'CLUE-03', 'CLUE-04', 'CLUE-05', 'CLUE-06']);
  expect(mid.players[0].mentalEffects).toHaveLength(1);
  expect(mid.players[0].actions.filter(action => action.cardId === 'MIND-01')).toHaveLength(1);
  await expect(page.locator('#mentalCardPicker select option[value="MIND-01"]')).toHaveCount(0);

  await chooseMentalCard(page, 'MIND-02');
  await chooseMentalCard(page, 'MIND-03');
  const completed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(completed.eventResolution.status).toBe('completed');
  expect(completed.eventResolution.event11PublicClues).toHaveLength(5);
  for (const [index, cardId] of ['MIND-01', 'MIND-02', 'MIND-03'].entries()) {
    expect(completed.players[index].mentalEffects.map(effect => effect.cardId)).toEqual([cardId]);
    expect(completed.players[index].actions.filter(action => action.cardId === cardId)).toHaveLength(1);
    expect(completed.eventEffectsResolved).toContain(
      `EVENT-11-ROUND-1-TRIGGER-onReveal-PLAYER-${index + 1}`
    );
  }
  await expect(page.locator('#eventCardResult [data-event11-public] .event11-public-player')).toHaveCount(5);
  await expect(page.locator('#nextPhase')).toBeEnabled();
  await page.locator('#nextPhase').click();
  await expect(page.locator('#actionArea')).toBeVisible();
});

test('沒有精神值不高於 2 的玩家時 EVENT-11 仍公開並完成', async ({ page }) => {
  await startFreshGame(page);
  await page.evaluate(key => {
    const game = JSON.parse(localStorage.getItem(key));
    game.players.forEach(player => { player.sanity = 4; player.clues = []; });
    localStorage.setItem(key, JSON.stringify(game));
  }, STORAGE_KEY);
  await page.reload();
  await revealEvent11(page);
  const completed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(completed.eventResolution.status).toBe('completed');
  expect(completed.eventResolution.event11PublicClues).toHaveLength(5);
  expect(completed.eventResolution.pendingPlayerIds).toEqual([]);
  await expect(page.locator('#eventCardResult [data-event11-public] .event11-public-player')).toHaveCount(5);
  await expect(page.locator('#mentalCardPicker')).toBeHidden();
  await expect(page.locator('#nextPhase')).toBeEnabled();
});
