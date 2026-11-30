// Belt Mk arrow colours under the Bottlenecks overlay. Run: node tests/belt_tiers.mjs
import {createRequire} from 'module';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const br = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
let bad = 0; const chk = (n, c, d = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + d)); if (!c) bad++; };
const ctx = await br.newContext({viewport: {width: 1400, height: 900}}), pg = await ctx.newPage(), errs = [];
pg.on('pageerror', e => errs.push(e.message));
await pg.goto(pathToFileURL(path.join(ROOT, 'index.html')).href + '?engine=old');
await pg.waitForFunction(() => window.__fb && typeof CATALOG !== 'undefined' && document.getElementById('skCv'));
await pg.evaluate(() => { for (let i = 0; i < 3; i++) S.blocks.push({id: uid++, cls: PLC_BELT[i], x: 4 + i, y: 4, h: 0, rot: 0, pid: 0}); });
await pg.click('#bn');
if ((await pg.getAttribute('#lk', 'aria-pressed')) === 'true') await pg.click('#lk');
await pg.evaluate(() => { if (sc() < 10) V.z = 10 / CELLS[view]; draw(); });

await pg.waitForTimeout(300);
const keys = await pg.evaluate(() => [...ARS.keys()]);
chk('Mk1 arrow #ffffff', keys.some(k => k.endsWith('|#ffffff')), keys.join(' '));
chk('Mk2 arrow #fbbf24', keys.some(k => k.endsWith('|#fbbf24')), keys.join(' '));
chk('Mk3 arrow #e879f9', keys.some(k => k.endsWith('|#e879f9')), keys.join(' '));
chk('no page errors', !errs.length, errs.join('|'));
await br.close(); process.exit(bad ? 1 : 0);
