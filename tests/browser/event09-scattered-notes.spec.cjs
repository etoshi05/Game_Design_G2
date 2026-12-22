const { test, expect } = require('@playwright/test');

const STORAGE_KEY = 'nightRoadHostGame_v3';
const OLD_HOUSE = '\u8001\u5c4b';
const ARCHIVE = '\u820a\u6a94\u6848\u5ba4';
const NON_EVENT_LOCATION = '\u6751\u53e3';

test.describe.configure({ mode: 'serial' });

async function startEvent09(page, { location = OLD_HOUSE, acquired = [], actedPlayerIndex = null } = {}) {
  const browserErrors = [];
  page.on('pageerror', error => browserErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') browserErrors.push(message.text());
  });

  await page.goto('/play.html');
  await page.locator('#playerCount').selectOption('5');
  const roles = page.locator('#playerSetupGrid .player-role-select');
  await expect(roles).toHaveCount(5);
  for (let index = 0; index < 5; index += 1) {
    await roles.nth(index).selectOption({ index: index + 1 });
  }
  await page.locator('#startGame').click();
  await expect(page.locator('#roundPanel')).toBeVisible();

  // Use a fresh Playwright context and seed only the requested fixture state.
  // EVENT-09 and all exploration actions are then performed through the host UI.
  await page.evaluate(({ key, playerLocation, acquiredIds, playerIndex }) => {
    const game = JSON.parse(localStorage.getItem(key));
    game.players.forEach(player => {
      player.actions = [];
      player.clues = [];
      player.location = playerLocation;
    });
    if (playerIndex !== null) {
      game.players[playerIndex].actions.push({
        round: game.currentRound,
        action: 'fixture-action'
      });
    }
    game.players[0].clues = [...acquiredIds];
    game.usedClues = [...acquiredIds];
    game.currentEvent = null;
    game.eventResolution = null;
    game.eventEffectsResolved = [];
    localStorage.setItem(key, JSON.stringify(game));
  }, { key: STORAGE_KEY, playerLocation: location, acquiredIds: acquired, playerIndex: actedPlayerIndex });
  await page.reload();

  await page.locator('#eventCardPicker .card-picker select').first().selectOption('EVENT-09');
  await page.locator('#eventCardPicker .card-picker button').first().click();
  await page.locator('#nextPhase').click();
  await expect(page.locator('#actionArea')).toBeVisible();
  return browserErrors;
}

async function openExplore(page) {
  await page.locator('[data-action="explore"]').click();
  const cardSelect = page.locator('#exploreCardPicker select').filter({ has: page.locator('option[value^="CLUE-"]') }).first();
  await expect(cardSelect).toBeVisible();
  return cardSelect;
}

async function candidateIds(cardSelect) {
  return cardSelect.locator('option').evaluateAll(options =>
    options.map(option => option.value).filter(value => value.startsWith('CLUE-'))
  );
}

async function submitExplore(page) {
  await page.locator('#exploreCardPicker button.primary-btn').click();
}

test('EVENT-09 A: unacquired CLUE-06 and CLUE-07 are the only priority candidates', async ({ page }) => {
  const browserErrors = await startEvent09(page);
  const cardSelect = await openExplore(page);
  const ids = await candidateIds(cardSelect);
  expect(ids.sort()).toEqual(['CLUE-06', 'CLUE-07']);
  const labels = await cardSelect.locator('option').evaluateAll(options =>
    options.filter(option => option.value.startsWith('CLUE-')).map(option => `${option.value} ${option.textContent}`)
  );
  expect(labels).toHaveLength(2);
  expect(labels.some(label => label.includes('CLUE-06'))).toBe(true);
  expect(labels.some(label => label.includes('CLUE-07'))).toBe(true);
  expect(labels.some(label => label.includes('\u5c71\u5f91\u5730\u5716'))).toBe(true);
  expect(labels.some(label => label.includes('\u6751\u53e3\u7d00\u9304'))).toBe(true);
  expect(browserErrors).toEqual([]);
});

test('EVENT-09 B: after one required clue is acquired, only the other remains and one is submitted', async ({ page }) => {
  const browserErrors = await startEvent09(page, { acquired: ['CLUE-06'] });
  const cardSelect = await openExplore(page);
  expect(await candidateIds(cardSelect)).toEqual(['CLUE-07']);
  await cardSelect.selectOption('CLUE-07');
  await submitExplore(page);

  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(saved.players[0].clues.filter(id => id === 'CLUE-07')).toHaveLength(1);
  expect(saved.usedClues.filter(id => id === 'CLUE-07')).toHaveLength(1);
  expect(saved.players[0].actions.filter(action => action.eventId === 'EVENT-09')).toHaveLength(1);
  expect(saved.players[0].actions.find(action => action.eventId === 'EVENT-09').cardIds).toEqual(['CLUE-07']);
  expect(browserErrors).toEqual([]);
});

