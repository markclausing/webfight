/**
 * The city going about its business while four people fight in the middle of
 * it: a tour boat sliding past with its lights on, and Thijs, who cycles
 * straight through the fight ringing his bell, umbrella up, and does not stop.
 *
 * In the game both will be part of the stage - the boat a backdrop, the bike a
 * hazard that knocks over whoever is in its way, friend or foe. Here they only
 * go round.
 *
 * Everything that moves carries a light, and hands it to the fake lamps every
 * frame, so the bike's lamp sweeps across the wet street and the boat lights
 * the quay walls as it passes.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { withLamps } from './glsl.js';
import { bikeParts, bikeGeometry } from './props.js';
import { pane } from './city.js';
import { buildFighter, reach } from './fighter.js';
import { THIJS } from './roster.js';
import { word } from './fx.js';
import { WATER_Y } from './street.js';

const mod = (a, n) => ((a % n) + n) % n;

function solid(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  const col = new THREE.Color(color);
  for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}

// --- Thijs on his bike ------------------------------------------------------------

export class Cyclist {
  constructor(scene, figMat, inkMat, lamps, { z = 2.45, speed = 5.2 } = {}) {
    this.z = z;
    this.speed = speed;
    const parts = bikeParts({ frame: 0x1c2c44, crate: 0x8a1b14 });
    this.parts = parts;
    const mat = withLamps(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.35 }), lamps);
    this.bike = new THREE.Group();
    const frame = new THREE.Mesh(parts.frame, mat);
    frame.castShadow = true;
    this.rear = new THREE.Mesh(parts.wheel, mat);
    this.front = new THREE.Mesh(parts.wheel, mat);
    this.crank = new THREE.Mesh(parts.crank, mat);
    this.rear.position.copy(parts.rear);
    this.front.position.copy(parts.front);
    this.crank.position.copy(parts.bb);
    for (const m of [this.rear, this.front, this.crank]) m.castShadow = true;
    this.bike.add(frame, this.rear, this.front, this.crank);
    // Lamps: a warm front light with a beam in the rain, a red one behind.
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.9, 0.7).multiplyScalar(12) }));
    lamp.position.set(0.535, 0.82, 0);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.05, 0.03).multiplyScalar(8) }));
    tail.position.set(-0.77, 0.74, 0);
    const beamGeo = new THREE.CylinderGeometry(0.03, 0.55, 2.6, 20, 1, true);
    beamGeo.translate(0, -1.3, 0);
    beamGeo.rotateZ(Math.PI / 2 - 0.24);
    const beam = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying float vD; varying vec3 vN; varying vec3 vV; void main(){ vD = clamp(length(position) / 2.6, 0.0, 1.0); vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }',
      fragmentShader: 'varying float vD; varying vec3 vN; varying vec3 vV; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.5); gl_FragColor = vec4(vec3(1.0, 0.85, 0.6) * 0.045 * e * (1.0 - vD) * (1.0 - vD), 1.0); }',
    }));
    beam.position.copy(lamp.position);
    beam.renderOrder = 6;
    this.bike.add(lamp, tail, beam);
    this.beam = beam;

    this.rider = buildFighter(THIJS, figMat, inkMat);
    const g = this.rider.group;
    g.rotation.y = Math.PI / 2;
    g.position.set(-0.28, 1.04 - this.rider.body.hipY, 0);
    this.bike.add(g);

    this.blob = this.rider.blob;
    this.blob.scale.set(2.6, 0.55, 1);
    scene.add(this.bike, this.blob);

    this.bell = word('TRING TRING!', new THREE.Vector3(), 0.75, { fill: '#fff6a0', burst: '#2f7fd8' });
    this.bell.visible = false;
    scene.add(this.bell);

    this.light = new THREE.Vector3();
    this.prevX = null;
    this.onBell = null;
    this._v = new THREE.Vector3();
  }

  update(t, viewX) {
    const span = 44;
    const x = viewX - 18 + mod(t * this.speed + 1.66, span);
    const dist = t * this.speed;
    this.bike.position.set(x, 0, this.z);
    this.blob.position.set(x - 0.05, 0.012, this.z);
    const R = this.parts.R;
    this.rear.rotation.z = -dist / R;
    this.front.rotation.z = -dist / R;
    const phi = -dist / R / 2.1;
    this.crank.rotation.z = phi;

    // Ring when he comes into the fight, and say so.
    const ringAt = viewX - 7.5;
    if (this.prevX !== null && this.prevX < ringAt && x >= ringAt) this.onBell?.();
    this.prevX = x;
    this.bell.visible = x >= ringAt && x < ringAt + this.speed * 1.7;
    this.bell.position.set(x + 0.4, 2.75, this.z);

    // The rider: upright, Dutch, looking at the camera rather than the road.
    const f = this.rider;
    const bob = Math.sin(phi * 2) * 0.012;
    f.pose({
      hipsDrop: -bob,
      spine: [0.24, 0, 0], chest: [0.06, 0.05, 0], neck: [-0.12, -0.3, 0], head: [-0.08, -0.4, 0.05],
      upperArmL: [-1.45, 0, 0.3], foreArmL: [-1.45, 0, 0], handL: [-0.1, 0, 0],
      browL: [0, 0, -0.15], browR: [0, 0, 0.15],
    });
    this.bike.updateMatrixWorld(true);
    const B = this.parts.bb;
    const pedal = (sgn) => this._v.set(
      B.x + 0.17 * Math.sin(phi) * sgn - 0.06, B.y - 0.17 * Math.cos(phi) * sgn + 0.085, 0.13 * sgn,
    );
    const bones = f.bones;
    // His left is the far side of the bike (-z), his right the near side.
    const knee = (zz) => this.bike.localToWorld(new THREE.Vector3(1.2, 1.0, zz));
    reach(bones.thighR, bones.shinR, bones.footR, this.bike.localToWorld(pedal(1).clone()), knee(0.2));
    reach(bones.thighL, bones.shinL, bones.footL, this.bike.localToWorld(pedal(-1).clone()), knee(-0.2));
    for (const s of ['L', 'R']) {
      // Feet flat on the pedals.
      const foot = bones[`foot${s}`];
      const q = new THREE.Quaternion();
      f.group.getWorldQuaternion(q);
      const pq = new THREE.Quaternion();
      foot.parent.getWorldQuaternion(pq);
      foot.quaternion.copy(pq.invert().multiply(q));
      foot.updateMatrixWorld(true);
    }
    // Right hand on the grip, thumb on the bell.
    reach(bones.upperArmR, bones.foreArmR, bones.handR,
      this.bike.localToWorld(new THREE.Vector3(0.2, 1.08, 0.24)),
      this.bike.localToWorld(new THREE.Vector3(-0.5, 0.6, 0.7)));
    this.light.set(x + 0.9, 0.9, this.z);
    return this.light;
  }

  hideFromMirrors() {
    return [this.bell, this.beam];
  }
}

// --- the tour boat ------------------------------------------------------------------

/**
 * A long, low canal boat with a glass roof, its saloon lit warm, bulbs along
 * the roof, navigation lights, and the flag at the stern.
 */
