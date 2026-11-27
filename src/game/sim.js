/**
 * One tick of the fight: step(state, masks).
 *
 * Every fighter is a small state machine - standing (which includes walking and
 * running), attacking, jumping, attacking in the air, landing, staggering,
 * flying, lying, getting up - driven by one byte of buttons. Then every live
 * hitbox is tested against every body, in id order, and what connects is
 * applied at once: both sides freeze for the hit-stop, the victim takes the
 * damage and the reaction.
 *
 * Pure: no clock, no Math.random, no DOM; the same state and the same buttons
 * give the same next state on every machine. What the render and the sound
 * need to know about - a hit, a whiff, a landing - goes into `state.events`,
 * which is emptied at the start of each tick.
 */

import { BTN, ATTACK, JUMP } from '../constants.js';
import { nextRandom } from '../util.js';
import { STAGES } from './stages.js';
import { KINDS } from './fighters.js';
import { MOVES, LAND_LAG, AIR_ATTACK_LAG, isActive } from './moves.js';
import { groundAt } from './terrain.js';
import { GRAVITY, idiv, damp, clampI, sign, m } from './units.js';

/** How long a press is remembered while the fighter is busy. */
export const BUFFER = 10;
/** Two taps within this many frames is a run. */
export const TAP = 14;
const DOWN_TIME = 48;
const GETUP_TIME = 22;
const GETUP_INVULN = 30;
const KO_TIME = 120;
const JUGGLE_MAX = 3;
const VIEW_MARGIN = m(0.5);

/** The input of seat n this tick, or nothing. */
const maskOf = (masks, seat) => (seat >= 0 ? masks[seat] || 0 : 0);

export function step(s, masks = []) {
  s.tick++;
  s.events = [];
  const stage = STAGES[s.stage];
  for (const f of s.fighters) {
    const mask = f.seat >= 0 ? maskOf(masks, f.seat) : dummyMask(s, f);
    update(s, stage, f, mask);
  }
  separate(s, stage);
  resolveHits(s);
  moveView(s, stage);
}

/**
 * Bodies take up room: two fighters standing in the same place push apart,
 * so a crowd stays a crowd and nobody fights from inside somebody else.
 */
function separate(s, stage) {
  const fs = s.fighters;
  for (let i = 0; i < fs.length; i++) {
    const a = fs[i];
    if (a.act === 'down' || a.act === 'air' || a.y > 0) continue;
    for (let j = i + 1; j < fs.length; j++) {
      const b = fs[j];
      if (b.act === 'down' || b.act === 'air' || b.y > 0) continue;
      if (Math.abs(a.z - b.z) > m(0.3)) continue;
      const room = idiv((KINDS[a.kind].width + KINDS[b.kind].width) * 8, 10);
      const dx = b.x - a.x;
      const overlap = room - Math.abs(dx);
      if (overlap <= 0) continue;
      const dir = dx > 0 ? 1 : dx < 0 ? -1 : (a.id < b.id ? 1 : -1);
      const push = idiv(overlap, 2) + 1;
      a.x = clampI(a.x - dir * push, stage.x0, stage.x1);
      b.x = clampI(b.x + dir * push, stage.x0, stage.x1);
    }
  }
}

// --- one fighter ---------------------------------------------------------------------

