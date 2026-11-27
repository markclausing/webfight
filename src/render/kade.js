/**
 * The kade: a canal street at half past midnight, in the rain.
 *
 * The scene the look-dev was made for, as a thing that can be built once and
 * driven every frame - by the look-dev, and by the game. Everything here is
 * scenery: the simulation knows the street only as a strip of paving between
 * the houses and the water, and this is what that strip looks like.
 *
 * x runs along the street (the way a fight scrolls), z towards the camera, y
 * up, in metres. The fight happens on our side, between QUAY_Z and the
 * camera; across the water are the far bank, a side canal and its bridges.
 */

import * as THREE from 'three';
import { buildSky } from './sky.js';
import { cityMaterials, buildRow, buildSkyline } from './city.js';
import { buildStreet, setStreetMirror, buildQuayWall, quayMaterial, buildWater, setWaterMirror } from './street.js';
import {
  buildLamps, buildBollards, buildBikes, bikeRack, buildTrees, buildBridge, buildHouseboat, buildNeon,
} from './props.js';
import { buildRain } from './rain.js';
import { lampUniforms, MAX_FAKE_LAMPS } from './glsl.js';
import { rng } from './rng.js';
import { figureMaterial, outlineMaterial, FIGURE_TIME } from './fighter.js';
import { TourBoat, Walker, Scooter, sunkenBike } from './life.js';
import { Birds } from './critters.js';
import { WALKER, SCOOTERIST } from './roster.js';

export const QUAY_Z = -4.2;   // our quay edge
export const FAR_Z = -30;     // the far quay edge
export const FAR_FRONT = -38; // the façades across the water
const FAR_SCALE = 0.85;       // built a little small, so their gables fit under the sky
const SIDE_X = 40;            // a side canal opens across the water here
const SIDE_HALF = 6;
const SIDE_STREET = 7;

/**
 * Build the kade into the renderer's scene.
 *
 *   life      the city carrying on: a boat, birds, a walker, a moped
 *   pigeons   pigeons on our side of the street (they need somebody to scare them)
 *   focusX    where along the street the birds settle
 */