export class TourBoat {
  constructor(scene, mats, lamps, { z = -16, speed = 1.7, length = 20, beam = 4.2 } = {}) {
    this.z = z;
    this.speed = speed;
    this.length = length;
    const L = length / 2;
    const W = beam / 2;
    const mat = withLamps(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.15 }), lamps);
    const parts = [];

    // The hull, from above: square stern, rounded shoulders, a blunt bow.
    const plan = new THREE.Shape();
    plan.moveTo(-L, -W + 0.3);
    plan.quadraticCurveTo(-L, -W, -L + 0.4, -W);
    plan.lineTo(L - 2.4, -W);
    plan.quadraticCurveTo(L - 0.2, -W + 0.2, L, 0);
    plan.quadraticCurveTo(L - 0.2, W - 0.2, L - 2.4, W);
    plan.lineTo(-L + 0.4, W);
    plan.quadraticCurveTo(-L, W, -L, W - 0.3);
    plan.lineTo(-L, -W + 0.3);
    const hull = new THREE.ExtrudeGeometry(plan, { depth: 1.0, bevelEnabled: false, curveSegments: 8 });
    hull.rotateX(-Math.PI / 2);
    hull.translate(0, WATER_Y - 0.35, 0);
    parts.push(solid(hull, 0x16203a));
    const rail = new THREE.ExtrudeGeometry(plan, { depth: 0.1, bevelEnabled: false, curveSegments: 8 });
    rail.rotateX(-Math.PI / 2);
    rail.scale(1.01, 1, 1.03);
    rail.translate(0, WATER_Y + 0.5, 0);
    parts.push(solid(rail, 0xe8e4da));

    // The saloon: a low box and a glass roof like half a flattened tube.
    const cl = length * 0.72;
    const cabin = new THREE.BoxGeometry(cl, 0.55, beam - 0.5);
    cabin.translate(-0.6, WATER_Y + 0.92, 0);
    parts.push(solid(cabin, 0x1c2640));
    const roof = new THREE.CylinderGeometry(W - 0.2, W - 0.2, cl, 24, 1, false, 0, Math.PI);
    roof.rotateZ(Math.PI / 2);
    roof.scale(1, 0.42, 1);
    roof.translate(-0.6, WATER_Y + 1.2, 0);
    parts.push(solid(roof, 0x0c1018));
    // The wheelhouse at the stern.
    const wh = new THREE.BoxGeometry(1.6, 1.3, 1.8);
    wh.translate(-L + 1.3, WATER_Y + 1.15, 0);
    parts.push(solid(wh, 0x1c2640));
    const whr = new THREE.BoxGeometry(1.8, 0.08, 2.0);
    whr.translate(-L + 1.3, WATER_Y + 1.84, 0);
    parts.push(solid(whr, 0xe8e4da));
    // The flag.
    const pole = new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6);
    pole.translate(-L + 0.2, WATER_Y + 1.1, 0);
    parts.push(solid(pole, 0xdddddd));
    ['#ae1c28', '#f2f2f2', '#21468b'].forEach((c, i) => {
      const band = new THREE.BoxGeometry(0.7, 0.14, 0.01);
      band.translate(-L - 0.15, WATER_Y + 1.62 - i * 0.14, 0);
      parts.push(solid(band, c));
    });
    const body = new THREE.Mesh(mergeGeometries(parts, false), mat);
    body.castShadow = true;

    // The saloon windows, on both sides: warm, and full of people.
    const panes = [];
    const n = Math.floor(cl / 1.35);
    for (const side of [1, -1]) {
      for (let i = 0; i < n; i++) {
        const px = -0.6 - cl / 2 + 0.7 + i * 1.35;
        const g = pane(1.15, 0.62, 0, 0, 0, [Math.random(), 0.9, 1, 1]);
        if (side < 0) g.rotateY(Math.PI);
        g.translate(px, WATER_Y + 1.02, side * (W - 0.24));
        panes.push(g);
      }
    }
    const wheelPane = pane(1.2, 0.6, 0, 0, 0, [0.3, 0.7, 1, 1]);
    wheelPane.translate(-L + 1.3, WATER_Y + 1.4, 0.91);
    panes.push(wheelPane);
    const glass = new THREE.Mesh(mergeGeometries(panes, false), mats.glass);

    // Bulbs along both edges of the roof, and the navigation lights.
    const bulbs = [];
    for (const side of [1, -1]) {
      for (let i = 0; i <= 26; i++) bulbs.push(new THREE.Vector3(-0.6 - cl / 2 + (cl * i) / 26, WATER_Y + 1.22, side * (W - 0.15)));
    }
    const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.04, 6, 4),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.8, 0.55).multiplyScalar(7) }), bulbs.length);
    const m = new THREE.Matrix4();
    bulbs.forEach((b, i) => bm.setMatrixAt(i, m.makeTranslation(b.x, b.y, b.z)));
    const nav = (c, x, y, zz) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(9) }));
      s.position.set(x, y, zz);
      return s;
    };

    this.group = new THREE.Group();
    this.group.add(body, glass, bm,
      nav(0x30ff70, L - 2.5, WATER_Y + 0.75, W + 0.02),
      nav(0xff2a20, L - 2.5, WATER_Y + 0.75, -W - 0.02),
      nav(0xffffff, -L + 1.3, WATER_Y + 2.1, 0));
    this.group.position.z = z;
    scene.add(this.group);
    this.light = new THREE.Vector3();
  }

  /** Heading left, along the canal, round and round. Returns where its light is. */
  update(t, viewX, water) {
    const span = 90;
    const x = viewX + 45 - mod(t * this.speed + 35.56, span);
    this.group.position.set(x, Math.sin(t * 1.3) * 0.025, this.z);
    this.group.rotation.set(Math.sin(t * 1.1) * 0.008, 0, Math.sin(t * 0.9) * 0.005);
    // Heading -x: the bow is at +x in the boat's own frame, so turn it round.
    this.group.rotation.y = Math.PI;
    if (water) {
      const u = water.userData.uniforms;
      u.uBoat.value.set(x, this.z, -1, this.length / 2);
      u.uBoatOn.value = 1;
    }
    this.light.set(x, WATER_Y + 1.6, this.z + 2.6);
    return this.light;
  }
}

