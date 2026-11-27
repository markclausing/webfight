/**
 * From what the simulation says a fighter is doing to the pose on screen.
 *
 * An attack is three poses on the move's own frame count: the wind-up, the
 * hit, and the guard to come back to. The simulation says "hook, frame 7";
 * this samples the keyframes at frame 7 - so the fist is out exactly on the
 * frames the hitbox is, and never a frame early or late.
 *
 *   frame 0 ............ guard
 *   45% of the startup . the wind-up (anticipation)
 *   startup ............ the hit (snapped to, eased in hard)
 *   through the active . held
 *   recovery ........... back to guard
 *
 * Walking and running are cycles on the distance travelled; staggering,
 * flying, lying and getting up are poses blended on the simulation's timers.
 *
 * Angles are read in the figure's own frame: it faces +z, its left is +x.
 * Arms and legs swing forwards with -x, outwards with z (+ on the left);
 * a knee bends with +x, an elbow with -x; the spine leans forward with +x and
 * turns towards its left with +y.
 */

import { MOVES } from '../game/moves.js';
import { M } from '../game/units.js';
import { POSES } from './poses.js';

const G = POSES.stance;

/** A pose built on the guard: only what differs needs writing down. */
const on = (over) => ({ ...G, ...over });

export const MOVE_POSES = {
  jab1: {
    limb: 'handL',
    wind: on({ upperArmL: [-0.55, 0, 0.3], foreArmL: [-2.1, 0, 0], spine: [0.05, 0.22, 0], hips: [0, -0.15, 0] }),
    hit: on({
      hips: [0, -0.45, 0], spine: [0.12, -0.3, 0], chest: [0.05, -0.18, 0], neck: [-0.05, 0.3, 0], head: [0, 0.3, 0],
      upperArmL: [-1.57, 0, -0.08], foreArmL: [-0.04, 0, 0], handL: [0, 0, 0],
      thighL: [-0.5, 0, 0.06], shinL: [0.45, 0, 0], thighR: [0.38, 0, -0.06], shinR: [0.22, 0, 0], footR: [-0.55, 0, 0],
    }),
  },
  jab2: {
    limb: 'handR',
    wind: on({ upperArmR: [-0.2, 0, -0.45], foreArmR: [-2.25, 0, 0], hips: [0, -0.4, 0], spine: [0.05, -0.2, 0] }),
    hit: { ...POSES.punch, browL: G.browL, browR: G.browR },
  },
  // The third: stepping in, the rear elbow driven up through the jaw.
  elbow: {
    limb: 'foreArmR',
    wind: on({
      hips: [0, -0.5, 0], spine: [0.08, -0.4, 0], chest: [0.04, -0.2, 0], neck: [0, 0.45, 0], head: [0, 0.3, 0],
      upperArmR: [-0.35, 0, -0.7], foreArmR: [-2.45, 0, 0], handR: [0.3, 0, 0],
      thighL: [-0.45, 0, 0.06], shinL: [0.55, 0, 0], thighR: [0.35, 0, -0.06], shinR: [0.4, 0, 0], footR: [-0.6, 0, 0],
    }),
    hit: on({
      hipsDrop: 0.1,
      hips: [0, 0.55, 0], spine: [0.22, 0.45, 0], chest: [0.08, 0.25, 0], neck: [-0.1, -0.55, 0], head: [-0.05, -0.4, 0],
      upperArmR: [-2.0, 0, 0.3], foreArmR: [-2.6, 0, 0], handR: [0.3, 0, 0],
      upperArmL: [-0.6, 0, 0.55], foreArmL: [-2.1, 0, 0],
      thighL: [-0.8, 0, 0.05], shinL: [0.8, 0, 0], footL: [0.05, 0, 0], thighR: [0.55, 0, -0.05], shinR: [0.15, 0, 0], footR: [-0.65, 0, 0],
      jaw: [0.16, 0, 0],
    }),
  },
  // The fourth: the rear leg round at chest height, hips turned right through.
  roundhouse: {
    limb: 'footR', plant: ['L'],
    wind: on({
      hips: [0, 0.3, 0], spine: [0.02, 0.25, 0], neck: [0, -0.3, 0], head: [0, -0.2, 0],
      thighR: [-1.05, 0, -0.55], shinR: [2.05, 0, 0], footR: [0.45, 0, 0],
      thighL: [-0.12, 0, 0.06], shinL: [0.35, 0, 0], footL: [0.05, 0, 0],
      upperArmL: [-0.9, 0, 0.5], foreArmL: [-1.8, 0, 0], upperArmR: [-0.2, 0, -0.5], foreArmR: [-1.9, 0, 0],
    }),
    hit: on({
      hips: [0, 0.85, 0.12], spine: [-0.45, 0.35, 0.18], chest: [-0.12, 0.15, 0], neck: [0.3, -0.75, 0], head: [0.2, -0.5, 0],
      thighR: [-1.95, 0, -0.85], shinR: [0.08, 0, 0], footR: [0.65, 0, 0],
      thighL: [-0.05, 0, 0.1], shinL: [0.3, 0, 0], footL: [0.1, 0, 0],
      upperArmL: [-0.35, 0, 1.05], foreArmL: [-1.1, 0, 0], upperArmR: [0.55, 0, -0.75], foreArmR: [-1.0, 0, 0],
      jaw: [0.18, 0, 0],
    }),
  },
  // Forward on the fourth: knee up, and the sole of the foot through his chest.
  frontKick: {
    limb: 'footR', plant: ['L'],
    wind: on({
      hips: [0, 0, 0], spine: [0.05, 0.05, 0],
      thighR: [-1.75, 0, -0.04], shinR: [2.2, 0, 0], footR: [0.2, 0, 0],
      thighL: [-0.15, 0, 0.06], shinL: [0.4, 0, 0], footL: [0.05, 0, 0],
    }),
    hit: on({
      hipsDrop: 0.04,
      hips: [-0.2, 0.1, 0], spine: [-0.45, 0.05, 0], chest: [-0.12, 0, 0], neck: [0.32, 0, 0], head: [0.25, 0, 0],
      thighR: [-1.8, 0, -0.04], shinR: [0.04, 0, 0], footR: [0.1, 0, 0],
      thighL: [-0.05, 0, 0.06], shinL: [0.35, 0, 0], footL: [0.1, 0, 0],
      upperArmL: [-0.9, 0, 0.45], foreArmL: [-1.85, 0, 0], upperArmR: [-0.1, 0, -0.65], foreArmR: [-1.9, 0, 0],
      jaw: [0.18, 0, 0],
    }),
  },
  // Forward on the third: the uppercut, from a crouch.
  uppercut: {
    limb: 'handR',
    wind: on({
      spine: [0.45, 0.25, 0], chest: [0.15, 0, 0], upperArmR: [-0.15, 0, -0.35], foreArmR: [-2.05, 0, 0],
      thighL: [-0.75, 0, 0.1], shinL: [1.35, 0, 0], footL: [-0.6, 0, 0], thighR: [-0.35, 0, -0.1], shinR: [1.25, 0, 0], footR: [-0.9, 0, 0],
    }),
    hit: on({
      spine: [-0.18, 0.35, 0], chest: [-0.1, 0.2, 0], neck: [-0.3, -0.2, 0], head: [-0.3, -0.2, 0],
      upperArmR: [-2.65, 0, 0.12], foreArmR: [-0.55, 0, 0], upperArmL: [0.3, 0, 0.5], foreArmL: [-1.3, 0, 0],
      thighL: [-0.25, 0, 0.05], shinL: [0.2, 0, 0], thighR: [0.15, 0, -0.05], shinR: [0.1, 0, 0], footR: [-0.4, 0, 0],
      jaw: [0.16, 0, 0],
    }),
  },
  // Back and attack: the elbow behind.
  backElbow: {
    limb: 'foreArmL',
    wind: on({ upperArmL: [-0.95, 0, 0.3], foreArmL: [-2.1, 0, 0], spine: [0.05, 0.25, 0] }),
    hit: on({
      spine: [0.05, -0.45, 0], chest: [0, -0.25, 0], neck: [0, 0.6, 0], head: [0, 0.6, 0],
      upperArmL: [1.0, 0, 0.35], foreArmL: [-2.25, 0, 0],
    }),
  },
  // And again behind: a mule kick, bent forward, looking back over the shoulder.
  backKick: {
    limb: 'footR', plant: ['L'],
    wind: on({
      spine: [0.4, -0.2, 0], neck: [-0.2, -0.7, 0], head: [-0.1, -0.5, 0],
      thighR: [-1.05, 0, -0.05], shinR: [2.1, 0, 0], footR: [0.3, 0, 0],
      thighL: [-0.3, 0, 0.06], shinL: [0.55, 0, 0], footL: [0.1, 0, 0],
    }),
    hit: on({
      hips: [0.25, -0.1, 0], spine: [0.8, -0.15, 0], chest: [0.2, 0, 0], neck: [-0.6, -0.65, 0], head: [-0.4, -0.5, 0],
      thighR: [1.45, 0, -0.08], shinR: [0.12, 0, 0], footR: [0.3, 0, 0],
      thighL: [-0.35, 0, 0.06], shinL: [0.5, 0, 0], footL: [0.15, 0, 0],
      upperArmL: [-1.0, 0, 0.4], foreArmL: [-1.3, 0, 0], upperArmR: [-0.8, 0, -0.45], foreArmR: [-1.5, 0, 0],
      jaw: [0.2, 0, 0],
    }),
  },
  // The special: down into a crouch, then up and once round with the fist out
  // at head height, off the ground for the turn. `spin` (whole turns) and `hop`
  // (metres) are played over the hit by attackPose.
  whirl: {
    limb: 'handR', spin: 1, hop: 0.32,
    wind: on({
      hipsDrop: 0.14,
      spine: [0.55, 0.45, 0], chest: [0.2, 0.15, 0], neck: [-0.35, -0.3, 0], head: [-0.25, -0.2, 0],
      upperArmR: [0.2, 0, -0.45], foreArmR: [-2.2, 0, 0], upperArmL: [-0.8, 0, 0.6], foreArmL: [-1.9, 0, 0],
      thighL: [-0.95, 0, 0.12], shinL: [1.6, 0, 0], footL: [-0.6, 0, 0], thighR: [-0.5, 0, -0.12], shinR: [1.5, 0, 0], footR: [-0.95, 0, 0],
      browL: [0, 0, 0.3], browR: [0, 0, -0.3],
    }),
    hit: on({
      spine: [-0.2, 0.3, -0.12], chest: [-0.1, 0.15, 0], neck: [-0.25, -0.2, 0], head: [-0.3, -0.2, 0],
      upperArmR: [-1.95, 0, -0.85], foreArmR: [-0.3, 0, 0], handR: [0, 0, 0],
      upperArmL: [0.2, 0, 0.75], foreArmL: [-1.6, 0, 0],
      thighL: [-0.85, 0, 0.12], shinL: [1.35, 0, 0], footL: [0.2, 0, 0], thighR: [-0.15, 0, -0.1], shinR: [0.35, 0, 0], footR: [0.25, 0, 0],
      browL: [0, 0, 0.35], browR: [0, 0, -0.35], jaw: [0.18, 0, 0],
    }),
  },
  dash: {
    limb: 'handR',
    wind: on({ spine: [0.3, 0, 0], upperArmR: [0.4, 0, -0.5], foreArmR: [-1.6, 0, 0] }),
    hit: on({
      hips: [0.2, 0.3, 0], spine: [0.55, 0.3, 0], chest: [0.1, 0.1, 0], neck: [-0.5, 0, 0], head: [-0.4, 0, 0],
      upperArmR: [-1.62, 0, 0.1], foreArmR: [-0.04, 0, 0], upperArmL: [0.65, 0, 0.5], foreArmL: [-0.6, 0, 0],
      thighL: [-1.15, 0, 0.05], shinL: [0.55, 0, 0], thighR: [0.65, 0, -0.05], shinR: [0.4, 0, 0], footR: [-0.4, 0, 0],
      jaw: [0.14, 0, 0],
    }),
  },
  // In the air: the knee chambered, then the leg snapped out straight with the
  // other tucked under, guard up - not arms everywhere.
  jumpKick: {
    limb: 'footR',
    wind: on({
      spine: [0.1, 0, 0], thighR: [-1.3, 0, 0.02], shinR: [2.05, 0, 0], footR: [0.3, 0, 0],
      thighL: [-0.95, 0, 0.1], shinL: [1.85, 0, 0], footL: [0.2, 0, 0],
    }),
    hit: on({
      hips: [0, -0.15, 0], spine: [-0.12, -0.1, 0], chest: [0, 0, 0], neck: [0.05, 0.1, 0], head: [0.12, 0.1, 0],
      thighR: [-1.52, 0, 0.02], shinR: [0.05, 0, 0], footR: [0.4, 0, 0],
      thighL: [-1.15, 0, 0.1], shinL: [2.05, 0, 0], footL: [0.25, 0, 0],
      upperArmL: [-1.05, 0, 0.3], foreArmL: [-1.9, 0, 0], handL: [0.2, 0, 0],
      upperArmR: [0.45, 0, -0.45], foreArmR: [-0.9, 0, 0],
      jaw: [0.14, 0, 0],
    }),
  },
  flyingKick: {
    limb: 'footR',
    wind: on({ thighR: [-1.2, 0, 0], shinR: [2.0, 0, 0], thighL: [-0.95, 0, 0.1], shinL: [1.85, 0, 0], spine: [-0.1, 0, 0] }),
    // The look-dev pose, without its lift: in the game the simulation says how high.
    hit: {
      ...POSES.flyingKick, lift: 0,
      hips: [-0.15, -0.35, 0.05], spine: [-0.2, -0.15, 0],
      upperArmL: [-0.95, 0, 0.5], foreArmL: [-1.6, 0, 0], handL: [0.2, 0, 0],
      upperArmR: [0.6, 0, -0.5], foreArmR: [-0.8, 0, 0],
    },
  },
  dive: {
    limb: 'foreArmR',
    wind: on({ spine: [0.2, 0, 0], upperArmR: [-2.2, 0, -0.3], foreArmR: [-1.8, 0, 0], thighL: [-0.9, 0, 0], shinL: [1.6, 0, 0], thighR: [-0.9, 0, 0], shinR: [1.6, 0, 0] }),
    hit: on({
      root: [0.55, 0, 0], spine: [0.6, 0, 0], chest: [0.2, 0, 0], neck: [-0.6, 0, 0], head: [-0.5, 0, 0],
      upperArmR: [-0.35, 0, -0.25], foreArmR: [-2.35, 0, 0], upperArmL: [-0.5, 0, 0.6], foreArmL: [-1.6, 0, 0],
      thighL: [0.3, 0, 0.1], shinL: [1.25, 0, 0], thighR: [0.2, 0, -0.1], shinR: [1.3, 0, 0],
      jaw: [0.15, 0, 0],
    }),
  },
  swing: {
    limb: 'handR',
    wind: on({
      hips: [0, -0.5, 0], spine: [-0.1, -0.6, 0], head: [0, 0.4, 0],
      upperArmR: [0.5, 0, -1.1], foreArmR: [-1.5, 0, 0], upperArmL: [-0.9, 0, 0.5], foreArmL: [-1.0, 0, 0],
      browL: [0, 0, 0.4], browR: [0, 0, -0.4], jaw: [0.2, 0, 0],
    }),
    hit: { ...POSES.punch },
  },
};

