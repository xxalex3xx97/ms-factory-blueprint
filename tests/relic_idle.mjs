// Relic Synthesizer (Protomatter, no inputs) must run in the sim and count in theoretical output.
// Run: node tests/relic_idle.mjs   Exit 1 on FAIL or page error.
import {createRequire} from 'module';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const br = await chromium.launch({executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
const pg = await (await br.newContext()).newPage();
const errs = []; pg.on('pageerror', e => errs.push(e.message));
await pg.goto(pathToFileURL(ROOT + '/index.html').href + '?engine=cmp');
await pg.waitForFunction(() => window.__fb && typeof placerLayout === 'function' && typeof simInit === 'function' && typeof theoProd === 'function');
const r = await pg.evaluate(() => {
  const item = 'ITEM_Protomatter', rec = RECS.CRAFT_RelicSynthesizer[0];
  S.blocks = [{id: 1, cls: 'DAT_RelicSynthesizer', x: 0, y: 0, h: 0, rot: 0, pid: 0, rec: rk(rec)}];   // lone machine: composer has no 0-input template
  const th = theoProd(false).count.DAT_RelicSynthesizer || 0;   // rate needs an output chain; here only check it is counted
  simInit({}); simRun(300);
  const rs = [...SIM.M.values()].filter(m => m.r.i.length === 0);
  return {theo: th, relic: rs.length, cycles: rs.reduce((a, m) => a + m.cycles, 0), st: rs.map(m => m.st)};
});
console.log(JSON.stringify(r));
let fails = 0; const check = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++ };
check(!r.refused && r.relic >= 1, 'relic synthesizer placed' + (r.refused ? ': ' + r.refused : ''));
check(r.cycles > 0, 'sim: relic synthesizer completes cycles (' + r.cycles + ', ' + r.st + ')');
check(r.theo > 0, 'theoretical: machine counted (' + r.theo + ')');
check(errs.length === 0, 'no page errors' + errs.join('|'));
await br.close(); process.exit(fails ? 1 : 0);