export function buildKade(renderer, { x0 = -70, x1 = 150, life = true, pigeons = [], focusX = 6, rainAmount = 1, dawn = 0 } = {}) {
  const { scene } = renderer;
  const lamps = lampUniforms(THREE);
  const X0 = x0;
  const X1 = x1;
  const anchorX = focusX;

  scene.fog = new THREE.FogExp2(0x0a0d15, 0.0105);
  scene.background = new THREE.Color(0x05070c);

  // Light that is not a lamp: the sky, the moon behind the far bank, and the
  // windows of the houses behind the camera.
  scene.add(new THREE.HemisphereLight(0x2a3550, 0x1a120c, 0.55));
  const moon = new THREE.DirectionalLight(0x9fb4ff, 0.32);
  moon.position.set(-30, 40, -80);
  scene.add(moon);
  const windows = new THREE.DirectionalLight(0xffa860, 0.22);
  windows.position.set(5, 6, 30);
  scene.add(windows);

  // An environment for reflections: dark, with warm lights low down all round.
  {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ color: 0x0a0e18, side: THREE.BackSide })));
    const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.6, 0.3).multiplyScalar(6) });
    const R = rng(3);
    for (let i = 0; i < 40; i++) {
      const a = R() * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.SphereGeometry(R.range(0.4, 1.2), 8, 6), warm);
      m.position.set(Math.cos(a) * 40, R.range(-2, 8), Math.sin(a) * 40);
      env.add(m);
    }
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(48, 48, 10, 32, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.2, 0.15), side: THREE.BackSide }));
    glow.position.y = 2;
    env.add(glow);
    const pmrem = new THREE.PMREMGenerator(renderer.renderer);
    scene.environment = pmrem.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.5;
    pmrem.dispose();
  }

  const sky = buildSky(scene);
  sky.uniforms.uDawn.value = dawn;
  buildSkyline(scene, { z: -190 });

  // --- houses
  const mats = cityMaterials(lamps);
  mats.quay = quayMaterial(lamps);
  const farRow = buildRow(mats, {
    origin: new THREE.Vector3(X0, 0, FAR_FRONT), dir: new THREE.Vector3(1, 0, 0), length: X1 - X0,
    seed: 21, lit: 0.32, scale: FAR_SCALE, minFloors: 2, maxFloors: 4,
    gaps: [[SIDE_X - SIDE_HALF - SIDE_STREET - X0, SIDE_X + SIDE_HALF + SIDE_STREET - X0]],
  });
  const sideLen = 110;
  const sideL = buildRow(mats, {
    origin: new THREE.Vector3(SIDE_X - SIDE_HALF - SIDE_STREET, 0, FAR_FRONT), dir: new THREE.Vector3(0, 0, -1),
    length: sideLen, seed: 33, lit: 0.34, scale: FAR_SCALE, minFloors: 2, maxFloors: 4,
  });
  const sideR = buildRow(mats, {
    origin: new THREE.Vector3(SIDE_X + SIDE_HALF + SIDE_STREET, 0, FAR_FRONT - sideLen), dir: new THREE.Vector3(0, 0, 1),
    length: sideLen, seed: 34, lit: 0.34, scale: FAR_SCALE, minFloors: 2, maxFloors: 4,
  });
  scene.add(farRow, sideL, sideR);

  // --- streets, quays, water
  const streets = [];
  const addStreet = (s) => {
    streets.push(s);
    scene.add(s);
  };
  addStreet(buildStreet(lamps, {
    width: X1 - X0, depth: 26, center: new THREE.Vector3((X0 + X1) / 2, 0, QUAY_Z + 13),
    edge: new THREE.Vector3(0, 0, QUAY_Z), inland: new THREE.Vector3(0, 0, 1),
  }));
  for (const [a, b] of [[X0, SIDE_X - SIDE_HALF], [SIDE_X + SIDE_HALF, X1]]) {
    addStreet(buildStreet(lamps, {
      width: b - a, depth: FAR_Z - FAR_FRONT, center: new THREE.Vector3((a + b) / 2, 0, (FAR_Z + FAR_FRONT) / 2),
      edge: new THREE.Vector3(0, 0, FAR_Z), inland: new THREE.Vector3(0, 0, -1),
    }));
  }
  for (const sgn of [-1, 1]) {
    addStreet(buildStreet(lamps, {
      width: SIDE_STREET, depth: sideLen, center: new THREE.Vector3(SIDE_X + sgn * (SIDE_HALF + SIDE_STREET / 2), 0, FAR_FRONT - sideLen / 2),
      edge: new THREE.Vector3(SIDE_X + sgn * SIDE_HALF, 0, 0), inland: new THREE.Vector3(sgn, 0, 0),
    }));
  }
  scene.add(buildQuayWall(mats, { from: new THREE.Vector3(X0, 0, FAR_Z), to: new THREE.Vector3(SIDE_X - SIDE_HALF, 0, FAR_Z), facing: new THREE.Vector3(0, 0, 1) }));
  scene.add(buildQuayWall(mats, { from: new THREE.Vector3(SIDE_X + SIDE_HALF, 0, FAR_Z), to: new THREE.Vector3(X1, 0, FAR_Z), facing: new THREE.Vector3(0, 0, 1) }));
  scene.add(buildQuayWall(mats, { from: new THREE.Vector3(X0, 0, QUAY_Z), to: new THREE.Vector3(X1, 0, QUAY_Z), facing: new THREE.Vector3(0, 0, -1) }));
  {
    const l = buildQuayWall(mats, { from: new THREE.Vector3(0, 0, 0), to: new THREE.Vector3(sideLen, 0, 0), facing: new THREE.Vector3(0, 0, 1) });
    l.rotation.y = Math.PI / 2;
    l.position.set(SIDE_X - SIDE_HALF - 0.3, -1.7, FAR_Z - sideLen / 2);
    const r = l.clone();
    r.position.set(SIDE_X + SIDE_HALF + 0.3, -1.7, FAR_Z - sideLen / 2);
    scene.add(l, r);
  }
  const water = buildWater(lamps, { center: new THREE.Vector3((X0 + X1) / 2, 0, -110), width: X1 - X0 + 200, depth: 212 });
  scene.add(water);

  // --- bridges over the side canal
  const bridges = [FAR_Z, -64, -96].map((z, i) => buildBridge(mats, lamps, { x: SIDE_X, z, span: SIDE_HALF * 2, width: i === 0 ? FAR_Z - FAR_FRONT : 7, seed: i }));
  for (const b of bridges) scene.add(b);
  const bridgeGlow = bridges.flatMap((b) => b.userData.glowPoints);

  // --- lamps
  const nearLampPos = [];
  for (let x = X0 + 10; x <= X1 - 10; x += 14) nearLampPos.push(new THREE.Vector3(x + 3, 0, QUAY_Z + 0.9));
  const farLampPos = [];
  for (let x = X0 + 6; x <= X1 - 4; x += 16) {
    if (Math.abs(x - SIDE_X) < SIDE_HALF + 4) continue;
    farLampPos.push(new THREE.Vector3(x, 0, FAR_Z - 0.8));
  }
  for (let z = FAR_FRONT - 8; z > FAR_FRONT - sideLen; z -= 15) {
    farLampPos.push(new THREE.Vector3(SIDE_X - SIDE_HALF - 0.8, 0, z));
    farLampPos.push(new THREE.Vector3(SIDE_X + SIDE_HALF + 0.8, 0, z - 7));
  }
  const nearLamps = buildLamps(lamps, nearLampPos, { cones: true });
  const farLamps = buildLamps(lamps, farLampPos, { cones: false });
  scene.add(nearLamps.group, farLamps.group);

  // The real lights: a few spots that follow the fight to the nearest lamps.
  const spots = [];
  function makeSpots(n, shadow) {
    for (const s of spots) {
      scene.remove(s, s.target);
      s.dispose();
    }
    spots.length = 0;
    for (let i = 0; i < n; i++) {
      const s = new THREE.SpotLight(0xffa458, 38, 22, 1.15, 0.75, 1.7);
      s.castShadow = shadow > 0 && i < 3;
      if (s.castShadow) {
        s.shadow.mapSize.set(shadow, shadow);
        s.shadow.bias = -0.0004;
        s.shadow.normalBias = 0.02;
        s.shadow.camera.near = 0.3;
        s.shadow.camera.far = 14;
        s.shadow.radius = 4;
      }
      scene.add(s, s.target);
      spots.push(s);
    }
  }
  makeSpots(renderer.q.lights, renderer.q.shadow);

  // --- furniture
  const R = rng(77);
  const bollards = [];
  for (let x = X0 + 6; x < X1 - 4; x += 1.9) {
    if (nearLampPos.some((p) => Math.abs(p.x - x) < 1.5)) continue;
    if (R.chance(0.25)) continue;
    bollards.push(new THREE.Vector3(x, 0, QUAY_Z + 0.55));
  }
  scene.add(buildBollards(lamps, bollards));
  const bikes = [];
  for (let x = X0 + 10; x < X1 - 10; x += R.range(6, 13)) {
    if (R.chance(0.45)) bikes.push(...bikeRack(new THREE.Vector3(x, 0, QUAY_Z + 1.25), new THREE.Vector3(1, 0, 0), R.int(2, 6), Math.PI / 2 + R.range(-0.25, 0.25), R));
  }
  for (let x = X0; x < X1; x += R.range(3, 8)) {
    if (Math.abs(x - SIDE_X) < SIDE_HALF + 3) continue;
    bikes.push(...bikeRack(new THREE.Vector3(x, 0, FAR_FRONT + 0.6), new THREE.Vector3(1, 0, 0), R.int(1, 4), R.range(-0.2, 0.2), R));
  }
  for (let z = FAR_FRONT - 4; z > FAR_FRONT - sideLen + 5; z -= R.range(4, 9)) {
    bikes.push(...bikeRack(new THREE.Vector3(SIDE_X - SIDE_HALF - 1.2, 0, z), new THREE.Vector3(0, 0, -1), R.int(1, 4), R.range(-0.2, 0.2), R));
  }
  scene.add(buildBikes(lamps, bikes));
  const trees = [];
  for (let x = X0 + 8; x < X1 - 4; x += R.range(9, 15)) {
    if (Math.abs(x - SIDE_X) < SIDE_HALF + 5) continue;
    trees.push({ x, z: FAR_Z - 1.6 });
  }
  for (let z = FAR_FRONT - 6; z > FAR_FRONT - sideLen; z -= R.range(9, 13)) {
    trees.push({ x: SIDE_X - SIDE_HALF - 2.2, z });
    trees.push({ x: SIDE_X + SIDE_HALF + 2.2, z: z - 5 });
  }
  for (const x of [-38, -9, 21, 57, 92]) if (x > X0 && x < X1) trees.push({ x, z: QUAY_Z + 1.0, scale: 1.05 });
  scene.add(buildTrees(lamps, trees));
  scene.add(buildHouseboat(mats, mats.glass, lamps, { x: -14, z: FAR_Z + 2.4, length: 17, seed: 4 }));
  scene.add(buildHouseboat(mats, mats.glass, lamps, { x: 72, z: FAR_Z + 2.4, length: 14, seed: 8 }));

  // --- neon across the water, one sign on its last legs
  const SIGNS = [['CAFÉ', '#ff3d5a'], ['BAR', '#4de8ff'], ['HOTEL', '#ff4fd8'], ['SNACKBAR', '#ffb12e'], ['DE KADE', '#ff3d5a'], ['BIER', '#ffe14d']];
  let si = 0;
  const neons = [];
  for (const h of farRow.userData.houses) {
    if (!h.shop) continue;
    const [text, color] = SIGNS[si++ % SIGNS.length];
    const n = buildNeon(text, color, { x: X0 + h.s + h.w / 2, y: 3.15 * FAR_SCALE, z: FAR_FRONT + 0.25, w: Math.min(3.4, h.w * 0.7), h: 0.75 });
    n.userData.text = text;
    scene.add(n);
    neons.push(n);
  }
  const dying = neons.find((n) => n.userData.text === 'HOTEL') || neons[0];
  const cafeX = (neons.find((n) => n.userData.text === 'CAFÉ') || neons[0])?.position.x ?? 0;

  // --- rain
  const rain = buildRain(scene, { count: Math.round(6500 * (renderer.q.rain || 1)) });
  rain.uniforms.uAmount.value = rainAmount;

  // --- the city carrying on
  const inkMat = outlineMaterial(0.012);
  const movers = [];
  let boat = null;
  let walker = null;
  let scooter = null;
  let birds = null;
  if (life) {
    boat = new TourBoat(scene, mats, lamps);
    walker = new Walker(scene, figureMaterial(lamps, { wet: 0.8, dryAbove: 0.95 }), inkMat, WALKER, { z: FAR_FRONT + 1.4, offset: 28 });
    scooter = new Scooter(scene, figureMaterial(lamps, { wet: 0.7 }), inkMat, SCOOTERIST, lamps, { z: FAR_Z - 3.2, offset: 25.4 });
    sunkenBike(scene, lamps, { x: focusX - 3.5, z: -6.8 });
    birds = new Birds(scene, lamps, {
      pigeons,
      perches: [new THREE.Vector3(nearLampPos.reduce((b, p) => (Math.abs(p.x - focusX - 7) < Math.abs(b.x - focusX - 7) ? p : b)).x, 4.16, QUAY_Z + 0.9), new THREE.Vector3(focusX + 10.5, 4.16, FAR_Z - 0.8)],
      gullCircle: { x: focusX + 3, y: 8, z: -15, radius: 10 },
      coots: [[focusX - 3, FAR_Z + 1.3], [focusX - 1.8, FAR_Z + 1.9], [focusX + 7, FAR_Z + 1.4]].map(([x, z]) => new THREE.Vector3(x, 0, z)),
    });
    movers.push(boat.light, scooter.light);
  }

  // --- the mirrors: they must not draw themselves, the rain, or the words
  const unmirrored = [];
  const kade = {
    scene, lamps, mats, water, streets, rain, sky, neons, cafeX, boat, walker, scooter, birds, inkMat,
    /** Extra lights that move: anything with a position. */
    lights: movers,
    /** Never draw these in a reflection. */
    unmirrored,
    figureMaterial: (opts) => figureMaterial(lamps, opts),
    refreshMirrors() {
      renderer.streetMirror.hide = [...streets, rain.mesh, rain.splashes, ...unmirrored];
      renderer.waterMirror.hide = [water, rain.mesh, rain.splashes, ...unmirrored];
    },
    onQuality() {
      kade.refreshMirrors();
      makeSpots(renderer.q.lights, renderer.q.shadow);
    },

    /**
     * One frame. `focusX` is where the fight is (the real lamps go there);
     * `bike` is where the cyclist is, if there is one, for the pigeons.
     */
    update(time, focusX, { camX = focusX, bike = null } = {}) {
      if (life) {
        // Anchored where the kade was built, not to the camera: a boat does
        // not follow the fight along the canal.
        walker.update(time, anchorX);
        scooter.update(time, anchorX);
        boat.update(time, anchorX, water);
        birds.update(time, bike ? bike.x : -9999, bike ? bike.z : 0);
      }
      // The dying neon: mostly on, sometimes stuttering off.
      const fl = Math.sin(time * 37) * Math.sin(time * 5.3) > 0.55 || (time % 7) < 0.25 ? 0.15 : 1;
      if (dying) dying.material.color.setScalar(2.2 * fl);

      // Real lights to the lamps nearest the fight; everything else is a fake lamp.
      const ranked = nearLamps.heads.map((h, i) => ({ h, i, d: Math.abs(h.x - focusX) })).sort((a, b) => a.d - b.d);
      const real = new Set();
      spots.forEach((s, k) => {
        const pick = ranked[k];
        if (!pick) {
          s.visible = false;
          return;
        }
        real.add(pick.i);
        s.visible = true;
        s.position.set(pick.h.x, pick.h.y - 0.1, pick.h.z);
        s.target.position.set(pick.h.x, 0, pick.h.z + 1.2);
        s.target.updateMatrixWorld();
      });
      const fake = [
        ...kade.lights,
        ...nearLamps.heads.filter((_, i) => !real.has(i)),
        ...farLamps.heads,
        ...bridgeGlow,
      ].sort((a, b) => Math.abs(a.x - camX) - Math.abs(b.x - camX)).slice(0, MAX_FAKE_LAMPS);
      fake.forEach((p, i) => lamps.uLampPos.value[i].copy(p));
      lamps.uLampCount.value = fake.length;
      rain.setLamps(nearLamps.heads.slice().sort((a, b) => Math.abs(a.x - focusX) - Math.abs(b.x - focusX)));

      sky.uniforms.uTime.value = time;
      mats.glassUniforms.uTime.value = time;
      FIGURE_TIME.value = time;
      if (nearLamps.group.userData.coneMat) nearLamps.group.userData.coneMat.uniforms.uTime.value = time;
      for (const s of streets) setStreetMirror(s, renderer.streetMirror, time);
      setWaterMirror(water, renderer.waterMirror, time);
      rain.update(time, new THREE.Vector3(focusX, 6.0, 1.0));
    },
  };
  kade.refreshMirrors();
  return kade;
}
