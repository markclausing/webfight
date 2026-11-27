/**
 * The birds of a canal: pigeons on the street that go up in a clatter when a
 * bike comes through, gulls on the lamp posts and wheeling over the water,
 * coots paddling along the quay wall.
 *
 * Nothing here keeps a memory of what happened. Where a pigeon is follows from
 * where the bike is; where a gull is follows from the clock. That keeps every
 * frame reproducible, which a screenshot wants now and a lockstep game will
 * need later.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { withLamps } from './glsl.js';
import { rng } from './rng.js';
import { WATER_Y } from './street.js';

function tint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  const col = new THREE.Color(color);
  for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}

const ell = (rx, ry, rz) => new THREE.SphereGeometry(1, 12, 8).scale(rx, ry, rz);

/**
 * A bird along +x: body, head, beak, tail, and two wings that hinge at the
 * shoulder. Sizes in metres for a pigeon; `scale` makes a gull of it.
 */
function birdGeometry({ body, head, beak, wing, tip, belly, scale = 1 }) {
  const b = [];
  b.push(tint(ell(0.11, 0.065, 0.06).translate(0, 0.1, 0), body));
  b.push(tint(ell(0.08, 0.05, 0.05).translate(0.02, 0.08, 0), belly ?? body));
  b.push(tint(ell(0.04, 0.04, 0.035).translate(0.1, 0.16, 0), head));
  b.push(tint(new THREE.ConeGeometry(0.012, 0.035, 6).rotateZ(-Math.PI / 2).translate(0.15, 0.155, 0), beak));
  b.push(tint(new THREE.BoxGeometry(0.09, 0.01, 0.06).translate(-0.13, 0.11, 0), tip ?? wing));
  for (const z of [0.02, -0.02]) b.push(tint(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 4).translate(0.01, 0.03, z), '#c25a5a'));
  const bodyGeo = mergeGeometries(b, false).scale(scale, scale, scale);
  // A wing: a flattened, tapering blade out from the shoulder along +z.
  const w = [];
  const shape = new THREE.Shape();
  shape.moveTo(0.05, 0);
  shape.quadraticCurveTo(0.06, 0.12, 0.0, 0.22);
  shape.lineTo(-0.06, 0.2);
  shape.quadraticCurveTo(-0.05, 0.08, -0.07, 0);
  shape.lineTo(0.05, 0);
  const blade = new THREE.ShapeGeometry(shape);
  blade.rotateX(Math.PI / 2);
  w.push(tint(blade, wing));
  const tipShape = new THREE.Shape();
  tipShape.moveTo(0.0, 0.17);
  tipShape.lineTo(0.0, 0.22);
  tipShape.lineTo(-0.06, 0.2);
  tipShape.lineTo(-0.05, 0.16);
  const tg = new THREE.ShapeGeometry(tipShape);
  tg.rotateX(Math.PI / 2);
  tg.translate(0, 0.001, 0);
  w.push(tint(tg, tip ?? wing));
  const wingGeo = mergeGeometries(w, false).scale(scale, scale, scale);
  return { bodyGeo, wingGeo };
}

class Bird {
  constructor(geos, mat) {
    this.group = new THREE.Group();
    this.body = new THREE.Mesh(geos.bodyGeo, mat);
    this.body.castShadow = true;
    this.wingL = new THREE.Mesh(geos.wingGeo, mat);
    this.wingR = new THREE.Mesh(geos.wingGeo, mat);
    this.wingR.scale.z = -1;
    const sh = geos.shoulder;
    this.wingL.position.set(sh.x, sh.y, 0.03 * sh.s);
    this.wingR.position.set(sh.x, sh.y, -0.03 * sh.s);
    this.group.add(this.body, this.wingL, this.wingR);
  }

