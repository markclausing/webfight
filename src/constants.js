/**
 * Numbers that both halves of the game agree on.
 *
 * BTN is the input mask, one byte per player per tick - the same six bits as the
 * rest of the family, read here as a brawler reads them:
 *
 *   UP DOWN LEFT RIGHT   walk, run (twice), aim a throw, pick a move
 *   FIRE                 attack
 *   SWITCH               jump
 *   FIRE + SWITCH        the special
 *
 * That is what goes over the wire, so a special costs no extra bit: a player who
 * presses both, or the special key that presses both for them, looks the same.
 */
export const BTN = { UP: 1, DOWN: 2, LEFT: 4, RIGHT: 8, FIRE: 16, SWITCH: 32 };
export const ATTACK = BTN.FIRE;
export const JUMP = BTN.SWITCH;

/** Simulation ticks per second. Everything in the game is counted in these. */
export const TICKS = 60;
export const DT = 1 / TICKS;
