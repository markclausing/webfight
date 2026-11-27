// Photographs the look-dev page in a headless browser.
//
//   node tools/shot.js out.png [--w=1600] [--h=900] [--q="view=fight&x=6"] [--wait=3]
//
// Needs `npm start` running. Headless Chrome draws through SwiftShader: the
// picture is right, the frame rate is meaningless.

import { writeFileSync } from 'node:fs';
import { launch, open, sleep } from './browser.js';

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith('--')) || 'shot.png';
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || '').split('=').slice(1).join('=') || d;
const port = process.env.PORT || 5173;
const page = opt('page', 'lookdev.html');
const url = `http://localhost:${port}/${page}?quality=${opt('quality', 'high')}&t=${opt('t', '3.2')}&${opt('q', '')}`;

const chrome = await launch({ width: 1600, height: 900 });
const tab = await open(url, { width: Number(opt('w', 1600)), height: Number(opt('h', 900)) });
const ok = await tab.ready(180);
if (!ok) console.log('never became ready');
const script = opt('eval', '');
if (script) console.log(await tab.evaluate(script));
await sleep(Number(opt('wait', 3)) * 1000);
writeFileSync(out, await tab.screenshot());
for (const l of tab.logs) if (l.level === 'error' || l.level === 'warning') console.log(`[${l.level}] ${l.text}`.slice(0, 600));
await tab.close();
chrome.kill?.();
console.log('wrote', out);
process.exit(0);
