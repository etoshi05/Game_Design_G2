const { test, expect } = require('@playwright/test');

const STORAGE_KEY = 'nightRoadHostGame_v3';

async function startFreshGame(page) {
  await page.goto('/play.html');
  await page.locator('#playerCount').selectOption('5');
  const roles = page.locator('#playerSetupGrid .player-role-select');
  await expect(roles).toHaveCount(5);
  for (let index = 0; index < 5; index += 1) await roles.nth(index).selectOption({ index: index + 1 });
  await page.locator('#startGame').click();
  await expect(page.locator('#roundPanel')).toBeVisible();
}

async function seedRound(page, round, sanity, { escapeReady = false } = {}) {
  await page.evaluate(({ key, roundNumber, values, ready }) => {
    const game = JSON.parse(localStorage.getItem(key));
    game.currentRound = roundNumber;
    game.currentPhase = 'event';
    game.currentEvent = null;
    game.eventResolution = null;
    game.eventEffectsResolved = [];
    game.gameStatus = 'ongoing';
    game.endingType = null;
    game.endedAt = null;
    game.endingRound = null;
    game.players.forEach((player, index) => {
      player.sanity = values[index];
      player.escaped = false;
      player.actions = ready ? [] : [{ round: roundNumber, action: 'rest' }];
    });
    if (ready) {
      game.verifiedRules = ['RULE-01', 'RULE-02'];
      game.escapeClues = ['CLUE-06', 'CLUE-07'];
      game.exitToken = true;
    }
    localStorage.setItem(key, JSON.stringify(game));
  }, { key: STORAGE_KEY, roundNumber: round, values: sanity, ready: escapeReady });
  await page.reload();
}

async function revealEvent12(page) {
  await page.locator('#eventCardPicker .card-picker select').first().selectOption('EVENT-12');
  await page.locator('#eventCardPicker .card-picker button').first().click();
  const state = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(state.eventResolution.event12Pending).toBe(true);
  expect(state.eventResolution.event12Resolved).toBe(false);
}

async function advanceToActions(page) {
  await page.locator('#nextPhase').click();
  await expect(page.locator('#actionArea')).toBeVisible();
}

async function advanceToSettlement(page) {
  await page.locator('#nextPhase').click();
  await expect(page.locator('.phase-item[data-phase="settlement"]')).toHaveClass(/active/);
}

test('EVENT-12 在未成功逃離的回合結束時全隊扣 1，重整前後都不重複', async ({ page }) => {
  await startFreshGame(page);
  await seedRound(page, 2, [4, 2, 1, 0, 3]);
  await revealEvent12(page);
  expect((await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY)).players.map(player => player.sanity))
    .toEqual([4, 2, 1, 0, 3]);

  await advanceToActions(page);
  await advanceToSettlement(page);
  await page.reload();
  const beforeSettlement = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(beforeSettlement.eventResolution.event12Resolved).toBe(false);
  expect(beforeSettlement.currentPhase).toBe('settlement');

  await page.locator('#nextPhase').click();
  let completed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(completed.players.map(player => player.sanity)).toEqual([3, 1, 0, 0, 2]);
  expect(completed.eventResolution.event12EffectApplied).toBe(true);
  expect(completed.eventResolution.event12Outcome).toBe('countdown');
  expect(completed.eventResolution.status).toBe('completed');

  await page.reload();
  completed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(completed.players.map(player => player.sanity)).toEqual([3, 1, 0, 0, 2]);
  expect(completed.eventResolution.event12Resolved).toBe(true);
});

test('EVENT-12 在第六回合失敗判定後扣除精神並保留失敗結局', async ({ page }) => {
  await startFreshGame(page);
  await seedRound(page, 6, [4, 3, 2, 1, 0]);
  await revealEvent12(page);
  await advanceToActions(page);
  await advanceToSettlement(page);
  await page.locator('#nextPhase').click();

  const failed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(failed.gameStatus).toBe('lost');
  expect(failed.endingType).toBe('failed');
  expect(failed.players.map(player => player.sanity)).toEqual([3, 2, 1, 0, 0]);
  expect(failed.eventResolution.event12EffectApplied).toBe(true);

  await page.reload();
  const restored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(restored.gameStatus).toBe('lost');
  expect(restored.players.map(player => player.sanity)).toEqual([3, 2, 1, 0, 0]);
});

test('全隊經主持人 UI 正式逃離後略過 EVENT-12，重整仍不扣精神', async ({ page }) => {
  await startFreshGame(page);
  await seedRound(page, 2, [4, 3, 2, 1, 0], { escapeReady: true });
  await revealEvent12(page);
  await advanceToActions(page);

  for (let index = 0; index < 5; index += 1) {
    await page.locator('#activePlayer').selectOption(String(index));
    await page.locator('[data-action="escape"]').click();
  }

  const won = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(won.gameStatus).toBe('won');
  expect(won.players.every(player => player.escaped)).toBe(true);
  expect(won.players.map(player => player.sanity)).toEqual([4, 3, 2, 1, 0]);
  expect(won.eventResolution.event12Skipped).toBe(true);
  expect(won.eventResolution.event12EffectApplied).toBe(false);
  expect(won.eventResolution.event12Outcome).toBe('escaped');

  await page.reload();
  const restored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(restored.gameStatus).toBe('won');
  expect(restored.players.map(player => player.sanity)).toEqual([4, 3, 2, 1, 0]);
  expect(restored.eventResolution.event12Skipped).toBe(true);
});
