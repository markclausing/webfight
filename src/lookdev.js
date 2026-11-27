/**
 * Look-dev: the first scene of the grachten, at half past midnight, in the
 * rain, seen through the fight camera - no game yet, only the picture, so the
 * picture can be got right before anything is built on top of it.
 *
 *   lookdev.html?view=fight|wide|low   which camera
 *   &x=12                              where along the street
 *   &quality=low|medium|high|ultra
 *   &t=3.5                             freeze time (for screenshots)
 *   &rain=0..1  &dawn=0..1
 *
 * Keys: ← → walk the camera, 1 2 3 cameras, Q quality, R rain, D dawn,
 * F figures on and off, H the caption.
 */

import * as THREE from 'three';
import { Renderer, QUALITY_ORDER, guessQuality } from './render/renderer.js';
import { buildSky } from './render/sky.js';
import { cityMaterials, buildRow, buildSkyline } from './render/city.js';
import {
  buildStreet, setStreetMirror, buildQuayWall, quayMaterial, buildWater, setWaterMirror, WATER_Y,
} from './render/street.js';
import {
  buildLamps, buildBollards, buildBikes, bikeRack, buildTrees, buildBridge, buildHouseboat, buildNeon,
} from './render/props.js';
import { buildRain } from './render/rain.js';
import { lampUniforms, MAX_FAKE_LAMPS } from './render/glsl.js';
import { frameFight } from './render/camera.js';
import { rng } from './render/rng.js';
import { buildFighter, figureMaterial, outlineMaterial, FIGURE_TIME } from './render/fighter.js';
import { BRAM, SANNE, DEX, JOKE, UITSMIJTER, WALKER, SCOOTERIST, patser } from './render/roster.js';
import { applyPose, POSES } from './render/poses.js';
import { Cyclist, TourBoat, Walker, Scooter, sunkenBike, Soundscape } from './render/life.js';
import { Birds } from './render/critters.js';
import { hitSpark, word, Drips } from './render/fx.js';

const params = new URLSearchParams(location.search);
const num = (k, d) => (params.has(k) ? Number(params.get(k)) : d);

// --- the layout of the scene, in metres -------------------------------------
// x runs along the street (the way the fight scrolls), z towards the camera.
const QUAY_Z = -4.2;          // our quay edge
const FAR_Z = -30;            // the far quay edge
const FAR_FRONT = -38;        // the façades across the water
const FAR_SCALE = 0.85;       // ...built a little small, so their gables fit under the sky
const SIDE_X = 40;            // a side canal opens across the water here
const SIDE_HALF = 6;
const SIDE_STREET = 7;
const X0 = -70;
const X1 = 150;

const canvas = document.getElementById('view');
const renderer = new Renderer(canvas, params.get('quality') || guessQuality());
const { scene, camera } = renderer;
const lamps = lampUniforms(THREE);

scene.fog = new THREE.FogExp2(0x0a0d15, 0.0105);
scene.background = new THREE.Color(0x05070c);

// Light that is not a lamp: the sky, the moon behind the far bank, and the
// windows of the houses behind the camera, which nobody sees but everybody's
// face is lit by.
const hemi = new THREE.HemisphereLight(0x2a3550, 0x1a120c, 0.55);
scene.add(hemi);
const moon = new THREE.DirectionalLight(0x9fb4ff, 0.32);
moon.position.set(-30, 40, -80);
scene.add(moon);
const windows = new THREE.DirectionalLight(0xffa860, 0.22);
windows.position.set(5, 6, 30);
scene.add(windows);

// An environment for reflections: dark, with warm lights low down all round.
{
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({
    color: 0x0a0e18, side: THREE.BackSide,
  })));
  const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.6, 0.3).multiplyScalar(6) });
  const R = rng(3);
  for (let i = 0; i < 40; i++) {
    const a = R() * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.SphereGeometry(R.range(0.4, 1.2), 8, 6), warm);
    m.position.set(Math.cos(a) * 40, R.range(-2, 8), Math.sin(a) * 40);
    env.add(m);
  }
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(48, 48, 10, 32, 1, true), new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.35, 0.2, 0.15), side: THREE.BackSide,
  }));
  glow.position.y = 2;
  env.add(glow);
  const pmrem = new THREE.PMREMGenerator(renderer.renderer);
  scene.environment = pmrem.fromScene(env, 0.04).texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
}

