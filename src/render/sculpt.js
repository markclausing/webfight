/**
 * Sculpting a figure out of a signed distance field.
 *
 * A body is a few dozen simple solids - round cones for limbs, ellipsoids for
 * the trunk and the head, rounded boxes for fists and shoes - melted into each
 * other with a smooth minimum, so a shoulder flows into an arm and a jaw into a
 * neck the way clay does. The surface is then cut out of the field once, at
 * load, with naive surface nets: one vertex per cell the surface passes
 * through, joined into quads.
 *
 * Every vertex remembers which solid it came from (for its colour) and how near
 * it is to each bone (for its skin weights), so a knee bends as a knee rather
 * than as two tubes meeting.
 *
 * Only the cells near the surface are evaluated properly: a coarse pass first
 * finds the empty space, which is most of the box, and skips it.
 */

import * as THREE from 'three';

const BIG = 1e3;

function smin(a, b, k) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

// --- distances ---------------------------------------------------------------

function dCone(px, py, pz, P) {
  const pax = px - P.ax;
  const pay = py - P.ay;
  const paz = pz - P.az;
  const y = pax * P.bax + pay * P.bay + paz * P.baz;
  const z = y - P.l2;
  const xvx = pax * P.l2 - P.bax * y;
  const xvy = pay * P.l2 - P.bay * y;
  const xvz = paz * P.l2 - P.baz * y;
  const x2 = xvx * xvx + xvy * xvy + xvz * xvz;
  const y2 = y * y * P.l2;
  const z2 = z * z * P.l2;
  const k = Math.sign(P.rr) * P.rr * P.rr * x2;
  if (Math.sign(z) * P.a2 * z2 > k) return Math.sqrt(x2 + z2) * P.il2 - P.r1;
  if (Math.sign(y) * P.a2 * y2 < k) return Math.sqrt(x2 + y2) * P.il2 - P.r0;
  return (Math.sqrt(x2 * P.a2 * P.il2) + y * P.rr) * P.il2 - P.r0;
}

function toLocal(px, py, pz, P) {
  const dx = px - P.cx;
  const dy = py - P.cy;
  const dz = pz - P.cz;
  const m = P.m;
  return [m[0] * dx + m[1] * dy + m[2] * dz, m[3] * dx + m[4] * dy + m[5] * dz, m[6] * dx + m[7] * dy + m[8] * dz];
}

function dEll(px, py, pz, P) {
  const [x, y, z] = toLocal(px, py, pz, P);
  const k0 = Math.sqrt((x / P.rx) ** 2 + (y / P.ry) ** 2 + (z / P.rz) ** 2);
  const k1 = Math.sqrt((x / (P.rx * P.rx)) ** 2 + (y / (P.ry * P.ry)) ** 2 + (z / (P.rz * P.rz)) ** 2);
  if (k1 < 1e-9) return -Math.min(P.rx, P.ry, P.rz);
  return (k0 * (k0 - 1)) / k1;
}

function dBox(px, py, pz, P) {
  const [x, y, z] = toLocal(px, py, pz, P);
  const qx = Math.abs(x) - P.hx + P.round;
  const qy = Math.abs(y) - P.hy + P.round;
  const qz = Math.abs(z) - P.hz + P.round;
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  const oz = Math.max(qz, 0);
  return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - P.round;
}

const DIST = [dCone, dEll, dBox];

/** A cheap smooth noise in JS, for the wobble of the ink line. */
function wobble(x, y, z) {
  return 0.5 + 0.25 * Math.sin(x * 23.1 + y * 7.3) * Math.sin(y * 17.9 - z * 11.7) + 0.25 * Math.sin(z * 19.3 + x * 5.1);
}

export class Sculpt {
  /**
   * @param bindWorld  bone name -> Matrix4, the bones at rest in figure space
   * @param parents    bone name -> parent name
   */
  constructor(bindWorld, parents) {
    this.bindWorld = bindWorld;
    this.parents = parents;
    this.prims = [];
  }

  _push(P, bone, opts) {
    P.bone = bone;
    P.color = opts.color ?? '#888888';
    P.rough = opts.rough ?? 0.7;
    P.metal = opts.metal ?? 0;
    P.k = opts.k ?? 0.03;
    P.ink = opts.ink ?? 1;
    this.prims.push(P);
    return P;
  }

