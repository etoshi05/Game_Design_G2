const { test, expect } = require('@playwright/test');

const STORAGE_KEY = 'nightRoadHostGame_v3';

test('主持人隱藏規則清單依實際 RULE ID 顯示三種條件及判定結果', async ({ page }) => {
  await page.goto('/play.html');
  await page.locator('#playerCount').selectOption('5');
  const roles = page.locator('#playerSetupGrid .player-role-select');
  await expect(roles).toHaveCount(5);
  for (let index = 0; index < 5; index += 1) {
    await roles.nth(index).selectOption({ index: index + 1 });
  }
  await page.locator('#startGame').click();

  const game = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(game.hiddenRules).toHaveLength(10);
  expect(game.hiddenRules.filter(rule => rule.type === 'true')).toHaveLength(3);
  expect(game.hiddenRules.filter(rule => rule.type === 'false')).toHaveLength(4);
  const conditionalRules = game.hiddenRules.filter(rule => rule.type === 'conditional');
  expect(conditionalRules).toHaveLength(3);

  const expectedByCondition = {
    'player-sanity-lte': condition =>
      `\u7cbe\u795e\u503c\u5c0f\u65bc\u6216\u7b49\u65bc ${condition.value} \u9ede\u6642\u751f\u6548`,
    'player-has-clue': condition => {
      return `\u53d6\u5f97 ${condition.clueId}\u300c\u88ab\u907a\u5fd8\u7684\u8eca\u7968\u300d \u6642\u751f\u6548`;
    },
    'all-escape-conditions-met': () =>
      '\u9054\u6210\u4e09\u9805\u9003\u812b\u689d\u4ef6\u6642\u751f\u6548'
  };

  for (const rule of conditionalRules) {
    const row = page.locator('#ruleList .rule-item').filter({ hasText: rule.id });
    const result = rule.condition.result
      ? '\u7b26\u5408\u6642\u5224\u5b9a\u70ba\u771f'
      : '\u7b26\u5408\u6642\u5224\u5b9a\u70ba\u5047';
    const expectedTrigger = expectedByCondition[rule.condition.type](rule.condition);

    await expect(row.locator('.rule-type')).toHaveText('\u689d\u4ef6\u898f\u5247');
    await expect(row.locator('.rule-condition-details')).toContainText(expectedTrigger);
    await expect(row.locator('.rule-condition-details')).toContainText(result);
  }

  const idsWithConditions = conditionalRules.map(rule => rule.id);
  expect(new Set(idsWithConditions).size).toBe(3);
  expect(new Set(conditionalRules.map(rule => rule.condition.type))).toEqual(
    new Set(Object.keys(expectedByCondition))
  );
});
