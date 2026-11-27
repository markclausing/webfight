/**
 * The sandbox: Dex and some training dummies on the wet kade, and the tools
 * to feel and look at every move. This is where fighting gets fun - see
 * GAMEPLAY.md §9.
 *
 *   sandbox.html?debug=boxes   start with the hitboxes showing
 *   &quality=low|medium|high|ultra
 *   &demo=1|up|front|back2|grab|back|kick|jkick|vault|special play a scripted fight (for screenshots)
 *   &dummies=n          how many dummies (the special's ring has four)
 *
 * Keys (besides the fight):
 *   1  another dummy        2  dummies: stand / walk / fight      3  start again
 *   B  hitboxes             P  pause            N  one frame (paused)
 *   8 9 0  quarter, half, full speed            M  sound          H  this help
 */

import { Game } from './main.js';
import { guessQuality } from './render/renderer.js';
import { addFighter } from './game/state.js';
import { command } from './game/sim.js';
import { BTN } from './constants.js';
import { m } from './game/units.js';

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);

const game = new Game($('view'), {
  quality: params.get('quality') || guessQuality(),
  seed: 7,
  players: [{ seat: 0, kind: 'dex' }],
  debugLayer: $('dbg'),
});

function dummies(n = Number(params.get('dummies') ?? 3)) {
  const dex = game.state.fighters[0];
  if (params.get('demo') === 'special') {
    // Four round him: in front, behind, and either side in depth.
    const ring = [[0.8, 0], [-0.8, 0], [0.45, 0.6], [-0.45, -0.6]];
    for (const [dx, dz] of ring.slice(0, Number(params.get('dummies') ?? 4))) {
      addFighter(game.state, 'dummy', { x: dex.x + m(dx), z: dex.z + m(dz), face: dx > 0 ? -1 : 1, mode: params.get('mode') || 'stand' });
    }
    return;
  }
  const near = params.has('demo') ? 0.7 : 1.6;
  const behind = params.get('demo') === 'back2';
  for (let i = 0; i < n; i++) {
    const x = behind && i === 0 ? dex.x - m(0.6) : dex.x + m(near + i * 1.6);
    addFighter(game.state, 'dummy', { x, z: i === 0 ? dex.z : m(-0.9 + i * 0.9), face: behind && i === 0 ? 1 : -1, mode: params.get('mode') || 'stand' });
  }
}
dummies();
game.debug.visible = params.get('debug') === 'boxes';

// --- the panel -----------------------------------------------------------------------
const MODES = { stand: 'stilstaan', walk: 'lopen', fight: 'vechten' };
function panel() {
  const d = game.state.fighters.find((f) => f.team !== 0);
  $('mode').textContent = MODES[d?.mode] || '—';
  $('speed').textContent = game.paused ? 'pauze' : `${game.speed}×`;
  $('boxes').textContent = game.debug.visible ? 'aan' : 'uit';
}
panel();

// Dex's life: the bar follows at once, the pale part behind it drains after.
let shown = 1;
let lostT = 0;
function life(dt) {
  const dex = game.state.fighters.find((f) => f.kind === 'dex');
  const p = dex ? dex.hp / 100 : 0;
  lostT -= dt;
  if (p > shown || lostT <= 0) shown = Math.max(p, shown - dt * 0.35);
  $('life').querySelector('.fill').style.width = `${p * 100}%`;
  $('life').querySelector('.lost').style.width = `${shown * 100}%`;
}

let comboT = 0;
game.onEvent = (ev) => {
  if (ev.type === 'cost' || (ev.type === 'hit' && game.state.fighters.find((f) => f.id === ev.v)?.kind === 'dex')) {
    lostT = 0.6;
    $('life').classList.remove('hurt');
    void $('life').offsetWidth;
    $('life').classList.add('hurt');
  }
  if (ev.type === 'hit' && game.state.fighters.find((f) => f.id === ev.a)?.team === 0 && ev.combo >= 2) {
    $('combo').textContent = `${ev.combo} HITS`;
    $('combo').classList.remove('pop');
    void $('combo').offsetWidth;
    $('combo').classList.add('pop');
    comboT = 1.4;
  }
};

