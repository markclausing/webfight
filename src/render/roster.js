/**
 * Who is who: the four of the night watch, the people in their way, and the
 * people who just live here.
 *
 * Each figure is the shared body (fighter.js) plus its own `sculpt` - hair,
 * beards, a vest, a coat skirt, a cap, all melted into the body - and its own
 * `details`, the crisp pieces: glasses, buttons, a chain, an umbrella.
 *
 * Each of the four has a colour that is theirs alone - orange, teal,
 * navy-and-white, purple - because in a fight of eight on a dark street the
 * first thing a player needs to find is themselves.
 *
 * Colours can be functions of where on the body you are: (x, y, z) in the
 * bone's own space, then the point in the whole figure's space. That is how a
 * shirt gets a V and a tie, a tracksuit its stripes, a vest its silver bands.
 */

import * as THREE from 'three';
import { rbox, ellipsoid } from './fighter.js';

const ring = (r, t, seg = 24) => new THREE.TorusGeometry(r, t, 8, seg);

/** Hair close round the skull, leaving the face and the ears. */
function shortHair(P, H, color, { top = 1.0, back = 1.0 } = {}) {
  P.ell('head', [0, H * 1.14, -H * 0.13], [H * 0.94, H * 0.9 * top, H * 0.94 * back], { color, rough: 0.85, k: 0.012 });
}

// --- Bram de brugwachter -------------------------------------------------------------
export const BRAM = {
  name: 'BRAM',
  body: {
    hipY: 0.95, thigh: 0.45, shin: 0.43, torso: 0.66, shoulderW: 0.58, hipW: 0.38,
    chestR: 0.22, chestSz: 0.78, waistR: 0.2, belly: 0.55, upperArm: 0.31, foreArm: 0.29,
    armR: 0.075, legR: 0.095, headR: 0.14, neck: 0.06, neckR: 0.085, hand: 1.45, foot: 0.32, jawSquare: 0.6,
  },
  colors: {
    skin: '#d99a74', top: '#1f2b45', pants: '#2c2d33', shoes: '#4a2c18', sole: '#16100c',
    hair: '#8a4620', brows: '#6a3416', mouth: '#5a2018',
  },
  sculpt(P, s, H) {
    // The high-visibility vest over the jumper, with its two silver bands.
    const T = s.torso;
    const b = s.belly;
    const bands = [1.01 + T * 0.27, 1.01 + T * 0.6];
    const isBand = (m) => bands.some((y) => Math.abs(m.y - y) < 0.026);
    const vest = (x, y, z, m) => (isBand(m) ? '#d8dee2' : '#ff7414');
    const vestRough = (x, y, z, m) => (isBand(m) ? 0.12 : 0.6);
    P.ell('spine', [0, T * 0.24, 0.005 + b * 0.05], [s.waistR * 1.22 + b * 0.07 + 0.02, T * 0.33 + 0.012, 0.112 + b * 0.15 + 0.02], { color: vest, rough: vestRough, k: 0.06 });
    P.ell('chest', [0, T * 0.16, 0], [s.shoulderW / 2 * 0.93 + 0.012, T * 0.31, s.chestR * s.chestSz + 0.03], { color: vest, rough: vestRough, k: 0.06 });
    // Bald on top, cropped at the back; a big ginger beard and a moustache.
    P.ell('head', [0, H * 0.9, -H * 0.3], [H * 0.9, H * 0.55, H * 0.72], { color: '#a87444', rough: 0.9, k: 0.01 });
    P.ell('jaw', [0, -H * 0.16, H * 0.38], [H * 0.8, H * 0.66, H * 0.58], { color: '#8a4620', rough: 0.95, k: 0.02 });
    P.cone('head', [-H * 0.36, H * 0.64, H * 0.98], [H * 0.36, H * 0.64, H * 0.98], H * 0.09, H * 0.09, { color: '#8a4620', rough: 0.95, k: 0.01 });
  },
};

