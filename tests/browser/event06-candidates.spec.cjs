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

test('EVENT-06 可選全部未取得正式線索，重整恢復玩家及卡牌選擇後只取得一張', async ({ page }) => {
  const browserErrors = [];
  page.on('pageerror', error => browserErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') browserErrors.push(message.text()); });
  await startFreshGame(page);
  await page.evaluate(key => {
    const game = JSON.parse(localStorage.getItem(key));
    game.currentRound = 2;
    game.players.forEach(player => {
      player.previousRoundLocation = '村口';
      player.previousRoundLocationRound = 1;
    });
    game.players[0].previousRoundLocation = '山徑';
    game.players[0].previousRoundLocationRound = 1;
    game.usedClues = ['CLUE-12'];
    localStorage.setItem(key, JSON.stringify(game));
  }, STORAGE_KEY);
  await page.reload();

  await page.locator('#eventCardPicker .card-picker select').first().selectOption('EVENT-06');
  await page.locator('#eventCardPicker .card-picker button').first().click();
  await page.locator('#nextPhase').click();
  await expect(page.locator('#actionArea')).toBeVisible();
  await page.locator('#activePlayer').selectOption('0');
  await page.locator('[data-action="explore"]').click();

  // DOM order is location, main card, then the hidden legacy extra-card selector.
  const cardSelect = page.locator('#exploreCardPicker select').nth(1);
  await expect(cardSelect).toBeVisible();
  expect(browserErrors).toEqual([]);
  const candidateIds = await cardSelect.locator('option').evaluateAll(options =>
    options.map(option => option.value).filter(Boolean)
  );
  expect(candidateIds.sort()).toEqual([
    'CLUE-01', 'CLUE-02', 'CLUE-03', 'CLUE-04', 'CLUE-05', 'CLUE-06',
    'CLUE-07', 'CLUE-08', 'CLUE-09', 'CLUE-10', 'CLUE-11'
  ]);
  expect(candidateIds).not.toContain('CLUE-12');
  expect(candidateIds).not.toContain('ITEM-01');
  expect(candidateIds).not.toContain('MIND-01');

  await cardSelect.selectOption('CLUE-01');
  let saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(saved.eventResolution.choices.event06SelectedPlayerId).toBe(1);
  expect(saved.eventResolution.choices['EVENT-06:1'].cardId).toBe('CLUE-01');
  const savedPlace = saved.eventResolution.choices['EVENT-06:1'].place;

  await page.reload();
  saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(saved.eventResolution.choices.event06SelectedPlayerId).toBe(1);
  expect(saved.eventResolution.choices['EVENT-06:1'].cardId).toBe('CLUE-01');
  await expect(page.locator('#activePlayer')).toHaveValue('0');

  await page.locator('[data-action="explore"]').click();
  const restoredCardSelect = page.locator('#exploreCardPicker select').nth(1);
  await expect(restoredCardSelect).toHaveValue('CLUE-01');
  await expect(page.locator('#exploreCardPicker select').first()).toHaveValue(savedPlace);
  await page.locator('#exploreCardPicker button.primary-btn').click();
  expect(browserErrors).toEqual([]);

  const completed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(completed.players[0].clues.filter(id => id === 'CLUE-01')).toHaveLength(1);
  expect(completed.players[1].clues).not.toContain('CLUE-01');
  expect(completed.usedClues.filter(id => id === 'CLUE-01')).toHaveLength(1);
  expect(completed.eventResolution.lastPlayerResult.cardId).toBe('CLUE-01');
  expect(completed.eventResolution.lastPlayerResult.cardIds).toBeUndefined();
  expect(completed.players[0].actions.filter(action => action.eventId === 'EVENT-06')).toHaveLength(1);
});
