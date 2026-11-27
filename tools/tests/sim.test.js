import { createState, addFighter, hashState, snapshot, restore } from '../../src/game/state.js';
import { step, command } from '../../src/game/sim.js';
import { BTN } from '../../src/constants.js';
import { MOVES } from '../../src/game/moves.js';
import { m } from '../../src/game/units.js';

const A = BTN.FIRE;
const J = BTN.SWITCH;
const R = BTN.RIGHT;
const L = BTN.LEFT;
const D = BTN.DOWN;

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
  const presses = new Set([2, 10, 18, 32]);
  const ev = run(s, 120, (t) => (presses.has(t) ? A : 0));
  const hits = ev.filter((e) => e.type === 'hit').map((e) => e.move);
  equal(hits.join(','), 'jab1,jab2,elbow,roundhouse', 'the chain');
  assert(['air', 'down', 'getup', 'stand'].includes(d.act), `the dummy went over (${d.act})`);
});

test('combo: mashing still lands the chain, thanks to the buffer', () => {
  const { s } = sparring();
  const ev = run(s, 120, (t) => (t % 2 === 0 ? A : 0));
  const hits = ev.filter((e) => e.type === 'hit').map((e) => e.move);
  equal(hits.slice(0, 4).join(','), 'jab1,jab2,elbow,roundhouse', 'the chain');
});

test('combo: a jab into thin air does not chain', () => {
  const { s } = sparring('stand', 4);
  const ev = run(s, 60, (t) => (t % 3 === 0 ? A : 0));
  const swings = ev.filter((e) => e.type === 'swing').map((e) => e.move);
  assert(!swings.includes('jab2'), `whiffs chained: ${swings.join(',')}`);
  assert(swings.filter((x) => x === 'jab1').length >= 2, 'it starts again after the recovery');
});

test('combo: forward on the third is the uppercut, and he goes up', () => {
  const { s, d } = sparring();
  const presses = new Set([2, 10, 18]);
  let rose = 0;
  const ev = run(s, 120, (t) => {
    rose = Math.max(rose, d.y);
    return (presses.has(t) ? A : 0) | (t >= 16 && t <= 20 ? R : 0);
  });
  assert(ev.some((e) => e.type === 'hit' && e.move === 'uppercut'), 'an uppercut');
  assert(rose > m(0.9), `the dummy went up (${rose / 10000} m)`);
});

test('combo: forward on the fourth kicks him into his mate behind', () => {
  const s = createState({ seed: 7 });
  const dex = s.fighters[0];
  const d = addFighter(s, 'dummy', { x: dex.x + m(0.6), z: dex.z, face: -1 });
  const mate = addFighter(s, 'dummy', { x: dex.x + m(2.4), z: dex.z, face: -1 });
  const presses = new Set([2, 10, 18, 32]);
  const ev = run(s, 140, (t) => (presses.has(t) ? A : 0) | (t >= 30 && t <= 34 ? R : 0));
  const hits = ev.filter((e) => e.type === 'hit');
  assert(hits.some((e) => e.move === 'frontKick' && e.v === d.id), `a front kick (${hits.map((e) => e.move)})`);
  assert(hits.some((e) => e.move === 'bowl' && e.v === mate.id), 'his mate went over with him');
});