// --- Sanne de koerier -------------------------------------------------------------------
export const SANNE = {
  name: 'SANNE',
  body: {
    hipY: 0.9, thigh: 0.44, shin: 0.42, torso: 0.52, shoulderW: 0.38, hipW: 0.31,
    chestR: 0.15, chestSz: 0.78, waistR: 0.115, upperArm: 0.28, foreArm: 0.25,
    armR: 0.047, legR: 0.07, headR: 0.132, neck: 0.085, neckR: 0.045, hand: 1.15, foot: 0.27, tights: true,
  },
  colors: {
    skin: '#e6b48e', top: '#11b5b0', topRough: 0.3, pants: '#18181d', shoes: '#e8323a', sole: '#f2f2f2',
    hair: '#3a2216', mouth: '#8a2a24', hands: '#202024',
  },
  sculpt(P, s, H) {
    const T = s.torso;
    // The hood bunched at the back of the neck.
    P.ell('chest', [0, T * 0.48, -0.075], [0.1, 0.055, 0.06], { color: '#0e9c98', rough: 0.35, k: 0.03 });
    // The bag's strap across her chest, and the bag on her hip.
    const strap = '#232528';
    P.cone('chest', [-0.13, T * 0.4, 0.04], [0.0, T * 0.15, 0.125], 0.018, 0.018, { color: strap, rough: 0.6, k: 0.006 });
    P.cone('chest', [0.0, T * 0.15, 0.125], [0.15, -T * 0.1, 0.095], 0.018, 0.018, { color: strap, rough: 0.6, k: 0.006 });
    P.box('spine', [0.17, 0.04, 0.02], [0.06, 0.12, 0.16], 0.03, {
      color: (x, y) => (Math.abs(y - 0.06) < 0.014 ? '#d8dee2' : '#2c2f33'), rough: 0.6, k: 0.015, rot: [0, 0, 0.12],
    });
    // Hair under a cap worn backwards; a ponytail out of the gap.
    shortHair(P, H, '#3a2216');
    P.ell('head', [0, H * 1.5, -H * 0.06], [H * 0.97, H * 0.5, H * 1.0], { color: '#111214', rough: 0.55, k: 0.01 });
    P.box('head', [0, H * 1.36, -H * 1.0], [H * 0.55, H * 0.04, H * 0.38], H * 0.03, { color: '#111214', rough: 0.55, k: 0.008, rot: [0.25, 0, 0] });
    P.cone('head', [0, H * 1.25, -H * 0.9], [0, H * 0.85, -H * 1.3], H * 0.24, H * 0.2, { color: '#3a2216', rough: 0.75, k: 0.02 });
    P.cone('head', [0, H * 0.85, -H * 1.3], [0, H * 0.2, -H * 1.25], H * 0.2, H * 0.08, { color: '#3a2216', rough: 0.75, k: 0.02 });
  },
};

// --- Dex de suppoost --------------------------------------------------------------------
export const DEX = {
  name: 'DEX',
  body: {
    hipY: 0.97, thigh: 0.47, shin: 0.45, torso: 0.6, shoulderW: 0.47, hipW: 0.31,
    chestR: 0.175, chestSz: 0.72, waistR: 0.14, upperArm: 0.32, foreArm: 0.29,
    armR: 0.056, legR: 0.077, headR: 0.135, neck: 0.1, neckR: 0.055, hand: 1.25, foot: 0.3, jawSquare: 0.3,
  },
  colors: {
    skin: '#5c3a26', pants: '#3b3e46', shoes: '#0e0e10', sole: '#050505',
    hair: '#120c09', mouth: '#3a1610', nose: '#53331f', cuffs: '#eeeeee', sleeves: '#1b2a4c',
    // The blazer open on a white shirt and a red tie, in figure space.
    top: (x, y, z, m) => {
      if (m.z > 0.04) {
        const half = 0.012 + Math.max(0, m.y - 1.24) * 0.32;
        if (Math.abs(m.x) < 0.021 && m.y > 1.2 && m.y < 1.56) return '#c8202a';
        if (Math.abs(m.x) < half && m.y > 1.24) return '#eeeae2';
      }
      return '#1b2a4c';
    },
    topRough: 0.65,
  },
  sculpt(P, s, H) {
    shortHair(P, H, '#120c09', { top: 0.85 });
  },
  details(D, s) {
    const T = s.torso;
    for (const y of [0.1, 0.2]) D.add('spine', ellipsoid(0.012, 0.012, 0.008, 8), '#e0b44a', { rough: 0.2, metal: 0.9, at: [0.07, T * y + 0.02, 0.118] });
    D.add('chest', rbox(0.06, 0.04, 0.012, 0.005), '#e0b44a', { rough: 0.25, metal: 0.8, at: [0.1, T * 0.16, 0.125] });
  },
};

