/**
 * What the simulation sees, drawn over what the render draws: every body's
 * hurtbox in green, every live hitbox in red, and above each fighter what it
 * is doing and on which frame. `?debug=boxes`, or B in the sandbox.
 *
 * The test for #14: on every move, the red box sits on the fist or the foot.
 */

import * as THREE from 'three';
import { MOVES, isActive } from '../game/moves.js';
import { KINDS } from '../game/fighters.js';
import { M } from '../game/units.js';

export class DebugBoxes {
  constructor(scene, layer) {
    this.scene = scene;
    this.layer = layer;
    this.items = new Map();
    this.visible = false;
  }

  item(f) {
    let it = this.items.get(f.id);
    if (!it) {
      const hurt = new THREE.Box3Helper(new THREE.Box3(), 0x40ff70);
      const hitb = new THREE.Box3Helper(new THREE.Box3(), 0xff3030);
      hurt.renderOrder = hitb.renderOrder = 60;
      hurt.material.depthTest = hitb.material.depthTest = false;
      this.scene.add(hurt, hitb);
      const label = document.createElement('div');
      label.className = 'dbg-label';
      this.layer.appendChild(label);
      it = { hurt, hitb, label };
      this.items.set(f.id, it);
    }
    return it;
  }

  /** Everything drawn, so the mirrors can leave it out. */
  objects() {
    const out = [];
    for (const it of this.items.values()) out.push(it.hurt, it.hitb);
    return out;
  }

  update(state, camera, views) {
    for (const f of state.fighters) {
      const it = this.item(f);
      const v = views.get(f.id);
      it.hurt.visible = it.hitb.visible = this.visible;
      it.label.hidden = !this.visible;
      if (!this.visible || !v) continue;
      const k = KINDS[f.kind];
      // Drawn where the simulation is, not where the picture is interpolated to.
      const x = f.x / M;
      const y = f.y / M;
      const z = f.z / M;
      const lying = f.act === 'down' || f.act === 'getup';
      it.hurt.box.min.set(x - k.width / M, y, z - 0.08);
      it.hurt.box.max.set(x + k.width / M, y + (lying ? 0.35 : k.height / M), z + 0.08);
      const mv = f.move ? MOVES[f.move] : null;
      if (mv && mv.box && isActive(mv, f.mt)) {
        const x0 = f.face > 0 ? x + mv.box.fx0 / M : x - mv.box.fx1 / M;
        const x1 = f.face > 0 ? x + mv.box.fx1 / M : x - mv.box.fx0 / M;
        it.hitb.box.min.set(x0, y + mv.box.y0 / M, z - mv.dz / M);
        it.hitb.box.max.set(x1, y + mv.box.y1 / M, z + mv.dz / M);
      } else {
        it.hitb.visible = false;
      }
      const p = new THREE.Vector3(x, y + 2.15, z).project(camera);
      it.label.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`;
      it.label.style.top = `${(-p.y * 0.5 + 0.5) * innerHeight}px`;
      const stop = f.hitstop ? ` ⏸${f.hitstop}` : '';
      it.label.textContent = `${f.act}${f.move ? ` ${f.move} ${f.mt}` : ''}${stop} · ${f.hp}`;
    }
  }
}
