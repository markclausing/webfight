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
 *   lunge                         how far the move carries you forward
 *   air                           an air attack: active until you land
 */

import { m, GRAVITY } from './units.js';

function move(name, o) {
  const mv = {
    name,
    startup: 4, active: 2, recovery: 10,
    damage: 4, hitstop: 4, power: 1,
    react: 'stun', stun: 18, push: m(0.15),
    dz: m(0.35), lunge: 0, next: null, cancel: 99, forward: null,
    air: false, dash: false, dive: false,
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
    startup: 4, active: 2, recovery: 10, damage: 4, hitstop: 4, power: 1,
    stun: 18, push: 0.15, box: [0.15, 0.82, 1.15, 1.65], lunge: 0.06, next: 'hook', cancel: 6,
  }),
  hook: move('hook', {
    startup: 6, active: 3, recovery: 14, damage: 7, hitstop: 6, power: 2,
    stun: 22, push: 0.3, box: [0.1, 0.8, 1.05, 1.65], lunge: 0.1, next: 'finisher', forward: 'launcher', cancel: 9,
  }),
  finisher: move('finisher', {
    startup: 8, active: 4, recovery: 22, damage: 12, hitstop: 10, power: 3,
    react: 'knockdown', fly: { dist: 2.0, height: 0.55 }, box: [0.15, 0.95, 0.9, 1.7], lunge: 0.25,
  }),
  launcher: move('launcher', {
    startup: 7, active: 4, recovery: 20, damage: 10, hitstop: 8, power: 2,
    react: 'launch', launch: 1.4, box: [0.05, 0.8, 0.9, 2.0], lunge: 0.12,
  }),
  back: move('back', {
    startup: 5, active: 3, recovery: 14, damage: 6, hitstop: 5, power: 1,
    stun: 20, push: 0.6, box: [-0.85, -0.1, 1.0, 1.6],
  }),
  dash: move('dash', {
    startup: 6, active: 8, recovery: 18, damage: 10, hitstop: 8, power: 2,
    react: 'knockdown', fly: { dist: 1.8, height: 0.45 }, box: [0.1, 0.9, 0.8, 1.6], dash: true,
  }),
  jumpKick: move('jumpKick', {
    startup: 3, active: 999, recovery: 0, damage: 8, hitstop: 6, power: 1,
    stun: 20, push: 0.4, box: [0.05, 0.75, 0.1, 1.0], air: true,
  }),
  flyingKick: move('flyingKick', {
    startup: 3, active: 999, recovery: 0, damage: 9, hitstop: 7, power: 2,
    react: 'knockdown', fly: { dist: 1.8, height: 0.45 }, box: [0.15, 0.95, 0.15, 1.0], air: true,
  }),
  dive: move('dive', {
    startup: 4, active: 999, recovery: 0, damage: 8, hitstop: 6, power: 2,
    react: 'knockdown', fly: { dist: 0.9, height: 0.3 }, box: [-0.05, 0.6, -0.3, 0.7], air: true, dive: true,
  }),

  // --- the training dummy: one slow swing with a long, readable wind-up -------------------
  swing: move('swing', {
    startup: 20, active: 3, recovery: 22, damage: 6, hitstop: 5, power: 1,
    stun: 20, push: 0.3, box: [0.1, 0.78, 1.1, 1.6], lunge: 0.1,
  }),
};

/** Frames of landing lag: after a plain jump, after an air attack. */
export const LAND_LAG = 4;
export const AIR_ATTACK_LAG = 8;

/** Is this move putting out a hitbox on its current frame? */
export function isActive(mv, frame) {
  return frame > mv.startup && frame <= mv.startup + mv.active;
}
