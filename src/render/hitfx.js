/**
 * What a hit looks like, beyond the bodies: a flash of light at the point of
 * contact, a burst of rain water off a soaked jacket, a word, and the camera
 * jolting the way the blow went. All render-only, all driven by the events
 * the simulation leaves behind each tick.
 *
 * This is the first pass of #15; the sandbox is where it gets tuned.
 */

import * as THREE from 'three';
import { glowTexture, onomatopoeia } from './textures.js';
import { M } from '../game/units.js';

const WORDS = {
  1: ['PATS!', 'TIK!', 'PAF!'],
  2: ['KLETS!', 'BAF!', 'POK!'],
  3: ['KNAL!', 'BOEM!', 'KRAK!'],
};
const BURST = {
  1: { fill: '#9ff0ff', burst: '#1f8fb8' },
  2: { fill: '#ffe27a', burst: '#e8762a' },
  3: { fill: '#ffd23a', burst: '#e8402a' },
};

export class HitFx {
  constructor(scene) {
    this.scene = scene;
    this.sparks = [];
    this.words = [];
    this.shake = new THREE.Vector3();
    this.kick = 0;
    this.kickDir = 1;
    this.count = 0;
    this.textures = new Map();
    this.glow = glowTexture();
    // One light for every impact, so hitting never changes how many lights
    // there are - which would make every material compile again.
    this.light = new THREE.PointLight(0xffc890, 0, 3.5, 2);
    scene.add(this.light);
    // Water thrown off by the blow.
    const N = 400;
    this.drops = { n: N, next: 0, pos: new Float32Array(N * 3), vel: new Float32Array(N * 3), life: new Float32Array(N) };
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.drops.pos, 3));
    this.dropMesh = new THREE.Points(g, new THREE.PointsMaterial({
      color: new THREE.Color(0.75, 0.85, 1.0).multiplyScalar(1.6), size: 0.035, map: this.glow,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.dropMesh.frustumCulled = false;
    scene.add(this.dropMesh);
    this.unmirrored = [this.dropMesh];
  }

  texture(word, power) {
    const key = word + power;
    if (!this.textures.has(key)) this.textures.set(key, onomatopoeia(word, BURST[power]));
    return this.textures.get(key);
  }

  /** A hit event from the simulation: contact point in units, power 1-3. */
  hit(ev, dirX) {
    const p = new THREE.Vector3(ev.x / M, ev.y / M, ev.z / M + 0.05);
    const power = Math.max(1, Math.min(3, ev.power));
    // The flash and the spokes.
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.glow, color: new THREE.Color(1.0, 0.8, 0.5).multiplyScalar(3 + power),
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    }));
    s.position.copy(p);
    s.userData = { age: 0, life: 0.16 + power * 0.04, size: 0.45 + power * 0.25 };
    this.scene.add(s);
    this.sparks.push(s);
    this.light.position.copy(p);
    this.light.intensity = 4 + power * 3;
    // Water off the soaked jacket, thrown the way the blow went.
    const n = 10 + power * 10;
    const d = this.drops;
    for (let i = 0; i < n; i++) {
      const k = d.next;
      d.next = (d.next + 1) % d.n;
      d.pos.set([p.x, p.y, p.z], k * 3);
      const sp = 1.2 + Math.random() * (1.5 + power);
      const up = 0.5 + Math.random() * 2.2;
      d.vel.set([dirX * sp * (0.4 + Math.random()), up, (Math.random() - 0.5) * 2.2], k * 3);
      d.life[k] = 0.35 + Math.random() * 0.35;
    }
    // The word, for anything that is not a tap - one word for blows that land
    // together (a special, a body bowling a row over), not a pile of them.
    const fresh = this.words.some((w) => w.userData.age < 0.12);
    if ((power >= 2 || ev.ko) && !fresh) {
      const list = WORDS[power];
      const text = list[this.count++ % list.length];
      const w = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texture(text, power), depthTest: false, depthWrite: false, transparent: true }));
      w.position.copy(p).add(new THREE.Vector3(dirX * 0.3, 0.55 + power * 0.1, 0.3));
      w.renderOrder = 50;
      w.userData = { age: 0, life: 0.55 + power * 0.1, size: 0.55 + power * 0.22 };
      this.scene.add(w);
      this.words.push(w);
      this.unmirrored.push(w);
    }
    // The camera jolts with the blow.
    this.kick = Math.max(this.kick, 0.02 + power * 0.025);
    this.kickDir = dirX;
  }

  /** Somebody hit the wet stones flat: a ring of water thrown up round him. */
  splash(x, z, amount = 1) {
    const d = this.drops;
    const n = Math.round(40 * amount);
    for (let i = 0; i < n; i++) {
      const k = d.next;
      d.next = (d.next + 1) % d.n;
      const a = Math.random() * Math.PI * 2;
      const r = 0.15 + Math.random() * 0.5;
      d.pos.set([x + Math.cos(a) * r, 0.03, z + Math.sin(a) * r * 0.6], k * 3);
      const sp = 0.6 + Math.random() * 1.6 * amount;
      d.vel.set([Math.cos(a) * sp, 1.2 + Math.random() * 2.4 * amount, Math.sin(a) * sp * 0.6], k * 3);
      d.life[k] = 0.3 + Math.random() * 0.35;
    }
  }

  update(dt) {
    for (const s of this.sparks) {
      const u = s.userData;
      u.age += dt;
      const t = u.age / u.life;
      s.scale.setScalar(u.size * (0.6 + t));
      s.material.opacity = Math.max(0, 1 - t);
    }
    for (const w of this.words) {
      const u = w.userData;
      u.age += dt;
      const t = u.age / u.life;
      // Pop in big, settle, fade.
      const pop = t < 0.12 ? 1.35 - t * 2.5 : 1;
      w.scale.set(u.size * 1.6 * pop, u.size * pop, 1);
      w.material.opacity = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
      w.position.y += dt * 0.25;
    }
    const gone = (list) => {
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i].userData.age >= list[i].userData.life) {
          this.scene.remove(list[i]);
          list[i].material.dispose();
          const j = this.unmirrored.indexOf(list[i]);
          if (j >= 0) this.unmirrored.splice(j, 1);
          list.splice(i, 1);
        }
      }
    };
    gone(this.sparks);
    gone(this.words);
    this.light.intensity = Math.max(0, this.light.intensity - dt * 60);
    const d = this.drops;
    for (let k = 0; k < d.n; k++) {
      if (d.life[k] <= 0) {
        d.pos[k * 3 + 1] = -50;
        continue;
      }
      d.life[k] -= dt;
      d.vel[k * 3 + 1] -= 9.8 * dt;
      d.pos[k * 3] += d.vel[k * 3] * dt;
      d.pos[k * 3 + 1] = Math.max(0.01, d.pos[k * 3 + 1] + d.vel[k * 3 + 1] * dt);
      d.pos[k * 3 + 2] += d.vel[k * 3 + 2] * dt;
    }
    this.dropMesh.geometry.attributes.position.needsUpdate = true;
    // A jolt that dies away quickly, sideways mostly.
    this.kick = Math.max(0, this.kick - dt * 0.35);
    const k = this.kick;
    this.shake.set(this.kickDir * k * Math.sin(performance.now() * 0.09), k * 0.5 * Math.sin(performance.now() * 0.13), 0);
  }
}