// --- sound ------------------------------------------------------------------------------

/**
 * Rain, and a bicycle bell. Synthesised, like every sound in this family of
 * games, and started by the first key or click, because browsers will not make
 * a noise before somebody has touched the page.
 */
export class Ambience {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rainGain = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(ctx.destination);
    // Rain: noise through two filters - a hiss, and the patter in the puddles.
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = last * 0.6 + w * 0.4;
        // Drops: now and then a short tick.
        d[i] = last * 0.6 + (Math.random() < 0.0009 ? (Math.random() * 2 - 1) * 0.9 : 0);
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3200;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 300;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.22;
    src.connect(hp).connect(lp).connect(this.rainGain).connect(this.master);
    src.start();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.8;
  }

  setRain(amount) {
    if (this.rainGain) this.rainGain.gain.value = 0.22 * amount;
  }

  /** Tring-tring: two quick rattles of a thumb-lever bell. */
  bell() {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const t0 = ctx.currentTime + 0.02;
    for (let burst = 0; burst < 2; burst++) {
      for (let k = 0; k < 7; k++) {
        const t = t0 + burst * 0.32 + k * 0.028;
        const amp = (0.12 - k * 0.012) * (burst ? 0.85 : 1);
        for (const [f, a, dec] of [[2380, 1, 0.9], [3560, 0.5, 0.6], [5150, 0.25, 0.35]]) {
          const o = ctx.createOscillator();
          o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.004);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(amp * a, t + 0.002);
          g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
          o.connect(g).connect(this.master);
          o.start(t);
          o.stop(t + dec + 0.05);
        }
      }
    }
  }
}