/** Holding somebody by the collar, at arm's length. */
const HOLDING = on({
  spine: [0.18, 0, 0], chest: [0.05, 0, 0], neck: [0, 0, 0], head: [0.05, 0, 0],
  upperArmL: [-1.3, 0, 0.16], foreArmL: [-0.55, 0, 0], handL: [0, 0, 0],
  upperArmR: [-1.3, 0, -0.16], foreArmR: [-0.55, 0, 0], handR: [0, 0, 0],
  thighL: [-0.35, 0, 0.08], shinL: [0.4, 0, 0], footL: [0, 0, 0],
  thighR: [0.25, 0, -0.08], shinR: [0.35, 0, 0], footR: [-0.45, 0, 0],
});
const pull = { upperArmL: [-0.95, 0, 0.14], foreArmL: [-0.95, 0, 0], upperArmR: [-0.95, 0, -0.14], foreArmR: [-0.95, 0, 0] };

export const GRIP_POSES = {
  knee: {
    limb: 'shinR',
    wind: { ...HOLDING, spine: [0.08, 0, 0], thighR: [0.4, 0, -0.08], shinR: [0.5, 0, 0], footR: [-0.5, 0, 0] },
    hit: {
      ...HOLDING, ...pull, spine: [0.38, 0, 0], hips: [0.1, 0, 0],
      thighR: [-1.7, 0, -0.04], shinR: [1.75, 0, 0], footR: [0.35, 0, 0], jaw: [0.14, 0, 0],
    },
  },
  throw: {
    wind: {
      ...HOLDING, spine: [-0.28, 0, 0], chest: [-0.1, 0, 0],
      upperArmL: [-2.25, 0, 0.22], foreArmL: [-0.6, 0, 0], upperArmR: [-2.25, 0, -0.22], foreArmR: [-0.6, 0, 0],
      thighL: [-0.2, 0, 0.1], shinL: [0.5, 0, 0], thighR: [0.1, 0, -0.1], shinR: [0.6, 0, 0],
    },
    hit: {
      ...HOLDING, spine: [0.6, 0, 0], chest: [0.2, 0, 0], head: [-0.2, 0, 0],
      upperArmL: [-1.15, 0, 0.18], foreArmL: [-0.15, 0, 0], upperArmR: [-1.15, 0, -0.18], foreArmR: [-0.15, 0, 0],
      thighL: [-0.85, 0, 0.1], shinL: [0.8, 0, 0], thighR: [0.6, 0, -0.1], shinR: [0.2, 0, 0], footR: [-0.6, 0, 0],
      jaw: [0.18, 0, 0],
    },
  },
  backThrow: {
    wind: {
      ...HOLDING, spine: [0.35, 0, 0], thighL: [-0.65, 0, 0.12], shinL: [1.1, 0, 0], thighR: [-0.35, 0, -0.12], shinR: [1.0, 0, 0],
    },
    hit: {
      ...HOLDING, spine: [-0.75, 0, 0], chest: [-0.4, 0, 0], neck: [-0.3, 0, 0], head: [-0.4, 0, 0],
      upperArmL: [-2.85, 0, 0.3], foreArmL: [-0.4, 0, 0], upperArmR: [-2.85, 0, -0.3], foreArmR: [-0.4, 0, 0],
      thighL: [-0.25, 0, 0.1], shinL: [0.35, 0, 0], thighR: [0.05, 0, -0.1], shinR: [0.3, 0, 0], jaw: [0.2, 0, 0],
    },
  },
  vault: {
    wind: { ...HOLDING, ...pull, spine: [0.3, 0, 0], thighL: [-0.75, 0, 0.1], shinL: [1.35, 0, 0], footL: [-0.5, 0, 0], thighR: [-0.6, 0, -0.1], shinR: [1.3, 0, 0], footR: [-0.6, 0, 0] },
    // Up and over: hands pressing down on his shoulders, knees tucked to the chest.
    hit: {
      ...HOLDING, spine: [0.3, 0, 0], chest: [0.15, 0, 0], neck: [-0.2, 0, 0], head: [-0.25, 0, 0],
      upperArmL: [-0.15, 0, 0.35], foreArmL: [-0.1, 0, 0], handL: [-0.6, 0, 0],
      upperArmR: [-0.15, 0, -0.35], foreArmR: [-0.1, 0, 0], handR: [-0.6, 0, 0],
      thighL: [-1.75, 0, 0.2], shinL: [2.2, 0, 0], footL: [0.3, 0, 0], thighR: [-1.65, 0, -0.2], shinR: [2.2, 0, 0], footR: [0.3, 0, 0],
    },
  },
};