function update(s, stage, f, mask) {
  const k = KINDS[f.kind];
  const pressed = mask & ~f.prev;
  f.prev = mask;
  const dirX = (mask & BTN.RIGHT ? 1 : 0) - (mask & BTN.LEFT ? 1 : 0);
  // Presses are remembered even while frozen or busy: that is the buffer. So
  // is the direction held at the moment of the press - "forward and attack"
  // means what you held when you pressed, not when the move gets to start.
  if (pressed & ATTACK) {
    f.bufA = s.tick;
    f.bufDir = dirX;
  }
  if (pressed & JUMP) f.bufJ = s.tick;
  const dirZ = (mask & BTN.DOWN ? 1 : 0) - (mask & BTN.UP ? 1 : 0);
  if (pressed & (BTN.LEFT | BTN.RIGHT)) {
    const d = pressed & BTN.RIGHT ? 1 : -1;
    if (f.tapDir === d && s.tick - f.tapT <= TAP) f.run = d;
    f.tapDir = d;
    f.tapT = s.tick;
  }
  if (f.run && dirX !== f.run) f.run = 0;

  if (f.hitstop > 0) {
    f.hitstop--;
    return;
  }
  if (f.invuln > 0) f.invuln--;
  f.t++;
  const wantA = s.tick - f.bufA <= BUFFER;
  const wantJ = s.tick - f.bufJ <= BUFFER;
  const ground = groundAt(stage, f.x, f.z, f.y);

  switch (f.act) {
    case 'stand': {
      if (wantJ) {
        f.bufJ = -99;
        startJump(s, f, k, dirX, dirZ);
        break;
      }
      if (wantA) {
        f.bufA = -99;
        startMove(s, f, groundMove(f, dirX));
        break;
      }
      const speed = f.run ? k.run : k.walk;
      f.vx = dirX * speed;
      f.vz = dirZ * k.depth;
      if (dirX) f.face = dirX;
      break;
    }

    case 'move': {
      const mv = MOVES[f.move];
      f.mt++;
      // Carry forward through the wind-up and the hit.
      if (mv.lunge && f.mt <= mv.startup + mv.active) {
        f.vx = f.face * idiv(mv.lunge, mv.startup + mv.active);
      } else if (mv.dash) {
        f.vx = damp(f.vx, 90);
      } else {
        f.vx = 0;
      }
      f.vz = 0;
      // The next link of a chain: only after a hit, only from its frame on.
      if (mv.next && f.landed && f.mt >= mv.cancel && wantA) {
        f.bufA = -99;
        const fwd = f.bufDir === f.face || dirX === f.face;
        f.chain++;
        startMove(s, f, fwd && mv.forward ? mv.forward : mv.next, true);
        break;
      }
      if (f.mt >= mv.total) toStand(f);
      break;
    }

    case 'jump':
    case 'airmove': {
      f.vy -= GRAVITY;
      if (f.act === 'jump' && wantA && !f.airAttack) {
        f.bufA = -99;
        f.airAttack = true;
        const name = mask & BTN.DOWN ? 'dive' : (Math.abs(f.vx) > idiv(k.walk, 2) ? 'flyingKick' : 'jumpKick');
        f.act = 'airmove';
        f.move = name;
        f.mt = 0;
        f.landed = false;
        f.victims = [];
        if (MOVES[name].dive) f.vy = Math.min(f.vy, -300);
        s.events.push({ type: 'swing', id: f.id, move: name });
      }
      if (f.act === 'airmove') f.mt++;
      if (f.y + f.vy <= ground && f.vy < 0) {
        f.y = ground;
        f.vy = 0;
        const lag = f.act === 'airmove' ? AIR_ATTACK_LAG : LAND_LAG;
        f.act = 'land';
        f.t = -lag;
        f.move = '';
        f.vx = 0;
        f.vz = 0;
        s.events.push({ type: 'land', id: f.id });
      }
      break;
    }

    case 'land':
      if (f.t >= 0) toStand(f);
      break;

    case 'hurt':
      f.vx = damp(f.vx, stage.friction);
      f.vz = 0;
      if (--f.stun <= 0) toStand(f);
      break;

    case 'air': {
      f.vy -= GRAVITY;
      if (f.y + f.vy <= ground && f.vy < 0) {
        f.y = ground;
        // One bounce off the paving, then down.
        if (f.bounce && f.vy < -260) {
          f.vy = idiv(-f.vy * 35, 100);
          f.bounce = false;
          s.events.push({ type: 'bounce', id: f.id });
        } else {
          f.vy = 0;
          f.act = 'down';
          f.t = 0;
          f.juggle = 0;
          s.events.push({ type: 'down', id: f.id });
        }
      }
      break;
    }

    case 'down':
      // Sliding on the wet stones, then lying still.
      f.vx = damp(f.vx, stage.friction);
      f.vz = 0;
      if (!f.ko && f.t >= DOWN_TIME) {
        f.act = 'getup';
        f.t = 0;
        f.invuln = GETUP_INVULN;
      } else if (f.ko && f.t >= KO_TIME) {
        // Training: everybody gets up again. A stage will have lives (#41).
        respawn(s, f);
      }
      break;

    case 'getup':
      f.vx = 0;
      if (f.t >= GETUP_TIME) toStand(f);
      break;

    default:
      toStand(f);
  }

  // Move, and keep everybody on the street and on the screen.
  f.x += f.vx;
  f.z += f.vz;
  f.y += f.act === 'jump' || f.act === 'airmove' || f.act === 'air' ? f.vy : 0;
  if (f.act !== 'jump' && f.act !== 'airmove' && f.act !== 'air') {
    const g = groundAt(stage, f.x, f.z, f.y);
    if (f.y > g) {
      // Walked off something: fall.
      f.act = 'jump';
      f.airAttack = true;
      f.vy = 0;
    } else {
      f.y = g;
    }
  }
  f.z = clampI(f.z, stage.zFar, stage.zNear);
  f.x = clampI(f.x, stage.x0, stage.x1);
  if (f.team === 0) {
    const half = idiv(s.view.w, 2) - VIEW_MARGIN;
    f.x = clampI(f.x, s.view.x - half, s.view.x + half);
  }
}

