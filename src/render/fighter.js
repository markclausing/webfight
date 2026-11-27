/**
 * The people.
 *
 * A body is sculpted, not assembled: a few dozen simple solids melted into one
 * another (see sculpt.js), cut into a single surface, and skinned to a
 * skeleton with weights that fade from one bone to the next - so an elbow
 * bends and a shoulder flows into its arm instead of a row of tubes meeting.
 * The small things that have to stay crisp - eyes, brows, a mouth, glasses,
 * buttons - are separate rigid pieces on the same skeleton.
 *
 * They are painted rather than rendered: the light falls in a few soft bands,
 * the edges of the bands are broken up by brush strokes fixed to the body (so
 * they do not swim when it moves), the colour itself varies a little stroke to
 * stroke, highlights are dabs, and an ink line of uneven weight goes round
 * the outside.
 *
 * The face has bones of its own - brows and a jaw - so a figure can scowl,
 * wince and shout.
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { withLamps } from './glsl.js';
import { Sculpt } from './sculpt.js';

export const BONES = [
  'root', 'hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'browL', 'browR',
  'upperArmL', 'foreArmL', 'handL', 'upperArmR', 'foreArmR', 'handR',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR',
];
export const PARENT = {
  hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', jaw: 'head', browL: 'head', browR: 'head',
  upperArmL: 'chest', foreArmL: 'upperArmL', handL: 'foreArmL',
  upperArmR: 'chest', foreArmR: 'upperArmR', handR: 'foreArmR',
  thighL: 'hips', shinL: 'thighL', footL: 'shinL',
  thighR: 'hips', shinR: 'thighR', footR: 'shinR',
};

// --- rigid details -------------------------------------------------------------

/** Small rigid pieces, each on one bone, in the same vertex layout as the body. */
class Details {
  constructor(bindWorld) {
    this.bindWorld = bindWorld;
    this.geos = [];
  }

