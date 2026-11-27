/**
 * A fighter on screen: the sculpted figure for one fighter in the simulation,
 * kept where the simulation says, posed as the simulation says, and drawn
 * between the last two ticks so the picture is smooth at any refresh rate.
 *
 * The render only ever reads the state. Everything here - the walk cycle's
 * phase, the white flash, the shake of a hit - is the render's own and can be
 * thrown away and rebuilt from the state at any time.
 */

import * as THREE from 'three';
import { buildFighter } from './fighter.js';
import { DEX, patser } from './roster.js';
import { poseFor, plantFor, strikingLimb } from './anim.js';
import { Smear, LIFE } from './smear.js';
import { MOVES } from '../game/moves.js';
import { M } from '../game/units.js';

/** Blows that land in the body: he folds over them instead of reeling. */
const BODY_BLOWS = new Set(['frontKick', 'backKick', 'knee', 'swing', 'dash']);
const _tip = new THREE.Vector3();

const DUMMIES = [
  ['HENK', '#7a1530', '#f0f0f0'], ['RUUD', '#2a3a7a', '#f0f0f0'], ['KEES', '#1f1f22', '#e8d24a'],
  ['SJAAK', '#2f5a2a', '#f0f0f0'], ['FREEK', '#5a3a1a', '#e0e0e0'],
];

function specFor(f) {
  if (f.kind === 'dex') return DEX;
  const [name, main, stripe] = DUMMIES[(f.id - 1) % DUMMIES.length];
  return patser(name, main, stripe);
}

const AIRBORNE = new Set(['jump', 'airmove', 'air']);


export class FighterView {
  constructor(kade, f) {
    this.id = f.id;
    this.material = kade.figureMaterial({ wet: 0.85 });
    this.fig = buildFighter(specFor(f), this.material, kade.inkMat);
    kade.scene.add(this.fig.group, this.fig.blob);
    this.prev = new THREE.Vector3(f.x / M, f.y / M, f.z / M);
    this.cur = this.prev.clone();
    this.pos = this.prev.clone();
    this.phase = 0;
    this.speed = 0;
    this.backwards = false;
    this.flash = 0;
    this.shake = 0;
    this.squash = 0;
    this.hurtHigh = true;
    this.smear = new Smear(kade.scene);
    this.smearT = 0;
  }

  /** Before a tick: where it was. After: where it is. */
  before() {
    this.prev.copy(this.cur);
  }

  after(f) {
    this.cur.set(f.x / M, f.y / M, f.z / M);
  }

  /** On a hit taken: flash, shake, and which way to reel. */
  struck(ev) {
    this.flash = 1;
    this.shake = 0.03 + ev.power * 0.012;
    this.hurtHigh = BODY_BLOWS.has(ev.move) ? false : !this.hurtHigh;
    // Squashed by the blow, for as long as the hit-stop holds him.
    this.squash = 0.5 + ev.power * 0.25;
  }

  update(f, alpha, time, dt, camera, fightDt = dt) {
    this.alpha = alpha;
    this.pos.lerpVectors(this.prev, this.cur, alpha);
    // Walk cycle from the distance actually covered on screen.
    const dx = this.cur.x - this.prev.x;
    const dz = this.cur.z - this.prev.z;
    const speed = Math.hypot(dx, dz) * 60;
    this.speed += (speed - this.speed) * Math.min(1, dt * 12);
    this.phase += (this.speed * dt) / (this.speed > 3.2 ? 0.55 : 0.42) * Math.PI;
    this.backwards = dx * f.face < -0.001;

    const pose = poseFor(f, this, time);
    const fig = this.fig;
    fig.pose(pose);
    if (pose.root) fig.bones.root.rotation.set(pose.root[0], pose.root[1], pose.root[2]);
    fig.bones.root.updateMatrixWorld(true);
    // Feet on the ground when on the ground; in the air the pose is the pose.
    const vaulting = f.act === 'grab' && f.move === 'vault';
    const heaved = f.act === 'grabbed' && f.y > 0;
    const grounded = !AIRBORNE.has(f.act) && f.act !== 'down' && f.act !== 'getup' && !vaulting && !heaved;
    let sx = 0;
    if (f.hitstop > 0 && this.shake > 0) sx = Math.sin(time * 90) * this.shake;
    fig.place(this.pos.x + sx, this.pos.z, f.face, 0.35);
    fig.group.position.y = this.pos.y;
    if (grounded) fig.ground(plantFor(f));
    // A special's hop goes on top of standing on the ground.
    if (pose.hop) {
      fig.bones.root.position.y += pose.hop;
      fig.bones.root.updateMatrixWorld(true);
    }
    // Squash and stretch: wider and shorter for the instant of the blow.
    const q = this.squash;
    fig.group.scale.set(1 + 0.09 * q, 1 - 0.07 * q, 1 + 0.09 * q);
    if (f.hitstop === 0) this.squash = Math.max(0, this.squash - dt * 7);
    // The smear keeps the fight's time, and holds through the hit-stop: the
    // frozen frame of a blow landing shows where it came from.
    if (f.hitstop === 0) this.smearT += fightDt;
    this.trail(f, this.smearT, camera);
    fig.blob.position.set(this.pos.x, 0.012, this.pos.z);
    const lift = Math.max(0, this.pos.y + (pose.hop || 0));
    fig.blob.scale.set(1.25 * (1 / (1 + lift * 0.8)), 0.8 / (1 + lift * 0.8), 1);

    this.flash = Math.max(0, this.flash - dt * 9);
    if (f.hitstop === 0) this.shake = Math.max(0, this.shake - dt * 0.5);
    this.material.userData.flash.value = this.flash;
  }

  /** Through the wind-up's last frames and the hit, the striking limb smears. */
  trail(f, time, camera) {
    const name = f.move;
    const limb = name && strikingLimb(name);
    const mv = limb && MOVES[name];
    if (mv && f.mt >= mv.startup - 2 && f.mt <= mv.startup + (mv.special ? mv.active : Math.min(mv.active, 6)) + 1) {
      this.fig.bones[limb].getWorldPosition(_tip);
      this.smear.life = mv.special ? 0.24 : LIFE;
      this.smear.push(_tip, time, mv.special ? 0.1 : 0.06 + mv.power * 0.045);
    }
    if (camera) this.smear.update(time, camera);
  }

  dispose(scene) {
    scene.remove(this.fig.group, this.fig.blob);
    this.smear.dispose(scene);
  }
}
