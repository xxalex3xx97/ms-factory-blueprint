// Tier colour on belt + splitter arrows outside Flow: Mk2 belt arrow pixels are amber (#fbbf24), Mk3 splitter chevron is magenta (#e879f9).
// Run: node tests/tier_arrows.mjs   Exit 1 on FAIL.
import {createRequire} from 'module';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const PAGE = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html')).href;
const br = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
const errs = [], fails = [];
try {
  const pg = await (await br.newContext({viewport: {width: 1200, height: 800}})).newPage();
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(PAGE); await pg.waitForFunction(() => window.__fb && typeof CATALOG !== 'undefined');
  const r = await pg.evaluate(() => {
    const M = (n, id, x, y, rot) => ({Class: 'x', DefaultName: id, Transform: {GridLocation: {X: x, Y: y}, Height: 0, GridRotation: rot}, MachineID: n, PaletteID: 0});
    __fb.importJson(JSON.stringify({Version: 1, DisplayName: 't', Blocks: [], DefaultMachines: [M(1, 'DAT_ConveyorBelt2', 10, 10, 0), M(2, 'DAT_Splitter_3', 14, 10, 0)]}));
    document.getElementById('vwF').click(); document.getElementById('fit').click(); LK = false; paint();
    const cvEl = document.getElementById('cv'), g = cvEl.getContext('2d'), im = g.getImageData(0, 0, cvEl.width, cvEl.height).data;
    const count = test => { let n = 0; for (let i = 0; i < im.length; i += 4) if (test(im[i], im[i + 1], im[i + 2])) n++; return n; };
    return {s: sc(), belt: count((r, gg, b) => r > 235 && gg > 175 && gg < 200 && b < 60), spl: count((r, gg, b) => r > 220 && gg > 100 && gg < 125 && b > 235)};
  });
  console.log(JSON.stringify(r)); if (process.env.SHOT) await pg.screenshot({path: process.env.SHOT});
  const chk = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fails.push(n); };
  chk('Mk2 belt arrow is amber outside Flow', r.belt > 5);
  chk('Mk3 splitter chevron is magenta outside Flow', r.spl > 5);
} finally { await br.close(); }
if (errs.length) { console.log('PAGE ERRORS', errs); process.exit(1); }
process.exit(fails.length ? 1 : 0);