test('EVENT-09 C: after both required clues, all unacquired formal general clues are candidates', async ({ page }) => {
  const browserErrors = await startEvent09(page, { acquired: ['CLUE-06', 'CLUE-07'] });
  const cardSelect = await openExplore(page);
  const ids = await candidateIds(cardSelect);
  expect(ids.sort()).toEqual([
    'CLUE-01', 'CLUE-02', 'CLUE-03', 'CLUE-04', 'CLUE-05',
    'CLUE-08', 'CLUE-09', 'CLUE-10', 'CLUE-11', 'CLUE-12'
  ]);
  for (const id of ['CLUE-01', 'CLUE-02', 'CLUE-03', 'CLUE-04', 'CLUE-05']) {
    expect(ids).toContain(id);
  }
  expect(ids).not.toContain('ITEM-01');
  expect(ids).not.toContain('MIND-01');
  expect(ids.some(id => id.startsWith('RULE-'))).toBe(false);
  expect(browserErrors).toEqual([]);
});

test('EVENT-09 D: exploration outside 老屋 and 舊檔案室 does not receive EVENT-09 handling', async ({ page }) => {
  const browserErrors = await startEvent09(page, { location: NON_EVENT_LOCATION });
  const beforeExplore = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(beforeExplore.players[0].location).toBe(NON_EVENT_LOCATION);
  const cardSelect = await openExplore(page);
  const placeSelect = page.locator('#exploreCardPicker select').first();
  await placeSelect.selectOption(NON_EVENT_LOCATION);
  await expect(placeSelect).toHaveValue(NON_EVENT_LOCATION);
  await cardSelect.selectOption('CLUE-06');
  await submitExplore(page);

  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  const action = saved.players[0].actions.find(item => item.action === '\u63a2\u7d22');
  expect(action).toBeTruthy();
  expect(action.eventId).toBeUndefined();
  expect(action.place).toBe(NON_EVENT_LOCATION);
  expect(saved.players[0].clues).toContain('CLUE-06');
  expect(browserErrors).toEqual([]);
});

test('EVENT-09 E: player and clue selection restore after reload, then submit once', async ({ page }) => {
  const browserErrors = await startEvent09(page, {
    location: ARCHIVE,
    acquired: ['CLUE-06', 'CLUE-07'],
    actedPlayerIndex: 0
  });
  await expect(page.locator('#activePlayer')).toHaveValue('1');
  const cardSelect = await openExplore(page);
  await expect(page.locator('#activePlayer')).toHaveValue('1');
  await cardSelect.selectOption('CLUE-01');
  const beforeReload = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(
    beforeReload.eventResolution.choices.event09SelectedPlayerId,
    JSON.stringify({ activeValue: await page.locator('#activePlayer').inputValue(), players: beforeReload.players.map(player => player.id) })
  ).toBe(beforeReload.players[1].id);
  expect(beforeReload.eventResolution.choices[`EVENT-09:${beforeReload.players[1].id}`].cardId).toBe('CLUE-01');
  await expect(page.locator('#activePlayer')).toHaveValue('1');
  await page.reload();

  await expect(page.locator('#actionArea')).toBeVisible();
  await expect(page.locator('#activePlayer')).toHaveValue('1');
  await page.locator('[data-action="explore"]').click();
  const restoredCardSelect = page.locator('#exploreCardPicker select').filter({ has: page.locator('option[value^="CLUE-"]') }).first();
  await expect(restoredCardSelect).toHaveValue('CLUE-01');
  await submitExplore(page);

  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(saved.players[1].clues.filter(id => id === 'CLUE-01')).toHaveLength(1);
  expect(saved.usedClues.filter(id => id === 'CLUE-01')).toHaveLength(1);
  expect(saved.players[1].actions.filter(action => action.eventId === 'EVENT-09')).toHaveLength(1);
  expect(browserErrors).toEqual([]);
});

test('EVENT-09 F: one submit and subsequent reload never duplicate a clue or action', async ({ page }) => {
  const browserErrors = await startEvent09(page);
  const cardSelect = await openExplore(page);
  await cardSelect.selectOption('CLUE-06');
  await page.locator('#exploreCardPicker button.primary-btn').click({ clickCount: 2 });

  let saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(saved.players[0].clues.filter(id => id === 'CLUE-06')).toHaveLength(1);
  expect(saved.usedClues.filter(id => id === 'CLUE-06')).toHaveLength(1);
  expect(saved.players[0].actions.filter(action => action.eventId === 'EVENT-09')).toHaveLength(1);

  await page.reload();
  saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(saved.players[0].clues.filter(id => id === 'CLUE-06')).toHaveLength(1);
  expect(saved.usedClues.filter(id => id === 'CLUE-06')).toHaveLength(1);
  expect(saved.players[0].actions.filter(action => action.eventId === 'EVENT-09')).toHaveLength(1);
  expect(browserErrors).toEqual([]);
});