// --- Oma Joke ---------------------------------------------------------------------------
export const JOKE = {
  name: 'OMA JOKE',
  body: {
    hipY: 0.78, thigh: 0.37, shin: 0.37, torso: 0.5, shoulderW: 0.36, hipW: 0.34,
    chestR: 0.16, chestSz: 0.82, waistR: 0.16, belly: 0.25, upperArm: 0.26, foreArm: 0.23,
    armR: 0.05, legR: 0.064, headR: 0.138, neck: 0.05, neckR: 0.05, hand: 1.1, foot: 0.25, stoop: 0.5,
  },
  colors: {
    skin: '#f0c4a4', top: '#6e3496', topRough: 0.55, pants: '#6e3496', legs: '#6e3496', shins: '#caa088',
    shoes: '#24180f', sole: '#0c0806', hair: '#dcd8d0', brows: '#b8b4ac', mouth: '#a0404a',
  },
  sculpt(P, s, H) {
    const T = s.torso;
    const b = s.belly;
    // The coat skirt down to the knee, and the black belt tied round it.
    P.cone('hips', [0, 0.0, 0], [0, -0.33, 0.01], 0.205, 0.26, { color: '#6e3496', rough: 0.55, k: 0.05 });
    P.ell('spine', [0, T * 0.12, 0.005 + b * 0.05], [(s.waistR * 1.22 + b * 0.07) * 0.94 + 0.022, 0.026, (0.112 + b * 0.15) * 0.94 + 0.022], { color: '#101010', rough: 0.8, k: 0.006 });
    // Grey curls, a bun, and a clear plastic rain hood over the lot.
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      if (Math.sin(a) > 0.55) continue;
      P.ell('head', [Math.cos(a) * H * 0.78, H * 1.05 + Math.sin(i * 2.1) * H * 0.1, Math.sin(a) * H * 0.78 - H * 0.12], [H * 0.24, H * 0.22, H * 0.24], { color: '#dcd8d0', rough: 0.9, k: 0.012 });
    }
    P.ell('head', [0, H * 1.32, -H * 0.12], [H * 0.9, H * 0.72, H * 0.92], { color: '#dcd8d0', rough: 0.9, k: 0.015 });
    P.ell('head', [0, H * 1.5, -H * 0.14], [H * 1.0, H * 0.72, H * 1.0], { color: '#d4eaf2', rough: 0.06, metal: 0.1, k: 0.008 });
  },
  details(D, s, H) {
    const T = s.torso;
    const kz = (0.112 + s.belly * 0.15) * 0.94 + 0.03 + s.belly * 0.05;
    D.add('spine', rbox(0.065, 0.055, 0.03, 0.012), '#101010', { rough: 0.8, at: [0.05, T * 0.12, kz] });
    D.add('spine', rbox(0.035, 0.15, 0.02, 0.008), '#101010', { rough: 0.8, at: [0.035, T * 0.12 - 0.085, kz - 0.006], rot: [0, 0, 0.25] });
    D.add('spine', rbox(0.035, 0.14, 0.02, 0.008), '#101010', { rough: 0.8, at: [0.075, T * 0.12 - 0.08, kz - 0.01], rot: [0, 0, -0.2] });
    for (const sx of [1, -1]) D.add('head', ring(H * 0.18, H * 0.028, 20), '#2a1a14', { rough: 0.3, at: [sx * H * 0.33, H * 0.99, H * 0.97] });
    D.add('head', rbox(H * 0.22, H * 0.04, H * 0.04, 0.005), '#2a1a14', { rough: 0.3, at: [0, H * 1.01, H * 1.0] });
  },
};

// --- the opposition ---------------------------------------------------------------------
function tracksuit(main, stripe) {
  const band = (lo, hi) => (x) => (Math.abs(x) > lo && Math.abs(x) < hi ? stripe : main);
  return {
    top: (x, y, z, m) => (m.z > 0.08 && Math.abs(m.x) < 0.007 ? stripe : main),
    pants: main, pelvis: main,
    sleeves: band(0.04, 0.062), forearms: band(0.035, 0.052), legs: band(0.065, 0.1), shins: band(0.05, 0.075),
  };
}

