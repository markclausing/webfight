/**
 * The brawler's buttons, on top of the shared input.
 *
 * The shared `input.js` is the same file in every game of the family, and was
 * written for football: one action button on the gamepad. A fight needs two and
 * a special, so this extends it rather than changing it - changing it would
 * change it in five other games.
 *
 *   keyboard, player 1   W A S D, J attack, K jump, L special
 *   keyboard, player 2   arrows, . attack, / jump, right Shift special
 *   gamepad              X or Y attack, A jump, B or a trigger special,
 *                        stick or d-pad to move
 *
 * The special is not a bit of its own: it presses attack and jump together,
 * which is what the simulation reads as a special anyway.
 */

import { BTN, ATTACK, JUMP } from './constants.js';
import { InputDevices, ACTIONS } from './input.js';

export const BINDINGS_KEY = 'webfight.bindings.v1';

export const DEFAULT_BINDINGS = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', fire: 'KeyJ', switch: 'KeyK' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', fire: 'Period', switch: 'Slash' },
];
export const SPECIAL_KEYS = ['KeyL', 'ShiftRight'];

export const ACTION_LABELS = {
  up: 'Up', down: 'Down', left: 'Left', right: 'Right', fire: 'Attack', switch: 'Jump',
};

export function defaultBindings() {
  return DEFAULT_BINDINGS.map((b) => ({ ...b }));
}

/** Saved bindings over the defaults, one key at a time, ignoring anything odd. */
export function loadBindings(store = globalThis.localStorage) {
  const out = defaultBindings();
  try {
    const saved = JSON.parse(store?.getItem(BINDINGS_KEY) || 'null');
    if (!Array.isArray(saved)) return out;
    for (let slot = 0; slot < out.length; slot++) {
      for (const action of ACTIONS) {
        const code = saved[slot]?.[action];
        if (typeof code === 'string' && code) out[slot][action] = code;
      }
    }
  } catch { /* unreadable or private mode: the defaults */ }
  return out;
}

export class FightInput extends InputDevices {
  constructor(bindings = loadBindings()) {
    super(bindings);
    for (const k of SPECIAL_KEYS) this.swallow.add(k);
  }

  setBindings(bindings) {
    super.setBindings(bindings);
    for (const k of SPECIAL_KEYS) this.swallow?.add(k);
  }

  mask(slot) {
    let m = super.mask(slot);
    if (this.enabled && this.down.has(SPECIAL_KEYS[slot])) m |= ATTACK | JUMP;
    return m;
  }

  /** Standard gamepad mapping: A jump, X / Y attack, B or a trigger the special. */
  gamepadMask(slot) {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return 0;
    const pad = navigator.getGamepads()?.[slot];
    if (!pad) return 0;
    let m = 0;
    const dz = 0.35;
    const ax = pad.axes[0] || 0;
    const ay = pad.axes[1] || 0;
    if (ay < -dz) m |= BTN.UP;
    if (ay > dz) m |= BTN.DOWN;
    if (ax < -dz) m |= BTN.LEFT;
    if (ax > dz) m |= BTN.RIGHT;
    const b = pad.buttons;
    const on = (i) => b[i] && b[i].pressed;
    if (on(12)) m |= BTN.UP;
    if (on(13)) m |= BTN.DOWN;
    if (on(14)) m |= BTN.LEFT;
    if (on(15)) m |= BTN.RIGHT;
    if (on(0)) m |= JUMP;
    if (on(2) || on(3)) m |= ATTACK;
    if (on(1) || on(6) || on(7)) m |= ATTACK | JUMP;
    return m;
  }
}
