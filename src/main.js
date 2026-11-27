/**
 * The game shell: the simulation stepped at a fixed 60 ticks a second, the
 * picture drawn between the last two ticks at whatever rate the screen runs.
 *
 *   input -> masks -> step(state) -> events -> sparks, words, sounds
 *                         |
 *                     the views read the state; nothing here writes to it
 *
 * Pausing stops the simulation and nothing else: the rain keeps falling, the
 * boat keeps going. Slow motion and single steps fall out of the fixed step
 * for free, which is what the sandbox uses them for.
 */

import * as THREE from 'three';
import { Renderer, guessQuality } from './render/renderer.js';
import { buildKade } from './render/kade.js';
import { frameFight, FIGHT } from './render/camera.js';
import { FighterView } from './render/views.js';
import { strikingLimb } from './render/anim.js';
import { HitFx } from './render/hitfx.js';
import { DebugBoxes } from './render/debug.js';
import { Soundscape } from './render/life.js';
import { FightInput } from './controls.js';
import { createState } from './game/state.js';
import { step } from './game/sim.js';
import { MOVES } from './game/moves.js';
import { M } from './game/units.js';
import { DT } from './constants.js';

const MAX_STEPS = 5;

export class Game {
  constructor(canvas, { quality = guessQuality(), seed = 1, players, debugLayer, focusX = 6 } = {}) {
    this.renderer = new Renderer(canvas, quality);
    this.kade = buildKade(this.renderer, { focusX, life: true });
    this.renderer.onQuality = () => this.kade.onQuality();
    this.scene = this.renderer.scene;
    this.camera = this.renderer.camera;
    this.seed = seed;
    this.players = players;
    this.state = createState({ seed, players });
    this.input = new FightInput();
    this.input.attach();
    this.sound = new Soundscape();
    this.fx = new HitFx(this.scene);
    // The camera's lean in on a heavy blow: how far, for how long, towards where.
    this.zoom = 0;
    this.zoomHold = 0;
    this.zoomX = 0;
    this.debug = new DebugBoxes(this.scene, debugLayer);
    this.views = new Map();
    this.acc = 0;
    this.time = 0;
    this.paused = false;
    this.speed = 1;
    this.stepOnce = false;
    this.viewPrev = this.state.view.x / M;
    this.viewCur = this.viewPrev;
    this.onEvent = null;
    /** Where the masks come from; the sandbox merges both keyboard halves. */
    this.masks = () => [this.input.mask(0) | this.input.mask(1)];
    this.last = performance.now();
    this.frame = this.frame.bind(this);
    addEventListener('resize', () => this.renderer.resize());
  }

  start() {
    requestAnimationFrame(this.frame);
  }

  /** One fixed tick of the simulation, and what it left behind. */
  tick() {
    for (const v of this.views.values()) v.before();
    this.viewPrev = this.viewCur;
    step(this.state, this.masks());
    this.viewCur = this.state.view.x / M;
    for (const f of this.state.fighters) this.views.get(f.id)?.after(f);
    for (const ev of this.state.events) this.handle(ev);
  }

  handle(ev) {
    const s = this.state;
    const byId = (id) => s.fighters.find((f) => f.id === id);
    const pan = (id) => Math.max(-1, Math.min(1, ((byId(id)?.x ?? 0) / M - this.viewCur) / 8));
    if (ev.type === 'hit') {
      const a = byId(ev.a);
      const v = byId(ev.v);
      const dir = Math.sign(v.x - a.x) || a.face;
      this.fx.hit(ev, dir);
      this.views.get(ev.v)?.struck(ev);
      this.sound.hit(ev.power, pan(ev.v));
      if (ev.power >= 3) {
        this.zoom = 1;
        this.zoomHold = 0.12;
        this.zoomX = ev.x / M;
      } else if (ev.power === 2 && this.zoom < 0.35) {
        this.zoom = 0.35;
        this.zoomX = ev.x / M;
      }
    } else if (ev.type === 'swing' && MOVES[ev.move]?.special) {
      // The special: the camera leans in on him, and the whirl throws the
      // water off the stones round his feet.
      const f = byId(ev.id);
      this.sound.special(pan(ev.id));
      this.fx.splash(f.x / M, f.z / M, 1.6);
      this.zoom = Math.max(this.zoom, 0.6);
      this.zoomHold = Math.max(this.zoomHold, 0.15);
      this.zoomX = f.x / M;
    } else if (ev.type === 'swing') {
      this.sound.swing(MOVES[ev.move]?.power ?? 1, pan(ev.id), strikingLimb(ev.move)?.startsWith('foot'));
    } else if (ev.type === 'throw') {
      this.sound.swing(3, pan(ev.id));
    } else if (ev.type === 'grab') {
      this.sound.thud(false, pan(ev.id));
    } else if (ev.type === 'land') {
      this.sound.thud(false, pan(ev.id));
    } else if (ev.type === 'down' || ev.type === 'bounce') {
      this.sound.thud(true, pan(ev.id));
      // Flat on the wet stones: the water goes up round him.
      const f = byId(ev.id);
      if (f) this.fx.splash(f.x / M, f.z / M, ev.type === 'bounce' ? 1 : 0.6);
    }
    this.onEvent?.(ev);
  }