function toStand(f) {
  f.act = 'stand';
  f.t = 0;
  f.move = '';
  f.mt = 0;
  f.chain = 0;
  f.vx = 0;
  f.vz = 0;
}

/** The first move from standing: depends on running and on which way you push. */
function groundMove(f, dirX) {
  if (f.run) return 'dash';
  if (dirX && dirX === -f.face) return 'back';
  if (f.kind === 'dummy') return 'swing';
  return 'jab1';
}

function startMove(s, f, name, chained = false) {
  f.act = 'move';
  f.move = name;
  f.mt = 0;
  f.landed = false;
  f.victims = [];
  if (!chained) f.chain = 0;
  if (MOVES[name].dash) f.vx = f.face * Math.max(Math.abs(f.vx), KINDS[f.kind].run);
  f.run = 0;
  s.events.push({ type: 'swing', id: f.id, move: name });
}

function startJump(s, f, k, dirX, dirZ) {
  f.act = 'jump';
  f.t = 0;
  f.vy = k.jump;
  f.vx = dirX * (f.run ? k.run : k.walk);
  f.vz = idiv(dirZ * k.depth, 2);
  if (dirX) f.face = dirX;
  f.airAttack = false;
  f.run = 0;
  s.events.push({ type: 'jump', id: f.id });
}

// --- hits ------------------------------------------------------------------------------

function resolveHits(s) {
  for (const a of s.fighters) {
    if ((a.act !== 'move' && a.act !== 'airmove') || a.hitstop > 0) continue;
    const mv = MOVES[a.move];
    if (!mv.box || !isActive(mv, a.mt)) continue;
    const x0 = a.face > 0 ? a.x + mv.box.fx0 : a.x - mv.box.fx1;
    const x1 = a.face > 0 ? a.x + mv.box.fx1 : a.x - mv.box.fx0;
    const y0 = a.y + mv.box.y0;
    const y1 = a.y + mv.box.y1;
    for (const v of s.fighters) {
      if (v === a || v.team === a.team || v.ko || v.invuln > 0) continue;
      if (v.act === 'down' || v.act === 'getup') continue;
      if (a.victims.includes(v.id)) continue;
      const k = KINDS[v.kind];
      if (Math.abs(a.z - v.z) > mv.dz) continue;
      if (v.x + k.width < x0 || v.x - k.width > x1) continue;
      if (v.y + k.height < y0 || v.y > y1) continue;
      hit(s, a, v, mv);
    }
  }
}