const BODY = {
  holding: HOLDING,
  grabbed: on({
    spine: [0.22, 0, 0], chest: [0.1, 0, 0], neck: [0.1, 0, 0], head: [0.25, 0.2, 0],
    upperArmL: [-0.4, 0, 0.25], foreArmL: [-0.6, 0, 0], upperArmR: [-0.3, 0, -0.25], foreArmR: [-0.7, 0, 0],
    thighL: [-0.3, 0, 0.08], shinL: [0.55, 0, 0], footL: [-0.15, 0, 0], thighR: [0.1, 0, -0.08], shinR: [0.5, 0, 0], footR: [-0.5, 0, 0],
    browL: [0, 0, -0.28], browR: [0, 0, 0.28], jaw: [0.2, 0, 0],
  }),
  // Compact in the air: knees up, guard kept.
  jumpUp: on({
    spine: [0.12, 0, 0],
    thighL: [-1.15, 0, 0.08], shinL: [1.75, 0, 0], footL: [0.2, 0, 0], thighR: [-0.55, 0, -0.08], shinR: [1.45, 0, 0], footR: [0.15, 0, 0],
  }),
  jumpDown: on({
    spine: [0.06, 0, 0],
    thighL: [-0.55, 0, 0.1], shinL: [0.7, 0, 0], footL: [0, 0, 0], thighR: [-0.2, 0, -0.1], shinR: [0.45, 0, 0], footR: [-0.1, 0, 0],
    upperArmL: [-0.65, 0, 0.45], foreArmL: [-1.7, 0, 0], upperArmR: [-0.4, 0, -0.5], foreArmR: [-1.8, 0, 0],
  }),
  land: on({
    spine: [0.3, 0, 0], thighL: [-0.75, 0, 0.12], shinL: [1.25, 0, 0], footL: [-0.5, 0, 0],
    thighR: [-0.35, 0, -0.12], shinR: [1.05, 0, 0], footR: [-0.7, 0, 0],
  }),
  tumble: {
    spine: [-0.45, 0, 0.1], chest: [-0.2, 0, 0], neck: [-0.35, 0, 0], head: [-0.3, 0.3, 0],
    upperArmL: [-2.3, 0, 0.7], foreArmL: [-0.6, 0, 0], upperArmR: [-2.0, 0, -0.9], foreArmR: [-0.8, 0, 0],
    thighL: [-0.5, 0, 0.15], shinL: [0.9, 0, 0], thighR: [-0.1, 0, -0.1], shinR: [0.5, 0, 0],
    browL: [0, 0, -0.3], browR: [0, 0, 0.3], jaw: [0.25, 0, 0],
  },
  down: {
    root: [-1.5, 0, 0], offset: [0, 0.17, 0],
    spine: [-0.05, 0, 0], neck: [0.2, 0.4, 0], head: [0.15, 0.3, 0],
    upperArmL: [-0.3, 0, 1.25], foreArmL: [-0.4, 0, 0], upperArmR: [-0.2, 0, -1.4], foreArmR: [-0.5, 0, 0],
    thighL: [-0.35, 0, 0.18], shinL: [0.6, 0, 0], thighR: [-0.05, 0, -0.12], shinR: [0.2, 0, 0],
    browL: [0, 0, -0.25], browR: [0, 0, 0.25], jaw: [0.2, 0, 0],
  },
  kneel: {
    root: [0, 0, 0], spine: [0.35, 0, 0], head: [-0.2, 0, 0],
    thighL: [-1.4, 0, 0.1], shinL: [1.45, 0, 0], thighR: [0.1, 0, -0.1], shinR: [2.2, 0, 0], footR: [-0.4, 0, 0],
    upperArmL: [-0.6, 0, 0.3], foreArmL: [-0.7, 0, 0], upperArmR: [-0.2, 0, -0.4], foreArmR: [-0.5, 0, 0],
  },
};

