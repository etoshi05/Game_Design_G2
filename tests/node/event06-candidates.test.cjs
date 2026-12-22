const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const root = path.resolve(__dirname, '..', '..');
const source = fs.readFileSync(path.join(root, 'js/game/effects-events.js'), 'utf8');
const clues = Array.from({ length: 12 }, (_, index) => ({
  id: `CLUE-${String(index + 1).padStart(2, '0')}`,
  name: `線索${index + 1}`,
  category: '線索卡',
  confirmed: true,
  clueType: index < 5 ? 'rule-evidence' : index < 7 ? 'escape' : index === 11 ? 'legend' : 'special'
}));
const nonClues = [
  { id: 'ITEM-01', name: '紅線', category: '道具卡', confirmed: true },
  { id: 'MIND-01', name: '心理干擾', category: '心理干擾卡', confirmed: true },
  { id: 'AUX-01', name: '輔助卡', category: '輔助卡', confirmed: true }
];
const cards = [...clues, ...nonClues];

function createState({ usedClues = [], secondPreviousLocation = '山徑', choices = {} } = {}) {
  return {
    currentRound: 2,
    usedClues: [...usedClues],
    usedItems: [],
    eventEffectsResolved: [],
    players: [
      { id: 1, name: '玩家一', previousRoundLocation: '山徑', location: '老屋', clues: [], items: [] },
      { id: 2, name: '玩家二', previousRoundLocation: secondPreviousLocation, location: '老屋', clues: [], items: [] }
    ],
    eventResolution: {
      eventId: 'EVENT-06', eventType: 'distant_light', round: 2,
      status: 'active', trigger: 'onReveal', pendingPlayerIds: [],
      currentPlayerIndex: 0, completedPlayerIds: [], choices,
      choiceOptions: [], completedTriggers: []
    }
  };
}

function createHarness(state) {
  let current = state;
  const effects = {
    DATA: {
      clues: cards,
      find(id) { return id === 'EVENT-06' ? { id, eventType: 'distant_light' } : cards.find(card => card.id === id) || null; }
    },
    STATE: { get: () => current, set(next) { current = next; return true; } },
    getState: () => current,
    getPlayer: id => current.players.find(player => Number(player.id) === Number(id)) || null,
    snapshot: () => true,
    commit: () => true,
    result: (success, message, extra = {}) => ({ success, message, ...extra })
  };
  vm.runInNewContext(source, { window: { NIGHTROAD_EFFECTS: effects }, console: { log() {}, error() {} } });
  return { effects, getState: () => current };
}

test('候選池包含 CLUE-01～12，排除所有非線索卡', () => {
  const h = createHarness(createState());
  assert.deepEqual(
    Array.from(h.effects.getEvent06CandidateClues(), card => card.id),
    clues.map(card => card.id)
  );
});

test('候選池排除已取得線索，不以 rule-evidence 排除 CLUE-01～05', () => {
  const h = createHarness(createState({ usedClues: ['CLUE-01', 'CLUE-06', 'CLUE-12'] }));
  const ids = Array.from(h.effects.getEvent06CandidateClues(), card => card.id);
  assert.equal(ids.includes('CLUE-01'), false);
  assert.equal(ids.includes('CLUE-06'), false);
  assert.equal(ids.includes('CLUE-12'), false);
  for (const id of ['CLUE-02', 'CLUE-03', 'CLUE-04', 'CLUE-05']) assert.equal(ids.includes(id), true);
});

test('只有上一回合位於山徑者可提交 EVENT-06 選擇', () => {
  const state = createState({
    secondPreviousLocation: '村口',
    choices: {
      event06SelectedPlayerId: 2,
      'EVENT-06:2': { playerId: 2, place: '老屋', cardId: 'CLUE-01' }
    }
  });
  const h = createHarness(state);
  const result = h.effects.dispatchEvent('onExplore', {
    playerId: 2, place: '老屋', cardId: 'CLUE-01', skipSnapshot: true, deferSave: true
  });
  assert.equal(result.success, false);
  assert.equal(h.getState().eventResolution.lastPlayerResult, undefined);
});

test('選擇續接後只驗證並記錄一張卡牌 ID', () => {
  const saved = createState({
    choices: {
      event06SelectedPlayerId: 1,
      'EVENT-06:1': { playerId: 1, place: '老屋', cardId: 'CLUE-01' }
    }
  });
  const restored = JSON.parse(JSON.stringify(saved));
  const h = createHarness(restored);
  const result = h.effects.dispatchEvent('onExplore', {
    playerId: 1, place: '老屋', cardId: 'CLUE-01', skipSnapshot: true, deferSave: true
  });
  assert.equal(result.success, true);
  assert.equal(h.getState().eventResolution.lastPlayerResult.cardId, 'CLUE-01');
  assert.equal(Array.isArray(h.getState().eventResolution.lastPlayerResult.cardIds), false);
  assert.equal(h.getState().eventResolution.choices['EVENT-06:1'].cardId, 'CLUE-01');
});
