/**
 * Moves, as data. One table drives both halves of the game: the simulation
 * reads the frame counts and the hitboxes, the render reads the same frame
 * counts to know which pose to draw - so what you see and what hits can never
 * drift apart.
 *
 * Written in frames (60 a second) and metres, the way GAMEPLAY.md §7 writes
 * them, and turned into units once. Every number here is a first guess, to be
 * tuned in the sandbox until it feels right.
 *
 *   startup / active / recovery   frames before, during and after the hit
 *   damage, hitstop               what it costs the victim, how long both freeze
 *   power                         1 light, 2 medium, 3 heavy - for sparks, words, sound
 *   react                         'stun' (staggers back), 'knockdown' (flies, lands,
 *                                 lies), 'launch' (straight up, for a juggle)
 *   box                           [from, to, low, high] in metres: forward of the
 *                                 attacker (negative is behind), up from his feet
 *   next, cancel                  the next link of a chain, and from which frame
 *                                 it may start - only if this one hit
 *   forward                       the link instead, if forward is held
 *                                 (knockdowns of power 3 fling the body: it bowls
 *                                 over whoever it flies into)
 *   lunge                         how far the move carries you forward
 *   air                           an air attack: active until you land
 *   special                       a special (attack and jump together): it can
 *                                 not be hit for its first `invuln` frames, and
 *                                 costs `cost` life - but only if it hits
 */

import { m, GRAVITY } from './units.js';

function move(name, o) {
  const mv = {
    name,
    startup: 4, active: 2, recovery: 10,
    damage: 4, hitstop: 4, power: 1,
    react: 'stun', stun: 18, push: m(0.15),
    dz: m(0.5), lunge: 0, next: null, cancel: 99, forward: null,
    air: false, dash: false, dive: false, special: false, cost: 0, invuln: 0,
    ...o,
  };
  if (o.box) mv.box = { fx0: m(o.box[0]), fx1: m(o.box[1]), y0: m(o.box[2]), y1: m(o.box[3]) };
  if (o.push !== undefined) mv.push = m(o.push);
  if (o.lunge) mv.lunge = m(o.lunge);
  if (o.dz !== undefined) mv.dz = m(o.dz);
  // A knockdown is an arc: from how far and how high it should fly, the
  // launch velocity, worked out once.
  if (o.fly) {
    const h = m(o.fly.height);
    const vy = Math.round(Math.sqrt(2 * GRAVITY * h));
    const ticks = (2 * vy) / GRAVITY;
    mv.flyVy = vy;
    mv.flyVx = Math.round(m(o.fly.dist) / ticks);
  }
  if (o.launch) {
    mv.flyVy = Math.round(Math.sqrt(2 * GRAVITY * m(o.launch)));
    mv.flyVx = m(0.004);
  }
  mv.total = mv.startup + mv.active + mv.recovery;
  return mv;
}

