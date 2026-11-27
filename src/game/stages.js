/**
 * Where a fight happens, as the simulation sees it: a strip of street between
 * the houses and the water, how wide the screen's worth of it is, how slippery
 * it is, and - later - the blocks you can climb on.
 *
 * The render builds what this looks like; nothing here knows about lamps.
 */

import { m } from './units.js';

export const STAGES = {
  /** The kade: our side of the canal, between the kerb and the camera. */
  kade: {
    name: 'De kade',
    x0: m(-60),
    x1: m(140),
    // The depth band: from just short of the kerb to the front of the picture.
    zFar: m(-2.3),
    zNear: m(2.6),
    // How much street is on screen at the depth of the fight.
    viewWidth: m(12.5),
    // Thousandths of speed lost per tick on the ground. Wet paving slides.
    friction: 70,
    // Where the quay edge is: anybody thrown past it goes in the canal (#35).
    quayZ: m(-4.2),
    blocks: [],
    spawn: { x: m(4), z: m(0.4) },
  },
};
