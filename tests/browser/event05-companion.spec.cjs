const { test, expect } = require('@playwright/test');

const STORAGE_KEY = 'nightRoadHostGame_v3';

async function startEvent05(page, { actedPlayerIndex = null } = {}) {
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

  // Seed only isolated test preconditions. EVENT-05 is selected and resolved through the UI.
  if (actedPlayerIndex !== null) {
    await page.evaluate(({ key, playerIndex }) => {
      const game = JSON.parse(localStorage.getItem(key));
      game.players[playerIndex].actions.push({
        round: game.currentRound,
        action: 'fixture-action'
      });
      localStorage.setItem(key, JSON.stringify(game));
    }, { key: STORAGE_KEY, playerIndex: actedPlayerIndex });
    await page.reload();
  }

  await page.locator('#eventCardPicker .card-picker select').first().selectOption('EVENT-05');
  await page.locator('#eventCardPicker .card-picker button').first().click();
  await expect(page.locator('#eventCardResult .card-picker select')).toBeVisible();
  return browserErrors;
}

async function selectEvent05Choice(page, value) {
  const select = page.locator('#eventCardResult .card-picker select');
  await select.selectOption(value);
  await page.locator('#eventCardResult .card-picker button').click();
}

async function seedFixedRandomTarget(page, randomValue) {
  // Fix only the browser RNG before the visible "no one investigates" choice.
  // The effect itself is still dispatched by the host UI.
  await page.evaluate(value => {
    Math.random = () => value;
  }, randomValue);
}

test('EVENT-05 A: host-selected unacted investigator spends one action, with no sanity loss', async ({ page }) => {
  const browserErrors = await startEvent05(page);
  const before = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  const select = page.locator('#eventCardResult .card-picker select');
  const investigatorOption = await select.locator('option').evaluateAll(options =>
    options.find(option => option.value.startsWith('investigate:'))?.value || null
  );
  expect(investigatorOption).not.toBeNull();
  const selectedPlayerId = Number(investigatorOption.split(':')[1]);

  await selectEvent05Choice(page, investigatorOption);
  const after = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(after.players.map(player => player.sanity)).toEqual(before.players.map(player => player.sanity));
  const investigator = after.players.find(player => Number(player.id) === selectedPlayerId);
  expect(investigator.actions.filter(action => action.eventId === 'EVENT-05')).toHaveLength(1);
  expect(investigator.actions.find(action => action.eventId === 'EVENT-05').choice).toBe('investigate');
  expect(after.eventResolution.status).toBe('completed');
  expect(after.eventResolution.randomPenaltyPlayerId).toBeUndefined();
  expect(browserErrors).toEqual([]);
});

test('EVENT-05 B: no investigator costs one sanity to exactly one randomly selected player', async ({ page }) => {
  const browserErrors = await startEvent05(page);
  const before = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  await seedFixedRandomTarget(page, 0.4);
  await selectEvent05Choice(page, 'none');

  const after = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  const targetId = after.eventResolution.randomPenaltyPlayerId;
  expect(targetId).toBe(before.players[2].id);
  expect(after.players.map(player => player.sanity)).toEqual([4, 4, 3, 4, 4]);
  expect(after.players.filter(player => player.sanity < 4)).toHaveLength(1);
  expect(after.eventResolution.status).toBe('completed');
  expect(browserErrors).toEqual([]);
});

test('EVENT-05 C: selected random target and penalty remain fixed after immediate reload', async ({ page }) => {
  const browserErrors = await startEvent05(page);
  await seedFixedRandomTarget(page, 0.8);
  await selectEvent05Choice(page, 'none');

  const committed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  const targetId = committed.eventResolution.randomPenaltyPlayerId;
  const sanityAfterPenalty = committed.players.map(player => player.sanity);
  expect(targetId).toBe(committed.players[4].id);
  expect(committed.eventResolution.status).toBe('completed');

  await page.reload();
  const resumed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(resumed.eventResolution.randomPenaltyPlayerId).toBe(targetId);
  expect(resumed.players.map(player => player.sanity)).toEqual(sanityAfterPenalty);
  expect(resumed.players.filter(player => player.actions.some(action => action.eventId === 'EVENT-05'))).toHaveLength(0);
  await expect(page.locator('#eventCardResult')).toContainText('\u4e8b\u4ef6\u7d50\u7b97\u5b8c\u6210');
  expect(browserErrors).toEqual([]);
});

test('EVENT-05 D: completed event reload does not apply another sanity loss', async ({ page }) => {
  const browserErrors = await startEvent05(page);
  await seedFixedRandomTarget(page, 0.2);
  await selectEvent05Choice(page, 'none');

  const committed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  const targetId = committed.eventResolution.randomPenaltyPlayerId;
  const sanityAfterPenalty = committed.players.map(player => player.sanity);
  const actionsAfterPenalty = committed.players.map(player => player.actions.length);
  await page.reload();

  const resumed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(resumed.eventResolution.randomPenaltyPlayerId).toBe(targetId);
  expect(resumed.players.map(player => player.sanity)).toEqual(sanityAfterPenalty);
  expect(resumed.players.map(player => player.actions.length)).toEqual(actionsAfterPenalty);
  expect(browserErrors).toEqual([]);
});

test('EVENT-05 E: already-acted player is absent from investigator choices', async ({ page }) => {
  const browserErrors = await startEvent05(page, { actedPlayerIndex: 1 });
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  const actedPlayerId = saved.players[1].id;
  const select = page.locator('#eventCardResult .card-picker select');
  const choices = await select.locator('option').evaluateAll(options => options.map(option => option.value));

  expect(choices).not.toContain(`investigate:${actedPlayerId}`);
  await expect(select).toHaveValue('');
  await page.locator('#eventCardResult .card-picker button').click();
  const afterEmptySubmit = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(afterEmptySubmit.eventResolution.status).toBe('waiting');
  expect(Object.keys(afterEmptySubmit.eventResolution.choices)).toHaveLength(0);
  expect(afterEmptySubmit.players[1].actions).toHaveLength(1);
  expect(browserErrors).toEqual([]);
});