  _rot(bone, rot) {
    const q = new THREE.Quaternion().setFromRotationMatrix(this.bindWorld[bone]);
    if (rot) q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)));
    // Column-major: elements 0-2 are the solid's x axis in figure space, so a
    // dot product with them is the local x - the inverse rotation for free.
    return new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)).elements;
  }

  /** A round cone from a to b (bone space), radius r0 at a and r1 at b. */
  cone(bone, a, b, r0, r1, opts = {}) {
    const A = new THREE.Vector3(...a).applyMatrix4(this.bindWorld[bone]);
    const B = new THREE.Vector3(...b).applyMatrix4(this.bindWorld[bone]);
    // A cone whose one end swallows the other has no sides; keep it honest.
    const L = A.distanceTo(B);
    if (Math.abs(r0 - r1) > L * 0.95) {
      if (r0 > r1) r1 = r0 - L * 0.95;
      else r0 = r1 - L * 0.95;
    }
    const P = {
      type: 0, ax: A.x, ay: A.y, az: A.z, bax: B.x - A.x, bay: B.y - A.y, baz: B.z - A.z, r0, r1,
    };
    P.l2 = P.bax ** 2 + P.bay ** 2 + P.baz ** 2 || 1e-8;
    P.rr = r0 - r1;
    P.a2 = P.l2 - P.rr * P.rr;
    P.il2 = 1 / P.l2;
    const r = Math.max(r0, r1) + (opts.k ?? 0.03);
    P.box = [Math.min(A.x, B.x) - r, Math.min(A.y, B.y) - r, Math.min(A.z, B.z) - r,
      Math.max(A.x, B.x) + r, Math.max(A.y, B.y) + r, Math.max(A.z, B.z) + r];
    return this._push(P, bone, opts);
  }

  ell(bone, c, radii, opts = {}) {
    const C = new THREE.Vector3(...c).applyMatrix4(this.bindWorld[bone]);
    const P = { type: 1, cx: C.x, cy: C.y, cz: C.z, rx: radii[0], ry: radii[1], rz: radii[2], m: this._rot(bone, opts.rot) };
    const r = Math.max(...radii) + (opts.k ?? 0.03);
    P.box = [C.x - r, C.y - r, C.z - r, C.x + r, C.y + r, C.z + r];
    return this._push(P, bone, opts);
  }

  box(bone, c, half, round, opts = {}) {
    const C = new THREE.Vector3(...c).applyMatrix4(this.bindWorld[bone]);
    const P = { type: 2, cx: C.x, cy: C.y, cz: C.z, hx: half[0], hy: half[1], hz: half[2], round, m: this._rot(bone, opts.rot) };
    const r = Math.hypot(...half) + (opts.k ?? 0.03);
    P.box = [C.x - r, C.y - r, C.z - r, C.x + r, C.y + r, C.z + r];
    return this._push(P, bone, opts);
  }

  sdf(px, py, pz) {
    let d = BIG;
    const prims = this.prims;
    for (let i = 0; i < prims.length; i++) {
      const P = prims[i];
      const b = P.box;
      if (px < b[0] || py < b[1] || pz < b[2] || px > b[3] || py > b[4] || pz > b[5]) continue;
      d = smin(d, DIST[P.type](px, py, pz, P), P.k);
    }
    return d;
  }

  /**
   * Cut the surface out. Returns the shape only - positions, normals, which
   * solid each vertex belongs to and its bone weights - so figures that differ
   * only in their colours can share it.
   */
  polygonize(cell = 0.011) {
    const lo = [BIG, BIG, BIG];
    const hi = [-BIG, -BIG, -BIG];
    for (const P of this.prims) {
      for (let a = 0; a < 3; a++) {
        lo[a] = Math.min(lo[a], P.box[a]);
        hi[a] = Math.max(hi[a], P.box[a + 3]);
      }
    }
    for (let a = 0; a < 3; a++) {
      lo[a] -= cell * 2;
      hi[a] += cell * 2;
    }
    const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1;
    const ny = Math.ceil((hi[1] - lo[1]) / cell) + 1;
    const nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
    const at = (i, j, k) => i + nx * (j + ny * k);
    const field = new Float32Array(nx * ny * nz);

    // Coarse first: wherever the surface is far away, the coarse value is
    // good enough for its sign, which is all surface nets wants there.
    const S = 4;
    const cxn = Math.ceil((nx - 1) / S) + 1;
    const cyn = Math.ceil((ny - 1) / S) + 1;
    const czn = Math.ceil((nz - 1) / S) + 1;
    const coarse = new Float32Array(cxn * cyn * czn);
    for (let k = 0; k < czn; k++) {
      for (let j = 0; j < cyn; j++) {
        for (let i = 0; i < cxn; i++) {
          coarse[i + cxn * (j + cyn * k)] = this.sdf(lo[0] + i * S * cell, lo[1] + j * S * cell, lo[2] + k * S * cell);
        }
      }
    }
    const safe = cell * S * 1.0 + cell;
    for (let k = 0; k < nz; k++) {
      const ck = Math.min(czn - 1, Math.round(k / S));
      const pz = lo[2] + k * cell;
      for (let j = 0; j < ny; j++) {
        const cj = Math.min(cyn - 1, Math.round(j / S));
        const py = lo[1] + j * cell;
        for (let i = 0; i < nx; i++) {
          const ci = Math.min(cxn - 1, Math.round(i / S));
          const dc = coarse[ci + cxn * (cj + cyn * ck)];
          field[at(i, j, k)] = Math.abs(dc) > safe ? dc : this.sdf(lo[0] + i * cell, py, pz);
        }
      }
    }

    // Surface nets: a vertex in every cell the surface crosses.
    const cellVert = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
    const cAt = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
    const pos = [];
    const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const v = new Float32Array(8);
    for (let k = 0; k < nz - 1; k++) {
      for (let j = 0; j < ny - 1; j++) {
        for (let i = 0; i < nx - 1; i++) {
          let mask = 0;
          for (let b = 0; b < 8; b++) {
            v[b] = field[at(i + (b & 1), j + ((b >> 1) & 1), k + ((b >> 2) & 1))];
            if (v[b] < 0) mask |= 1 << b;
          }
          if (mask === 0 || mask === 255) continue;
          let sx = 0;
          let sy = 0;
          let sz = 0;
          let n = 0;
          for (const [a, b] of EDGES) {
            if ((v[a] < 0) === (v[b] < 0)) continue;
            const t = v[a] / (v[a] - v[b]);
            sx += (a & 1) + t * ((b & 1) - (a & 1));
            sy += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1));
            sz += ((a >> 2) & 1) + t * (((b >> 2) & 1) - ((a >> 2) & 1));
            n++;
          }
          cellVert[cAt(i, j, k)] = pos.length / 3;
          pos.push(lo[0] + (i + sx / n) * cell, lo[1] + (j + sy / n) * cell, lo[2] + (k + sz / n) * cell);
        }
      }
    }
    // Quads across every grid edge the surface crosses.
    const idx = [];
    for (let k = 1; k < nz - 1; k++) {
      for (let j = 1; j < ny - 1; j++) {
        for (let i = 1; i < nx - 1; i++) {
          const d0 = field[at(i, j, k)];
          const inside = d0 < 0;
          // Edge along x: the cells round it differ in j and k.
          if ((field[at(i + 1, j, k)] < 0) !== inside) {
            const a = cellVert[cAt(i, j, k)];
            const b = cellVert[cAt(i, j - 1, k)];
            const c = cellVert[cAt(i, j - 1, k - 1)];
            const d = cellVert[cAt(i, j, k - 1)];
            if (a >= 0 && b >= 0 && c >= 0 && d >= 0) idx.push(a, b, c, a, c, d);
          }
          if ((field[at(i, j + 1, k)] < 0) !== inside) {
            const a = cellVert[cAt(i, j, k)];
            const b = cellVert[cAt(i, j, k - 1)];
            const c = cellVert[cAt(i - 1, j, k - 1)];
            const d = cellVert[cAt(i - 1, j, k)];
            if (a >= 0 && b >= 0 && c >= 0 && d >= 0) idx.push(a, b, c, a, c, d);
          }
          if ((field[at(i, j, k + 1)] < 0) !== inside) {
            const a = cellVert[cAt(i, j, k)];
            const b = cellVert[cAt(i - 1, j, k)];
            const c = cellVert[cAt(i - 1, j - 1, k)];
            const d = cellVert[cAt(i, j - 1, k)];
            if (a >= 0 && b >= 0 && c >= 0 && d >= 0) idx.push(a, b, c, a, c, d);
          }
        }
      }
    }

    // Normals from the field itself, and which solid each vertex is made of.
    const nv = pos.length / 3;
    const nrm = new Float32Array(nv * 3);
    const owner = new Uint16Array(nv);
    const h = cell * 0.5;
    const bones = [...new Set(this.prims.map((P) => P.bone))];
    const boneOf = this.prims.map((P) => bones.indexOf(P.bone));
    const weights = new Float32Array(nv * 4);
    const wbones = new Uint8Array(nv * 4);
    const near = new Float32Array(bones.length);
    for (let q = 0; q < nv; q++) {
      const px = pos[q * 3];
      const py = pos[q * 3 + 1];
      const pz = pos[q * 3 + 2];
      let gx = this.sdf(px + h, py, pz) - this.sdf(px - h, py, pz);
      let gy = this.sdf(px, py + h, pz) - this.sdf(px, py - h, pz);
      let gz = this.sdf(px, py, pz + h) - this.sdf(px, py, pz - h);
      const gl = Math.hypot(gx, gy, gz) || 1;
      gx /= gl;
      gy /= gl;
      gz /= gl;
      nrm.set([gx, gy, gz], q * 3);
      near.fill(BIG);
      let best = BIG;
      let bestP = 0;
      for (let p = 0; p < this.prims.length; p++) {
        const P = this.prims[p];
        const b = P.box;
        if (px < b[0] || py < b[1] || pz < b[2] || px > b[3] || py > b[4] || pz > b[5]) continue;
        const d = DIST[P.type](px, py, pz, P);
        if (d < best) {
          best = d;
          bestP = p;
        }
        const bi = boneOf[p];
        if (d < near[bi]) near[bi] = d;
      }
      owner[q] = bestP;
      // Weights: the owner's bone, its parent and its children, by nearness.
      const own = this.prims[bestP].bone;
      const cand = [];
      for (let bi = 0; bi < bones.length; bi++) {
        const name = bones[bi];
        if (near[bi] >= BIG) continue;
        if (name === own || this.parents[own] === name || this.parents[name] === own) cand.push([bi, near[bi]]);
      }
      const dmin = Math.min(...cand.map((c) => c[1]));
      const tau = 0.022;
      let sum = 0;
      const ws = cand.map(([bi, d]) => {
        const w = Math.exp(-(d - dmin) / tau);
        sum += w;
        return [bi, w];
      }).sort((a, b) => b[1] - a[1]).slice(0, 4);
      sum = ws.reduce((a, c) => a + c[1], 0);
      ws.forEach(([bi, w], s) => {
        wbones[q * 4 + s] = bi;
        weights[q * 4 + s] = w / sum;
      });
    }
    // Make every triangle face the way the field says is out.
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3;
      const b = idx[t + 1] * 3;
      const c = idx[t + 2] * 3;
      const ux = pos[b] - pos[a];
      const uy = pos[b + 1] - pos[a + 1];
      const uz = pos[b + 2] - pos[a + 2];
      const vx = pos[c] - pos[a];
      const vy = pos[c + 1] - pos[a + 1];
      const vz = pos[c + 2] - pos[a + 2];
      const fx = uy * vz - uz * vy;
      const fy = uz * vx - ux * vz;
      const fz = ux * vy - uy * vx;
      const ax = nrm[a] + nrm[b] + nrm[c];
      const ay = nrm[a + 1] + nrm[b + 1] + nrm[c + 1];
      const az = nrm[a + 2] + nrm[b + 2] + nrm[c + 2];
      if (fx * ax + fy * ay + fz * az < 0) {
        const tmp = idx[t + 1];
        idx[t + 1] = idx[t + 2];
        idx[t + 2] = tmp;
      }
    }
    return { pos: new Float32Array(pos), nrm, idx, owner, weights, wbones, bones };
  }

  /**
   * Dress a cut shape in this sculpt's colours. The solids must be the same
   * ones, in the same order, as those the shape was cut from.
   */
  geometry(shape, boneIndex, inverseBind) {
    const { pos, nrm, idx, owner, weights, wbones, bones } = shape;
    const nv = pos.length / 3;
    const col = new Float32Array(nv * 3);
    const mat = new Float32Array(nv * 2);
    const ink = new Float32Array(nv);
    const skinIndex = new Uint16Array(nv * 4);
    const skinWeight = new Float32Array(nv * 4);
    const c = new THREE.Color();
    const v = new THREE.Vector3();
    for (let q = 0; q < nv; q++) {
      const P = this.prims[owner[q]];
      const x = pos[q * 3];
      const y = pos[q * 3 + 1];
      const z = pos[q * 3 + 2];
      const model = { x, y, z };
      let lx = x;
      let ly = y;
      let lz = z;
      if (typeof P.color === 'function' || typeof P.rough === 'function') {
        v.set(x, y, z).applyMatrix4(inverseBind[P.bone]);
        lx = v.x;
        ly = v.y;
        lz = v.z;
      }
      c.set(typeof P.color === 'function' ? P.color(lx, ly, lz, model) : P.color);
      col.set([c.r, c.g, c.b], q * 3);
      mat[q * 2] = typeof P.rough === 'function' ? P.rough(lx, ly, lz, model) : P.rough;
      mat[q * 2 + 1] = P.metal;
      ink[q] = P.ink * (0.65 + 0.7 * wobble(x, y, z));
      for (let s = 0; s < 4; s++) {
        skinIndex[q * 4 + s] = boneIndex[bones[wbones[q * 4 + s]]];
        skinWeight[q * 4 + s] = weights[q * 4 + s];
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aMat', new THREE.BufferAttribute(mat, 2));
    g.setAttribute('aRest', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aInk', new THREE.BufferAttribute(ink, 1));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }
}
