/**
 * The whole state of a fight, as plain data.
 *
 * No classes, no methods, no hidden fields: only numbers, strings, booleans
 * and arrays of them. That is what makes the three things the netcode needs
 * cheap - a hash to compare machines, a snapshot to roll back to, a copy to
 * send somebody joining late - and what lets a replay be nothing but buttons.
 */

import { STAGES } from './stages.js';
import { KINDS } from './fighters.js';

/**
 * A new fight. `players` is a list of { seat, kind } - who is holding which
 * controller and which hero they are.
 */
export function createState({ seed = 1, stage = 'kade', players = [{ seat: 0, kind: 'dex' }] } = {}) {
  const st = STAGES[stage];
  const s = {
    tick: 0,
    rng: seed | 0,
    stage,
    nextId: 1,
    view: { x: st.spawn.x, w: st.viewWidth, free: true },
    fighters: [],
    events: [],
  };
  players.forEach((p, i) => {
    addFighter(s, p.kind, { seat: p.seat, x: st.spawn.x - i * 6000, z: st.spawn.z + (i % 2) * 4000 });
  });
  return s;
}

/** Add a fighter; returns it. Ids only ever go up, so order is stable. */
export function addFighter(s, kind, { seat = -1, x = 0, z = 0, face = 1, mode = 'stand' } = {}) {
  const k = KINDS[kind];
  const f = {
    id: s.nextId++,
    kind,
    team: k.team,
    seat,
    x, y: 0, z,
    vx: 0, vy: 0, vz: 0,
    face,
    hp: k.hp,
    act: 'stand',
    t: 0,
    move: '',
    mt: 0,
    chain: 0,
    landed: false,
    victims: [],
    airAttack: false,
    hitstop: 0,
    stun: 0,
    invuln: 0,
    juggle: 0,
    bounce: false,
    // The grip (#12): who is holding whom, and what is being done about it.
    grabT: 0,
    holding: 0,
    heldBy: 0,
    knees: 0,
    thrown: false,
    flung: false,
    thrower: 0,
    throwDamage: 0,
    vaultFrom: 0,
    assistVz: 0,
    ko: false,
    prev: 0,
    bufA: -99,
    bufDir: 0,
    bufJ: -99,
    // When attack and jump were last pressed, consumed or not: two presses
    // close together are the special.
    pressA: -999,
    pressJ: -99,
    tapDir: 0,
    tapT: -99,
    run: 0,
    combo: 0,
    comboT: -99,
    // Training dummies: what they are doing, and where they belong.
    mode,
    homeX: x,
    homeZ: z,
    aiT: 0,
  };
  s.fighters.push(f);
  return f;
}

/**
 * A 32-bit FNV-1a hash of the whole state. Plain data stringifies the same way
 * every time, because every object is built in the same order.
 */
export function hashState(s) {
  const text = JSON.stringify(s);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** A copy to come back to: for rollback, for replays, for a late joiner. */
export function snapshot(s) {
  return structuredClone(s);
}

export function restore(snap) {
  return structuredClone(snap);
}
