/**
 * The simulation counts in whole numbers: positions in tenths of a millimetre,
 * velocities in tenths of a millimetre per tick, time in ticks (60 a second).
 *
 * Whole numbers because the same fight has to come out the same on every
 * machine - four in lockstep, or one replaying a recording - and integer
 * arithmetic is the same everywhere without anybody having to think about it.
 * The tables are written in metres and seconds, because that is how people
 * think, and turned into units once, when the module loads.
 */

/** Units per metre. */
export const M = 10000;

/** Metres -> units. For building tables, not for the step. */
export const m = (metres) => Math.round(metres * M);

/** Metres per second -> units per tick. */
export const mps = (metresPerSecond) => Math.round((metresPerSecond * M) / 60);

/** Integer division, rounding towards zero, the same in every engine. */
export function idiv(a, b) {
  return Math.trunc(a / b);
}

/** Take `permille` thousandths off a velocity: friction, air drag. */
export function damp(v, permille) {
  return v - idiv(v * permille, 1000);
}

export function clampI(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function sign(v) {
  return v > 0 ? 1 : v < 0 ? -1 : 0;
}

/** Gravity, units per tick per tick: a 1.0 m jump that lasts 0.85 s. */
export const GRAVITY = 31;