// --- blending ---------------------------------------------------------------------------

const easeOut = (t) => 1 - (1 - t) * (1 - t);
const easeIn = (t) => t * t * t;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));

/** A pose between a and b. Bones missing from one side count as zero. */
export function blend(a, b, t) {
  const out = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    const va = a[k];
    const vb = b[k];
    if (typeof va === 'number' || typeof vb === 'number') {
      out[k] = (va || 0) + ((vb || 0) - (va || 0)) * t;
      continue;
    }
    const x = va || [0, 0, 0];
    const y = vb || [0, 0, 0];
    out[k] = [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t];
  }
  return out;
}

/** The limb that leaves a smear on this move, or null. */
export function strikingLimb(name) {
  return (MOVE_POSES[name] || GRIP_POSES[name])?.limb || null;
}

/** Which feet a fighter stands on right now: a kick stands on one. */
export function plantFor(f) {
  if (f.act !== 'move') return ['L', 'R'];
  return MOVE_POSES[f.move]?.plant || ['L', 'R'];
}

/** An attack at frame `mt`, from its keyframes and the move's own timing. */
export function attackPose(name, mt, sub = 0) {
  const mv = MOVES[name];
  const kp = MOVE_POSES[name] || GRIP_POSES[name];
  if (!mv || !kp) return G;
  const pose = keyPose(mv, kp, name, mt + sub);
  if (!kp.spin) return pose;
  // Round he goes, fastest as he comes up out of the crouch and slowing into
  // the landing, a whole number of turns so he ends facing the way he started;
  // up off the ground in an arc over the hit.
  const out = { ...pose };
  const f = mt + sub;
  const turn = Math.max(0, Math.min(1, (f - mv.startup * 0.5) / (mv.active + 8)));
  out.root = [0, kp.spin * Math.PI * 2 * easeOut(turn), 0];
  const up = Math.max(0, Math.min(1, (f - mv.startup * 0.5) / (mv.active + 4)));
  out.hop = kp.hop * 4 * up * (1 - up);
  return out;
}

