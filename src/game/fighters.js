/**
 * What a fighter is, before it does anything: how fast, how heavy, how big a
 * target, and which moves it knows. The heroes' feel lives here as much as in
 * the moves - see GAMEPLAY.md §3.
 */

import { m, mps } from './units.js';

export const KINDS = {
  dex: {
    name: 'DEX',
    team: 0,
    hp: 100,
    walk: mps(2.2),
    run: mps(4.5),
    depth: mps(1.6),
    jump: 790,
    width: m(0.27),
    height: m(1.85),
    // How far past touching he still takes hold: Bram's arms will be longer.
    grab: m(0.14),
    // Attack and jump together (GAMEPLAY.md §2): the whirling uppercut.
    special: 'whirl',
    moves: 'dex',
  },
  // A training dummy: a patser who stands still, walks, or swings on command.
  dummy: {
    name: 'HENK',
    team: 1,
    hp: 35,
    walk: mps(1.4),
    run: mps(1.4),
    depth: mps(1.1),
    jump: 700,
    width: m(0.28),
    height: m(1.8),
    moves: 'dummy',
  },
};
