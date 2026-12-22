const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const source = fs.readFileSync(
  path.resolve(__dirname, '..', '..', 'js/game/effects-events.js'),
  'utf8'
);

function makeState({ verified = false, sanity = [4, 4, 4, 4, 4] } = {}) {
  return {
    currentRound: 1,
    currentPhase: 'event',
    eventEffectsResolved: [],
    usedMentalCards: [],
    pendingMentalPlayerId: null,
    pendingMentalReason: null,
    pendingMentalCardId: null,
    hiddenRules: [{ id: 'RULE-01', verified }],
    verifiedRules: verified ? ['RULE-01'] : [],
    players: sanity.map((value, index) => ({
      id: index + 1,
      name: `玩家 ${index + 1}`,
      role: '調查者',
      sanity: value,
      mentalEffects: [],
      actions: [],
      items: [],
      clues: [],
      specialAbility: { used: false }
    })),
    eventResolution: {
      eventId: 'EVENT-02',
      eventType: 'check_rule_01',
      round: 1,
      status: 'active',
      trigger: 'onReveal',
      pendingPlayerIds: [],
      currentPlayerIndex: 0,
      completedPlayerIds: [],
      choices: {},
      choiceOptions: [],
      completedTriggers: []
    }
  };
}

function makeHarness(state) {
  let current = state;
  const effects = {
    DATA: {
      clues: [],
      find(id) { return id === 'EVENT-02' ? { id, eventType: 'check_rule_01' } : null; }
    },
    STATE: {
      get() { return current; },
      set(next) { current = next; return true; }
    },
    getState() { return current; },
    getPlayer(id) { return current.players.find(player => player.id === Number(id)) || null; },
    snapshot() { return true; },
    commit() { return true; },
    changeSanity(id, amount) {
      const player = current.players.find(item => item.id === Number(id));
      if (!player) return { success: false, message: 'missing player' };
      player.sanity = Math.max(0, Math.min(4, player.sanity + amount));
      return { success: true, player, actualChange: amount };
    },
    result(success, message, extra = {}) { return { success, message, ...extra }; }
  };
  const context = {
    console: { log() {}, error() {}, warn() {} },
    window: { NIGHTROAD_EFFECTS: effects }
  };
  vm.createContext(context);
  vm.runInContext(source, context);

  return {
    effects,
    state: () => current,
    reveal() { return effects.dispatchEvent('onReveal', { skipSnapshot: true, deferSave: true }); },
    choose(playerId, value) { return effects.submitEventChoice(playerId, value); }
  };
}

test('RULE-01 未驗證時 EVENT-02 完成，不扣精神、不建立心理干擾隊列', () => {
  const harness = makeHarness(makeState());
  const result = harness.reveal();
  const state = harness.state();

  assert.equal(result.success, true);
  assert.equal(result.complete, true);
  assert.equal(state.eventResolution.status, 'completed');
  assert.deepEqual(state.players.map(player => player.sanity), [4, 4, 4, 4, 4]);
  assert.equal(state.pendingMentalPlayerId, null);
  assert.equal(state.usedMentalCards.length, 0);
});

test('RULE-01 已驗證且兩位玩家未遵守時各扣 1 點，只有扣後不高於 2 者進心理卡隊列', () => {
  const harness = makeHarness(makeState({ verified: true, sanity: [3, 3, 4, 4, 4] }));
  const initial = harness.reveal();
  assert.equal(initial.waiting, true);
  assert.equal(harness.state().eventResolution.queueKind, 'event-choice');

  for (let playerId = 1; playerId <= 5; playerId += 1) {
    const result = harness.choose(playerId, playerId <= 2 ? 'violated' : 'complied');
    assert.equal(result.success, true);
  }

  const state = harness.state();
  assert.deepEqual(state.players.map(player => player.sanity), [2, 2, 4, 4, 4]);
  assert.equal(state.eventResolution.status, 'waiting');
  assert.equal(state.eventResolution.queueKind, 'mental-card');
  assert.deepEqual(Array.from(state.eventResolution.pendingPlayerIds), [1, 2]);
  assert.equal(state.pendingMentalPlayerId, 1);
  assert.equal(state.usedMentalCards.length, 0);
});

test('RULE-01 違規扣除後仍高於 2 點者不進心理卡隊列', () => {
  const harness = makeHarness(makeState({ verified: true, sanity: [4, 4, 4, 4, 4] }));
  harness.reveal();
  for (let playerId = 1; playerId <= 5; playerId += 1) {
    harness.choose(playerId, playerId === 1 ? 'violated' : 'complied');
  }

  const state = harness.state();
  assert.equal(state.players[0].sanity, 3);
  assert.equal(state.eventResolution.status, 'completed');
  assert.equal(state.pendingMentalPlayerId, null);
  assert.equal(state.usedMentalCards.length, 0);
});
