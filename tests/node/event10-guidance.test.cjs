const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const root = path.resolve(__dirname, '..', '..');
const source = fs.readFileSync(path.join(root, 'js/game/effects-events.js'), 'utf8');

function createState({ verified = null, sanity = [4, 4] } = {}) {
  const rule = {
    id: 'RULE-10',
    verified: verified !== null,
    result: verified === null ? null : verified ? 'valid' : 'invalid'
  };
  return {
    currentRound: 1,
    hiddenRules: [rule],
    verifiedRules: verified === true ? ['RULE-10'] : [],
    eventEffectsResolved: [],
    players: sanity.map((value, index) => ({
      id: index + 1,
      name: `玩家${index + 1}`,
      sanity: value,
      actions: []
    })),
    eventResolution: {
      eventId: 'EVENT-10', eventType: 'check_rule_10', round: 1,
      status: 'active', trigger: 'onReveal', pendingPlayerIds: [],
      currentPlayerIndex: 0, completedPlayerIds: [], choices: {},
      choiceOptions: [], completedTriggers: []
    }
  };
}

function createHarness(state, { commit = () => true } = {}) {
  const effects = {
    DATA: { clues: [], find: id => id === 'EVENT-10' ? { id, eventType: 'check_rule_10' } : null },
    STATE: { get: () => state, set: next => { Object.keys(state).forEach(key => delete state[key]); Object.assign(state, next); return true; } },
    getState: () => state,
    getPlayer: id => state.players.find(player => Number(player.id) === Number(id)) || null,
    snapshot: () => true,
    commit,
    result: (success, message, extra = {}) => ({ success, message, ...extra }),
    changeSanity(id, delta) {
      const player = this.getPlayer(id);
      if (!player) return this.result(false, 'missing player');
      player.sanity = Math.max(0, Math.min(4, player.sanity + delta));
      return this.result(true, 'sanity changed');
    },
    applyEventSanityLoss(id, amount) {
      const player = this.getPlayer(id);
      if (!player) return this.result(false, 'missing player');
      const actualLoss = Math.min(player.sanity, amount);
      player.sanity -= actualLoss;
      return this.result(true, 'sanity applied', { actualLoss });
    }
  };
  const context = { console: { log() {}, error() {}, warn() {} }, window: { NIGHTROAD_EFFECTS: effects, confirm: () => false } };
  vm.createContext(context);
  vm.runInContext(source, context);
  return { state, effects, reveal: () => effects.dispatchEvent('onReveal'), choose: (id, choice) => effects.submitEventChoice(id, choice) };
}

async function resolve(judgment, playerChoices, options = {}) {
  const h = createHarness(createState(options), options);
  const start = h.reveal();
  assert.equal(start.waiting, true);
  assert.deepEqual(Array.from(h.state.eventResolution.choiceOptions, option => option.value), ['true', 'false']);
  assert.equal(h.choose(1, judgment).success, true);
  assert.equal(h.state.eventResolution.event10Judgment, judgment === 'true');
  assert.equal(h.state.eventResolution.pendingPlayerIds.length, h.state.players.length);
  for (let i = 0; i < playerChoices.length; i += 1) {
    const result = h.choose(i + 1, playerChoices[i]);
    if (i < playerChoices.length - 1) assert.equal(result.success, true);
    else return { h, result, errorMessage: result.error?.message };
  }
  return { h };
}

test('本次判定為真：跟隨者扣 1 點，不跟隨者不扣，且不修改 RULE-10 驗證資料', async () => {
  const { h, result, errorMessage } = await resolve('true', ['follow', 'not-follow']);
  assert.equal(result.success, true, `${JSON.stringify(result)} ${errorMessage || ''}`);
  assert.deepEqual(h.state.players.map(player => player.sanity), [3, 4]);
  assert.equal(h.state.eventResolution.status, 'completed');
  assert.equal(h.state.hiddenRules[0].verified, false);
  assert.deepEqual(Array.from(h.state.verifiedRules), []);
  assert.equal(h.state.eventResolution.event10Judgment, true);
});

test('本次判定為假：不跟隨者扣 1 點，跟隨者不扣', async () => {
  const { h, result } = await resolve('false', ['not-follow', 'follow']);
  assert.equal(result.success, true);
  assert.deepEqual(h.state.players.map(player => player.sanity), [3, 4]);
  assert.equal(h.state.eventResolution.event10Judgment, false);
});

test('RULE-10 已驗證為真或假時，EVENT-10 都直接完成且不扣精神', () => {
  for (const verified of [true, false]) {
    const h = createHarness(createState({ verified, sanity: [2, 3] }));
    const result = h.reveal();
    assert.equal(result.success, true);
    assert.equal(h.state.eventResolution.status, 'completed');
    assert.deepEqual(h.state.players.map(player => player.sanity), [2, 3]);
    assert.equal(h.state.eventResolution.event10Judgment, undefined);
  }
});

test('主持人判定後可重載續接玩家隊列，處理中的玩家選擇保留且不重複扣精神', () => {
  const first = createHarness(createState({ sanity: [4, 4, 4] }));
  first.reveal();
  first.choose(1, 'true');
  first.choose(1, 'follow');
  const persisted = JSON.parse(JSON.stringify(first.state));
  assert.equal(persisted.eventResolution.event10Judgment, true);
  assert.equal(persisted.players[0].sanity, 4);
  assert.equal(persisted.eventResolution.currentPlayerIndex, 1);

  const resumed = createHarness(persisted);
  const resumeResult = resumed.effects.resumeEventResolution();
  assert.equal(resumeResult.waiting, true);
  assert.equal(resumed.state.eventResolution.currentPlayerIndex, 1);
  resumed.choose(2, 'not-follow');
  const completed = resumed.choose(3, 'follow');
  assert.equal(completed.success, true);
  assert.deepEqual(resumed.state.players.map(player => player.sanity), [3, 4, 3]);
  assert.equal(resumed.state.eventResolution.status, 'completed');
  assert.equal(resumed.state.eventResolution.event10PlayerChoices['1'], 'follow');
});

test('最終效果存檔失敗時不留下完成狀態或扣精神', () => {
  let commits = 0;
  const h = createHarness(createState({ sanity: [4] }), { commit: () => ++commits !== 5 });
  h.reveal();
  h.choose(1, 'true');
  const result = h.choose(1, 'follow');
  assert.equal(result.success, false);
  assert.equal(h.state.players[0].sanity, 4);
  assert.notEqual(h.state.eventResolution.status, 'completed');
  assert.equal(h.state.eventEffectsResolved.includes('EVENT-10-ROUND-1-TRIGGER-onReveal'), false);
  assert.equal(h.effects.resumeEventResolution().success, true);
  assert.equal(h.state.players[0].sanity, 3);
  assert.equal(h.state.eventResolution.status, 'completed');
});
