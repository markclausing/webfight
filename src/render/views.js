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
import { poseFor } from './anim.js';
import { M } from '../game/units.js';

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
    this.hurtHigh = true;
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
    this.hurtHigh = ev.move !== 'hook' && ev.move !== 'swing' ? !this.hurtHigh : true;
  }

  update(f, alpha, time, dt) {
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
    if (grounded) fig.ground();
    fig.blob.position.set(this.pos.x, 0.012, this.pos.z);
    const lift = Math.max(0, this.pos.y);
    fig.blob.scale.set(1.25 * (1 / (1 + lift * 0.8)), 0.8 / (1 + lift * 0.8), 1);

    this.flash = Math.max(0, this.flash - dt * 9);
    if (f.hitstop === 0) this.shake = Math.max(0, this.shake - dt * 0.5);
    this.material.userData.flash.value = this.flash;
  }

  dispose(scene) {
    scene.remove(this.fig.group, this.fig.blob);
  }
}
