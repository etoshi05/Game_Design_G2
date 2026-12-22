const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const root = path.resolve(__dirname, '..', '..');
const effectsSource = fs.readFileSync(path.join(root, 'js/game/effects-events.js'), 'utf8');

function createState(sanityValues, gameStatus = 'ongoing') {
  return {
    currentRound: 2,
    gameStatus,
    eventEffectsResolved: [],
    players: sanityValues.map((sanity, index) => ({
      id: index + 1,
      name: `玩家 ${index + 1}`,
      sanity,
      escaped: gameStatus === 'won',
      actions: []
    })),
    eventResolution: {
      eventId: 'EVENT-12',
      eventType: 'final_countdown',
      round: 2,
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

function createHarness(initialState) {
  let state = initialState;
  const effects = {
    DATA: {
      clues: [],
      find(id) { return id === 'EVENT-12' ? { id, eventType: 'final_countdown' } : null; }
    },
    STATE: {
      get() { return state; },
      set(nextState) { state = nextState; return true; }
    },
    getState() { return state; },
    getPlayer(id) { return state.players.find(player => Number(player.id) === Number(id)) || null; },
    snapshot() { return true; },
    commit() { return true; },
    result(success, message, extra = {}) { return { success, message, ...extra }; }
  };
  const context = {
    console: { log() {}, error() {}, warn() {} },
    window: { NIGHTROAD_EFFECTS: effects }
  };
  vm.createContext(context);
  vm.runInContext(effectsSource, context);
  return {
    effects,
    getState() { return state; },
    reveal() { return effects.dispatchEvent('onReveal', { skipSnapshot: true, deferSave: true }); },
    roundEnd() { return effects.dispatchEvent('roundEnd', { skipSnapshot: true, deferSave: true }); }
  };
}

test('抽到 EVENT-12 時只保存待結算狀態，不立即扣精神', () => {
  const h = createHarness(createState([4, 2, 0]));
  const result = h.reveal();
  assert.equal(result.success, true);
  assert.deepEqual(Array.from(h.getState().players, player => player.sanity), [4, 2, 0]);
  assert.equal(h.getState().eventResolution.status, 'active');
  assert.equal(h.getState().eventResolution.event12Pending, true);
  assert.equal(h.getState().eventResolution.event12Resolved, false);
});

test('回合結束且未成功逃離時全隊各減 1，精神值最低為 0，只執行一次', () => {
  const h = createHarness(createState([4, 2, 1, 0, 3]));
  h.reveal();
  const first = h.roundEnd();
  assert.equal(first.success, true);
  assert.deepEqual(Array.from(h.getState().players, player => player.sanity), [3, 1, 0, 0, 2]);
  assert.equal(h.getState().eventResolution.event12EffectApplied, true);
  assert.equal(h.getState().eventResolution.status, 'completed');
  assert.equal(h.roundEnd().success, false);
  assert.deepEqual(Array.from(h.getState().players, player => player.sanity), [3, 1, 0, 0, 2]);
});

test('全隊成功逃離後保存略過狀態，不扣精神', () => {
  const h = createHarness(createState([4, 2, 0], 'won'));
  h.reveal();
  const result = h.roundEnd();
  assert.equal(result.success, true);
  assert.deepEqual(Array.from(h.getState().players, player => player.sanity), [4, 2, 0]);
  assert.equal(h.getState().eventResolution.event12Skipped, true);
  assert.equal(h.getState().eventResolution.event12EffectApplied, false);
  assert.equal(h.getState().eventResolution.event12Outcome, 'escaped');
});

test('結算前重新載入可續接；扣除後重新載入不會再次扣除', () => {
  const beforeReload = createHarness(createState([2, 0]));
  beforeReload.reveal();
  const reloaded = createHarness(JSON.parse(JSON.stringify(beforeReload.getState())));
  assert.equal(reloaded.getState().eventResolution.event12Resolved, false);
  reloaded.roundEnd();
  assert.deepEqual(Array.from(reloaded.getState().players, player => player.sanity), [1, 0]);

  const afterReload = createHarness(JSON.parse(JSON.stringify(reloaded.getState())));
  assert.equal(afterReload.roundEnd().success, false);
  assert.deepEqual(Array.from(afterReload.getState().players, player => player.sanity), [1, 0]);
});
