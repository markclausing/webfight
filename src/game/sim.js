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
import { MOVES, LAND_LAG, AIR_ATTACK_LAG, THROW, isActive } from './moves.js';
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
/** Pushing into somebody this many frames takes hold of them. */
const GRAB_PUSH = 5;
/** How long a grip lasts before the one held wriggles free. */
const GRAB_TIME = 110;
/** Where the one held is: this far in front, at the same depth. */
const HOLD = m(0.55);
/** From how far a push in depth still counts as walking into somebody. */
const GRAB_DZ = m(0.42);
/** Attack and jump within this many frames of each other are pressed together: the special. */
export const SPECIAL_WINDOW = 2;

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
    f.pressA = s.tick;
  }
  if (pressed & JUMP) {
    f.bufJ = s.tick;
    f.pressJ = s.tick;
  }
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
  const special = k.special && wantsSpecial(s, f);
  const ground = groundAt(stage, f.x, f.z, f.y);

  switch (f.act) {
    case 'stand': {
      if (special) {
        startSpecial(s, f, k);
        break;
      }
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
      // Walking into somebody - along the street or in depth - takes hold.
      const e = f.team === 0 && !f.run ? pushingInto(s, f, dirX, dirZ) : null;
      f.grabT = e ? f.grabT + 1 : 0;
      if (e && f.grabT >= GRAB_PUSH) startGrab(s, f, e);
      break;
    }

    case 'grab':
      grip(s, f, wantA, wantJ, dirX);
      break;

    case 'grabbed':
      // Held: the holder places us every tick. If the holder is gone, we are free.
      if (!s.fighters.some((h) => h.id === f.heldBy && h.holding === f.id)) {
        f.heldBy = 0;
        f.act = 'hurt';
        f.stun = 8;
      }
      f.vx = 0;
      f.vz = 0;
      break;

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
      // Depth assist: through the wind-up, drift towards the depth of whoever
      // is in front - a blow that was nearly in line is in line.
      f.vz = f.mt <= mv.startup ? f.assistVz : 0;
      // The special: pressed a frame or two after the attack that started this
      // move (the second button turns it), or as the next link of a chain.
      if (special && ((f.chain === 0 && f.mt <= SPECIAL_WINDOW) || (mv.next && f.landed && f.mt >= mv.cancel))) {
        startSpecial(s, f, k);
        break;
      }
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
      // Jump pressed a frame or two before attack: not a jump, the special.
      if (special && f.act === 'jump' && !f.airAttack && f.t <= SPECIAL_WINDOW) {
        f.y = ground;
        f.vy = 0;
        startSpecial(s, f, k);
        break;
      }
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
        if (f.thrown) landThrown(s, f);
        f.flung = false;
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
  // The holder carries the one held (and himself, over the top in a vault).
  const carried = (f.act === 'grab' && f.move === 'vault') || f.act === 'grabbed';
  if (f.act !== 'jump' && f.act !== 'airmove' && f.act !== 'air' && !carried) {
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

/** Attack and jump pressed together, and not long ago. */
function wantsSpecial(s, f) {
  return Math.abs(f.pressA - f.pressJ) <= SPECIAL_WINDOW && s.tick - Math.max(f.pressA, f.pressJ) <= BUFFER;
}

/** The special: out of whatever was starting, untouchable while it turns. */
function startSpecial(s, f, k) {
  f.bufA = -99;
  f.bufJ = -99;
  f.pressA = -999;
  f.pressJ = -99;
  f.vx = 0;
  f.vz = 0;
  startMove(s, f, k.special);
  // Counted down before the hits of each tick: one more, so frame 1 to
  // `invuln` are all safe.
  f.invuln = Math.max(f.invuln, MOVES[k.special].invuln + 1);
}

/** The first move from standing: depends on running and on which way you push. */
function groundMove(f, dirX) {
  if (f.run) return 'dash';
  if (dirX && dirX === -f.face) return 'backElbow';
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
  f.assistVz = depthAssist(s, f, MOVES[name]);
  s.events.push({ type: 'swing', id: f.id, move: name });
}

/**
 * Who is in front and nearly in line: the velocity in depth that would bring
 * us level with them by the end of the wind-up. At most 10 cm a frame.
 */
function depthAssist(s, f, mv) {
  if (!mv.box || mv.box.fx1 <= 0 || mv.special) return 0;
  let best = null;
  let bestD = Infinity;
  for (const e of s.fighters) {
    if (e.team === f.team || e.ko || e.act === 'down') continue;
    const dx = (e.x - f.x) * f.face;
    if (dx < 0 || dx > mv.box.fx1 + m(0.35)) continue;
    const dz = Math.abs(e.z - f.z);
    if (dz > m(0.85) || dz <= m(0.05)) continue;
    if (dx + dz < bestD) {
      bestD = dx + dz;
      best = e;
    }
  }
  if (!best) return 0;
  return clampI(idiv(best.z - f.z, Math.max(1, mv.startup)), -m(0.1), m(0.1));
}

// --- the grip (#12) -------------------------------------------------------------------------

/** Is this fighter walking into an enemy it could take hold of? */
function pushingInto(s, f, dirX, dirZ) {
  if (!dirX && !dirZ) return null;
  const k = KINDS[f.kind];
  for (const e of s.fighters) {
    if (e.team === f.team || e.ko || e.heldBy || e.y > 0) continue;
    if (e.act !== 'stand' && e.act !== 'hurt' && e.act !== 'move') continue;
    const dx = e.x - f.x;
    const dz = e.z - f.z;
    const reach = k.width + KINDS[e.kind].width + (k.grab || 0);
    // Along the street: walking at them, roughly level in depth.
    if (dirX && sign(dx) === dirX && Math.abs(dx) <= reach && Math.abs(dz) <= GRAB_DZ) return e;
    // In depth: walking up or down the street into them, roughly level along it.
    if (dirZ && sign(dz) === dirZ && Math.abs(dz) <= GRAB_DZ + m(0.08) && Math.abs(dx) <= reach + m(0.1)) return e;
  }
  return null;
}

function startGrab(s, f, e) {
  f.act = 'grab';
  f.t = 0;
  f.move = '';
  f.mt = 0;
  f.grabT = 0;
  f.knees = 0;
  f.holding = e.id;
  f.vx = 0;
  f.vz = 0;
  f.face = sign(e.x - f.x) || f.face;
  e.act = 'grabbed';
  e.t = 0;
  e.move = '';
  e.mt = 0;
  e.heldBy = f.id;
  e.face = -f.face;
  e.vx = 0;
  e.vz = 0;
  s.events.push({ type: 'grab', id: f.id, v: e.id });
}

/** Holding on: knees, throws, the vault, and the one held breaking free. */
function grip(s, f, wantA, wantJ, dirX) {
  const e = s.fighters.find((x) => x.id === f.holding);
  if (!e || e.heldBy !== f.id) {
    release(f, null);
    return;
  }
  f.vx = 0;
  f.vz = 0;
  if (f.move) {
    const mv = MOVES[f.move];
    f.mt++;
    if (f.move === 'vault') {
      // Over the top of him, to his other side, still holding on.
      const p = Math.min(1, f.mt / mv.startup);
      const from = f.vaultFrom;
      f.x = from + idiv((e.x * 2 - from - from) * Math.round(p * 1000), 1000);
      f.y = idiv(m(1.3) * Math.round(4 * p * (1 - p) * 1000), 1000);
      if (f.mt >= mv.startup) {
        f.y = 0;
        f.face = -f.face;
        e.face = -f.face;
        f.move = '';
        f.mt = 0;
      }
      return;
    }
    if (f.mt === mv.startup + 1) {
      if (f.move === 'knee') kneeHit(s, f, e, mv);
      else throwBody(s, f, e, f.move === 'backThrow' ? -f.face : f.face, mv);
    } else if (f.mt <= mv.startup && f.move !== 'knee') {
      // Heaved up: a little for a throw ahead, right over the head for one behind.
      heave(f, e, f.mt / mv.startup, f.move === 'backThrow');
      return;
    }
    if (f.mt >= mv.total) {
      if (f.move === 'knee') {
        f.move = '';
        f.mt = 0;
      } else {
        toStand(f);
      }
    }
    if (f.holding) place(f, e);
    return;
  }
  place(f, e);
  if (wantJ) {
    f.bufJ = -99;
    f.move = 'vault';
    f.mt = 0;
    f.vaultFrom = f.x;
    s.events.push({ type: 'jump', id: f.id });
    return;
  }
  if (wantA) {
    f.bufA = -99;
    const dir = f.bufDir || dirX;
    if (dir === -f.face) f.move = 'backThrow';
    else if (dir === f.face || f.knees >= 2) f.move = 'throw';
    else {
      f.move = 'knee';
      f.knees++;
    }
    f.mt = 0;
    s.events.push({ type: 'swing', id: f.id, move: f.move });
    return;
  }
  if (f.t >= GRAB_TIME) {
    // He wriggles free and shoves.
    release(f, e);
    f.act = 'hurt';
    f.stun = 10;
    f.vx = -f.face * m(0.012);
  }
}

/** Keep the one held in front of us, at our depth. */
function place(f, e) {
  e.x = f.x + f.face * HOLD;
  e.z = f.z;
  e.y = 0;
}

/** Lift the one held, `p` of the way through the wind-up of a throw. */
function heave(f, e, p, over) {
  const k = Math.round(p * 1000);
  e.z = f.z;
  if (over) {
    // Round in an arc over our head, from in front to behind (a parabola:
    // no sines in the simulation).
    e.x = f.x + f.face * idiv(HOLD * (1000 - 2 * k), 1000);
    e.y = idiv(m(1.3) * idiv(4 * k * (1000 - k), 1000), 1000);
  } else {
    e.x = f.x + f.face * HOLD;
    e.y = idiv(m(0.4) * k, 1000);
  }
}

function release(f, e) {
  f.holding = 0;
  if (f.act === 'grab') toStand(f);
  if (e) {
    e.heldBy = 0;
    if (e.act === 'grabbed') {
      e.act = 'hurt';
      e.stun = 6;
    }
  }
}

function kneeHit(s, f, e, mv) {
  e.hp = Math.max(0, e.hp - mv.damage);
  f.hitstop = mv.hitstop;
  e.hitstop = mv.hitstop;
  f.combo = s.tick - f.comboT <= 90 ? f.combo + 1 : 1;
  f.comboT = s.tick;
  s.events.push({
    type: 'hit', a: f.id, v: e.id, move: 'knee', damage: mv.damage, power: 1, react: 'grabbed', ko: false,
    combo: f.combo, x: e.x - f.face * KINDS[e.kind].width, y: f.y + m(0.95), z: e.z,
  });
  if (e.hp <= 0) throwBody(s, f, e, f.face, MOVES.throw);
}

/** Let go, hard: he flies, and whatever he flies into goes over too. */
function throwBody(s, f, e, dir, mv) {
  f.holding = 0;
  e.heldBy = 0;
  e.act = 'air';
  e.t = 0;
  e.thrown = true;
  e.thrower = f.id;
  e.victims = [];
  e.bounce = true;
  e.juggle = 1;
  e.face = dir;
  e.x = f.x + dir * HOLD;
  e.y = Math.max(e.y, m(0.45));
  e.vy = THROW.vy;
  e.vx = dir * THROW.vx;
  e.throwDamage = mv.damage;
  s.events.push({ type: 'throw', id: f.id, v: e.id });
}

/** A thrown body meets the street: that is where the throw does its damage. */
function landThrown(s, e) {
  e.thrown = false;
  e.hp = Math.max(0, e.hp - (e.throwDamage || 14));
  if (e.hp <= 0) e.ko = true;
  const thrower = s.fighters.find((x) => x.id === e.thrower);
  if (thrower) {
    thrower.combo = s.tick - thrower.comboT <= 120 ? thrower.combo + 1 : 1;
    thrower.comboT = s.tick;
  }
  s.events.push({
    type: 'hit', a: e.thrower, v: e.id, move: 'slam', damage: e.throwDamage || 14, power: 3, react: 'knockdown', ko: e.ko,
    combo: thrower ? thrower.combo : 1, x: e.x, y: m(0.25), z: e.z,
  });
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
  // A thrown body is a hitbox: it bowls over anybody of its own side in its
  // way - and so is one sent flying by a heavy blow.
  for (const b of s.fighters) {
    if ((!b.thrown && !b.flung) || b.act !== 'air') continue;
    const kb = KINDS[b.kind];
    for (const v of s.fighters) {
      if (v === b || v.team !== b.team || v.ko || v.invuln > 0 || v.heldBy) continue;
      if (v.act === 'down' || v.act === 'getup' || b.victims.includes(v.id)) continue;
      const kv = KINDS[v.kind];
      if (Math.abs(b.z - v.z) > m(0.45)) continue;
      if (Math.abs(b.x - v.x) > kb.width + kv.width) continue;
      if (b.y > v.y + kv.height) continue;
      b.victims.push(v.id);
      v.hp = Math.max(0, v.hp - THROW.damage);
      if (v.hp <= 0) v.ko = true;
      v.hitstop = THROW.hitstop;
      b.hitstop = 2;
      const dir = sign(b.vx) || 1;
      v.act = 'air';
      v.t = 0;
      v.vy = 380;
      v.vx = dir * 260;
      v.bounce = true;
      v.move = '';
      s.events.push({
        type: 'hit', a: b.thrower, v: v.id, move: 'bowl', damage: THROW.damage, power: 2, react: 'knockdown', ko: v.ko,
        combo: 0, x: v.x - dir * kv.width, y: b.y + m(0.6), z: v.z,
      });
    }
  }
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
  // The price of a special, paid on its first hit - and it never knocks you out.
  if (mv.cost && !a.landed) {
    const cost = Math.min(mv.cost, a.hp - 1);
    if (cost > 0) {
      a.hp -= cost;
      s.events.push({ type: 'cost', id: a.id, damage: cost });
    }
  }
  a.victims.push(v.id);
  a.landed = true;
  a.hitstop = mv.hitstop;
  v.hitstop = mv.hitstop;
  v.hp = Math.max(0, v.hp - mv.damage);
  const dir = sign(v.x - a.x) || a.face;
  // Somebody holding on lets go when hit; somebody held stays held.
  if (v.holding) release(v, s.fighters.find((x) => x.id === v.holding));
  if (v.heldBy && v.hp > 0) {
    s.events.push({
      type: 'hit', a: a.id, v: v.id, move: mv.name, damage: mv.damage, power: mv.power, react: 'grabbed', ko: false,
      combo: a.combo, x: v.x - dir * KINDS[v.kind].width, y: a.y + idiv(mv.box.y0 + mv.box.y1, 2), z: v.z,
    });
    return;
  }
  if (v.heldBy) {
    const h = s.fighters.find((x) => x.id === v.heldBy);
    if (h) release(h, null);
    v.heldBy = 0;
  }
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
    // A heavy blow flings him: he bowls over whoever he flies into.
    if (react === 'knockdown' && mv.power >= 3) {
      v.flung = true;
      v.thrower = a.id;
      v.victims = [];
    }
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