// --- across the water -----------------------------------------------------------------

/** A walk, as angles: legs and the free arm swinging, the umbrella arm held up. */
function walkPose(ph) {
  const sw = Math.sin(ph);
  return {
    spine: [0.04, 0, 0], neck: [0, 0, 0], head: [0.05, 0, 0],
    thighL: [-0.42 * sw, 0, 0.02], shinL: [0.08 + 0.55 * Math.max(0, Math.cos(ph + 0.4)), 0, 0], footL: [0.1 * sw, 0, 0],
    thighR: [0.42 * sw, 0, -0.02], shinR: [0.08 + 0.55 * Math.max(0, -Math.cos(ph + 0.4)), 0, 0], footR: [-0.1 * sw, 0, 0],
    upperArmR: [0.32 * sw, 0, -0.1], foreArmR: [-0.35, 0, 0],
    upperArmL: [-1.25, 0, 0.3], foreArmL: [-1.45, 0, 0], handL: [-0.1, 0, 0],
  };
}

/** Somebody walking home along the far quay, under an umbrella, minding their own business. */
export class Walker {
  constructor(scene, figMat, inkMat, spec, { z, speed = 1.25, dir = -1, offset = 0 } = {}) {
    this.fig = buildFighter(spec, figMat, inkMat);
    this.z = z;
    this.speed = speed;
    this.dir = dir;
    this.offset = offset;
    scene.add(this.fig.group, this.fig.blob);
  }

  update(t, viewX) {
    const span = 70;
    const dist = t * this.speed + this.offset;
    const x = viewX + this.dir * (-span / 2 + mod(dist, span));
    this.fig.place(x, this.z, this.dir, 0.15);
    this.fig.pose(walkPose(dist / 0.62 * Math.PI));
    this.fig.ground([]);
  }
}

