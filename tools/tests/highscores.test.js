import { merge, cleanEntry, levelFor, LEVELS, Highscores, qualifies } from '../../src/highscores.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};

test('scores: two boards merge without counting a run twice', () => {
  const row = { id: 'a1', name: 'MJC', score: 12000, stage: 2, at: 1 };
  const out = merge({ 'solo:normal': [row] }, { 'solo:normal': [row, { ...row, id: 'b2', score: 9000 }] });
  equal(out['solo:normal'].length, 2, 'rows');
  equal(out['solo:normal'][0].score, 12000, 'best first');
});

test('scores: nonsense never survives a merge', () => {
  equal(cleanEntry({ name: 'X', score: -5 }), null, 'negative score');
  equal(cleanEntry({ name: 'X', score: 1e12 }), null, 'impossible score');
  equal(cleanEntry({ name: 'abcd', score: 10, stage: 99 }).stage, 7, 'stage capped at the dawn');
  equal(cleanEntry({ name: 'abcd', score: 10 }).name, 'ABC', 'three letters, upper case');
});

test('scores: a run is filed by how it was played', () => {
  equal(levelFor({ players: 1, skill: 'hard' }), 'solo:hard', 'solo');
  equal(levelFor({ players: 3 }), 'crew:normal', 'crew');
  equal(levelFor({ players: 4, online: true }), 'crew:online', 'online');
  assert(LEVELS.length === 7, 'seven lists');
});

test('scores: the board keeps ten and remembers them', () => {
  const store = memory();
  const hs = new Highscores(store);
  for (let i = 1; i <= 12; i++) hs.add('crew', 'normal', { name: 'AAA', score: i * 100, stage: 1 });
  equal(hs.table('crew', 'normal').length, 10, 'ten rows');
  equal(new Highscores(store).table('crew', 'normal')[0].score, 1200, 'read back, best first');
  assert(!qualifies(hs.table('crew', 'normal'), { name: 'B', score: 100, stage: 1 }), 'too low to get on');
});
