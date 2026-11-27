/**
 * Poses, by hand. Each is a set of joint angles in radians, read in the
 * figure's own frame: it faces +z, its left is +x.
 *
 *   arms and legs swing forwards with a negative x, outwards with z (+ on the
 *   left, - on the right); a knee bends with +x, an elbow with -x; the spine
 *   leans forward with +x and turns towards its left with +y.
 *
 * In the game these will be keyframes of moves, played back against the
 * simulation's frame counter; here they are single frames, for the look.
 */

const angry = { browL: [0, 0, 0.32], browR: [0, 0, -0.32] };
const shout = { jaw: [0.16, 0, 0] };
const scared = { browL: [0, 0, -0.28], browR: [0, 0, 0.28], jaw: [0.22, 0, 0] };

export const POSES = {
  stance: {
    hipsDrop: 0.05,
    hips: [0, -0.3, 0], spine: [0.1, 0.12, 0], chest: [0.06, 0.08, 0], neck: [-0.04, 0.1, 0], head: [0.04, 0, 0],
    upperArmL: [-0.75, 0, 0.3], foreArmL: [-2.0, 0, 0], handL: [0.2, 0, 0],
    upperArmR: [-0.45, 0, -0.35], foreArmR: [-2.15, 0, 0], handR: [0.2, 0, 0],
    thighL: [-0.38, 0, 0.06], shinL: [0.38, 0, 0], footL: [0, 0, 0],
    thighR: [0.28, 0, -0.06], shinR: [0.32, 0, 0], footR: [-0.5, 0, 0],
    ...angry,
  },

  punch: {
    hipsDrop: 0.09,
    hips: [0, 0.4, 0], spine: [0.14, 0.3, 0], chest: [0.06, 0.2, 0], neck: [-0.1, -0.35, 0], head: [-0.05, -0.2, 0],
    upperArmR: [-1.58, 0, 0.12], foreArmR: [-0.06, 0, 0], handR: [0, 0, 0],
    upperArmL: [-0.55, 0, 0.45], foreArmL: [-2.1, 0, 0], handL: [0.2, 0, 0],
    thighL: [-0.7, 0, 0.05], shinL: [0.62, 0, 0], footL: [0.05, 0, 0],
    thighR: [0.5, 0, -0.04], shinR: [0.12, 0, 0], footR: [-0.55, 0, 0],
    ...angry, ...shout,
  },

  hitHigh: {
    hipsDrop: 0.02,
    hips: [-0.05, -0.15, 0.05], spine: [-0.3, 0, 0.05], chest: [-0.2, 0, 0], neck: [-0.35, 0.2, 0], head: [-0.4, 0.35, 0.1],
    upperArmL: [0.4, 0, 0.95], foreArmL: [-0.5, 0, 0], handL: [0, 0, 0],
    upperArmR: [-0.2, 0, -1.15], foreArmR: [-0.7, 0, 0], handR: [0, 0, 0],
    thighL: [0.22, 0, 0.05], shinL: [0.25, 0, 0], footL: [-0.4, 0, 0],
    thighR: [-0.45, 0, -0.06], shinR: [0.55, 0, 0], footR: [0.2, 0, 0],
    ...scared,
  },

  flyingKick: {
    lift: 0.9,
    hips: [-0.25, -0.5, 0.1], spine: [-0.3, -0.2, 0], chest: [-0.12, 0, 0], neck: [0.2, 0.3, 0], head: [0.25, 0.25, 0],
    thighR: [-1.5, 0, 0.05], shinR: [0.06, 0, 0], footR: [0.55, 0, 0],
    thighL: [-1.05, 0, 0.1], shinL: [2.15, 0, 0], footL: [0.35, 0, 0],
    upperArmL: [0.4, 0, 1.15], foreArmL: [-0.9, 0, 0], handL: [0, 0, 0],
    upperArmR: [0.7, 0, -0.85], foreArmR: [-0.6, 0, 0], handR: [0, 0, 0],
    ...angry, ...shout,
  },

  hitGut: {
    hipsDrop: 0.12,
    hips: [0.1, 0.2, 0], spine: [0.5, 0, 0], chest: [0.32, 0, 0], neck: [0.1, 0, 0], head: [0.15, 0.2, 0.1],
    upperArmL: [-0.55, 0, 0.15], foreArmL: [-1.5, 0, 0], handL: [0, 0, 0],
    upperArmR: [-0.75, 0, -0.1], foreArmR: [-1.3, 0, 0], handR: [0, 0, 0],
    thighL: [-0.35, 0, 0.08], shinL: [0.7, 0, 0], footL: [-0.2, 0, 0],
    thighR: [0.15, 0, -0.08], shinR: [0.45, 0, 0], footR: [-0.4, 0, 0],
    ...scared,
  },

  lift: {
    hipsDrop: 0.08,
    hips: [0, 0, 0], spine: [-0.12, 0, 0], chest: [-0.08, 0, 0], neck: [0.12, 0, 0], head: [0.12, 0, 0],
    upperArmL: [-1.65, 0, 0.3], foreArmL: [-0.55, 0, 0], handL: [-0.2, 0, 0],
    upperArmR: [-1.65, 0, -0.3], foreArmR: [-0.55, 0, 0], handR: [-0.2, 0, 0],
    thighL: [-0.3, 0, 0.2], shinL: [0.35, 0, 0], footL: [0, 0, -0.15],
    thighR: [0.22, 0, -0.2], shinR: [0.35, 0, 0], footR: [-0.5, 0, 0.15],
    ...angry, ...shout,
  },

  dangled: {
    lift: 0.42,
    hips: [0, 0, 0], spine: [-0.08, 0, 0], chest: [-0.05, 0, 0], neck: [-0.25, 0, 0], head: [-0.25, 0.2, 0],
    upperArmL: [-1.35, 0, 0.15], foreArmL: [-1.0, 0, 0], handL: [0, 0, 0],
    upperArmR: [-1.25, 0, -0.15], foreArmR: [-1.1, 0, 0], handR: [0, 0, 0],
    thighL: [-0.35, 0, 0.1], shinL: [0.6, 0, 0], footL: [0.5, 0, 0],
    thighR: [0.1, 0, -0.1], shinR: [0.4, 0, 0], footR: [0.6, 0, 0],
    ...scared,
  },

  shoulderThrow: {
    hipsDrop: 0.17,
    hips: [0.25, -0.2, 0], spine: [0.62, 0, 0], chest: [0.3, 0, 0], neck: [-0.45, 0, 0], head: [-0.4, 0, 0],
    upperArmL: [-0.65, 0, 0.25], foreArmL: [-1.55, 0, 0], handL: [0, 0, 0],
    upperArmR: [-2.55, 0, -0.25], foreArmR: [-1.05, 0, 0], handR: [0, 0, 0],
    thighL: [-0.95, 0, 0.12], shinL: [1.25, 0, 0], footL: [-0.25, 0, 0],
    thighR: [-0.6, 0, -0.12], shinR: [1.15, 0, 0], footR: [-0.5, 0, 0],
    ...angry, jaw: [0.1, 0, 0],
  },

  thrown: {
    root: [-2.45, 0, 0.25],
    offset: [0, 1.95, -0.35],
    hips: [0, 0, 0], spine: [-0.25, 0, 0], chest: [-0.1, 0, 0], neck: [-0.3, 0, 0], head: [-0.3, 0, 0],
    upperArmL: [0.6, 0, 1.4], foreArmL: [-0.8, 0, 0], handL: [0, 0, 0],
    upperArmR: [-2.4, 0, -0.5], foreArmR: [-0.3, 0, 0], handR: [0, 0, 0],
    thighL: [-0.9, 0, 0.25], shinL: [1.2, 0, 0], footL: [0.3, 0, 0],
    thighR: [-0.3, 0, -0.2], shinR: [0.4, 0, 0], footR: [0.4, 0, 0],
    ...scared,
  },
};

/**
 * Which feet each pose stands on. Missing means both; `air` means none - the
 * figure is jumping, flying or being carried, and stays where the pose put it.
 */
export const FOOTING = {
  flyingKick: 'air', thrown: 'air', dangled: 'air', hitHigh: ['L'],
};

/** Apply a pose, including the root's own turn if it has one, and stand it on the ground. */
export function applyPose(fig, name, pose = POSES[name]) {
  fig.pose(pose);
  if (pose.root) fig.bones.root.rotation.set(pose.root[0], pose.root[1], pose.root[2]);
  fig.bones.root.updateMatrixWorld(true);
  const footing = FOOTING[name];
  if (footing !== 'air') fig.ground(footing || ['L', 'R']);
}