export const MOVES = {
  // --- Dex ---------------------------------------------------------------------------
  jab1: move('jab1', {
    startup: 4, active: 2, recovery: 10, damage: 4, hitstop: 4, power: 1,
    stun: 18, push: 0.15, box: [0.15, 0.8, 1.15, 1.65], lunge: 0.06, next: 'jab2', cancel: 6,
  }),
  jab2: move('jab2', {
    startup: 4, active: 2, recovery: 10, damage: 4, hitstop: 5, power: 1,
    stun: 18, push: 0.15, box: [0.15, 0.82, 1.15, 1.65], lunge: 0.08, next: 'elbow', forward: 'uppercut', cancel: 6,
  }),
  // The third: stepping in with an elbow across the jaw.
  elbow: move('elbow', {
    startup: 6, active: 3, recovery: 14, damage: 7, hitstop: 8, power: 2,
    stun: 24, push: 0.3, box: [0.05, 0.72, 1.15, 1.75], lunge: 0.09, next: 'roundhouse', forward: 'frontKick', cancel: 9,
  }),
  // The fourth: a roundhouse kick that puts him down and sends him sliding.
  roundhouse: move('roundhouse', {
    startup: 9, active: 4, recovery: 22, damage: 13, hitstop: 12, power: 3,
    react: 'knockdown', fly: { dist: 2.6, height: 0.6 }, box: [0.15, 1.05, 0.95, 1.8], lunge: 0.2,
  }),
  // Forward on the fourth: a straight kick to the chest, and he flies low and
  // far, into whoever is behind him.
  frontKick: move('frontKick', {
    startup: 8, active: 4, recovery: 20, damage: 12, hitstop: 12, power: 3,
    react: 'knockdown', fly: { dist: 3.8, height: 0.35 }, box: [0.15, 1.1, 0.75, 1.5], lunge: 0.15,
  }),
  // Forward on the third: the uppercut, and he goes up for a juggle.
  uppercut: move('uppercut', {
    startup: 7, active: 4, recovery: 20, damage: 10, hitstop: 10, power: 3,
    react: 'launch', launch: 1.5, box: [0.05, 0.8, 0.9, 2.0], lunge: 0.14,
  }),
  // Back and attack: an elbow behind you, and on a hit, a kick after it.
  backElbow: move('backElbow', {
    startup: 5, active: 3, recovery: 14, damage: 6, hitstop: 6, power: 1,
    stun: 22, push: 0.25, box: [-0.78, -0.05, 1.05, 1.7], next: 'backKick', cancel: 8,
  }),
  backKick: move('backKick', {
    startup: 7, active: 4, recovery: 18, damage: 11, hitstop: 11, power: 3,
    react: 'knockdown', fly: { dist: 3.0, height: 0.4 }, box: [-1.1, -0.1, 0.65, 1.35],
  }),
  // The special: the whirling uppercut. He winds down into a crouch and comes up
  // spinning, the fist going round at head height, and whoever stands round him
  // goes up and away. Nothing touches him while he turns; it costs him a little
  // life, but only if it hits something.
  whirl: move('whirl', {
    startup: 2, active: 10, recovery: 20, damage: 10, hitstop: 8, power: 3,
    react: 'knockdown', fly: { dist: 2.4, height: 0.9 }, box: [-1.0, 1.0, 0.1, 2.0], dz: 0.7,
    special: true, invuln: 12, cost: 6,
  }),
  dash: move('dash', {
    startup: 6, active: 8, recovery: 18, damage: 10, hitstop: 8, power: 2,
    react: 'knockdown', fly: { dist: 1.8, height: 0.45 }, box: [0.1, 0.9, 0.8, 1.6], dash: true,
  }),
  jumpKick: move('jumpKick', {
    startup: 4, active: 12, recovery: 0, damage: 8, hitstop: 6, power: 1,
    stun: 20, push: 0.4, box: [0.05, 0.8, 0.2, 1.1], dz: 0.45, air: true,
  }),
  flyingKick: move('flyingKick', {
    startup: 4, active: 16, recovery: 0, damage: 9, hitstop: 7, power: 2,
    react: 'knockdown', fly: { dist: 1.8, height: 0.45 }, box: [0.15, 0.95, 0.2, 1.05], dz: 0.45, air: true,
  }),
  dive: move('dive', {
    startup: 4, active: 999, recovery: 0, damage: 8, hitstop: 6, power: 2,
    react: 'knockdown', fly: { dist: 0.9, height: 0.3 }, box: [-0.05, 0.6, -0.3, 0.7], dz: 0.45, air: true, dive: true,
  }),

  // --- in the grip (#12): the knee, the throw, the vault ---------------------------------
  knee: move('knee', { startup: 5, active: 1, recovery: 10, damage: 5, hitstop: 5, power: 1 }),
  throw: move('throw', { startup: 9, active: 1, recovery: 16, damage: 14, hitstop: 0, power: 3 }),
  backThrow: move('backThrow', { startup: 11, active: 1, recovery: 18, damage: 16, hitstop: 0, power: 3 }),
  vault: move('vault', { startup: 16, active: 0, recovery: 2, damage: 0 }),

  // --- the training dummy: one slow swing with a long, readable wind-up -------------------
  swing: move('swing', {
    startup: 20, active: 3, recovery: 22, damage: 6, hitstop: 5, power: 1,
    stun: 20, push: 0.3, box: [0.1, 0.78, 1.1, 1.6], lunge: 0.1,
  }),
};

/** How far a thrown body flies, and how high, and what it does to whoever it hits. */
export const THROW = (() => {
  const h = m(0.6);
  const vy = Math.round(Math.sqrt(2 * GRAVITY * h));
  const ticks = (2 * vy) / GRAVITY;
  return { vy, vx: Math.round(m(3.4) / ticks), damage: 8, hitstop: 6 };
})();

/** Frames of landing lag: after a plain jump, after an air attack. */
export const LAND_LAG = 4;
export const AIR_ATTACK_LAG = 8;

/** Is this move putting out a hitbox on its current frame? */
export function isActive(mv, frame) {
  return frame > mv.startup && frame <= mv.startup + mv.active;
}
