const { test, expect } = require('@playwright/test');

const STORAGE_KEY = 'nightRoadHostGame_v3';
const MOUNTAIN = '\u5c71\u5f91';
const OLD_HOUSE = '\u8001\u5c4b';

async function startFreshGame(page, { items = [], clues = [], playerLocation = MOUNTAIN } = {}) {
  const browserErrors = [];
  page.on('pageerror', error => browserErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') browserErrors.push(message.text());
  });

  await page.goto('/play.html');
  await page.locator('#playerCount').selectOption('5');
  const roles = page.locator('#playerSetupGrid .player-role-select');
  await expect(roles).toHaveCount(5);
  for (let index = 0; index < 5; index += 1) await roles.nth(index).selectOption({ index: index + 1 });
  await page.locator('#startGame').click();
  await expect(page.locator('#roundPanel')).toBeVisible();

  // Fixture setup only. Every game action below is performed through the host UI.
  await page.evaluate(({ key, itemIds, clueIds, location }) => {
    const game = JSON.parse(localStorage.getItem(key));
    game.players[0].items = [...itemIds];
    game.players[0].clues = [...clueIds];
    game.players[0].location = location;
    game.players[0].actions = [];
    game.usedItems = [];
    game.usedClues = [...clueIds];
    game.currentEvent = null;
    game.eventResolution = null;
    game.eventEffectsResolved = [];
    localStorage.setItem(key, JSON.stringify(game));
  }, { key: STORAGE_KEY, itemIds: items, clueIds: clues, location: playerLocation });
  await page.reload();

  await page.locator('#eventCardPicker .card-picker select').first().selectOption('EVENT-04');
  await page.locator('#eventCardPicker .card-picker button').first().click();
  await page.locator('#nextPhase').click();
  await expect(page.locator('#actionArea')).toBeVisible();
  await page.locator('#activePlayer').selectOption('0');
  return browserErrors;
}

async function openExplore(page, destination) {
  await page.locator('[data-action="explore"]').click();
  const selects = page.locator('#exploreCardPicker select');
  const actualPlaceIndex = await selects.evaluateAll((nodes, target) => nodes.findIndex(select =>
    [...select.options].some(option => option.value === target)
  ), destination);
  expect(actualPlaceIndex).toBeGreaterThanOrEqual(0);
  await selects.nth(actualPlaceIndex).selectOption(destination);

  const cardIndex = await selects.evaluateAll(nodes => nodes.findIndex(select =>
    [...select.options].some(option => option.value.startsWith('CLUE-'))
  ));
  expect(cardIndex).toBeGreaterThanOrEqual(0);
  const cardSelect = selects.nth(cardIndex);
  const firstClue = await cardSelect.locator('option').evaluateAll(options =>
    options.find(option => option.value.startsWith('CLUE-'))?.value || null
  );
  expect(firstClue).not.toBeNull();
  await cardSelect.selectOption(firstClue);
  return firstClue;
}

async function submitExplore(page) {
  await page.locator('#exploreCardPicker button.primary-btn').click();
}

test('EVENT-04 A: without ITEM-05, mountain exploration is blocked', async ({ page }) => {
  const browserErrors = await startFreshGame(page);
  const before = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(before.players[0].items).not.toContain('ITEM-05');
  await openExplore(page, MOUNTAIN);
  await submitExplore(page);

  await expect(page.locator('#actionResult')).toContainText('ITEM-05');
  const after = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(after.players[0].actions).toHaveLength(0);
  expect(after.players[0].clues).toEqual(before.players[0].clues);
  expect(after.players[0].sanity).toBe(before.players[0].sanity);
  expect(browserErrors).toEqual([]);
});

