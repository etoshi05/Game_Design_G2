const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const root = path.resolve(__dirname, '..', '..');
const source = fs.readFileSync(path.join(root, 'js/game/effects-events.js'), 'utf8');
const cards = [
  { id: 'CLUE-01', name: '證據一', category: '線索卡', clueType: 'rule-evidence', description: '隱藏說明一', effect: { secret: true } },
  { id: 'CLUE-02', name: '證據二', category: '線索卡', clueType: 'rule-evidence' },
  { id: 'CLUE-03', name: '證據三', category: '線索卡', clueType: 'rule-evidence' },
  { id: 'CLUE-04', name: '證據四', category: '線索卡', clueType: 'rule-evidence' },
  { id: 'CLUE-05', name: '證據五', category: '線索卡', clueType: 'rule-evidence' },
  { id: 'CLUE-06', name: '山徑地圖', category: '線索卡', clueType: 'escape' },
  { id: 'CLUE-07', name: '村口紀錄', category: '線索卡', clueType: 'escape' },
  { id: 'CLUE-08', name: '一般線索', category: '線索卡', clueType: 'special' },
  { id: 'ITEM-01', name: '紅線', category: '道具卡', clueType: null },
  { id: 'MIND-01', name: '心理干擾', category: '心理卡', clueType: null }
];

function createState(sanity = [0, 1, 2, 3, 4]) {
  return {
    currentRound: 1,
    eventEffectsResolved: [],
    pendingMentalPlayerId: null,
    pendingMentalReason: null,
    pendingMentalCardId: null,
    players: sanity.map((value, index) => ({
      id: index + 1,
      name: `玩家${index + 1}`,
      sanity: value,
      clues: index === 0 ? ['CLUE-01', 'CLUE-02', 'CLUE-03', 'CLUE-04', 'CLUE-05', 'CLUE-06', 'ITEM-01', 'MIND-01']
        : index === 1 ? ['CLUE-07', 'CLUE-08'] : [],
      mentalEffects: [],
      actions: []
    })),
    eventResolution: {
      eventId: 'EVENT-11', eventType: 'reveal_clue_names', round: 1,
      status: 'active', trigger: 'onReveal', pendingPlayerIds: [],
      currentPlayerIndex: 0, completedPlayerIds: [], choices: {},
      choiceOptions: [], completedTriggers: []
    }
  };
}

function createHarness(initialState, commit = () => true) {
  let state = initialState;
  const effects = {
    DATA: {
      clues: cards,
      find(id) { return cards.find(card => card.id === id) || (id === 'EVENT-11' ? { id, eventType: 'reveal_clue_names' } : null); }
    },
    STATE: {
      get() { return state; },
      set(next) { state = next; return true; }
    },
    getState() { return state; },
    getPlayer(id) { return state.players.find(player => Number(player.id) === Number(id)) || null; },
    snapshot() { return true; },
    commit,
    result(success, message, extra = {}) { return { success, message, ...extra }; }
  };
  const context = { console: { log() {}, error() {}, warn() {} }, window: { NIGHTROAD_EFFECTS: effects } };
  vm.createContext(context);
  vm.runInContext(source, context);
  return { effects, getState: () => state, reveal: () => effects.dispatchEvent('onReveal'), complete: id => effects.completeEventPlayer(id, { eventComplete: true }) };
}

test('EVENT-11 保存所有玩家的線索名稱，只含正式線索且不公開卡牌內容', () => {
  const h = createHarness(createState());
  const result = h.reveal();
  const session = h.getState().eventResolution;
  assert.equal(result.waiting, true);
  assert.deepEqual(Array.from(session.event11PublicClues, entry => entry.playerName), ['玩家1', '玩家2', '玩家3', '玩家4', '玩家5']);
  assert.deepEqual(Array.from(session.event11PublicClues[0].clues, clue => clue.id), ['CLUE-01', 'CLUE-02', 'CLUE-03', 'CLUE-04', 'CLUE-05', 'CLUE-06']);
  assert.deepEqual(Array.from(session.event11PublicClues[1].clues, clue => clue.id), ['CLUE-07', 'CLUE-08']);
  for (const entry of session.event11PublicClues.slice(2)) assert.deepEqual(Array.from(entry.clues), []);
  const serialized = JSON.stringify(session.event11PublicClues);
  assert.equal(serialized.includes('description'), false);
  assert.equal(serialized.includes('effect'), false);
  assert.equal(serialized.includes('ITEM-01'), false);
  assert.equal(serialized.includes('MIND-01'), false);
  assert.deepEqual(Array.from(session.pendingPlayerIds), [1, 2, 3]);
  assert.equal(session.queueKind, 'mental-card');
});

test('沒有符合精神值的玩家時保存公開快照並直接完成', () => {
  const h = createHarness(createState([3, 4]));
  const result = h.reveal();
  assert.equal(result.success, true);
  assert.equal(h.getState().eventResolution.status, 'completed');
  assert.equal(h.getState().eventResolution.event11PublicClues.length, 2);
  assert.equal(h.getState().eventEffectsResolved.includes('EVENT-11-ROUND-1-TRIGGER-onReveal'), true);
});

test('隊列重新載入後保留公開結果及索引，已完成玩家不可重複完成', () => {
  const first = createHarness(createState());
  first.reveal();
  const originalPublic = JSON.parse(JSON.stringify(first.getState().eventResolution.event11PublicClues));
  first.complete(1);
  const persisted = JSON.parse(JSON.stringify(first.getState()));
  assert.equal(persisted.eventResolution.currentPlayerIndex, 1);
  assert.deepEqual(persisted.eventResolution.event11PublicClues, originalPublic);

  const resumed = createHarness(persisted);
  assert.equal(resumed.effects.resumeEventResolution().waiting, true);
  assert.equal(resumed.getState().eventResolution.currentPlayerIndex, 1);
  assert.deepEqual(resumed.getState().eventResolution.event11PublicClues, originalPublic);
  assert.equal(resumed.complete(1).success, false);
  resumed.complete(2);
  const final = resumed.complete(3);
  assert.equal(final.success, true);
  assert.equal(resumed.getState().eventResolution.status, 'completed');
  assert.deepEqual(Array.from(resumed.getState().eventResolution.completedPlayerIds), [1, 2, 3]);
});

test('公開結果或心理隊列提交失敗時不留下完成標記', () => {
  const h = createHarness(createState(), () => false);
  const result = h.reveal();
  assert.equal(result.success, false);
  assert.equal(h.getState().eventResolution.status, 'active');
  assert.equal(h.getState().eventResolution.event11PublicClues, undefined);
  assert.equal(h.getState().eventEffectsResolved.includes('EVENT-11-ROUND-1-TRIGGER-onReveal'), false);
  assert.equal(h.getState().pendingMentalPlayerId, null);
});