  add(bone, geo, color, { rough = 0.5, metal = 0, at = [0, 0, 0], rot = null, scale = null } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (scale) g.scale(...scale);
    if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
    g.translate(...at);
    g.applyMatrix4(this.bindWorld[bone]);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    const mat = new Float32Array(n * 2);
    const idx = new Uint16Array(n * 4);
    const wgt = new Float32Array(n * 4);
    const c = new THREE.Color(color);
    const b = BONES.indexOf(bone);
    for (let i = 0; i < n; i++) {
      col.set([c.r, c.g, c.b], i * 3);
      mat.set([rough, metal], i * 2);
      idx[i * 4] = b;
      wgt[i * 4] = 1;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', g.attributes.position);
    out.setAttribute('normal', g.attributes.normal);
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setAttribute('aMat', new THREE.BufferAttribute(mat, 2));
    out.setAttribute('aRest', g.attributes.position.clone());
    out.setAttribute('aInk', new THREE.BufferAttribute(new Float32Array(n), 1));
    out.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
    out.setAttribute('skinWeight', new THREE.BufferAttribute(wgt, 4));
    this.geos.push(out);
  }

  build() {
    return this.geos.length ? mergeGeometries(this.geos, false) : null;
  }
}

export const rbox = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
export const ellipsoid = (rx, ry, rz, seg = 16) => new THREE.SphereGeometry(1, seg, Math.max(8, Math.round(seg * 0.7))).scale(rx, ry, rz);

// --- materials ---------------------------------------------------------------

/** The figures' own key light: the houses behind the camera. */
export const FIGURE_KEY = {
  dir: { value: new THREE.Vector3(0.35, 0.55, 1.0) },
  color: { value: new THREE.Color(1.0, 0.72, 0.5).multiplyScalar(0.5) },
};

/** One clock for every figure's rain. */
export const FIGURE_TIME = { value: 0 };

/**
 * Painted light. A toon material, so every lamp - real or fake - falls in
 * bands, with the band edges broken by brush strokes laid on the body at rest.
 *
 * And rain. `wet` runs from 0 (dry) to 1 (soaked): the paint goes darker and
 * richer, every surface picks up highlights, water runs down in thin
 * rivulets and sits in beads on the shoulders and the head. Above `dryAbove`
 * (a height on the figure at rest) somebody under an umbrella stays dry.
 *
 * Every figure has its own material, because every figure has its own state
 * of wet; they all share the one compiled program.
 */
export function figureMaterial(lamps, { wet = 0, dryAbove = 99 } = {}) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true });
  m.userData.wet = { value: wet };
  m.userData.dryAbove = { value: dryAbove };
  // White for a frame or two when hit: set by the game, faded by the game.
  m.userData.flash = { value: 0 };
  return withLamps(m, lamps, (shader) => {
    shader.uniforms.uRim = { value: new THREE.Color(0.5, 0.64, 1.0) };
    shader.uniforms.uKeyDir = FIGURE_KEY.dir;
    shader.uniforms.uKeyColor = FIGURE_KEY.color;
    shader.uniforms.uWet = m.userData.wet;
    shader.uniforms.uDryAbove = m.userData.dryAbove;
    shader.uniforms.uTime = FIGURE_TIME;
    shader.uniforms.uFlash = m.userData.flash;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aMat;\nattribute vec3 aRest;\nvarying vec2 vMat;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat;\nvRest = aRest;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vMat;
        varying vec3 vRest;
        uniform vec3 uRim;
        uniform vec3 uKeyDir;
        uniform vec3 uKeyColor;
        uniform float uWet;
        uniform float uDryAbove;
        uniform float uTime;
        uniform float uFlash;
        float gWet = 0.0;`)
      .replace('#include <gradientmap_pars_fragment>', `
        float gBrush = 0.0;
        // Three soft bands - shadow, half light, light - and the brush
        // decides exactly where one ends and the next begins.
        float paintBands(float d) {
          d += gBrush;
          return 0.1 + 0.55 * smoothstep(0.4, 0.47, d) + 0.35 * smoothstep(0.66, 0.73, d);
        }
        vec3 getGradientIrradiance(vec3 normal, vec3 lightDirection) {
          return vec3(paintBands(dot(normal, lightDirection) * 0.5 + 0.5));
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          // Strokes: long in one direction, short across, fixed to the body.
          vec2 sp = vec2(dot(vRest.xz, vec2(14.0, 11.0)) + vRest.y * 4.0, vRest.y * 34.0 - vRest.x * 6.0);
          float s1 = vnoise(sp);
          float s2 = vnoise(sp * vec2(2.3, 1.7) + 7.1);
          float s3 = vnoise(sp * vec2(5.1, 3.3) + 2.7);
          gBrush = (s1 - 0.5) * 0.26 + (s2 - 0.5) * 0.1;
          // Each stroke a slightly different mix of the paint: lighter, darker, warmer.
          diffuseColor.rgb *= 0.82 + 0.3 * s2 + 0.08 * s3;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.08, 0.98, 0.9), s1 * 0.5);
          // Wet: darker and richer, like cloth that has drunk the rain.
          gWet = uWet * mix(1.0, 0.1, smoothstep(uDryAbove - 0.04, uDryAbove + 0.04, vRest.y));
          diffuseColor.rgb = mix(diffuseColor.rgb, pow(diffuseColor.rgb, vec3(1.3)) * 0.92, gWet * 0.65);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec3 n = normalize(vWNormal);
          vec3 vv = normalize(cameraPosition - vWPos);
          float ndv = clamp(dot(n, vv), 0.0, 1.0);
          // A rim of cold sky light, laid on as one stroke.
          float rim = smoothstep(0.55, 0.75, 1.0 - ndv + gBrush) * clamp(n.y * 0.5 + 0.65, 0.0, 1.0);
          totalEmissiveRadiance += uRim * rim * (0.12 + 0.35 * diffuseColor.rgb);
          // The key, banded like the rest.
          vec3 kd = normalize(uKeyDir);
          totalEmissiveRadiance += diffuseColor.rgb * uKeyColor * paintBands(dot(n, kd) * 0.5 + 0.5);
          // Highlights as dabs of paint, bigger on the shiny things.
          vec3 hv = normalize(kd + vv);
          // Only the shiny things get one: a wet raincoat, leather, glasses, a
          // plastic hood - and anything at all once it is soaked.
          float shine = max(smoothstep(0.6, 0.1, vMat.x), gWet * 0.8);
          float dab = smoothstep(0.988, 0.995, dot(n, hv) + gBrush * 0.04);
          totalEmissiveRadiance += vec3(1.0, 0.9, 0.78) * dab * shine * 0.45;
          if (gWet > 0.01) {
            // The lamps overhead in the wet tops of shoulders and heads.
            vec3 hu = normalize(vec3(0.0, 1.0, 0.25) + vv);
            float sheen = smoothstep(0.93, 0.985, dot(n, hu) + gBrush * 0.08);
            vec3 lampLight = fakeLamps(vWPos, n) + uKeyColor * 0.5 + vec3(0.05, 0.06, 0.08);
            totalEmissiveRadiance += lampLight * sheen * gWet * 0.32;
            // Rivulets: thin bright lines, each in its own lane, sliding down.
            vec2 rp = vec2(dot(vRest.xz, vec2(46.0, 39.0)) + vRest.y * 3.0, vRest.y);
            float lane = floor(rp.x);
            float fx = fract(rp.x);
            float yy = fract(rp.y * 2.2 + uTime * (0.25 + 0.35 * h11(lane)) + h11(lane * 3.1));
            float riv = smoothstep(0.41, 0.5, fx) * smoothstep(0.59, 0.5, fx)
                      * smoothstep(0.0, 0.04, yy) * smoothstep(0.22, 0.06, yy) * step(0.7, h11(lane * 7.7));
            // Beads where the water sits: on top of things.
            float bead = step(0.9, vnoise(vRest.xz * 170.0 + vRest.y * 120.0)) * smoothstep(0.25, 0.75, n.y);
            totalEmissiveRadiance += (lampLight * 1.2 + vec3(0.035)) * (riv * 0.38 + bead * 0.22) * gWet;
          }
          totalEmissiveRadiance += vec3(1.0, 0.95, 0.9) * uFlash * 0.9;
        }`);
  });
}

/** Ink: the body pushed out along its normals by an uneven amount, back faces only. */
export function outlineMaterial(width = 0.013) {
  const m = new THREE.MeshBasicMaterial({ color: 0x160a06, side: THREE.BackSide });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uOutline = { value: width };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uOutline;\nattribute float aInk;')
      .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position) + normalize(normal) * uOutline * aInk;');
  };
  return m;
}

// --- the body ------------------------------------------------------------------

const DEFAULTS = {
  hipY: 0.92, thigh: 0.44, shin: 0.42, torso: 0.56, shoulderW: 0.42, hipW: 0.3,
  chestR: 0.17, chestSz: 0.72, waistR: 0.14, belly: 0, upperArm: 0.3, foreArm: 0.27,
  armR: 0.055, legR: 0.075, headR: 0.13, neck: 0.09, neckR: 0.055, hand: 1.15, foot: 0.28,
  jawSquare: 0, stoop: 0, tights: false,
};

/** Where every bone sits relative to its parent, at rest. */
function restOffsets(s) {
  const H = s.headR;
  return {
    root: [0, 0, 0],
    hips: [0, s.hipY, 0],
    spine: [0, 0.06, 0],
    chest: [0, s.torso * 0.42, 0],
    neck: [0, s.torso * 0.5, -0.01 - s.stoop * 0.05],
    head: [0, s.neck, 0.015 + s.stoop * 0.04],
    jaw: [0, H * 0.55, H * 0.2],
    browL: [H * 0.33, H * 1.22, H * 0.82],
    browR: [-H * 0.33, H * 1.22, H * 0.82],
    upperArmL: [s.shoulderW / 2, s.torso * 0.36, -0.015 - s.stoop * 0.04],
    foreArmL: [0, -s.upperArm, 0],
    handL: [0, -s.foreArm, 0],
    upperArmR: [-s.shoulderW / 2, s.torso * 0.36, -0.015 - s.stoop * 0.04],
    foreArmR: [0, -s.upperArm, 0],
    handR: [0, -s.foreArm, 0],
    thighL: [s.hipW / 2 - 0.035, -0.04, 0],
    shinL: [0, -s.thigh, 0],
    footL: [0, -s.shin, 0],
    thighR: [-s.hipW / 2 + 0.035, -0.04, 0],
    shinR: [0, -s.thigh, 0],
    footR: [0, -s.shin, 0],
  };
}

/** The bind pose: an A, arms away from the body, so a hand is never sculpted into a thigh. */
const BIND_POSE = { upperArmL: [0, 0, 0.55], upperArmR: [0, 0, -0.55], thighL: [0, 0, 0.07], thighR: [0, 0, -0.07] };

/** Everybody's body; the spec adds hair, clothes and the rest. */
function sculptBody(P, s, C) {
  const T = s.torso;
  const sh = s.shoulderW / 2;
  const H = s.headR;
  const b = s.belly;
  const top = C.top;
  const tr = C.topRough ?? 0.75;
  const sleeves = C.sleeves ?? top;
  const sk = C.skin;
  const hs = s.hand;

  P.ell('hips', [0, -0.02, -0.005], [s.hipW / 2 + 0.05, 0.13, 0.12 + b * 0.02], { color: C.pelvis ?? C.pants, rough: 0.8, k: 0.05 });
  P.ell('spine', [0, T * 0.24, 0.005 + b * 0.05], [s.waistR * 1.22 + b * 0.07, T * 0.33, 0.112 + b * 0.15], { color: top, rough: tr, k: 0.08 });
  P.ell('chest', [0, T * 0.18, -s.stoop * 0.03], [sh * 0.93, T * 0.3, s.chestR * s.chestSz + 0.008], { color: top, rough: tr, k: 0.08 });
  P.cone('chest', [-sh * 0.8, T * 0.33, -0.02 - s.stoop * 0.05], [sh * 0.8, T * 0.33, -0.02 - s.stoop * 0.05], s.armR * 1.35, s.armR * 1.35, { color: top, rough: tr, k: 0.07 });
  P.cone('neck', [0, -0.04, 0], [0, s.neck + 0.04, 0.012], s.neckR * 1.2, s.neckR, { color: sk, rough: 0.5, k: 0.04 });

  // The head: a skull, a jaw, a chin, a brow ridge, cheekbones, a nose, ears.
  P.ell('head', [0, H * 0.98, -H * 0.04], [H * 0.9, H * 1.02, H * 0.96], { color: sk, rough: 0.5, k: 0.03 });
  P.ell('head', [0, H * 0.6, H * 0.16], [H * 0.7 * (1 + s.jawSquare * 0.2), H * 0.52, H * 0.72], { color: sk, rough: 0.5, k: 0.05 });
  P.ell('head', [0, H * 0.34, H * 0.56], [H * 0.3 * (1 + s.jawSquare * 0.4), H * 0.22, H * 0.27], { color: sk, rough: 0.5, k: 0.05 });
  P.cone('head', [-H * 0.42, H * 1.17, H * 0.78], [H * 0.42, H * 1.17, H * 0.78], H * 0.1, H * 0.1, { color: sk, rough: 0.5, k: 0.05 });
  P.cone('head', [0, H * 1.0, H * 0.86], [0, H * 0.73, H * 1.02], H * 0.05, H * 0.11, { color: C.nose ?? sk, rough: 0.45, k: 0.025 });
  for (const sx of [1, -1]) {
    P.ell('head', [sx * H * 0.42, H * 0.72, H * 0.58], [H * 0.27, H * 0.21, H * 0.28], { color: sk, rough: 0.5, k: 0.05 });
    P.ell('head', [sx * H * 0.88, H * 0.92, -H * 0.03], [H * 0.1, H * 0.21, H * 0.14], { color: C.ears ?? sk, rough: 0.5, k: 0.02 });
  }

  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? 1 : -1;
    P.ell(`upperArm${side}`, [sx * 0.012, -0.04, 0], [s.armR * 1.75, s.armR * 1.95, s.armR * 1.65], { color: sleeves, rough: tr, k: 0.05 });
    P.cone(`upperArm${side}`, [0, -0.03, 0], [0, -s.upperArm, 0], s.armR * 1.45, s.armR * 1.1, { color: sleeves, rough: tr, k: 0.04 });
    P.cone(`foreArm${side}`, [0, 0, 0], [0, -s.foreArm + 0.035, 0], s.armR * 1.12, s.armR * 0.92, { color: C.forearms ?? sleeves, rough: tr, k: 0.035 });
    if (C.cuffs) P.cone(`foreArm${side}`, [0, -s.foreArm + 0.06, 0], [0, -s.foreArm + 0.025, 0], s.armR * 1.02, s.armR * 1.0, { color: C.cuffs, rough: 0.6, k: 0.01 });
    P.cone(`foreArm${side}`, [0, -s.foreArm + 0.03, 0], [0, -s.foreArm, 0], s.armR * 0.8, s.armR * 0.78, { color: C.hands ?? sk, rough: 0.55, k: 0.02 });
    P.box(`hand${side}`, [0, -0.052 * hs, 0.012], [0.042 * hs, 0.05 * hs, 0.047 * hs], 0.028 * hs, { color: C.hands ?? sk, rough: 0.55, k: 0.025 });
    P.cone(`hand${side}`, [sx * 0.032 * hs, -0.02 * hs, 0.03 * hs], [sx * 0.014 * hs, -0.06 * hs, 0.07 * hs], 0.018 * hs, 0.016 * hs, { color: C.hands ?? sk, rough: 0.55, k: 0.012 });

    P.cone(`thigh${side}`, [0, 0.04, 0], [0, -s.thigh, 0], s.legR * 1.55, s.legR * 1.02, { color: C.legs ?? C.pants, rough: 0.8, k: 0.05 });
    P.cone(`shin${side}`, [0, 0, 0], [0, -s.shin + 0.03, 0], s.legR * 1.02, s.legR * (s.tights ? 0.62 : 0.92), { color: C.shins ?? C.legs ?? C.pants, rough: 0.8, k: 0.035 });
    const sole = C.sole ?? '#1a1410';
    P.box(`foot${side}`, [0, -0.045, s.foot * 0.26], [0.054 * hs, 0.046, s.foot * 0.5], 0.036,
      { color: (x, y) => (y < -0.075 ? sole : C.shoes), rough: 0.35, k: 0.03 });
  }
}

/** Eyes, brows, mouth: the face, as crisp pieces on the head's bones. */
function faceDetails(D, s, C) {
  const H = s.headR;
  for (const sx of [1, -1]) {
    D.add('head', ellipsoid(H * 0.2, H * 0.17, H * 0.09, 14), '#f4eee4', { rough: 0.7, at: [sx * H * 0.34, H * 0.98, H * 0.86] });
    D.add('head', ellipsoid(H * 0.11, H * 0.125, H * 0.05, 12), C.eyes ?? '#1c120c', { rough: 0.7, at: [sx * H * 0.31, H * 0.97, H * 0.935] });
  }
  for (const side of ['L', 'R']) D.add(`brow${side}`, rbox(H * 0.46, H * 0.13, H * 0.1, 0.014), C.brows ?? C.hair ?? '#2a1d14', { rough: 0.8 });
  D.add('jaw', rbox(H * 0.42, H * 0.08, H * 0.06, 0.014), C.mouth ?? '#4a1a16', { rough: 0.7, at: [0, 0, H * 0.7] });
}

// --- building a figure -------------------------------------------------------------

/** Cut shapes, by shape: three men in three tracksuits are one sculpt. */
const SHAPES = new Map();

/**
 * Build a figure from a spec (see roster.js). Returns its scene group, its
 * bones by name, pose() and place().
 */
export function buildFighter(spec, material, outline) {
  const s = { ...DEFAULTS, ...spec.body };
  const C = spec.colors;
  const rest = restOffsets(s);
  const bones = {};
  for (const name of BONES) {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(...rest[name]);
    const r = BIND_POSE[name];
    if (r) b.rotation.set(...r);
    bones[name] = b;
    if (PARENT[name]) bones[PARENT[name]].add(b);
  }
  bones.root.updateMatrixWorld(true);
  const bindWorld = {};
  const inverseBind = {};
  for (const name of BONES) {
    bindWorld[name] = bones[name].matrixWorld.clone();
    inverseBind[name] = bindWorld[name].clone().invert();
  }

  const P = new Sculpt(bindWorld, PARENT);
  sculptBody(P, s, C);
  if (spec.sculpt) spec.sculpt(P, s, s.headR, C);
  const key = spec.shape ?? spec.name;
  let shape = SHAPES.get(key);
  if (!shape) {
    shape = P.polygonize(spec.cell ?? 0.0105);
    SHAPES.set(key, shape);
  }
  const boneIndex = Object.fromEntries(BONES.map((n, i) => [n, i]));
  const geometry = P.geometry(shape, boneIndex, inverseBind);

  const D = new Details(bindWorld);
  faceDetails(D, s, C);
  if (spec.details) spec.details(D, s, s.headR, C);
  const detailGeo = D.build();

  const skeleton = new THREE.Skeleton(BONES.map((n) => bones[n]));
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.add(bones.root);
  mesh.bind(skeleton);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const ink = new THREE.SkinnedMesh(geometry, outline);
  ink.bind(skeleton, mesh.bindMatrix);
  ink.frustumCulled = false;
  const group = new THREE.Group();
  group.add(mesh, ink);
  if (detailGeo) {
    const det = new THREE.SkinnedMesh(detailGeo, material);
    det.bind(skeleton, mesh.bindMatrix);
    det.frustumCulled = false;
    det.castShadow = true;
    group.add(det);
  }

  // A contact shadow, always, under everybody: in a beat'em up it is how you
  // read who is standing where in depth.
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), shadowBlobMaterial());
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.012;
  blob.scale.set(1.25 * (s.shoulderW / 0.42), 0.8, 1);
  blob.renderOrder = 2;

  const fig = {
    spec, group, mesh, ink, bones, rest, blob, body: s,
    /** Joint angles { bone: [x, y, z] } in radians, plus lift / hipsDrop / offset. */
    pose(p) {
      for (const name of BONES) {
        const r = p[name];
        bones[name].rotation.set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0);
        bones[name].position.set(...rest[name]);
      }
      if (p.lift) bones.root.position.y = p.lift;
      if (p.hipsDrop) bones.hips.position.y = rest.hips[1] - p.hipsDrop;
      if (p.offset) bones.root.position.set(p.offset[0], p.offset[1], p.offset[2]);
      bones.root.updateMatrixWorld(true);
    },
    /**
     * Stand on the ground. Bending a knee shortens a leg, and a pose written
     * as angles does not know that, so after posing the figure is lowered or
     * raised until its lowest sole touches the street - and any foot meant to
     * be planted that still hangs in the air is pulled down by the leg's own IK.
     */
    ground(plant = ['L', 'R']) {
      for (let pass = 0; pass < 2; pass++) {
        group.updateMatrixWorld(true);
        const lows = {};
        let lowest = Infinity;
        for (const sd of ['L', 'R']) {
          const m = bones[`foot${sd}`].matrixWorld;
          let lo = Infinity;
          for (const p of SOLE) {
            _g.set(p[0], p[1], p[2] * s.foot).applyMatrix4(m);
            lo = Math.min(lo, _g.y);
          }
          lows[sd] = lo - group.position.y;
          lowest = Math.min(lowest, lows[sd]);
        }
        bones.root.position.y -= lowest;
        bones.root.updateMatrixWorld(true);
        if (pass === 1) break;
        // A planted foot that is still off the ground comes down to it.
        for (const sd of plant) {
          const gap = lows[sd] - lowest;
          if (gap < 0.012) continue;
          const ankle = bones[`foot${sd}`].getWorldPosition(new THREE.Vector3());
          const knee = bones[`shin${sd}`].getWorldPosition(new THREE.Vector3());
          const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(group.getWorldQuaternion(new THREE.Quaternion()));
          group.updateMatrixWorld(true);
          const footQ = bones[`foot${sd}`].getWorldQuaternion(new THREE.Quaternion());
          reach(bones[`thigh${sd}`], bones[`shin${sd}`], bones[`foot${sd}`], ankle.clone().add(new THREE.Vector3(0, -gap, 0)), knee.clone().addScaledVector(fwd, 0.5));
          // Keep the foot's own angle: it was posed that way for a reason.
          const foot = bones[`foot${sd}`];
          const pq = foot.parent.getWorldQuaternion(new THREE.Quaternion());
          foot.quaternion.copy(pq.invert().multiply(footQ));
          foot.updateMatrixWorld(true);
        }
      }
    },
    /** Where it stands and which way it faces (+1 right, -1 left), turned towards the camera by `turn`. */
    place(x, z, facing = 1, turn = 0.5) {
      group.position.set(x, 0, z);
      group.rotation.y = facing > 0 ? Math.PI / 2 - turn : -Math.PI / 2 + turn;
      blob.position.x = x;
      blob.position.z = z;
    },
  };
  return fig;
}

/** Points on the sole of a shoe, in the foot bone's space (z in shoe lengths). */
const SOLE = [[0, -0.086, -0.2], [0, -0.091, 0.26], [0, -0.086, 0.7], [0.04, -0.088, 0.3], [-0.04, -0.088, 0.3]];
const _g = new THREE.Vector3();

// --- two-bone IK --------------------------------------------------------------------

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _e = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _pq = new THREE.Quaternion();
const _wq = new THREE.Quaternion();

function aim(bone, from, to) {
  // Turn `bone` in world space so the direction `from` becomes `to`.
  _q.setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
  bone.getWorldQuaternion(_wq);
  _wq.premultiply(_q);
  bone.parent.getWorldQuaternion(_pq);
  bone.quaternion.copy(_pq.invert().multiply(_wq));
  bone.updateMatrixWorld(true);
}

/**
 * Put the end of a two-bone chain on `target` (world space), bending towards
 * `pole`. Used for hands on handlebars and feet on pedals.
 */
export function reach(upper, lower, end, target, pole) {
  upper.getWorldPosition(_a);
  lower.getWorldPosition(_b);
  end.getWorldPosition(_c);
  const L1 = _a.distanceTo(_b);
  const L2 = _b.distanceTo(_c);
  const toT = target.clone().sub(_a);
  const d = THREE.MathUtils.clamp(toT.length(), Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3);
  const dir = toT.normalize();
  const along = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - along * along));
  const bend = pole.clone().sub(_a);
  bend.sub(dir.clone().multiplyScalar(bend.dot(dir))).normalize();
  _e.copy(_a).addScaledVector(dir, along).addScaledVector(bend, h);
  aim(upper, _b.clone().sub(_a), _e.clone().sub(_a));
  lower.getWorldPosition(_b);
  end.getWorldPosition(_c);
  aim(lower, _c.clone().sub(_b), target.clone().sub(_b));
}

let blobMat = null;
function shadowBlobMaterial() {
  if (blobMat) return blobMat;
  blobMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vUv; void main(){ float r = length(vUv - 0.5) * 2.0; float a = smoothstep(1.0, 0.2, r) * 0.72; gl_FragColor = vec4(0.0, 0.0, 0.0, a); }',
  });
  return blobMat;
}
