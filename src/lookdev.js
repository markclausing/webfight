/**
 * Look-dev: the first scene of the grachten, at half past midnight, in the
 * rain, seen through the fight camera - no game, only the picture, and the
 * place where the picture is worked on.
 *
 *   lookdev.html?view=fight|wide|low|lineup|close   which camera
 *   &x=12                                           where along the street
 *   &quality=low|medium|high|ultra
 *   &t=3.5                                          freeze time (for screenshots)
 *   &rain=0..1  &dawn=0..1
 *
 * Keys: ← → walk the camera, 1-5 cameras, Q quality, R rain, D dawn,
 * F figures on and off, M sound, H the caption.
 */

import * as THREE from 'three';
import { Renderer, QUALITY_ORDER, guessQuality } from './render/renderer.js';
import { buildKade } from './render/kade.js';
import { frameFight } from './render/camera.js';
import { buildFighter } from './render/fighter.js';
import { BRAM, SANNE, DEX, JOKE, UITSMIJTER, patser } from './render/roster.js';
import { applyPose, POSES } from './render/poses.js';
import { Cyclist, Soundscape } from './render/life.js';
import { hitSpark, word, Drips } from './render/fx.js';
import { WATER_Y } from './render/street.js';

const params = new URLSearchParams(location.search);
const num = (k, d) => (params.has(k) ? Number(params.get(k)) : d);
const X = num('x', 6);

const canvas = document.getElementById('view');
const renderer = new Renderer(canvas, params.get('quality') || guessQuality());
const { scene, camera } = renderer;

const kade = buildKade(renderer, {
  focusX: X,
  rainAmount: num('rain', 1),
  dawn: num('dawn', 0),
  pigeons: [[2.2, 1.8], [2.7, 2.2], [3.1, 1.6], [3.6, 2.0], [4.1, 2.3], [4.5, 1.75], [3.3, 2.5]].map(([dx, z]) => new THREE.Vector3(X + dx, 0, z)),
});
const { lamps, rain, sky } = kade;
renderer.onQuality = () => kade.onQuality();

// --- the people -------------------------------------------------------------------
// A fight in full swing, for judging the look: Oma Joke throwing one over her
// shoulder, Bram lifting one by the collar, Dex landing a straight right on the
// bouncer's jaw, Sanne in the air with a flying kick. All of them soaked.
const soaked = () => kade.figureMaterial({ wet: 0.9 });
const inkMat = kade.inkMat;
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
person(JOKE, 'shoulderThrow', X - 4.3, 1.3, 1);
person(patser('HENK', '#7a1530', '#f0f0f0'), 'thrown', X - 4.3, 1.3, 1);
person(BRAM, 'lift', X - 1.2, -1.2, -1);
person(patser('RUUD', '#2a3a7a', '#f0f0f0'), 'dangled', X - 2.05, -1.2, 1);
person(DEX, 'punch', X + 1.4, 0.9, 1);
person(UITSMIJTER, 'hitHigh', X + 2.75, 0.75, -1);
person(SANNE, 'flyingKick', X + 4.2, -1.0, 1);
person(patser('KEES', '#1f1f22', '#e8d24a'), 'hitGut', X + 5.5, -1.05, -1);
const impact = new THREE.Vector3(X + 2.2, 1.78, 0.95);
people.add(hitSpark(impact, 1.1));
people.add(word('KNAL!', impact.clone().add(new THREE.Vector3(0.35, 0.75, 0.3)), 1.15));
people.add(word('PATS!', new THREE.Vector3(X + 5.1, 1.75, -0.7), 0.85, { fill: '#9ff0ff', burst: '#1f8fb8' }));

// Water running off them.
const drips = new Drips(scene, lamps);
for (const f of figures) drips.addFigure(f);

// Thijs on his bike, ringing straight through it (dry under his umbrella from
// the waist up), and the pigeons in his way.
const cyclist = new Cyclist(scene, kade.figureMaterial({ wet: 0.85, dryAbove: 1.05 }), inkMat, lamps);
kade.lights.push(cyclist.light);
const sound = new Soundscape();
cyclist.onBell = () => sound.bell();
kade.birds.onTakeoff = () => sound.flutter();
kade.unmirrored.push(...people.children.filter((o) => o.isSprite), ...cyclist.hideFromMirrors(), drips.mesh);
kade.refreshMirrors();

// The four of them side by side, for the character-select camera.
const lineup = new THREE.Group();
lineup.visible = false;
scene.add(lineup);
const lineupFigs = [];
[[BRAM, -2.25], [SANNE, -0.75], [DEX, 0.75], [JOKE, 2.25]].forEach(([spec, dx], i) => {
  const f = buildFighter(spec, kade.figureMaterial({ wet: 0.75 }), inkMat);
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
const view = { name: params.get('view') || 'fight', x: X };
let showPeople = true;
function placeCamera() {
  const set = (fov, pos, look) => {
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.position.set(...pos);
    camera.lookAt(...look);
  };
  if (view.name === 'wide') set(40, [view.x - 2, 6.5, 22], [view.x + 6, 2.5, -20]);
  else if (view.name === 'low') set(42, [view.x - 4, 0.9, 3.5], [view.x + 3, 1.6, -6]);
  else if (view.name === 'close') set(30, [X + 1.9, 1.55, 4.6], [X + 2.0, 1.35, 0.8]);
  else if (view.name === 'lineup') set(30, [X, 1.25, 8.6], [X, 1.0, 2.2]);
  else frameFight(camera, view.x);
  people.visible = view.name !== 'lineup' && showPeople;
  drips.mesh.visible = people.visible;
  cyclist.bike.visible = view.name !== 'lineup';
  cyclist.blob.visible = cyclist.bike.visible;
  lineup.visible = view.name === 'lineup';
  camera.updateMatrixWorld();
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
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  if (!frozen) time += dt;
  if (keys.has('ArrowRight')) view.x += dt * 6;
  if (keys.has('ArrowLeft')) view.x -= dt * 6;
  placeCamera();
  cyclist.update(time, view.x);
  if (view.name === 'lineup') {
    // The line-up is a studio shot: nobody cycles through it.
    cyclist.bell.visible = false;
    cyclist.light.set(0, -999, 0);
  }
  for (const f of figures) idle(f, time, 0);
  for (const f of lineupFigs) idle(f, time, 1);
  drips.update(time);
  const focus = view.name === 'fight' ? view.x : camera.position.x + 6;
  kade.update(time, focus, { camX: view.name === 'fight' ? view.x : camera.position.x, bike: { x: cyclist.bike.position.x, z: cyclist.z } });
  sound.update({
    camX: camera.position.x, boatX: kade.boat.group.position.x, boatZ: kade.boat.z,
    mopedX: kade.scooter.x, mopedZ: kade.scooter.z, cafeX: kade.cafeX,
  });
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

window.lookdev = { renderer, scene, camera, view, sky, rain, WATER_Y, THREE, cyclist, kade, sound };
