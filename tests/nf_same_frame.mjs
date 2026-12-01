// No-floor shaped blocks (Command Module, Blueprint Unit, drone bays, shipyards, observatory...) use the same frame in Layout and Factory floor: shapeTf f === f0, no (-1,-1) shift.
// Run: node tests/nf_same_frame.mjs   Exit 1 on FAIL.
import {createRequire} from 'module';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const PAGE = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html')).href;
const br = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
let ok = false;
try {
  const pg = await (await br.newContext()).newPage();
  await pg.goto(PAGE); await pg.waitForFunction(() => window.__fb && typeof CATALOG !== 'undefined');
  const r = await pg.evaluate(() => {
    const bad = []; let n = 0;
    for (const d of CATALOG.blocks) {
      if (!SHAPES[d.name]) continue;
      const b = {id: 1, cls: d.class, x: 3, y: 3, h: 0, rot: 0, pid: 0, mid: 0}; S.blocks = [b];
      const t = shapeTf(b); if (!t || floorRect(b)) continue;
      n++;
      const p = t.f(10, 20), q = t.f0(10, 20);
      if (p[0] !== q[0] || p[1] !== q[1]) bad.push(d.name);
    }
    return {n, bad};
  });
  console.log(JSON.stringify(r));
  ok = r.n > 5 && r.bad.length === 0;
  console.log((ok ? 'PASS' : 'FAIL') + ' no-floor shapes: Factory frame = Layout frame');
} finally { await br.close(); }
process.exit(ok ? 0 : 1);