  /** open: 0 folded on the back, 1 spread; flap: the beat, -1..1. */
  wings(open, flap) {
    const fold = (1 - open) * 1.35;
    const beat = flap * 0.9 * open;
    this.wingL.rotation.set(fold * 0.9 - beat, 0, 0);
    this.wingR.rotation.set(-(fold * 0.9 - beat), 0, 0);
    // The right wing is the left one mirrored, so it turns the other way.
    this.wingL.rotation.y = -fold * 0.9;
    this.wingR.rotation.y = fold * 0.9;
  }
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export class Birds {
  constructor(scene, lamps, { pigeons = [], perches = [], gullCircle = null, coots = [] } = {}) {
    const mat = withLamps(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), lamps);
    const pg = birdGeometry({ body: '#6b7386', head: '#4c5263', beak: '#2a2a2a', wing: '#7a8294', tip: '#2e3240', belly: '#8a90a0' });
    pg.shoulder = { x: 0.02, y: 0.13, s: 1 };
    const gg = birdGeometry({ body: '#e8e8e4', head: '#f2f2ee', beak: '#e0b030', wing: '#a9b2ba', tip: '#1c1c1c', scale: 1.7 });
    gg.shoulder = { x: 0.034, y: 0.22, s: 1.7 };
    const R = rng(41);
    this.pigeons = pigeons.map((p) => {
      const b = new Bird(pg, mat);
      b.home = p.clone();
      b.peck = R() * 10;
      b.heading = R() < 0.5 ? 0 : Math.PI;
      // Where it goes when it goes: up and out over the water.
      b.away = new THREE.Vector3(p.x + R.range(-4, 4), R.range(3.5, 6), p.z - R.range(5, 9));
      scene.add(b.group);
      return b;
    });
    this.perched = perches.map((p) => {
      const b = new Bird(gg, mat);
      b.group.position.copy(p);
      b.group.rotation.y = R.range(0, Math.PI * 2);
      b.wings(0, 0);
      b.look = R() * 10;
      scene.add(b.group);
      return b;
    });
    this.gulls = [];
    if (gullCircle) {
      for (let i = 0; i < 2; i++) {
        const b = new Bird(gg, mat);
        b.group.rotation.order = 'YXZ';
        b.phase = i * 2.6;
        b.radius = gullCircle.radius * (1 - i * 0.25);
        b.height = gullCircle.y + i * 1.5;
        scene.add(b.group);
        this.gulls.push(b);
      }
      this.circle = gullCircle;
    }
    // Coots: round, black, a white blaze on the face, paddling.
    const cg = [];
    cg.push(tint(ell(0.13, 0.07, 0.08).translate(0, 0.02, 0), '#121214'));
    cg.push(tint(ell(0.05, 0.05, 0.045).translate(0.11, 0.09, 0), '#151517'));
    cg.push(tint(ell(0.022, 0.03, 0.02).translate(0.155, 0.095, 0), '#f2f0ea'));
    const cootGeo = mergeGeometries(cg, false);
    this.coots = coots.map((p, i) => {
      const m = new THREE.Mesh(cootGeo, mat);
      m.position.set(p.x, WATER_Y, p.z);
      m.userData = { x: p.x, z: p.z, ph: i * 1.9 };
      scene.add(m);
      return m;
    });
    this.lastTakeoff = -1;
    this.onTakeoff = null;
  }

  /**
   * `bikeX`: where the cyclist is. The pigeons ahead of him go up when he is
   * three metres off, and come back down once he is well past.
   */
  update(t, bikeX, bikeZ) {
    let anyUp = false;
    for (const b of this.pigeons) {
      const d = bikeX - b.home.x;
      const near = Math.abs(bikeZ - b.home.z) < 3;
      // 0 on the ground, 1 at the far point of the flight.
      const up = near ? smooth(-3.6, 1.5, d) * (1 - smooth(9, 24, d)) : 0;
      if (up > 0.02 && up < 0.6) anyUp = true;
      const g = b.group;
      if (up <= 0.001) {
        // Pecking about: a step, a bob, a turn.
        const w = Math.sin(t * 0.7 + b.peck) * 0.25;
        g.position.set(b.home.x + w, 0, b.home.z + Math.sin(t * 0.43 + b.peck) * 0.12);
        g.rotation.set(0, b.heading + Math.sin(t * 0.9 + b.peck) * 0.6, 0);
        const bob = Math.max(0, Math.sin(t * 6 + b.peck * 3));
        b.body.rotation.z = -bob * 0.35;
        b.wings(0, 0);
      } else {
        // Up in a hurry, then a long glide; the same path back.
        const k = Math.sin(up * Math.PI * 0.5);
        const p = b.home.clone().lerp(b.away, k);
        p.y = b.home.y + (b.away.y - b.home.y) * Math.sin(Math.min(1, up * 1.6) * Math.PI * 0.5);
        g.position.copy(p);
        const dir = b.away.clone().sub(b.home);
        const back = d > 9 ? Math.PI : 0;
        g.rotation.set(0, Math.atan2(-dir.z, dir.x) + back, 0);
        b.body.rotation.z = 0.25;
        const flap = Math.sin(t * (up < 0.4 ? 32 : 14) + b.peck);
        b.wings(1, flap);
      }
    }
    if (anyUp && t - this.lastTakeoff > 4) {
      this.lastTakeoff = t;
      this.onTakeoff?.();
    }
    for (const b of this.perched) {
      // A gull on a lamp post looks about, and now and then stretches.
      b.group.rotation.y += Math.sin(t * 0.5 + b.look) * 0.004;
      const stretch = Math.max(0, Math.sin(t * 0.21 + b.look) - 0.93) * 14;
      b.wings(Math.min(1, stretch), Math.sin(t * 9));
    }
    if (this.circle) {
      for (const b of this.gulls) {
        const a = t * 0.18 + b.phase;
        const c = this.circle;
        b.group.position.set(c.x + Math.cos(a) * b.radius, b.height + Math.sin(a * 2.3) * 0.6, c.z + Math.sin(a) * b.radius * 0.45);
        b.group.rotation.set(0, -a - Math.PI / 2, 0);
        b.group.rotation.x = -0.35;
        // Glide mostly; a few beats now and then.
        const beating = Math.sin(t * 0.8 + b.phase) > 0.6;
        b.wings(1, beating ? Math.sin(t * 9) : 0.12);
      }
    }
    for (const m of this.coots) {
      const u = m.userData;
      m.position.x = u.x + Math.sin(t * 0.12 + u.ph) * 2.5;
      m.position.y = WATER_Y + Math.sin(t * 1.7 + u.ph) * 0.012;
      m.rotation.y = Math.cos(t * 0.12 + u.ph) > 0 ? 0 : Math.PI;
    }
  }
}