  /** Make sure every fighter has a view and no view outlives its fighter. */
  syncViews() {
    const ids = new Set();
    for (const f of this.state.fighters) {
      ids.add(f.id);
      if (!this.views.has(f.id)) {
        const v = new FighterView(this.kade, f);
        v.after(f);
        v.before();
        this.views.set(f.id, v);
      }
    }
    for (const [id, v] of this.views) {
      if (!ids.has(id)) {
        v.dispose(this.scene);
        this.views.delete(id);
      }
    }
  }

  /**
   * Pose every figure for one tick without drawing: for jumping straight to a
   * tick, so the last few frames before it still leave their smears.
   */
  poseOnly() {
    this.syncViews();
    this.time += DT;
    frameFight(this.camera, this.viewCur);
    for (const f of this.state.fighters) this.views.get(f.id)?.update(f, 1, this.time, DT, this.camera, DT);
  }

  /** Start the fight again from nothing, same seed. */
  reset(players = this.players) {
    this.state = createState({ seed: this.seed, players });
    this.viewPrev = this.viewCur = this.state.view.x / M;
    this.syncViews();
  }

  frame(now) {
    // rAF timestamps can run behind performance.now(): never a negative step.
    const dt = Math.max(0, Math.min(0.1, (now - this.last) / 1000));
    this.last = now;
    this.time += dt;
    this.syncViews();
    if (!this.paused) this.acc += dt * this.speed;
    if (this.paused && this.stepOnce) {
      this.acc = DT;
      this.stepOnce = false;
    }
    let n = 0;
    while (this.acc >= DT && n < MAX_STEPS) {
      this.tick();
      this.acc -= DT;
      n++;
    }
    if (n === MAX_STEPS) this.acc = 0;
    const alpha = this.paused ? 1 : this.acc / DT;
    // The fight's own clock stops when the fight is paused (the rain does not).
    const fightDt = this.paused ? 0 : dt * this.speed;
    for (const f of this.state.fighters) this.views.get(f.id)?.update(f, alpha, this.time, dt, this.camera, fightDt);
    this.fx.update(dt);

    const viewX = this.viewPrev + (this.viewCur - this.viewPrev) * alpha;
    // A heavy blow pulls the camera in towards it for a moment.
    const z = this.zoom;
    frameFight(this.camera, viewX + (this.zoomX - viewX) * 0.2 * z, { width: FIGHT.width * (1 - 0.09 * z) });
    this.zoom = Math.max(0, this.zoom - dt * (this.zoomHold > 0 ? 0 : 4));
    this.zoomHold = Math.max(0, this.zoomHold - dt);
    this.camera.position.add(this.fx.shake);
    this.camera.updateMatrixWorld();
    this.kade.unmirrored.length = 0;
    this.kade.unmirrored.push(...this.fx.unmirrored, ...this.debug.objects());
    this.kade.refreshMirrors();
    this.kade.update(this.time, viewX);
    const k = this.kade;
    this.sound.update({
      camX: this.camera.position.x, boatX: k.boat?.group.position.x, boatZ: k.boat?.z,
      mopedX: k.scooter?.x, mopedZ: k.scooter?.z, cafeX: k.cafeX,
    });
    this.debug.update(this.state, this.camera, this.views);
    this.renderer.render(dt);
    this.onFrame?.(dt);
    requestAnimationFrame(this.frame);
  }
}

export { THREE };