export const PATSER = {
  name: 'HENK',
  shape: 'patser',
  body: {
    hipY: 0.93, thigh: 0.45, shin: 0.43, torso: 0.58, shoulderW: 0.46, hipW: 0.31,
    chestR: 0.17, chestSz: 0.74, waistR: 0.15, belly: 0.15, upperArm: 0.31, foreArm: 0.28,
    armR: 0.056, legR: 0.08, headR: 0.125, neck: 0.08, hand: 1.2, foot: 0.3,
  },
  colors: {
    skin: '#e2b08c', topRough: 0.4, shoes: '#eeeeee', sole: '#cccccc', hair: '#2a1c12', mouth: '#5a2018',
    ...tracksuit('#7a1530', '#f0f0f0'),
  },
  sculpt(P, s, H) {
    shortHair(P, H, '#2a1c12');
    P.ell('head', [0, H * 1.5, -H * 0.04], [H * 0.97, H * 0.5, H * 1.0], { color: '#121212', rough: 0.55, k: 0.01 });
    P.box('head', [0, H * 1.4, H * 0.98], [H * 0.55, H * 0.035, H * 0.42], H * 0.03, { color: '#121212', rough: 0.55, k: 0.008, rot: [-0.25, 0, 0] });
  },
  details(D, s) {
    D.add('chest', ring(0.08, 0.009, 28), '#f0c040', { rough: 0.2, metal: 1, at: [0, s.torso * 0.47, 0.035], rot: [1.2, 0, 0] });
  },
};

export function patser(name, main, stripe) {
  return { ...PATSER, name, colors: { ...PATSER.colors, ...tracksuit(main, stripe) } };
}

export const UITSMIJTER = {
  name: 'BOLLE GIJS',
  body: {
    hipY: 1.0, thigh: 0.48, shin: 0.46, torso: 0.72, shoulderW: 0.66, hipW: 0.42,
    chestR: 0.25, chestSz: 0.74, waistR: 0.22, belly: 0.3, upperArm: 0.34, foreArm: 0.31,
    armR: 0.09, legR: 0.105, headR: 0.135, neck: 0.04, neckR: 0.1, hand: 1.55, foot: 0.34, jawSquare: 0.8,
  },
  colors: {
    skin: '#c48a68', top: '#18181c', topRough: 0.35, pants: '#141417', shoes: '#0a0a0a', sole: '#050505',
    hair: '#151518', mouth: '#4a1a16',
  },
  details(D, s, H) {
    D.add('head', rbox(H * 0.95, H * 0.2, H * 0.1, 0.02), '#050505', { rough: 0.05, metal: 0.6, at: [0, H * 1.0, H * 0.94] });
    D.add('head', ellipsoid(H * 0.06, H * 0.06, H * 0.06, 8), '#202020', { rough: 0.3, at: [-H * 0.95, H * 0.9, 0.0] });
  },
};

// --- people who live here -----------------------------------------------------------------

/**
 * Thijs, who cycles through the middle of it, one hand on the bell and the
 * other holding an umbrella, and does not stop.
 */