let fpsAcc = 0;
let fpsN = 0;
let frames = 0;
game.onFrame = (dt) => {
  life(dt);
  comboT -= dt;
  $('combo').hidden = comboT <= 0;
  fpsAcc += dt;
  fpsN++;
  if (fpsAcc > 0.5) {
    $('fps').textContent = `${Math.round(fpsN / fpsAcc)} fps`;
    fpsAcc = 0;
    fpsN = 0;
  }
  if (++frames === 3) window.__ready = true;
};

addEventListener('pointerdown', () => game.sound.unlock());
addEventListener('keydown', (e) => {
  game.sound.unlock();
  if (e.repeat) return;
  const k = e.code;
  if (k === 'Digit1') {
    if (game.state.fighters.length < 7) {
      const dex = game.state.fighters[0];
      const mode = game.state.fighters.find((f) => f.team !== 0)?.mode || 'stand';
      addFighter(game.state, 'dummy', { x: dex.x + dex.face * m(1.4), z: dex.z, face: -dex.face, mode });
    }
  } else if (k === 'Digit2') {
    command(game.state, 'cycle');
  } else if (k === 'Digit3') {
    game.reset();
    dummies();
  } else if (k === 'KeyB') {
    game.debug.visible = !game.debug.visible;
  } else if (k === 'KeyP' || k === 'Escape') {
    game.paused = !game.paused;
  } else if (k === 'KeyN') {
    if (game.paused) game.stepOnce = true;
  } else if (k === 'Digit8') {
    game.speed = 0.25;
  } else if (k === 'Digit9') {
    game.speed = 0.5;
  } else if (k === 'Digit0') {
    game.speed = 1;
  } else if (k === 'KeyM') {
    game.sound.setMuted(!game.sound.muted);
  } else if (k === 'KeyH') {
    $('help').hidden = !$('help').hidden;
  } else {
    return;
  }
  panel();
});

// A scripted fight, for screenshots and for looking at a move frame by frame.
if (params.has('demo')) {
  const R = BTN.RIGHT;
  const scripts = {
    // jab, cross, elbow, roundhouse.
    1: [[20, BTN.FIRE], [28, BTN.FIRE], [36, BTN.FIRE], [50, BTN.FIRE]],
    // jab, cross, forward on the third: the uppercut.
    up: [[20, BTN.FIRE], [28, BTN.FIRE], [35, R, 2], [37, BTN.FIRE | R]],
    // jab, cross, elbow, forward on the fourth: the front kick into his mate.
    front: [[20, BTN.FIRE], [28, BTN.FIRE], [36, BTN.FIRE], [48, R, 2], [50, BTN.FIRE | R]],
    // back and attack, and attack again: elbow and back kick at one behind.
    back2: [[20, BTN.FIRE | BTN.LEFT], [32, BTN.FIRE]],
    // walk into him, knee, knee, and the third throws him into the next one.
    grab: [[1, R, 20], [26, BTN.FIRE], [46, BTN.FIRE], [66, BTN.FIRE]],
    // jump at him and kick.
    kick: [[10, BTN.SWITCH | R], [11, R, 6], [20, BTN.FIRE | R], [21, R, 8]],
    // straight up, and kick.
    jkick: [[10, BTN.SWITCH], [22, BTN.FIRE]],
    // hold him and throw him over your shoulder.
    back: [[1, R, 20], [26, BTN.FIRE | BTN.LEFT]],
    // hold him and vault over.
    vault: [[1, R, 20], [26, BTN.SWITCH]],
    // surrounded, and the special.
    special: [[30, BTN.FIRE | BTN.SWITCH]],
  };
  const script = new Map();
  for (const [t, mask, n = 1] of scripts[params.get('demo')] || scripts[1]) for (let i = 0; i < n; i++) script.set(t + i, mask);
  game.masks = () => [script.get(game.state.tick + 1) || 0];
}

// Jump straight to a tick and hold it there: for looking at one frame of a move.
if (params.has('at')) {
  const n = Number(params.get('at'));
  for (let i = 0; i < n; i++) {
    game.tick();
    if (n - i <= 12) game.poseOnly();
  }
  game.paused = true;
  panel();
}

game.start();
window.game = game;