/** A moped: mint green, small wheels, a front shield, too loud. */
export class Scooter {
  constructor(scene, figMat, inkMat, spec, lamps, { z, speed = 8, offset = 0 } = {}) {
    this.z = z;
    this.speed = speed;
    this.offset = offset;
    const mat = withLamps(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.2 }), lamps);
    const parts = [];
    const green = 0x7cc7ae;
    parts.push(solid(new THREE.SphereGeometry(1, 16, 10).scale(0.42, 0.24, 0.22).translate(-0.28, 0.48, 0), green));
    parts.push(solid(new THREE.BoxGeometry(0.62, 0.06, 0.3).translate(0.08, 0.27, 0), 0x2a2a2a));
    parts.push(solid(new THREE.BoxGeometry(0.08, 0.62, 0.36).translate(0.42, 0.56, 0).rotateZ(-0.1), green));
    parts.push(solid(new THREE.BoxGeometry(0.5, 0.08, 0.24).translate(-0.3, 0.74, 0), 0x1a1a1a));
    parts.push(solid(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 6).rotateX(Math.PI / 2).translate(0.42, 0.98, 0), 0x9a9a9a));
    parts.push(solid(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6).rotateZ(-0.35).translate(0.47, 0.8, 0), 0x9a9a9a));
    for (const x of [-0.42, 0.5]) parts.push(solid(new THREE.TorusGeometry(0.17, 0.055, 8, 20).translate(x, 0.2, 0), 0x111111));
    const body = new THREE.Mesh(mergeGeometries(parts, false), mat);
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.92, 0.75).multiplyScalar(12) }));
    head.position.set(0.46, 0.95, 0);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.05, 0.03).multiplyScalar(9) }));
    tail.position.set(-0.7, 0.55, 0);
    this.group = new THREE.Group();
    this.group.add(body, head, tail);
    this.rider = buildFighter(spec, figMat, inkMat);
    this.rider.group.rotation.y = Math.PI / 2;
    this.rider.group.position.set(-0.22, 0.78 - spec.body.hipY, 0);
    this.rider.pose({
      spine: [0.18, 0, 0], neck: [-0.15, 0, 0], head: [-0.05, 0, 0],
      thighL: [-1.45, 0, 0.12], shinL: [1.35, 0, 0], thighR: [-1.45, 0, -0.12], shinR: [1.35, 0, 0],
      upperArmL: [-1.05, 0, 0.18], foreArmL: [-0.55, 0, 0], upperArmR: [-1.05, 0, -0.18], foreArmR: [-0.55, 0, 0],
    });
    this.group.add(this.rider.group);
    scene.add(this.group);
    this.light = new THREE.Vector3(0, -999, 0);
    this.x = 0;
  }

  update(t, viewX) {
    const span = 176;
    const x = viewX - 45 + mod(t * this.speed + this.offset, span);
    this.x = x;
    this.group.position.set(x, 0, this.z);
    this.group.rotation.z = Math.sin(t * 13) * 0.004;
    this.light.set(x + 1.2, 0.9, this.z);
    return this.light;
  }
}

/** Every canal has one: a bike, thrown in, nose up out of the water. */
export function sunkenBike(scene, lamps, { x, z }) {
  const mat = withLamps(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 }), lamps);
  const m = new THREE.Mesh(bikeGeometry({ frame: 0x1c2618 }), mat);
  m.position.set(x, WATER_Y - 0.62, z);
  m.rotation.set(0.35, 0.6, 1.05);
  scene.add(m);
  return m;
}

// --- the sound of the place -----------------------------------------------------------

/**
 * Everything you would hear standing on a canal at half past midnight in the
 * rain, synthesised: the rain itself, water against the quay, the low hum of a
 * city, a café across the water - voices and a barrel-organ waltz through the
 * glass - gulls, a carillon somewhere behind the roofs, and whatever goes past:
 * a boat's diesel, a moped, a bicycle bell, pigeons going up.
 *
 * Things with a place in the world are panned and fade with distance from the
 * middle of the screen, so the boat comes in from the right and the moped
 * crosses the stereo field.
 */
