// No-floor blocks (solar, turret, command module, Blueprint Unit) draw no faint tile outline in the Factory view; label + hatch stay.
// Run: node tests/nf_no_outline.mjs   Exit 1 on FAIL.
import {createRequire} from 'module';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const PAGE = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html')).href;
const br = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
const errs = [];
let ok = false;
try {
  const pg = await (await br.newContext({viewport: {width: 1200, height: 800}})).newPage();
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(PAGE); await pg.waitForFunction(() => window.__fb && typeof CATALOG !== 'undefined');
  const r = await pg.evaluate(() => {
    const sol = CATALOG.blocks.find(b => b.name === 'BPO_SolarPanelBlock').class;
    S.blocks = [{id: 1, cls: sol, x: 2, y: 2, h: 0, rot: 0, pid: 0, mid: 0}]; layer = 0;
    document.getElementById('vwF').click(); document.getElementById('fit').click();
    const strokes = []; const cv = document.getElementById('cv'), g = cv.getContext('2d'), orig = g.strokeRect;
    g.strokeRect = function (...a) { strokes.push([...a, this.strokeStyle, new Error().stack.split('\n')[2]]); return orig.apply(this, a); };
    paint(); g.strokeRect = orig;
    const r = nfOut(S.blocks[0]), s = sc();
    const outline = strokes.filter(a => Math.abs(a[2] - (r.w * s - 1)) < 1e-6 && Math.abs(a[3] - (r.h * s - 1)) < 1e-6 && !/nbHatch/.test(a[5]));   // the grey no-build hatch box is a different thing
    return {nf: lyBlocks().nf.length, outline: outline.length, o: outline.map(a => a.slice(4))};
  });
  console.log(JSON.stringify(r));
  ok = r.nf === 1 && r.outline === 0;
  console.log((ok ? 'PASS' : 'FAIL') + ' no tile outline on a no-floor block');
} finally { await br.close(); }
if (errs.length) { console.log('PAGE ERRORS', errs); process.exit(1); }
process.exit(ok ? 0 : 1);