const sky = buildSky(scene);
sky.uniforms.uDawn.value = num('dawn', 0);
buildSkyline(scene, { z: -190 });

// --- the houses -----------------------------------------------------------------
const mats = cityMaterials(lamps);
mats.quay = quayMaterial(lamps);
const city = new THREE.Group();
scene.add(city);
const farRow = buildRow(mats, {
  origin: new THREE.Vector3(X0, 0, FAR_FRONT), dir: new THREE.Vector3(1, 0, 0), length: X1 - X0,
  seed: 21, lit: 0.32, scale: FAR_SCALE, minFloors: 2, maxFloors: 4, gaps: [[SIDE_X - SIDE_HALF - SIDE_STREET - X0, SIDE_X + SIDE_HALF + SIDE_STREET - X0]],
});
city.add(farRow);
const sideLen = 110;
const sideL = buildRow(mats, {
  origin: new THREE.Vector3(SIDE_X - SIDE_HALF - SIDE_STREET, 0, FAR_FRONT), dir: new THREE.Vector3(0, 0, -1),
  length: sideLen, seed: 33, lit: 0.34, scale: FAR_SCALE, minFloors: 2, maxFloors: 4,
});
const sideR = buildRow(mats, {
  origin: new THREE.Vector3(SIDE_X + SIDE_HALF + SIDE_STREET, 0, FAR_FRONT - sideLen), dir: new THREE.Vector3(0, 0, 1),
  length: sideLen, seed: 34, lit: 0.34, scale: FAR_SCALE, minFloors: 2, maxFloors: 4,
});
city.add(sideL, sideR);

// --- streets, quays, water ----------------------------------------------------------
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
addStreet(buildStreet(lamps, {
  width: SIDE_STREET, depth: sideLen, center: new THREE.Vector3(SIDE_X - SIDE_HALF - SIDE_STREET / 2, 0, FAR_FRONT - sideLen / 2),
  edge: new THREE.Vector3(SIDE_X - SIDE_HALF, 0, 0), inland: new THREE.Vector3(-1, 0, 0),
}));
addStreet(buildStreet(lamps, {
  width: SIDE_STREET, depth: sideLen, center: new THREE.Vector3(SIDE_X + SIDE_HALF + SIDE_STREET / 2, 0, FAR_FRONT - sideLen / 2),
  edge: new THREE.Vector3(SIDE_X + SIDE_HALF, 0, 0), inland: new THREE.Vector3(1, 0, 0),
}));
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

// --- the bridges over the side canal ----------------------------------------------
const bridges = [FAR_Z, -64, -96].map((z, i) => buildBridge(mats, lamps, { x: SIDE_X, z, span: SIDE_HALF * 2, width: i === 0 ? FAR_Z - FAR_FRONT : 7, seed: i }));
for (const b of bridges) scene.add(b);

