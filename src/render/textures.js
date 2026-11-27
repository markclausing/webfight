/**
 * Textures drawn at load time on a canvas. Nothing is downloaded: a leaf, a
 * glow, a neon sign and a comic-book KNAL! are all a few lines of 2D canvas.
 */

import * as THREE from 'three';
import { rng } from './rng.js';

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** A soft round glow, for lantern halos and the light round a hit. */
export function glowTexture(size = 128) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.12, 'rgba(255,255,255,0.55)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.12)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return tex(c, false);
}

/** A cluster of elm leaves with alpha, for the canopies. */
export function leafTexture(seed = 3) {
  const R = rng(seed);
  const S = 256;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  for (let i = 0; i < 46; i++) {
    const x = S / 2 + R.range(-1, 1) * S * 0.36;
    const y = S / 2 + R.range(-1, 1) * S * 0.36;
    if (Math.hypot(x - S / 2, y - S / 2) > S * 0.44) continue;
    const a = R.range(0, Math.PI * 2);
    const len = R.range(22, 34);
    const wid = len * R.range(0.45, 0.6);
    const l = R.range(18, 40);
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = `hsl(${R.range(80, 110)}, ${R.range(30, 50)}%, ${l}%)`;
    g.beginPath();
    g.moveTo(-len / 2, 0);
    g.quadraticCurveTo(0, -wid, len / 2, 0);
    g.quadraticCurveTo(0, wid, -len / 2, 0);
    g.fill();
    g.strokeStyle = `hsla(90, 30%, ${l + 15}%, 0.5)`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-len / 2, 0);
    g.lineTo(len / 2, 0);
    g.stroke();
    g.restore();
  }
  // Twigs.
  g.strokeStyle = 'rgba(40,30,20,0.9)';
  g.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.moveTo(S / 2, S / 2);
    g.lineTo(S / 2 + R.range(-1, 1) * S * 0.3, S / 2 + R.range(-1, 1) * S * 0.3);
    g.stroke();
  }
  const t = tex(c);
  t.premultiplyAlpha = false;
  return t;
}

/**
 * A neon sign: the tube drawn as a bright core with a halo, on black, so it
 * can go straight on to an additive plane.
 */
export function neonTexture(text, color = '#ff3b6b', { font = 'bold 120px Georgia, serif', w = 1024, h = 256, frame = false } = {}) {
  const c = canvas(w, h);
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = font;
  g.lineJoin = 'round';
  for (const [blur, lw, alpha] of [[38, 14, 0.5], [18, 9, 0.8], [6, 6, 1]]) {
    g.shadowColor = color;
    g.shadowBlur = blur;
    g.strokeStyle = color;
    g.globalAlpha = alpha;
    g.lineWidth = lw;
    g.strokeText(text, w / 2, h / 2 + 6);
    if (frame) g.strokeRect(24, 24, w - 48, h - 48);
  }
  g.globalAlpha = 1;
  g.shadowBlur = 0;
  g.lineWidth = 2.5;
  g.strokeStyle = '#fff6f0';
  g.strokeText(text, w / 2, h / 2 + 6);
  if (frame) g.strokeRect(24, 24, w - 48, h - 48);
  return tex(c);
}

/**
 * A comic-book sound effect: chunky letters, a thick black outline, a hot
 * fill and a burst behind them.
 */
export function onomatopoeia(word, { fill = '#ffd23a', edge = '#1a0c08', burst = '#e8402a' } = {}) {
  const W = 512;
  const H = 320;
  const c = canvas(W, H);
  const g = c.getContext('2d');
  const R = rng(word.length * 31 + word.charCodeAt(0));
  // The burst.
  g.beginPath();
  const spikes = 14;
  for (let i = 0; i <= spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const r = (i % 2 === 0 ? 150 : 92) * R.range(0.85, 1.12);
    const x = W / 2 + Math.cos(a) * r * 1.45;
    const y = H / 2 + Math.sin(a) * r * 0.92;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fillStyle = burst;
  g.fill();
  g.lineWidth = 10;
  g.strokeStyle = edge;
  g.stroke();
  // The word, tilted, with a hard drop shadow.
  g.save();
  g.translate(W / 2, H / 2);
  g.rotate(-0.12);
  let size = 132;
  g.font = `900 ${size}px Impact, "Arial Black", sans-serif`;
  // Long words get smaller letters rather than running off the burst.
  const wide = g.measureText(word).width;
  if (wide > 400) {
    size = Math.floor(size * 400 / wide);
    g.font = `900 ${size}px Impact, "Arial Black", sans-serif`;
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 22;
  g.strokeStyle = edge;
  g.strokeText(word, 8, 10);
  g.fillStyle = edge;
  g.fillText(word, 8, 10);
  g.strokeText(word, 0, 0);
  const grd = g.createLinearGradient(0, -60, 0, 60);
  grd.addColorStop(0, '#fff3a0');
  grd.addColorStop(0.5, fill);
  grd.addColorStop(1, '#ff8a1a');
  g.fillStyle = grd;
  g.fillText(word, 0, 0);
  g.restore();
  return tex(c);
}
