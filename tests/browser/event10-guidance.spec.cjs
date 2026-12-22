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

async function setRule10Verified(page, verified) {
  await page.evaluate(({ key, isVerified }) => {
    const game = JSON.parse(localStorage.getItem(key));
    const rule = game.hiddenRules.find(item => item.id === 'RULE-10');
    rule.verified = true;
    rule.result = isVerified ? 'valid' : 'invalid';
    game.verifiedRules = isVerified ? ['RULE-10'] : [];
    localStorage.setItem(key, JSON.stringify(game));
  }, { key: STORAGE_KEY, isVerified: verified });
  await page.reload();
}

async function revealEvent10(page) {
  await page.locator('#eventCardPicker .card-picker select').first().selectOption('EVENT-10');
  await page.locator('#eventCardPicker .card-picker button').first().click();
}

async function chooseEvent10(page, value) {
  await expect(page.locator('#eventCardResult select[data-event10-select]')).toBeVisible();
  await page.locator('#eventCardResult select[data-event10-select]').selectOption(value);
  await page.locator('#eventCardResult button[data-event10-confirm]').click();
}

test('EVENT-10 真規則方向：跟隨扣精神、不跟隨不扣；重整續接並可推進階段', async ({ page }) => {
  await startFreshGame(page);
  await revealEvent10(page);
  await expect(page.locator('#eventCardResult [data-event10-stage="host-judgment"]')).toBeVisible();
  await chooseEvent10(page, 'true');
  await expect(page.locator('#eventCardResult [data-event10-stage="player-choice"]')).toBeVisible();

  await chooseEvent10(page, 'follow');
  let mid = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(mid.eventResolution.event10Judgment).toBe(true);
  expect(mid.eventResolution.currentPlayerIndex).toBe(1);
  expect(mid.eventResolution.choices['1']).toBe('follow');
  expect(mid.players.map(player => player.sanity)).toEqual([4, 4, 4, 4, 4]);

  await page.reload();
  await expect(page.locator('#eventCardResult [data-event10-stage="player-choice"]')).toBeVisible();
  mid = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(mid.eventResolution.event10Judgment).toBe(true);
  expect(mid.eventResolution.currentPlayerIndex).toBe(1);
  expect(mid.eventResolution.choices['1']).toBe('follow');

  for (const choice of ['not-follow', 'not-follow', 'follow', 'follow']) {
    await chooseEvent10(page, choice);
  }
  const completed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(completed.players.map(player => player.sanity)).toEqual([3, 4, 4, 3, 3]);
  expect(completed.eventResolution.status).toBe('completed');
  expect(completed.hiddenRules.find(rule => rule.id === 'RULE-10').verified).toBe(false);
  expect(completed.verifiedRules).toEqual([]);
  await expect(page.locator('#nextPhase')).toBeEnabled();
  await page.locator('#nextPhase').click();
  await expect(page.locator('#actionArea')).toBeVisible();
});

test('EVENT-10 假規則方向：不跟隨扣精神、跟隨不扣', async ({ page }) => {
  await startFreshGame(page);
  await revealEvent10(page);
  await chooseEvent10(page, 'false');
  for (const choice of ['not-follow', 'follow', 'follow', 'not-follow', 'not-follow']) {
    await chooseEvent10(page, choice);
  }
  const completed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(completed.players.map(player => player.sanity)).toEqual([3, 4, 4, 3, 3]);
  expect(completed.eventResolution.event10Judgment).toBe(false);
  expect(completed.eventResolution.status).toBe('completed');
});

for (const verified of [true, false]) {
  test(`RULE-10 已驗證為 ${verified ? '真' : '假'} 時 EVENT-10 直接完成`, async ({ page }) => {
    await startFreshGame(page);
    await setRule10Verified(page, verified);
    await revealEvent10(page);
    const completed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
    expect(completed.eventResolution.status).toBe('completed');
    expect(completed.eventResolution.event10Judgment).toBeUndefined();
    expect(completed.players.map(player => player.sanity)).toEqual([4, 4, 4, 4, 4]);
    await expect(page.locator('#eventCardResult select[data-event10-select]')).toHaveCount(0);
    await expect(page.locator('#nextPhase')).toBeEnabled();
  });
}
