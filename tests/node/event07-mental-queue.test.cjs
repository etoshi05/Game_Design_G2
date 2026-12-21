const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const root = path.resolve(__dirname, '..', '..');
const effectsSource = fs.readFileSync(path.join(root, 'js/game/effects-events.js'), 'utf8');

function createState(sanityValues = []) {
  return {
    currentRound: 1,
    eventEffectsResolved: [],
    pendingMentalPlayerId: null,
    pendingMentalReason: null,
    pendingMentalCardId: null,
    players: sanityValues.map((sanity, index) => ({
      id: index + 1,
      name: `玩家 ${index + 1}`,
      sanity,
      mentalEffects: [],
      actions: []
    })),
    eventResolution: {
      eventId: 'EVENT-07',
      eventType: 'low_sanity_interference',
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

function createHarness(initialState, commitResult = true) {
  let state = initialState;
  const effects = {
    DATA: {
      clues: [],
      find(id) {
        return id === 'EVENT-07'
          ? { id, eventType: 'low_sanity_interference' }
          : null;
      }
    },
    STATE: {
      get() { return state; },
      set(nextState) { state = nextState; return true; }
    },
    getState() { return state; },
    getPlayer(id) { return state.players.find(player => Number(player.id) === Number(id)) || null; },
    snapshot() { return true; },
    commit() { return commitResult; },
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
    reveal(options = {}) {
      return effects.dispatchEvent('onReveal', options);
    }
  };
}

test('精神值全部大於 2 時 EVENT-07 完成且不建立玩家隊列', () => {
  const harness = createHarness(createState([4, 3]));
  const result = harness.reveal({ skipSnapshot: true, deferSave: true });
  const state = harness.getState();

  assert.equal(result.success, true);
  assert.equal(result.complete, true);
  assert.equal(state.eventResolution.status, 'completed');
  assert.deepEqual(Array.from(state.eventResolution.pendingPlayerIds), []);
  assert.equal(state.pendingMentalPlayerId, null);
  assert.equal(state.eventEffectsResolved.includes('EVENT-07-ROUND-1-TRIGGER-onReveal'), true);
});

test('精神值 0、1、2 的玩家逐位進入隊列，3、4 不進入', () => {
  const harness = createHarness(createState([4, 3, 2, 1, 0]));
  const result = harness.reveal({ skipSnapshot: true, deferSave: true });
  const state = harness.getState();

  assert.equal(result.success, true);
  assert.equal(result.waiting, true);
  assert.equal(state.eventResolution.queueKind, 'mental-card');
  assert.deepEqual(Array.from(state.eventResolution.pendingPlayerIds), [3, 4, 5]);
  assert.equal(state.eventResolution.currentPlayerIndex, 0);
  assert.equal(state.pendingMentalPlayerId, 3);
});

test('一位精神值為 2 或 1 的玩家各自進入一人隊列', () => {
  for (const sanity of [2, 1]) {
    const harness = createHarness(createState([4, sanity, 3]));
    const result = harness.reveal({ skipSnapshot: true, deferSave: true });
    assert.equal(result.waiting, true);
    assert.deepEqual(Array.from(harness.getState().eventResolution.pendingPlayerIds), [2]);
    assert.equal(harness.getState().pendingMentalPlayerId, 2);
  }
});

test('多人處理中途重新載入會保留目前索引，不重建或重複完成玩家', () => {
  const firstHarness = createHarness(createState([2, 0, 3]));
  firstHarness.reveal({ skipSnapshot: true, deferSave: true });

  const firstCompletion = firstHarness.effects.completeEventPlayer(1, {
    deferSave: true,
    eventComplete: true
  });
  assert.equal(firstCompletion.success, true);
  assert.equal(firstCompletion.allComplete, false);

  const persistedMidQueue = JSON.parse(JSON.stringify(firstHarness.getState()));
  assert.equal(persistedMidQueue.pendingMentalPlayerId, 2);
  assert.equal(persistedMidQueue.eventResolution.currentPlayerIndex, 1);
  assert.equal(persistedMidQueue.eventEffectsResolved.includes('EVENT-07-ROUND-1-TRIGGER-onReveal-PLAYER-1'), true);

  const reloadedHarness = createHarness(persistedMidQueue);
  const resumed = reloadedHarness.effects.resumeEventResolution();
  assert.equal(resumed.success, true);
  assert.equal(resumed.waiting, true);
  assert.equal(reloadedHarness.getState().eventResolution.currentPlayerIndex, 1);
  assert.equal(reloadedHarness.getState().pendingMentalPlayerId, 2);
  assert.equal(reloadedHarness.getState().eventResolution.pendingPlayerIds.length, 2);

  const finalCompletion = reloadedHarness.effects.completeEventPlayer(2, {
    deferSave: true,
    eventComplete: true
  });
  assert.equal(finalCompletion.success, true);
  assert.equal(finalCompletion.allComplete, true);
  assert.equal(reloadedHarness.getState().eventResolution.status, 'completed');
  assert.equal(reloadedHarness.getState().eventEffectsResolved.includes('EVENT-07-ROUND-1-TRIGGER-onReveal-PLAYER-2'), true);
  assert.equal(reloadedHarness.effects.completeEventPlayer(2, { deferSave: true }).success, false);
});

test('沒有符合玩家且存檔失敗時不留下事件完成標記', () => {
  const before = createState([4, 3]);
  const harness = createHarness(before, false);
  const result = harness.reveal({ skipSnapshot: true });
  const after = harness.getState();

  assert.equal(result.success, false);
  assert.equal(after.eventResolution.status, 'active');
  assert.equal(after.eventEffectsResolved.includes('EVENT-07-ROUND-1-TRIGGER-onReveal'), false);
  assert.equal(after.pendingMentalPlayerId, null);
});