export class Soundscape {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.timers = [];
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);
    // A street's worth of reverb: noise, dying away over two seconds.
    const irLen = ctx.sampleRate * 2.4;
    const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < irLen; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 3.2);
    }
    this.verb = ctx.createConvolver();
    this.verb.buffer = ir;
    const verbOut = ctx.createGain();
    verbOut.gain.value = 0.5;
    this.verb.connect(verbOut).connect(this.master);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    {
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    this.buildBeds();
    this.buildCafe();
    this.buildEngines();
    this.schedule(() => this.gull(), 5, 6, 15);
    this.schedule(() => this.carillon(), 7, 40, 55);
  }

  /** A looped noise through a filter, into a gain and a panner. */
  loop(type, freq, q, gain) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = gain;
    const pan = ctx.createStereoPanner();
    src.connect(f).connect(g).connect(pan).connect(this.master);
    src.start();
    return { src, f, g, pan };
  }

  /** A slow, uneven wobble on an AudioParam, from two detuned LFOs. */
  wobble(param, depth, rates) {
    for (const r of rates) {
      const o = this.ctx.createOscillator();
      o.frequency.value = r;
      const g = this.ctx.createGain();
      g.gain.value = depth / rates.length;
      o.connect(g).connect(param);
      o.start();
    }
  }

  buildBeds() {
    this.rain = [this.loop('highpass', 1800, 0.5, 0.065), this.loop('bandpass', 5200, 0.9, 0.045)];
    this.loop('lowpass', 900, 0.7, 0.05);
    // Water slapping at the quay wall, never quite regular.
    const lap = this.loop('bandpass', 340, 1.1, 0.04);
    this.wobble(lap.g.gain, 0.035, [0.31, 0.47, 0.83]);
    // The city: a low roar from everywhere at once.
    const hum = this.loop('lowpass', 140, 0.6, 0.07);
    this.wobble(hum.g.gain, 0.02, [0.05, 0.11]);
    // Water running out of a drainpipe somewhere close.
    const gutter = this.loop('bandpass', 1300, 3, 0.015);
    this.wobble(gutter.f.frequency, 400, [3.1, 4.7, 7.3]);
    gutter.pan.pan.value = -0.6;
  }

  setRain(amount) {
    if (!this.rain) return;
    this.rain[0].g.gain.value = 0.065 * amount;
    this.rain[1].g.gain.value = 0.045 * amount;
  }

  buildCafe() {
    const ctx = this.ctx;
    // Behind the glass everything is low-passed.
    this.cafeOut = ctx.createGain();
    this.cafeOut.gain.value = 0;
    this.cafePan = ctx.createStereoPanner();
    const glass = ctx.createBiquadFilter();
    glass.type = 'lowpass';
    glass.frequency.value = 1100;
    glass.connect(this.cafeOut).connect(this.cafePan).connect(this.master);
    this.cafePan.connect(this.verb);
    // Voices: formant-ish bands of noise, chopped into syllables.
    for (const [f, rate] of [[480, 4.3], [760, 5.6], [1150, 3.7], [620, 6.4]]) {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = 5;
      const g = ctx.createGain();
      g.gain.value = 0.25;
      this.wobble(g.gain, 0.5, [rate, rate * 0.37, 0.13]);
      src.connect(bp).connect(g).connect(glass);
      src.start();
    }
    // A barrel-organ waltz, oom-pah-pah.
    const melody = [67, 0, 72, 0, 71, 72, 74, 0, 72, 0, 69, 0, 67, 0, 69, 71, 72, 0, 67, 0, 64, 0, 65, 67];
    const bass = [48, 55, 55, 43, 55, 55, 48, 55, 55, 41, 53, 53];
    const beat = 0.34;
    let step = 0;
    const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const note = (n, t, dur, type, vol) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = midi(n);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      o.connect(g).connect(glass);
      o.start(t);
      o.stop(t + dur + 0.05);
    };
    let next = ctx.currentTime + 0.2;
    const tick = () => {
      while (next < ctx.currentTime + 1.0) {
        const m = melody[step % melody.length];
        if (m) note(m, next, beat * 1.6, 'square', 0.05);
        if (step % 2 === 0) note(bass[(step / 2) % bass.length], next, beat * 0.9, 'triangle', 0.08);
        step++;
        next += beat / 2;
      }
    };
    this.timers.push(setInterval(tick, 250));
  }

  buildEngines() {
    const ctx = this.ctx;
    // The boat: a slow diesel, felt more than heard.
    const d1 = ctx.createOscillator();
    d1.type = 'sawtooth';
    d1.frequency.value = 41;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 160;
    const chug = ctx.createGain();
    chug.gain.value = 0.6;
    this.wobble(chug.gain, 0.4, [6.5]);
    this.boatOut = ctx.createGain();
    this.boatOut.gain.value = 0;
    this.boatPan = ctx.createStereoPanner();
    d1.connect(lp).connect(chug).connect(this.boatOut).connect(this.boatPan).connect(this.master);
    d1.start();
    // The moped: a nasal two-stroke buzz.
    this.moped = ctx.createOscillator();
    this.moped.type = 'sawtooth';
    this.moped.frequency.value = 140;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    bp.Q.value = 1.2;
    this.mopedOut = ctx.createGain();
    this.mopedOut.gain.value = 0;
    this.mopedPan = ctx.createStereoPanner();
    this.moped.connect(bp).connect(this.mopedOut).connect(this.mopedPan).connect(this.master);
    this.moped.start();
  }

  /** Call fn now and then: first after `first` seconds, then every lo..hi. */
  schedule(fn, first, lo, hi) {
    const go = () => {
      fn();
      this.timers.push(setTimeout(go, (lo + Math.random() * (hi - lo)) * 1000));
    };
    this.timers.push(setTimeout(go, first * 1000));
  }

  /** A gull: two or three falling cries, somewhere over the water. */
  gull() {
    const ctx = this.ctx;
    if (!ctx) return;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1500;
    bp.Q.value = 1.5;
    bp.connect(pan);
    pan.connect(this.master);
    pan.connect(this.verb);
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + i * 0.32;
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(1500, t);
      o.frequency.exponentialRampToValueAtTime(800, t + 0.22);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.26);
      o.connect(g).connect(bp);
      o.start(t);
      o.stop(t + 0.3);
    }
  }

  /** The carillon behind the roofs: a phrase of bells, far off, mostly reverb. */
  carillon() {
    const ctx = this.ctx;
    if (!ctx) return;
    const out = ctx.createGain();
    out.gain.value = 0.35;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    const pan = ctx.createStereoPanner();
    pan.pan.value = 0.35;
    out.connect(lp).connect(pan);
    pan.connect(this.verb);
    pan.connect(this.master);
    const tune = [79, 76, 77, 74, 76, 72, 74, 67, 72];
    tune.forEach((n, i) => {
      const t = ctx.currentTime + i * 0.42 + (i === tune.length - 1 ? 0.3 : 0);
      const f0 = 440 * Math.pow(2, (n - 69) / 12);
      for (const [r, a, dec] of [[1, 0.5, 2.4], [2.0, 0.3, 1.6], [2.4, 0.22, 1.4], [3.0, 0.15, 1.0], [4.2, 0.08, 0.6]]) {
        const o = ctx.createOscillator();
        o.frequency.value = f0 * r;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(a * 0.05, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
        o.connect(g).connect(out);
        o.start(t);
        o.stop(t + dec + 0.05);
      }
    });
  }

  /** Pigeons going up: a clatter of wings. */
  flutter() {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2200;
    bp.Q.value = 0.8;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    for (let i = 0; i < 18; i++) {
      g.gain.linearRampToValueAtTime(0.12 * (1 - i / 18), t + i * 0.045 + 0.01);
      g.gain.linearRampToValueAtTime(0.01, t + i * 0.045 + 0.035);
    }
    src.connect(bp).connect(g).connect(this.master);
    src.start(t, Math.random() * 2);
    src.stop(t + 1);
  }

  /** Tring-tring: two quick rattles of a thumb-lever bell. */
  bell() {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const t0 = ctx.currentTime + 0.02;
    for (let burst = 0; burst < 2; burst++) {
      for (let k = 0; k < 7; k++) {
        const t = t0 + burst * 0.32 + k * 0.028;
        const amp = (0.1 - k * 0.01) * (burst ? 0.85 : 1);
        for (const [f, a, dec] of [[2380, 1, 0.9], [3560, 0.5, 0.6], [5150, 0.25, 0.35]]) {
          const o = ctx.createOscillator();
          o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.004);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(amp * a, t + 0.002);
          g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
          o.connect(g).connect(this.master);
          o.start(t);
          o.stop(t + dec + 0.05);
        }
      }
    }
  }

  // --- the fight ---------------------------------------------------------------------
  // First pass of #16: enough to hear the difference between a jab, a
  // finisher and a body landing on wet stones.

  /** A short burst of filtered noise: the building block of every impact. */
  noiseHit(t, { freq = 1200, q = 0.8, type = 'bandpass', gain = 0.2, decay = 0.12, pan = 0 } = {}) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + decay);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    src.connect(f).connect(g).connect(p).connect(this.master);
    src.start(t, Math.random() * 3);
    src.stop(t + decay + 0.02);
  }

  /** The swish of an arm or a leg going through the air; a leg is lower and longer. */
  swing(power = 1, pan = 0, leg = false) {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.6;
    const low = leg ? 0.55 : 1;
    const len = leg ? 1.5 : 1;
    f.frequency.setValueAtTime((600 + power * 200) * low, t);
    f.frequency.exponentialRampToValueAtTime((2400 + power * 400) * low, t + 0.09 * len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05 + power * 0.03, t + 0.04 * len);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.14 * len);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    src.connect(f).connect(g).connect(p).connect(this.master);
    src.start(t, Math.random() * 3);
    src.stop(t + 0.16 * len + 0.02);
  }

  /**
   * The special going off: a whirl of air rising in pitch and swinging from
   * one ear to the other as he turns, over a low rush.
   */
  special(pan = 0) {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const t = ctx.currentTime;
    const len = 0.34;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 2.2;
    f.frequency.setValueAtTime(380, t);
    f.frequency.exponentialRampToValueAtTime(2600, t + len * 0.7);
    // Twice round: the swish comes and goes with each turn.
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.2, t + 0.05);
    g.gain.linearRampToValueAtTime(0.07, t + len * 0.35);
    g.gain.linearRampToValueAtTime(0.18, t + len * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(Math.max(-1, pan - 0.5), t);
    p.pan.linearRampToValueAtTime(Math.min(1, pan + 0.5), t + len * 0.3);
    p.pan.linearRampToValueAtTime(Math.max(-1, pan - 0.5), t + len * 0.6);
    p.pan.linearRampToValueAtTime(pan, t + len);
    src.connect(f).connect(g).connect(p).connect(this.master);
    src.start(t, Math.random() * 3);
    src.stop(t + len + 0.02);
    this.noiseHit(t, { type: 'lowpass', freq: 320, q: 0.7, gain: 0.22, decay: 0.3, pan });
  }

  /** A blow landing: a thump, a slap, a crack on the heavy ones, and the wet. */
  hit(power = 1, pan = 0) {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const t = ctx.currentTime;
    // The thump: a sine dropping fast.
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(140 + power * 20, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22 + power * 0.1, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.16 + power * 0.04);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    o.connect(g).connect(p).connect(this.master);
    o.start(t);
    o.stop(t + 0.3);
    // The slap of the contact.
    this.noiseHit(t, { freq: 1800, q: 0.7, gain: 0.16 + power * 0.05, decay: 0.05, pan });
    // A crack on the heavy ones, and a boom under it you feel more than hear.
    if (power >= 3) {
      this.noiseHit(t + 0.005, { freq: 3800, q: 1.2, gain: 0.16, decay: 0.09, pan });
      const b = ctx.createOscillator();
      b.type = 'sine';
      b.frequency.setValueAtTime(85, t);
      b.frequency.exponentialRampToValueAtTime(32, t + 0.32);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.55, t);
      bg.gain.exponentialRampToValueAtTime(0.0005, t + 0.4);
      b.connect(bg).connect(this.master);
      b.start(t);
      b.stop(t + 0.42);
    }
    // Everybody is soaked: a wet splat under it all.
    this.noiseHit(t + 0.01, { freq: 900, q: 2.5, gain: 0.05 + power * 0.03, decay: 0.18, pan });
  }

  /** Feet coming down, or a whole body. */
  thud(heavy = false, pan = 0) {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const t = ctx.currentTime;
    this.noiseHit(t, { type: 'lowpass', freq: heavy ? 380 : 260, q: 0.7, gain: heavy ? 0.35 : 0.12, decay: heavy ? 0.22 : 0.08, pan });
    // Puddles.
    this.noiseHit(t + 0.01, { freq: 1500, q: 1.5, gain: heavy ? 0.1 : 0.04, decay: heavy ? 0.3 : 0.12, pan });
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.9;
  }

  /** Where the camera is and where the moving things are, every frame. */
  update({ camX, boatX, boatZ, mopedX, mopedZ, cafeX }) {
    const ctx = this.ctx;
    if (!ctx) return;
    const place = (x, z, near) => {
      const dx = x - camX;
      const d = Math.hypot(dx, (z - 10) * 0.6);
      return { pan: Math.max(-1, Math.min(1, dx / 18)), gain: Math.min(1, near / (d + 1)) };
    };
    const k = 0.08;
    if (boatX !== undefined) {
      const b = place(boatX, boatZ, 9);
      this.boatOut.gain.setTargetAtTime(b.gain * 0.35, ctx.currentTime, k);
      this.boatPan.pan.setTargetAtTime(b.pan, ctx.currentTime, k);
    }
    if (mopedX !== undefined) {
      const m = place(mopedX, mopedZ, 14);
      this.mopedOut.gain.setTargetAtTime(m.gain * 0.09, ctx.currentTime, k);
      this.mopedPan.pan.setTargetAtTime(m.pan, ctx.currentTime, k);
      // Higher coming, lower going.
      const approach = mopedX < camX ? 1.08 : 0.93;
      this.moped.frequency.setTargetAtTime(140 * approach, ctx.currentTime, 0.2);
    }
    if (cafeX !== undefined) {
      const c = place(cafeX, -38, 16);
      this.cafeOut.gain.setTargetAtTime(c.gain * 0.5, ctx.currentTime, k);
      this.cafePan.pan.setTargetAtTime(c.pan, ctx.currentTime, k);
    }
  }
}