test('EVENT-04 B: mountain exploration consumes ITEM-05 in the committed action', async ({ page }) => {
  const browserErrors = await startFreshGame(page, { items: ['ITEM-05'] });
  const cardId = await openExplore(page, MOUNTAIN);
  await submitExplore(page);

  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(saved.players[0].items).not.toContain('ITEM-05');
  expect(saved.usedItems.filter(id => id === 'ITEM-05')).toHaveLength(1);
  const eventAction = saved.players[0].actions.find(action => action.eventId === 'EVENT-04');
  expect(eventAction).toBeTruthy();
  expect(eventAction.place).toBe(MOUNTAIN);
  expect(eventAction.consumedItems).toEqual(['ITEM-05']);
  expect(saved.eventResolution.lastPlayerResult.consumedItemId).toBe('ITEM-05');
  expect(saved.players[0].clues.filter(id => id === cardId)).toHaveLength(1);
  expect(browserErrors).toEqual([]);
});

test('EVENT-04 C: no ITEM-05 still allows exploration at another location', async ({ page }) => {
  const browserErrors = await startFreshGame(page, { playerLocation: OLD_HOUSE });
  const cardId = await openExplore(page, OLD_HOUSE);
  await submitExplore(page);

  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(saved.players[0].items).not.toContain('ITEM-05');
  expect(saved.players[0].location).toBe(OLD_HOUSE);
  expect(saved.players[0].clues).toContain(cardId);
  expect(saved.players[0].actions.length).toBeGreaterThan(0);
  expect(browserErrors).toEqual([]);
});

test('EVENT-04 D: CLUE-08 broken marker does not replace ITEM-05', async ({ page }) => {
  const browserErrors = await startFreshGame(page, { clues: ['CLUE-08'] });
  const before = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(before.players[0].clues).toContain('CLUE-08');
  expect(before.players[0].items).not.toContain('ITEM-05');
  await openExplore(page, MOUNTAIN);
  await submitExplore(page);

  await expect(page.locator('#actionResult')).toContainText('ITEM-05');
  const after = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(after.players[0].actions).toHaveLength(0);
  expect(after.players[0].clues).toEqual(before.players[0].clues);
  expect(after.usedClues).toEqual(before.usedClues);
  expect(browserErrors).toEqual([]);
});

test('EVENT-04 E: consuming ITEM-05 once does not protect another mountain exploration', async ({ page }) => {
  const browserErrors = await startFreshGame(page, { items: ['ITEM-05'] });
  await openExplore(page, MOUNTAIN);
  await submitExplore(page);

  let saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(saved.players[0].items).not.toContain('ITEM-05');
  await page.locator('#activePlayer').selectOption('1');
  await openExplore(page, MOUNTAIN);
  await submitExplore(page);

  await expect(page.locator('#actionResult')).toContainText('ITEM-05');
  saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(saved.players[0].actions.filter(action => action.eventId === 'EVENT-04')).toHaveLength(1);
  expect(saved.players[1].actions).toHaveLength(0);
  expect(saved.players[1].clues).toHaveLength(0);
  expect(browserErrors).toEqual([]);
});

test('EVENT-04 F: reload does not duplicate ITEM-05 consumption or clue acquisition', async ({ page }) => {
  const browserErrors = await startFreshGame(page, { items: ['ITEM-05'] });
  await openExplore(page, MOUNTAIN);
  const before = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(before.players[0].items).toContain('ITEM-05');
  expect(before.usedItems).not.toContain('ITEM-05');
  expect(before.players[0].actions).toHaveLength(0);

  await page.reload();
  await expect(page.locator('#actionArea')).toBeVisible();
  await page.locator('#activePlayer').selectOption('0');
  const cardId = await openExplore(page, MOUNTAIN);
  await submitExplore(page);

  let after = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(after.players[0].items).not.toContain('ITEM-05');
  expect(after.usedItems.filter(id => id === 'ITEM-05')).toHaveLength(1);
  expect(after.players[0].clues.filter(id => id === cardId)).toHaveLength(1);
  expect(after.players[0].actions.filter(action => action.eventId === 'EVENT-04')).toHaveLength(1);

  await page.reload();
  after = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(after.usedItems.filter(id => id === 'ITEM-05')).toHaveLength(1);
  expect(after.players[0].clues.filter(id => id === cardId)).toHaveLength(1);
  expect(after.players[0].actions.filter(action => action.eventId === 'EVENT-04')).toHaveLength(1);
  expect(browserErrors).toEqual([]);
});