test('combo: back and attack is an elbow behind, and attack again a back kick', () => {
  const s = createState({ seed: 7 });
  const dex = s.fighters[0];
  const d = addFighter(s, 'dummy', { x: dex.x - m(0.55), z: dex.z, face: 1 });
  const ev = run(s, 100, (t) => (t === 2 ? A | L : t === 12 ? A : 0));
  const hits = ev.filter((e) => e.type === 'hit').map((e) => e.move);
  equal(hits.join(','), 'backElbow,backKick', 'elbow, kick');
  assert(d.x < dex.x - m(1.5), `he went flying backwards (${(dex.x - d.x) / 10000} m)`);
  equal(dex.face, 1, 'Dex still faces forward');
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

// --- the grip (#12) -----------------------------------------------------------------------


test('grab: walking into a dummy takes hold of him', () => {
  const { s, dex, d } = sparring('stand', 0.9);
  const ev = run(s, 30, () => R);
  assert(ev.some((e) => e.type === 'grab'), 'a grab');
  equal(dex.act, 'grab', 'Dex holds');
  equal(d.act, 'grabbed', 'the dummy is held');
});

test('grab: walking into him in depth takes hold too', () => {
  const s = createState({ seed: 7 });
  const dex = s.fighters[0];
  const d = addFighter(s, 'dummy', { x: dex.x + m(0.2), z: dex.z + m(0.75), face: -1 });
  run(s, 40, () => D);
  equal(d.act, 'grabbed', 'held from the side');
});

test('grab: knee, knee, and the third is a throw', () => {
  const { s, d } = sparring('stand', 0.9);
  run(s, 20, () => R);
  const presses = new Set([22, 42, 62]);
  const ev = run(s, 140, (t) => (presses.has(t) ? A : 0));
  const moves = ev.filter((e) => e.type === 'hit').map((e) => e.move);
  equal(moves.slice(0, 3).join(','), 'knee,knee,slam', 'two knees and a slam');
  assert(d.hp < 35 - 5 - 5 - 10, `it hurt (${d.hp})`);
});

test('grab: a thrown body bowls over the next one', () => {
  const s = createState({ seed: 7 });
  const dex = s.fighters[0];
  const d1 = addFighter(s, 'dummy', { x: dex.x + m(0.9), z: dex.z, face: -1 });
  const d2 = addFighter(s, 'dummy', { x: dex.x + m(2.6), z: dex.z, face: -1 });
  run(s, 20, () => R);
  equal(d1.act, 'grabbed', 'held');
  const ev = run(s, 90, (t) => (t === 22 ? A | R : 0));
  assert(ev.some((e) => e.type === 'hit' && e.move === 'bowl' && e.v === d2.id), 'the second one was bowled over');
});

test('grab: back and attack throws him over your shoulder', () => {
  const { s, dex, d } = sparring('stand', 0.9);
  run(s, 20, () => R);
  const x0 = dex.x;
  run(s, 90, (t) => (t === 22 ? A | L : t === 21 ? L : 0));
  assert(d.x < x0, `he landed behind (${(d.x - x0) / 10000} m)`);
});

test('grab: jump vaults over him and keeps hold', () => {
  const { s, dex, d } = sparring('stand', 0.9);
  run(s, 20, () => R);
  run(s, 30, (t) => (t === 22 ? J : 0));
  equal(dex.act, 'grab', 'still holding');
  assert(dex.x > d.x, 'on his other side');
  equal(dex.face, -1, 'facing back at him');
});

test('grab: let go long enough and he wriggles free', () => {
  const { s, d } = sparring('stand', 0.9);
  run(s, 20, () => R);
  run(s, 140);
  assert(d.act !== 'grabbed', `free again (${d.act})`);
});

test('depth: a jab nearly in line still lands', () => {
  const s = createState({ seed: 7 });
  const dex = s.fighters[0];
  addFighter(s, 'dummy', { x: dex.x + m(0.7), z: dex.z + m(0.6), face: -1 });
  const ev = run(s, 30, (t) => (t === 2 ? A : 0));
  assert(ev.some((e) => e.type === 'hit'), 'the assist brought it in line');
});

test('grab: a throw down a row of three bowls the other two over (#12)', () => {
  const s = createState({ seed: 7 });
  const dex = s.fighters[0];
  const row = [0.9, 1.9, 2.8].map((dx) => addFighter(s, 'dummy', { x: dex.x + m(dx), z: dex.z, face: -1 }));
  run(s, 20, () => R);
  equal(row[0].act, 'grabbed', 'the first is held');
  const ev = run(s, 120, (t) => (t === 22 ? A | R : 0));
  const bowled = new Set(ev.filter((e) => e.type === 'hit' && e.move === 'bowl').map((e) => e.v));
  assert(bowled.has(row[1].id) && bowled.has(row[2].id), `both bowled (${[...bowled]})`);
  for (const d of row) assert(d.act === 'down' || d.act === 'air' || d.act === 'getup', `${d.id} went over (${d.act})`);
});

// --- the special (#13) ----------------------------------------------------------------------

/** Dex with four dummies round him: in front, behind, above and below in depth. */
function surrounded() {
  const s = createState({ seed: 7 });
  const dex = s.fighters[0];
  const ring = [[0.6, 0], [-0.6, 0], [0.25, 0.55], [-0.25, -0.55]].map(([dx, dz]) =>
    addFighter(s, 'dummy', { x: dex.x + m(dx), z: dex.z + m(dz), face: dx > 0 ? -1 : 1 }));
  return { s, dex, ring };
}
const floored = (d) => ['air', 'down', 'getup'].includes(d.act);

test('special: surrounded by four, attack and jump together floors them all, for a little life', () => {
  const { s, dex, ring } = surrounded();
  const ev = run(s, 60, (t) => (t === 2 ? A | J : 0));
  equal(ev.filter((e) => e.type === 'hit' && e.move === 'whirl').length, 4, 'four hits');
  for (const d of ring) assert(floored(d), `dummy ${d.id} went over (${d.act})`);
  const cost = ev.filter((e) => e.type === 'cost');
  equal(cost.length, 1, 'paid once, not once a victim');
  equal(dex.hp, 100 - MOVES.whirl.cost, 'the life bar went down a little');
});

test('special: into thin air it costs nothing', () => {
  const s = createState({ seed: 7 });
  const dex = s.fighters[0];
  const ev = run(s, 60, (t) => (t === 2 ? A | J : 0));
  assert(ev.some((e) => e.type === 'swing' && e.move === 'whirl'), 'it went off');
  equal(dex.hp, 100, 'no hit, no price');
});

test('special: a frame apart either way still counts as together', () => {
  for (const [first, second, gap] of [[A, J, 1], [J, A, 1], [A, J, 2], [J, A, 2]]) {
    const { s, dex } = surrounded();
    const ev = run(s, 40, (t) => (t === 2 ? first : t === 2 + gap ? second : 0));
    const moves = ev.filter((e) => e.type === 'hit').map((e) => e.move);
    assert(moves.length && moves.every((x) => x === 'whirl'), `${first === A ? 'A' : 'J'} then ${gap}: ${moves}`);
    equal(dex.y, 0, 'on the ground, not half a jump');
  }
  // Three frames apart is a jab, then a jump - two buttons, not one special.
  const { s } = surrounded();
  const ev = run(s, 40, (t) => (t === 2 ? A : t === 5 ? J : 0));
  assert(!ev.some((e) => e.move === 'whirl'), 'no special');
});

test('special: nothing touches him while he turns', () => {
  const s = createState({ seed: 7 });
  const dex = s.fighters[0];
  const d = addFighter(s, 'dummy', { x: dex.x + m(0.6), z: dex.z, face: -1 });
  // The dummy's swing lands two frames after Dex starts turning.
  Object.assign(d, { act: 'move', move: 'swing', mt: MOVES.swing.startup - 1, victims: [], landed: false });
  const ev = run(s, 40, (t) => (t === 1 ? A | J : 0));
  assert(!ev.some((e) => e.type === 'hit' && e.v === dex.id), 'Dex was not hit');
  assert(floored(d), `and the dummy went over (${d.act})`);
});

test('special: it never knocks Dex out', () => {
  const { s, dex } = surrounded();
  dex.hp = 3;
  run(s, 60, (t) => (t === 2 ? A | J : 0));
  equal(dex.hp, 1, 'one left');
});