function keyPose(mv, kp, name, f) {
  const base = GRIP_POSES[name] ? HOLDING : G;
  // A throw gets a grip on him quickly and spends its wind-up heaving him up.
  const heave = name === 'throw' || name === 'backThrow';
  const windAt = Math.max(1, mv.startup * (heave ? 0.2 : 0.45));
  if (f <= windAt) return blend(base, kp.wind, easeOut(f / windAt));
  const toHit = (f - windAt) / Math.max(1, mv.startup - windAt);
  if (f <= mv.startup) return blend(kp.wind, kp.hit, heave ? easeInOut(toHit) : easeIn(toHit));
  if (f <= mv.startup + mv.active) return kp.hit;
  // An air kick is pulled back in once it is spent, and the fall takes over.
  if (mv.air) return blend(kp.hit, BODY.jumpDown, easeInOut(Math.min(1, (f - mv.startup - mv.active) / 8)));
  return blend(kp.hit, base, easeInOut(Math.min(1, (f - mv.startup - mv.active) / Math.max(1, mv.recovery))));
}

/**
 * The pose for a fighter right now. `v` is its view (for the walk cycle and
 * timers the render keeps), `time` the clock for breathing.
 */
export function poseFor(f, v, time) {
  const breathe = Math.sin(time * 2.3 + f.id * 1.7);
  switch (f.act) {
    case 'move':
    case 'airmove':
      // Between ticks for a spin (frozen in a hit-stop): a turn of 72 degrees a
      // tick stutters on a fast screen otherwise.
      return attackPose(f.move, f.mt, MOVE_POSES[f.move]?.spin && !f.hitstop ? (v.alpha ?? 1) - 1 : 0);
    case 'grab': {
      if (f.move !== 'vault') return f.move ? attackPose(f.move, f.mt) : BODY.holding;
      // Crouch, up and over tucked, and land facing him.
      const kp = GRIP_POSES.vault;
      const p = f.mt / MOVES.vault.startup;
      if (p < 0.2) return blend(HOLDING, kp.wind, easeOut(p / 0.2));
      if (p < 0.4) return blend(kp.wind, kp.hit, easeInOut((p - 0.2) / 0.2));
      if (p < 0.8) return kp.hit;
      return blend(kp.hit, kp.wind, easeInOut((p - 0.8) / 0.2));
    }
    case 'grabbed': {
      // Hunched in the grip; a knee doubles him over; heaved up for a throw,
      // he goes over backwards.
      const p = blend(BODY.grabbed, POSES.hitGut, Math.min(1, v.flash * 1.4));
      const up = Math.min(1, f.y / (0.9 * M));
      if (up <= 0) return p;
      const q = blend(p, BODY.tumble, easeOut(up));
      q.root = [-1.3 * up, 0, 0];
      q.offset = [0, 0.6 * up, 0];
      return q;
    }
    case 'jump': {
      const up = Math.max(0, Math.min(1, (f.vy + 300) / 900));
      return blend(BODY.jumpDown, BODY.jumpUp, up);
    }
    case 'land':
      return BODY.land;
    case 'hurt': {
      const hurt = v.hurtHigh ? POSES.hitHigh : POSES.hitGut;
      // Snapped into on the hit, eased back out as the stagger ends.
      const back = Math.max(0, Math.min(1, 1 - f.stun / 14));
      return blend(hurt, G, easeInOut(back));
    }
    case 'air': {
      // Tumbling backwards, more the longer the flight.
      const p = blend(BODY.tumble, BODY.down, Math.min(1, f.t / 40) * 0.6);
      p.root = [-Math.min(1.4, f.t * 0.06), 0, 0];
      p.offset = [0, 0.55 * Math.min(1, f.t / 12), 0];
      return p;
    }
    case 'down':
      return BODY.down;
    case 'getup': {
      const p = Math.min(1, f.t / 22);
      if (p < 0.5) return blend(BODY.down, BODY.kneel, easeInOut(p * 2));
      return blend(BODY.kneel, G, easeInOut((p - 0.5) * 2));
    }
    default: {
      // Standing, walking, running: a cycle on the distance covered.
      const speed = v.speed;
      if (speed < 0.25) {
        const k = 0.02 * breathe;
        return on({ spine: [G.spine[0] + k, G.spine[1], 0], head: [G.head[0] - k, Math.sin(time * 0.7 + f.id) * 0.06, 0] });
      }
      const running = speed > 3.2;
      const a = running ? 0.75 : 0.4;
      const ph = v.phase;
      const s = Math.sin(ph);
      const c = Math.cos(ph);
      const dir = v.backwards ? -1 : 1;
      const pose = on({
        thighL: [-0.15 - a * s * dir, 0, 0.05], shinL: [0.2 + (running ? 1.1 : 0.55) * Math.max(0, c * dir), 0, 0], footL: [0.1 * s, 0, 0],
        thighR: [-0.15 + a * s * dir, 0, -0.05], shinR: [0.2 + (running ? 1.1 : 0.55) * Math.max(0, -c * dir), 0, 0], footR: [-0.1 * s, 0, 0],
        hips: [0, 0.12 * s, 0],
      });
      if (running) {
        pose.spine = [0.32, -0.1 * s, 0];
        pose.upperArmL = [0.7 * s, 0, 0.25];
        pose.foreArmL = [-1.6, 0, 0];
        pose.upperArmR = [-0.7 * s, 0, -0.25];
        pose.foreArmR = [-1.6, 0, 0];
        pose.head = [-0.2, 0, 0];
      }
      return pose;
    }
  }
}
