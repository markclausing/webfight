// Checks the half of a browser game that the simulation tests cannot see.
//
//   node tools/pagecheck.js
//
// 1. The simulation is pure. Nothing under src/game/ may touch the DOM, the
//    clock, Math.random, three.js, or any of the Math functions IEEE 754 does
//    not pin down to the last bit (sin, cos, pow, exp...). Four machines in
//    lockstep - or one machine replaying a fight - must compute the same thing,
//    and those are exactly the ways two machines quietly disagree.
// 2. Every import resolves: relative paths to files that exist, and `three`
//    through the import map to the copy in vendor/.
// 3. Every element the code looks up by id exists in a page, and every module
//    a page loads exists.
//
// After webreal's, which found the hard way that a missing element only fails
// on the one screen that needs it.

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (p) => path.relative(ROOT, p);
const problems = [];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith('.js')) out.push(p);
  }
  return out;
}

// --- 1. the simulation is pure ------------------------------------------------------------
const FORBIDDEN = [
  [/\bdocument\b/, 'the DOM'],
  [/\bwindow\b/, 'the window'],
  [/\blocalStorage\b/, 'storage'],
  [/Math\.random/, 'Math.random (use the state\'s rng)'],
  [/\bDate\b/, 'the clock'],
  [/\bperformance\b/, 'the clock'],
  [/requestAnimationFrame|setTimeout|setInterval/, 'timers'],
  [/Math\.(sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|exp|expm1|log|log2|log10|log1p|pow|cbrt|hypot)\b/, 'an unpinned Math function'],
  [/from\s+['"]three/, 'three.js'],
  [/from\s+['"]\.\.\/render/, 'the renderer'],
];
const gameDir = path.join(ROOT, 'src', 'game');
if (existsSync(gameDir)) {
  for (const file of walk(gameDir)) {
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      const code = line.replace(/\/\/.*$/, '').replace(/^\s*\*.*$/, '');
      for (const [re, what] of FORBIDDEN) {
        if (re.test(code)) problems.push(`${rel(file)}:${i + 1} uses ${what}`);
      }
    });
  }
}

// --- 2. every import resolves -------------------------------------------------------------
const MAP = {
  three: 'vendor/three/build/three.module.js',
  'three/addons/': 'vendor/three/examples/jsm/',
};
const sources = [...walk(path.join(ROOT, 'src')), ...walk(path.join(ROOT, 'tools')), ...walk(path.join(ROOT, 'server'))];
for (const file of sources) {
  const text = readFileSync(file, 'utf8');
  const specs = [...text.matchAll(/(?:import|export)[^'"`]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)]
    .map((m) => m[1] || m[2]);
  for (const spec of specs) {
    let target = null;
    if (spec.startsWith('.')) target = path.resolve(path.dirname(file), spec);
    else if (spec === 'three') target = path.join(ROOT, MAP.three);
    else if (spec.startsWith('three/addons/')) target = path.join(ROOT, MAP['three/addons/'], spec.slice('three/addons/'.length));
    else if (spec.startsWith('node:') || spec.startsWith('/')) continue;
    else {
      problems.push(`${rel(file)} imports "${spec}", which no import map knows`);
      continue;
    }
    if (!existsSync(target)) problems.push(`${rel(file)} imports "${spec}", which does not exist`);
  }
}

// --- 3. pages and the elements the code wants ---------------------------------------------
const pages = readdirSync(ROOT).filter((f) => f.endsWith('.html'));
const ids = new Set();
for (const page of pages) {
  const html = readFileSync(path.join(ROOT, page), 'utf8');
  for (const m of html.matchAll(/\bid="([^"]+)"/g)) ids.add(m[1]);
  for (const m of html.matchAll(/<script[^>]*type="module"[^>]*src="([^"]+)"/g)) {
    if (!existsSync(path.join(ROOT, m[1]))) problems.push(`${page} loads ${m[1]}, which does not exist`);
  }
}
for (const file of walk(path.join(ROOT, 'src'))) {
  if (file.startsWith(gameDir)) continue;
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    if (!ids.has(m[1])) problems.push(`${rel(file)} looks for #${m[1]}, which no page has`);
  }
}

if (problems.length) {
  for (const p of problems) console.error(`  ${p}`);
  console.error(`FAIL: ${problems.length} problem(s)`);
  process.exit(1);
}
console.log(`OK: ${sources.length} files import what exists, ${pages.length} pages, and the simulation is pure`);