function hit(s, a, v, mv) {
  const stage = STAGES[s.stage];
  a.victims.push(v.id);
  a.landed = true;
  a.hitstop = mv.hitstop;
  v.hitstop = mv.hitstop;
  v.hp = Math.max(0, v.hp - mv.damage);
  const dir = sign(v.x - a.x) || a.face;
  v.face = -dir;
  v.move = '';
  v.mt = 0;
  v.chain = 0;
  v.bufA = -99;
  v.bufJ = -99;
  const airborne = v.act === 'air' || v.act === 'jump' || v.act === 'airmove' || v.y > 0;
  let react = mv.react;
  if (v.hp <= 0) {
    v.ko = true;
    react = 'knockdown';
  }
  if (airborne) {
    // In the air: a juggle, but only so many.
    v.juggle++;
    if (react === 'stun' || v.juggle >= JUGGLE_MAX) react = 'knockdown';
  }
  if (react === 'stun') {
    v.act = 'hurt';
    v.t = 0;
    v.stun = mv.stun;
    v.vx = dir * idiv(mv.push * stage.friction, 1000);
    v.vz = 0;
  } else {
    v.act = 'air';
    v.t = 0;
    const vy = mv.flyVy || 420;
    const vx = mv.flyVx || 300;
    v.vy = react === 'launch' ? vy : Math.max(vy, airborne ? 260 : vy);
    v.vx = dir * (v.ko ? vx + 120 : vx);
    v.vz = 0;
    v.bounce = react === 'knockdown';
    if (react === 'launch') v.juggle = Math.max(v.juggle, 1);
  }
  a.combo = s.tick - a.comboT <= 90 ? a.combo + 1 : 1;
  a.comboT = s.tick;
  s.events.push({
    type: 'hit', a: a.id, v: v.id, move: mv.name, damage: mv.damage, power: mv.power, react, ko: v.ko,
    combo: a.combo,
    x: v.x - dir * KINDS[v.kind].width, y: a.y + idiv(mv.box.y0 + mv.box.y1, 2), z: idiv(a.z + v.z, 2),
  });
}

// --- the training dummies ---------------------------------------------------------------

/**
 * What a dummy presses this tick. `stand` does nothing, `walk` strolls round
 * its spot, `fight` walks up to the nearest hero and swings - slowly, with a
 * wind-up you can see coming.
 */
function dummyMask(s, f) {
  if (f.act !== 'stand') return 0;
  f.aiT++;
  if (f.mode === 'walk') {
    const phase = idiv(f.aiT, 90) % 4;
    const dx = phase === 0 ? 1 : phase === 2 ? -1 : 0;
    return (dx > 0 ? BTN.RIGHT : dx < 0 ? BTN.LEFT : 0);
  }
  if (f.mode !== 'fight') return 0;
  let target = null;
  let best = Infinity;
  for (const h of s.fighters) {
    if (h.team === f.team || h.ko) continue;
    const d = Math.abs(h.x - f.x) + Math.abs(h.z - f.z);
    if (d < best) {
      best = d;
      target = h;
    }
  }
  if (!target) return 0;
  let mask = 0;
  const dx = target.x - f.x;
  const dz = target.z - f.z;
  const reach = m(0.85);
  if (Math.abs(dx) > reach) mask |= dx > 0 ? BTN.RIGHT : BTN.LEFT;
  else f.face = sign(dx) || f.face;
  if (Math.abs(dz) > m(0.15)) mask |= dz > 0 ? BTN.DOWN : BTN.UP;
  // Close enough: now and then, a swing.
  if (!mask && f.aiT > 60 && nextRandom(s) < 0.03) {
    f.aiT = 0;
    mask |= ATTACK;
  }
  // A fresh press each time: the previous tick's mask is what makes it a press.
  if (mask & ATTACK && f.prev & ATTACK) mask &= ~ATTACK;
  return mask;
}

function respawn(s, f) {
  f.hp = KINDS[f.kind].hp;
  f.ko = false;
  f.x = f.homeX;
  f.z = f.homeZ;
  f.y = 0;
  f.vx = 0;
  f.vy = 0;
  f.invuln = 40;
  toStand(f);
  s.events.push({ type: 'respawn', id: f.id });
}

/** Training: tell the dummies what to do. A command, not a button - recorded with replays later. */
export function command(s, what) {
  if (what === 'cycle') {
    const modes = ['stand', 'walk', 'fight'];
    for (const f of s.fighters) {
      if (f.team === 0) continue;
      f.mode = modes[(modes.indexOf(f.mode) + 1) % modes.length];
      f.aiT = 0;
    }
  }
}

// --- the screen ---------------------------------------------------------------------------

/**
 * The view follows the heroes. In the sandbox it goes both ways; in a stage,
 * later, it only goes forward and stops at the scroll-locks (#38).
 */
function moveView(s, stage) {
  const heroes = s.fighters.filter((f) => f.team === 0);
  if (!heroes.length) return;
  let sum = 0;
  for (const h of heroes) sum += h.x;
  const target = idiv(sum, heroes.length);
  const half = idiv(s.view.w, 2);
  let x = s.view.x + idiv(target - s.view.x, 12);
  if (!s.view.free) x = Math.max(x, s.view.x);
  s.view.x = clampI(x, stage.x0 + half, stage.x1 - half);
}
