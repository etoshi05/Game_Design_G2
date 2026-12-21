const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const root = path.resolve(__dirname, '..', '..');
const source = relativePath => fs.readFileSync(path.join(root, relativePath), 'utf8');

function createEvent09Harness() {
  const context = { console };
  context.window = context;
  context.NIGHTROAD_DATA_PARTS = {};
  vm.createContext(context);
  vm.runInContext(source('js/game/data-clues.js'), context);

  let activeState;
  const stateHolder = { current: null };
  const effects = {
    DATA: { clues: context.NIGHTROAD_DATA_PARTS.clues },
    result(success, message, extra = {}) { return { success, message, ...extra }; },
    getPlayer(id) {
      return stateHolder.current.players.find(player => Number(player.id) === Number(id)) || null;
    },
    getState() { return stateHolder.current; },
    STATE: {
      set(state) { stateHolder.current = state; return true; }
    },
    snapshot() { return true; },
    commit() { return true; }
  };
  effects.DATA.find = id => id === 'EVENT-09'
    ? { id: 'EVENT-09', eventType: 'scattered_notes' }
    : effects.DATA.clues.find(card => card.id === id) || null;
  context.NIGHTROAD_EFFECTS = effects;
  context.window.NIGHTROAD_EFFECTS = effects;
  vm.runInContext(source('js/game/effects-events.js'), context);

  return {
    clues: effects.DATA.clues,
    dispatch(state, cardId, place = '老屋') {
      stateHolder.current = state;
      return effects.dispatchEvent('onExplore', {
        playerId: 1,
        place,
        cardId,
        skipSnapshot: true,
        deferSave: true
      });
    }
  };
}

function createState(usedClues = []) {
  return {
    currentRound: 1,
    usedClues: [...usedClues],
    eventEffectsResolved: [],
    eventResolution: {
      eventId: 'EVENT-09',
      eventType: 'scattered_notes',
      round: 1,
      status: 'active',
      trigger: 'onReveal',
      pendingPlayerIds: [],
      currentPlayerIndex: 0,
      completedPlayerIds: [],
      choices: {},
      completedTriggers: []
    },
    players: [{ id: 1, name: '測試玩家', location: '老屋' }]
  };
}

function choose(harness, state, cardId, place = '老屋') {
  return harness.dispatch(state, cardId, place);
}

test('正式卡牌分類僅將 CLUE-06、CLUE-07 列為逃命必要線索', () => {
  const { clues } = createEvent09Harness();
  assert.equal(clues.length, 12);
  assert.deepEqual(
    Array.from(clues).filter(card => card.event09Type === 'escape-required').map(card => card.id).sort(),
    ['CLUE-06', 'CLUE-07']
  );
  assert.equal(clues.every(card => card.category === '線索卡' && card.confirmed === true), true);
  assert.equal(Array.from(clues).filter(card => card.event09Type === 'general').length, 10);
  assert.equal(Array.from(clues).some(card => card.event09Type === 'conditional'), false);
  assert.equal(clues.find(card => card.id === 'CLUE-01').event09Type, 'general');
  assert.equal(clues.find(card => card.id === 'CLUE-05').event09Type, 'general');
});

test('EVENT-09 先要求未取得的必要線索，兩張都取得後才接受一般線索', () => {
  const harness = createEvent09Harness();
  const { clues } = harness;
  assert.equal(choose(harness, createState(), 'CLUE-06').success, true);
  assert.equal(choose(harness, createState(['CLUE-06']), 'CLUE-11').success, false);
  assert.equal(choose(harness, createState(['CLUE-06']), 'CLUE-07').success, true);
  assert.equal(choose(harness, createState(['CLUE-06', 'CLUE-07']), 'CLUE-11').success, true);

  assert.equal(choose(harness, createState(['CLUE-06']), 'CLUE-07').success, true);
  assert.equal(choose(harness, createState(['CLUE-06']), 'CLUE-06').success, false);

  for (const card of clues.filter(item => item.id !== 'CLUE-06' && item.id !== 'CLUE-07')) {
    assert.equal(choose(harness, createState(['CLUE-06', 'CLUE-07']), card.id).success, true, `${card.id} should be a general clue`);
  }
  assert.equal(choose(harness, createState(['CLUE-06', 'CLUE-07']), 'CLUE-11').success, true);
  assert.equal(choose(harness, createState(['CLUE-06', 'CLUE-07']), 'CLUE-12').success, true);
});

test('EVENT-09 排除非線索卡、已取得卡牌、錯誤地點並且每次只接受一個卡牌 ID', () => {
  const harness = createEvent09Harness();
  const state = createState(['CLUE-06', 'CLUE-07', 'CLUE-11']);
  harness.clues.push({
    id: 'ITEM-FAKE',
    category: '道具卡',
    confirmed: true,
    event09Type: 'general'
  });

  assert.equal(choose(harness, state, 'CLUE-11').success, false);
  assert.equal(choose(harness, state, 'ITEM-FAKE').success, false);
  assert.equal(choose(harness, state, 'CLUE-12', '山徑').success, false);

  const accepted = choose(harness, state, 'CLUE-12');
  assert.equal(accepted.success, true);
  assert.equal(accepted.complete, true);
  assert.equal(state.eventResolution.lastPlayerResult.cardId, 'CLUE-12');
  assert.equal(Array.isArray(state.eventResolution.lastPlayerResult.cardIds), false);
});