export const THIJS = {
  name: 'THIJS',
  body: {
    hipY: 0.98, thigh: 0.47, shin: 0.45, torso: 0.6, shoulderW: 0.42, hipW: 0.3,
    chestR: 0.16, chestSz: 0.72, waistR: 0.13, upperArm: 0.32, foreArm: 0.29,
    armR: 0.05, legR: 0.07, headR: 0.13, neck: 0.1, neckR: 0.05, hand: 1.15, foot: 0.3,
  },
  colors: {
    skin: '#e8b898', top: '#7d7046', topRough: 0.4, pants: '#7d7046', legs: '#2a3a5c', shins: '#2a3a5c',
    shoes: '#e8e6e0', sole: '#bbbbbb', hair: '#6a4a2a', mouth: '#8a3a2a',
  },
  sculpt(P, s, H) {
    const T = s.torso;
    // A long raincoat, a scarf, a mustard beanie.
    P.cone('hips', [0, 0.02, -0.01], [0, -0.34, -0.05], 0.2, 0.23, { color: '#7d7046', rough: 0.4, k: 0.04 });
    P.ell('chest', [0, T * 0.47, 0.01], [0.11, 0.05, 0.1], { color: '#c0392b', rough: 0.85, k: 0.03 });
    P.cone('chest', [0.04, T * 0.45, 0.09], [0.06, T * 0.1, 0.14], 0.03, 0.026, { color: '#c0392b', rough: 0.85, k: 0.01 });
    shortHair(P, H, '#6a4a2a');
    P.ell('head', [0, H * 1.42, -H * 0.06], [H * 0.98, H * 0.66, H * 1.0], { color: '#c8962a', rough: 0.9, k: 0.01 });
    P.cone('head', [-H * 0.95, H * 1.08, -H * 0.06], [H * 0.95, H * 1.08, -H * 0.06], H * 0.16, H * 0.16, { color: '#b8861e', rough: 0.9, k: 0.01 });
  },
  details: umbrella('#c8281e'),
};

/** An umbrella in the left fist, shaft up the line of the forearm. */
export function umbrella(color) {
  return (D) => {
    D.add('handL', new THREE.CylinderGeometry(0.009, 0.009, 0.9, 6), '#2a2a2a', { rough: 0.3, metal: 0.6, at: [0, -0.5, 0.012] });
    // A dome, not a cone: from the side a cone is a line.
    const canopy = new THREE.SphereGeometry(0.6, 16, 6, 0, Math.PI * 2, 0, 1.1);
    canopy.rotateX(Math.PI);
    D.add('handL', canopy, color, { rough: 0.25, at: [0, -0.39, 0.012] });
    D.add('handL', new THREE.SphereGeometry(0.02, 6, 4), '#2a2a2a', { rough: 0.3, at: [0, -1.0, 0.012] });
  };
}

/** Somebody walking home along the far quay, under a yellow umbrella. */
export const WALKER = {
  name: 'WALKER',
  body: {
    hipY: 0.9, thigh: 0.43, shin: 0.41, torso: 0.54, shoulderW: 0.38, hipW: 0.32,
    chestR: 0.15, chestSz: 0.8, waistR: 0.125, upperArm: 0.28, foreArm: 0.25,
    armR: 0.048, legR: 0.068, headR: 0.128, neck: 0.09, neckR: 0.045, hand: 1.1, foot: 0.26, tights: true,
  },
  colors: {
    skin: '#e9bfa0', top: '#9c2a2e', topRough: 0.45, pants: '#9c2a2e', legs: '#1d1d22', shins: '#1d1d22',
    shoes: '#1a1210', hair: '#2a1a10', mouth: '#8a2a2a',
  },
  sculpt(P, s, H) {
    P.cone('hips', [0, 0.02, 0], [0, -0.45, 0], 0.2, 0.25, { color: '#9c2a2e', rough: 0.45, k: 0.04 });
    shortHair(P, H, '#2a1a10');
    P.cone('head', [0, H * 1.2, -H * 0.8], [0, H * 0.2, -H * 1.0], H * 0.6, H * 0.35, { color: '#2a1a10', rough: 0.8, k: 0.03 });
  },
  details: umbrella('#f0c02a'),
};

/** A boy on a moped, helmet on, going too fast along the far quay. */
export const SCOOTERIST = {
  name: 'SCOOTERIST',
  body: {
    hipY: 0.92, thigh: 0.44, shin: 0.42, torso: 0.56, shoulderW: 0.44, hipW: 0.3,
    chestR: 0.17, chestSz: 0.8, waistR: 0.15, upperArm: 0.3, foreArm: 0.27,
    armR: 0.06, legR: 0.075, headR: 0.13, neck: 0.08, hand: 1.15, foot: 0.29,
  },
  colors: {
    skin: '#d8a888', top: '#2a2c34', topRough: 0.3, pants: '#3a4660', shoes: '#f0f0f0', hair: '#1a1410',
  },
  sculpt(P, s, H) {
    P.ell('head', [0, H * 1.05, -H * 0.05], [H * 1.15, H * 1.15, H * 1.18], { color: '#f2f2f0', rough: 0.15, k: 0.01 });
  },
};