// --- lamps -------------------------------------------------------------------------------
const nearLampPos = [];
for (let x = -60; x <= 140; x += 14) nearLampPos.push(new THREE.Vector3(x + 3, 0, QUAY_Z + 0.9));
const farLampPos = [];
for (let x = -64; x <= 146; x += 16) {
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
const allHeads = [...nearLamps.heads, ...farLamps.heads];
const bridgeGlow = bridges.flatMap((b) => b.userData.glowPoints);

// The real lights: a few spots that follow the camera to the nearest lamps.
const spots = [];
function makeSpots(n, shadow) {
  for (const s of spots) {
    scene.remove(s);
    scene.remove(s.target);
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

// --- the furniture -------------------------------------------------------------------
const R = rng(77);
const bollards = [];
for (let x = -64; x < 146; x += 1.9) {
  if (nearLampPos.some((p) => Math.abs(p.x - x) < 1.5)) continue;
  if (R.chance(0.25)) continue;
  bollards.push(new THREE.Vector3(x, 0, QUAY_Z + 0.55));
}
scene.add(buildBollards(lamps, bollards));

const bikes = [];
for (let x = -60; x < 140; x += R.range(6, 13)) {
  if (R.chance(0.45)) bikes.push(...bikeRack(new THREE.Vector3(x, 0, QUAY_Z + 1.25), new THREE.Vector3(1, 0, 0), R.int(2, 6), Math.PI / 2 + R.range(-0.25, 0.25), R));
}
// Across the water, against the railings of the bridge and the houses.
for (let x = X0; x < X1; x += R.range(3, 8)) {
  if (Math.abs(x - SIDE_X) < SIDE_HALF + 3) continue;
  bikes.push(...bikeRack(new THREE.Vector3(x, 0, FAR_FRONT + 0.6), new THREE.Vector3(1, 0, 0), R.int(1, 4), R.range(-0.2, 0.2), R));
}
for (let z = FAR_FRONT - 4; z > FAR_FRONT - sideLen + 5; z -= R.range(4, 9)) {
  bikes.push(...bikeRack(new THREE.Vector3(SIDE_X - SIDE_HALF - 1.2, 0, z), new THREE.Vector3(0, 0, -1), R.int(1, 4), R.range(-0.2, 0.2), R));
}
scene.add(buildBikes(lamps, bikes));

const trees = [];
for (let x = -62; x < 146; x += R.range(9, 15)) {
  if (Math.abs(x - SIDE_X) < SIDE_HALF + 5) continue;
  trees.push({ x, z: FAR_Z - 1.6 });
}
for (let z = FAR_FRONT - 6; z > FAR_FRONT - sideLen; z -= R.range(9, 13)) {
  trees.push({ x: SIDE_X - SIDE_HALF - 2.2, z });
  trees.push({ x: SIDE_X + SIDE_HALF + 2.2, z: z - 5 });
}
for (const x of [-38, -9, 21, 57, 92]) trees.push({ x, z: QUAY_Z + 1.0, scale: 1.05 });
scene.add(buildTrees(lamps, trees));

// A houseboat on the far bank, and one in the side canal.
scene.add(buildHouseboat(mats, mats.glass, lamps, { x: -14, z: FAR_Z + 2.4, length: 17, seed: 4 }));
scene.add(buildHouseboat(mats, mats.glass, lamps, { x: 72, z: FAR_Z + 2.4, length: 14, seed: 8 }));

// Neon over the shops across the water.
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
// One sign is on its last legs.
const dying = neons.find((n) => n.userData.text === 'HOTEL') || neons[0];
const cafeX = (neons.find((n) => n.userData.text === 'CAFÉ') || neons[0])?.position.x ?? 0;

// --- rain -------------------------------------------------------------------------------
const rain = buildRain(scene, { count: Math.round(6500 * (renderer.q.rain || 1)) });
rain.uniforms.uAmount.value = num('rain', 1);

// Things the mirrors should not draw: themselves, and the rain (too fine to
// survive a quarter-resolution reflection, and expensive to draw three times).
let words = [];
function hideFromMirrors() {
  renderer.streetMirror.hide = [...streets, rain.mesh, rain.splashes, ...words];
  renderer.waterMirror.hide = [water, rain.mesh, rain.splashes, ...words];
}
hideFromMirrors();
renderer.onQuality = () => {
  hideFromMirrors();
  makeSpots(renderer.q.lights, renderer.q.shadow);
};
makeSpots(renderer.q.lights, renderer.q.shadow);

// --- the people -------------------------------------------------------------------
// A fight in full swing, for judging the look: Oma Joke throwing one over her
// shoulder, Bram lifting one by the collar, Dex landing a straight right on the
// bouncer's jaw, Sanne in the air with a flying kick.
// Everybody out in the rain is soaked; a figure's material carries how wet.
const soaked = () => figureMaterial(lamps, { wet: 0.9 });
const inkMat = outlineMaterial(0.012);
const people = new THREE.Group();
scene.add(people);
const figures = [];
function person(spec, pose, x, z, facing, turn = 0.35) {
  const f = buildFighter(spec, soaked(), inkMat);
  applyPose(f, pose);
  f.poseName = pose;
  f.base = POSES[pose];
  f.phase = figures.length * 1.7;
  f.place(x, z, facing, turn);
  people.add(f.group, f.blob);
  figures.push(f);
  return f;
}
const X = num('x', 6);
const henk = patser('HENK', '#7a1530', '#f0f0f0');
const ruud = patser('RUUD', '#2a3a7a', '#f0f0f0');
const kees = patser('KEES', '#1f1f22', '#e8d24a');
person(JOKE, 'shoulderThrow', X - 4.3, 1.3, 1);
person(henk, 'thrown', X - 4.3, 1.3, 1);
person(BRAM, 'lift', X - 1.2, -1.2, -1);
person(ruud, 'dangled', X - 2.05, -1.2, 1);
person(DEX, 'punch', X + 1.4, 0.9, 1);
person(UITSMIJTER, 'hitHigh', X + 2.75, 0.75, -1);
person(SANNE, 'flyingKick', X + 4.2, -1.0, 1);
person(kees, 'hitGut', X + 5.5, -1.05, -1);
const impact = new THREE.Vector3(X + 2.2, 1.78, 0.95);
people.add(hitSpark(impact, 1.1));
people.add(word('KNAL!', impact.clone().add(new THREE.Vector3(0.35, 0.75, 0.3)), 1.15));
people.add(word('PATS!', new THREE.Vector3(X + 5.1, 1.75, -0.7), 0.85, { fill: '#9ff0ff', burst: '#1f8fb8' }));

// Water running off them.
const drips = new Drips(scene, lamps);
for (const f of figures) drips.addFigure(f);

// The city going on round them: a tour boat, Thijs on his bike (dry under his
// umbrella from the waist up), pigeons in his way, gulls, coots, somebody
// walking home across the water, a moped, a bike in the canal.
const cyclist = new Cyclist(scene, figureMaterial(lamps, { wet: 0.85, dryAbove: 1.05 }), inkMat, lamps);
const boat = new TourBoat(scene, mats, lamps);
const walker = new Walker(scene, figureMaterial(lamps, { wet: 0.8, dryAbove: 0.95 }), inkMat, WALKER, { z: FAR_FRONT + 1.4, offset: 28 });
const scooter = new Scooter(scene, figureMaterial(lamps, { wet: 0.7 }), inkMat, SCOOTERIST, lamps, { z: FAR_Z - 3.2, offset: 25.4 });
sunkenBike(scene, lamps, { x: X - 3.5, z: -6.8 });
const birds = new Birds(scene, lamps, {
  pigeons: [[2.2, 1.8], [2.7, 2.2], [3.1, 1.6], [3.6, 2.0], [4.1, 2.3], [4.5, 1.75], [3.3, 2.5]].map(([dx, z]) => new THREE.Vector3(X + dx, 0, z)),
  perches: [new THREE.Vector3(13, 4.16, QUAY_Z + 0.9), new THREE.Vector3(X + 10.5, 4.16, FAR_Z - 0.8)],
  gullCircle: { x: X + 3, y: 8, z: -15, radius: 10 },
  coots: [[X - 3, FAR_Z + 1.3], [X - 1.8, FAR_Z + 1.9], [X + 7, FAR_Z + 1.4]].map(([x, z]) => new THREE.Vector3(x, 0, z)),
});
const sound = new Soundscape();
cyclist.onBell = () => sound.bell();
birds.onTakeoff = () => sound.flutter();
words = [...people.children.filter((o) => o.isSprite), ...cyclist.hideFromMirrors(), drips.mesh];
hideFromMirrors();

// The four of them side by side, for the character-select camera.
const lineup = new THREE.Group();
lineup.visible = false;
scene.add(lineup);
const lineupFigs = [];
[[BRAM, -2.25], [SANNE, -0.75], [DEX, 0.75], [JOKE, 2.25]].forEach(([spec, dx], i) => {
  const f = buildFighter(spec, figureMaterial(lamps, { wet: 0.75 }), inkMat);
  applyPose(f, 'stance');
  f.poseName = 'stance';
  f.base = POSES.stance;
  f.phase = i * 1.3;
  f.place(X + dx, 2.2, dx < 0 ? 1 : -1, 1.15);
  lineup.add(f.group, f.blob);
  lineupFigs.push(f);
});

/** Breathing, and the little bounce of somebody ready to fight - knees, not hovering. */
function idle(f, t, bounce) {
  const b = f.base;
  const w = Math.sin(t * 2.3 + f.phase);
  const k = bounce * 0.07 * (1 + Math.sin(t * 7.0 + f.phase));
  const add = (key, dx, dy = 0, dz = 0) => {
    const r = b[key] || [0, 0, 0];
    return [r[0] + dx, r[1] + dy, r[2] + dz];
  };
  applyPose(f, f.poseName, {
    ...b,
    spine: add('spine', w * 0.025),
    chest: add('chest', w * 0.02),
    head: add('head', -w * 0.02, Math.sin(t * 0.7 + f.phase) * 0.05),
    upperArmL: add('upperArmL', w * 0.03 * bounce),
    upperArmR: add('upperArmR', -w * 0.03 * bounce),
    thighL: add('thighL', -k), shinL: add('shinL', k * 2), footL: add('footL', -k),
    thighR: add('thighR', -k), shinR: add('shinR', k * 2), footR: add('footR', -k),
  });
}

// --- the cameras --------------------------------------------------------------------
const view = { name: params.get('view') || 'fight', x: num('x', 6) };
function placeCamera() {
  if (view.name === 'wide') {
    camera.fov = 40;
    camera.updateProjectionMatrix();
    camera.position.set(view.x - 2, 6.5, 22);
    camera.lookAt(view.x + 6, 2.5, -20);
  } else if (view.name === 'low') {
    camera.fov = 42;
    camera.updateProjectionMatrix();
    camera.position.set(view.x - 4, 0.9, 3.5);
    camera.lookAt(view.x + 3, 1.6, -6);
  } else if (view.name === 'close') {
    camera.fov = 30;
    camera.updateProjectionMatrix();
    camera.position.set(X + 1.9, 1.55, 4.6);
    camera.lookAt(X + 2.0, 1.35, 0.8);
  } else if (view.name === 'lineup') {
    camera.fov = 30;
    camera.updateProjectionMatrix();
    camera.position.set(X, 1.25, 8.6);
    camera.lookAt(X, 1.0, 2.2);
  } else {
    frameFight(camera, view.x);
  }
  people.visible = view.name !== 'lineup' && showPeople;
  drips.mesh.visible = people.visible;
  cyclist.bike.visible = view.name !== 'lineup';
  cyclist.blob.visible = cyclist.bike.visible;
  lineup.visible = view.name === 'lineup';
  camera.updateMatrixWorld();
}
let showPeople = true;

/** Which lamps get a real light this frame: the ones nearest the camera's focus. */
function assignLights() {
  const fx = view.name === 'fight' ? view.x : camera.position.x;
  const ranked = nearLamps.heads
    .map((h, i) => ({ h, i, d: Math.abs(h.x - fx) }))
    .sort((a, b) => a.d - b.d);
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
    cyclist.light, boat.light, scooter.light,
    ...nearLamps.heads.filter((_, i) => !real.has(i)),
    ...farLamps.heads,
    ...bridgeGlow,
  ].sort((a, b) => Math.abs(a.x - fx) - Math.abs(b.x - fx)).slice(0, MAX_FAKE_LAMPS);
  fake.forEach((p, i) => lamps.uLampPos.value[i].copy(p));
  lamps.uLampCount.value = fake.length;
  rain.setLamps(nearLamps.heads.slice().sort((a, b) => Math.abs(a.x - fx) - Math.abs(b.x - fx)));
}

// --- input -----------------------------------------------------------------------------
const keys = new Set();
addEventListener('pointerdown', () => sound.unlock());
addEventListener('keydown', (e) => {
  sound.unlock();
  keys.add(e.code);
  if (e.code === 'KeyM') sound.setMuted(!sound.muted);
  if (e.code === 'Digit1') view.name = 'fight';
  if (e.code === 'Digit2') view.name = 'wide';
  if (e.code === 'Digit3') view.name = 'low';
  if (e.code === 'Digit4') view.name = 'lineup';
  if (e.code === 'Digit5') view.name = 'close';
  if (e.code === 'KeyF') showPeople = !showPeople;
  if (e.code === 'KeyQ') {
    const at = QUALITY_ORDER.indexOf(renderer.level);
    renderer.setQuality(QUALITY_ORDER[(at + 1) % QUALITY_ORDER.length]);
    caption();
  }
  if (e.code === 'KeyR') {
    rain.uniforms.uAmount.value = rain.uniforms.uAmount.value > 0.5 ? 0 : 1;
    sound.setRain(rain.uniforms.uAmount.value);
  }
  if (e.code === 'KeyD') sky.uniforms.uDawn.value = (sky.uniforms.uDawn.value + 0.25) % 1.25;
  if (e.code === 'KeyH') document.getElementById('caption').hidden ^= true;
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('resize', () => renderer.resize());

function caption() {
  document.getElementById('quality').textContent = renderer.level;
}
caption();

// --- the loop --------------------------------------------------------------------------
const frozen = params.has('t');
let time = num('t', 0);
let last = performance.now();
let frames = 0;
const fpsEl = document.getElementById('fps');
let fpsAcc = 0;
let fpsN = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) time += dt;
  if (keys.has('ArrowRight')) view.x += dt * 6;
  if (keys.has('ArrowLeft')) view.x -= dt * 6;
  placeCamera();
  cyclist.update(time, view.x);
  walker.update(time, view.x);
  scooter.update(time, view.x);
  birds.update(time, cyclist.bike.position.x, cyclist.z);
  if (view.name === 'lineup') {
    // The line-up is a studio shot: nobody cycles through it.
    cyclist.bell.visible = false;
    cyclist.light.set(0, -999, 0);
  }
  boat.update(time, view.x, water);
  // The dying neon: mostly on, sometimes stuttering off.
  const fl = Math.sin(time * 37) * Math.sin(time * 5.3) > 0.55 || (time % 7) < 0.25 ? 0.15 : 1;
  if (dying) dying.material.color.setScalar(2.2 * fl);
  for (const f of figures) idle(f, time, 0);
  for (const f of lineupFigs) idle(f, time, 1);
  FIGURE_TIME.value = time;
  drips.update(time);
  sound.update({
    camX: camera.position.x, boatX: boat.group.position.x, boatZ: boat.z,
    mopedX: scooter.x, mopedZ: scooter.z, cafeX,
  });
  assignLights();
  sky.uniforms.uTime.value = time;
  mats.glassUniforms.uTime.value = time;
  if (nearLamps.group.userData.coneMat) nearLamps.group.userData.coneMat.uniforms.uTime.value = time;
  for (const s of streets) setStreetMirror(s, renderer.streetMirror, time);
  setWaterMirror(water, renderer.waterMirror, time);
  const focus = new THREE.Vector3(view.name === 'fight' ? view.x : camera.position.x + 6, 6.0, 1.0);
  rain.update(time, focus);
  renderer.render(dt);
  frames++;
  fpsAcc += dt;
  fpsN++;
  if (fpsAcc > 0.5) {
    fpsEl.textContent = `${Math.round(fpsN / fpsAcc)} fps`;
    fpsAcc = 0;
    fpsN = 0;
  }
  if (frames === 3) window.__ready = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.lookdev = { renderer, scene, camera, view, sky, rain, WATER_Y, THREE, cyclist, boat, birds, sound };
