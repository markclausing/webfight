// The rules, headless.
//
//   node tools/simtest.js            # everything
//   node tools/simtest.js combo      # only tests whose name contains "combo"
//
// No browser, no three.js: the simulation is plain JavaScript over plain data,
// so it runs here exactly as it runs in the game. Each test is a small story
// told in button presses, and checks what the state says happened.

import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const filter = process.argv[2] || '';
const tests = [];
globalThis.test = (name, fn) => tests.push({ name, fn });

export function assert(ok, message) {
  if (!ok) throw new Error(message || 'assertion failed');
}
export function equal(a, b, message) {
  if (a !== b) throw new Error(`${message || 'expected equal'}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);
}
globalThis.assert = assert;
globalThis.equal = equal;

const dir = path.join(HERE, 'tests');
for (const f of readdirSync(dir).filter((n) => n.endsWith('.test.js')).sort()) {
  await import(pathToFileURL(path.join(dir, f)).href);
}

let failed = 0;
let ran = 0;
const t0 = Date.now();
for (const t of tests) {
  if (filter && !t.name.includes(filter)) continue;
  ran++;
  try {
    await t.fn();
  } catch (err) {
    failed++;
    console.error(`FAIL ${t.name}\n     ${err.message}`);
  }
}
const secs = ((Date.now() - t0) / 1000).toFixed(1);
if (failed) {
  console.error(`${failed} of ${ran} tests failed (${secs}s)`);
  process.exit(1);
}
console.log(`OK: ${ran} tests (${secs}s)`);
