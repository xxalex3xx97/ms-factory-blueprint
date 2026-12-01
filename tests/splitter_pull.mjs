// Splitter touching a container/machine directly: output face pushes, input (back) face pulls (game-tested 2026-12-01).
// Run: node tests/splitter_pull.mjs   Exit 1 on FAIL.
import {createRequire} from 'module';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const PAGE = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html')).href;
const br = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
const fails = [], errs = [];
try {
  const pg = await (await br.newContext()).newPage();
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(PAGE); await pg.waitForFunction(() => window.__fb && typeof CATALOG !== 'undefined');
  const r = await pg.evaluate(() => {
    const out = [];
    for (const rot of [0, 2]) for (let x = 4; x <= 16; x++) for (let y = 4; y <= 16; y++) {   // scan splitter cells around a container
      const DM = [{Class: 'x', DefaultName: 'DAT_Container_2', Transform: {GridLocation: {X: 10, Y: 10}, Height: 0, GridRotation: 0}, MachineID: 1, PaletteID: 0},
        {Class: 'y', DefaultName: 'DAT_Splitter', Transform: {GridLocation: {X: x, Y: y}, Height: 0, GridRotation: rot}, MachineID: 2, PaletteID: 0}];
      if (!__fb.importJson(JSON.stringify({Version: 1, DisplayName: 't', Blocks: [], DefaultMachines: DM}))) continue;
      const sp = S.blocks.find(b => b.cls === 'DAT_Splitter'), ct = S.blocks.find(b => b.cls === 'DAT_Container_2');
      if (!sp || !ct) continue;
      ct.ct = [{item: 'TestItem', n: 100, inf: false}];
      const k = links1(0);
      const v = k.ports.filter(e => e.b.id < 0 && e.m === sp), c = k.ports.find(e => e.b.id < 0 && e.m === ct);
      if (v.length) out.push({x, y, rot, pull: v.filter(e => e.port.dir === 'in').length, push: v.filter(e => e.port.dir === 'out').length,
        away: c ? DIR[c.b.rot][0] === c.port.nx && DIR[c.b.rot][1] === c.port.ny : null,
        out: [...k.sto.values()].reduce((a, s) => a + s.out, 0), cap: beltMax(sp)});
    }
    return out;
  });
  console.log(JSON.stringify(r));
  const pulls = r.filter(o => o.pull), pushes = r.filter(o => o.push);
  const chk = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fails.push(n); };
  chk('input face on a container links (pull)', pulls.length > 0);
  chk('output face on a container still links (push)', pushes.length > 0);
  chk('pull belt points away from the container', pulls.every(o => o.away === true));
  chk('plan flow: container out = splitter speed (not 0)', pulls.every(o => o.cap > 0 && o.out === o.cap));
} finally { await br.close(); }
if (errs.length) { console.log('PAGE ERRORS', errs); process.exit(1); }
process.exit(fails.length ? 1 : 0);
