import { createState, addFighter, hashState, snapshot, restore } from '../../src/game/state.js';
import { step, command } from '../../src/game/sim.js';
import { BTN } from '../../src/constants.js';
import { m } from '../../src/game/units.js';

const A = BTN.FIRE;
const J = BTN.SWITCH;
const R = BTN.RIGHT;

/** Run a fight for n ticks, with masks from fn(tick) for seat 0; collect events. */
function run(s, n, fn = () => 0) {
  const events = [];
  for (let i = 0; i < n; i++) {
    step(s, [fn(s.tick + 1)]);
    events.push(...s.events.map((e) => ({ ...e, tick: s.tick })));
  }
  return events;
}

/** Dex at the spawn, a dummy just in front of him. */
function sparring(mode = 'stand', distance = 0.6) {
  const s = createState({ seed: 7 });
  const dex = s.fighters[0];
  const d = addFighter(s, 'dummy', { x: dex.x + m(distance), z: dex.z, face: -1, mode });
  return { s, dex, d };
}

test('sim: the same buttons give the same fight, and a snapshot replays it', () => {
  const play = () => {
    const s = createState({ seed: 3 });
    for (let i = 0; i < 3; i++) addFighter(s, 'dummy', { x: s.fighters[0].x + m(1 + i), z: m(0.5 * i), mode: 'fight' });
    let r = 12345;
    const masks = [];
    for (let i = 0; i < 3000; i++) {
      r = (Math.imul(r, 1103515245) + 12345) | 0;
      masks.push((r >>> 8) & 63);
    }
    let snap = null;
    for (let i = 0; i < 3000; i++) {
      if (i === 1500) snap = snapshot(s);
      step(s, [masks[i]]);
    }
    const end = hashState(s);
    const again = restore(snap);
    for (let i = 1500; i < 3000; i++) step(again, [masks[i]]);
    return [end, hashState(again)];
  };
  const [a1, a2] = play();
  const [b1] = play();
  equal(a1, b1, 'two runs');
  equal(a1, a2, 'snapshot and replay');
});

test('combo: four presses in rhythm land the whole chain', () => {
  const { s, d } = sparring();
  const presses = new Set([2, 10, 18, 28]);
  const ev = run(s, 120, (t) => (presses.has(t) ? A : 0));
  const hits = ev.filter((e) => e.type === 'hit').map((e) => e.move);
  equal(hits.join(','), 'jab1,jab2,hook,finisher', 'the chain');
  assert(['air', 'down', 'getup', 'stand'].includes(d.act), `the dummy went over (${d.act})`);
});

test('combo: mashing still lands the chain, thanks to the buffer', () => {
  const { s } = sparring();
  const ev = run(s, 120, (t) => (t % 2 === 0 ? A : 0));
  const hits = ev.filter((e) => e.type === 'hit').map((e) => e.move);
  equal(hits.slice(0, 4).join(','), 'jab1,jab2,hook,finisher', 'the chain');
});

test('combo: a jab into thin air does not chain', () => {
  const { s } = sparring('stand', 4);
  const ev = run(s, 60, (t) => (t % 3 === 0 ? A : 0));
  const swings = ev.filter((e) => e.type === 'swing').map((e) => e.move);
  assert(!swings.includes('jab2'), `whiffs chained: ${swings.join(',')}`);
  assert(swings.filter((x) => x === 'jab1').length >= 2, 'it starts again after the recovery');
});

test('combo: forward on the third hit launches instead', () => {
  const { s, d } = sparring();
  const presses = new Set([2, 10, 18, 28]);
  let rose = 0;
  run(s, 120, (t) => {
    rose = Math.max(rose, d.y);
    return (presses.has(t) ? A : 0) | (t >= 26 && t <= 30 ? R : 0);
  });
  assert(rose > m(0.8), `the dummy went up (${rose / 10000} m)`);
});

test('moves: a jump goes up a metre and comes down', () => {
  const s = createState();
  const dex = s.fighters[0];
  let top = 0;
  const ev = run(s, 80, (t) => {
    top = Math.max(top, dex.y);
    return t === 2 ? J : 0;
  });
  assert(top > m(0.9) && top < m(1.15), `jump height ${top / 10000} m`);
  assert(ev.some((e) => e.type === 'land'), 'landed');
  equal(dex.act, 'stand', 'standing again');
});

test('moves: tap tap runs', () => {
  const s = createState();
  const dex = s.fighters[0];
  const x0 = dex.x;
  run(s, 40, (t) => (t === 2 || (t >= 6 && t <= 40) ? R : 0));
  const walked = createState();
  const w = walked.fighters[0];
  run(walked, 40, (t) => (t >= 2 ? R : 0));
  assert(dex.x - x0 > (w.x - walked.fighters[0].x) * 0 + (w.x - x0) * 1.5, 'running is faster than walking');
});

test('training: dummies that fight do not hang the game', () => {
  const s = createState({ seed: 11 });
  for (let i = 0; i < 4; i++) addFighter(s, 'dummy', { x: s.fighters[0].x + m(1.5 + i * 0.5), z: m(i * 0.4 - 0.6), mode: 'stand' });
  command(s, 'cycle');
  command(s, 'cycle');
  const ev = run(s, 4000);
  assert(ev.some((e) => e.type === 'hit'), 'they swing and hit');
  for (const f of s.fighters) {
    for (const k of ['x', 'y', 'z', 'vx', 'vy', 'hp']) assert(Number.isInteger(f[k]), `${k} stayed a whole number`);
  }
});
