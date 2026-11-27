/**
 * The ground under somebody's feet.
 *
 * A stage is a strip of street plus a list of blocks - crates, steps, a quay
 * stair, the deck of a boat - each with a top. The ground at a point is the
 * highest top under it that is not too far above where you are (you step up
 * 30 cm; anything higher has to be jumped onto). Flat for now; #77 adds
 * slopes, awnings and moving floors to the same question.
 */

import { m } from './units.js';

export const STEP = m(0.3);

/** Height of the ground at (x, z) for somebody whose feet are at y. */
export function groundAt(stage, x, z, y) {
  let top = 0;
  for (const b of stage.blocks) {
    if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
    if (b.top <= y + STEP && b.top > top) top = b.top;
  }
  return top;
}
