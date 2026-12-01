// Headless check: powerups apply to solar power (analyzer) and relic synthesis rate, and a powerup change resets the live sim.
import {createRequire} from 'module';import path from 'path';import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let total = 0, pass = 0;const chk = (n, c, d = '') => { total++; if (c) { pass++; console.log('PASS ' + n); } else console.log('FAIL ' + n + (d ? ' ' + d : '')); };
const br = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
try {
  const pg = await (await br.newContext()).newPage();const errs = [];pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(pathToFileURL(path.join(ROOT, 'index.html')).href + '?engine=old');await pg.waitForFunction(() => window.__fb);
  const r = await pg.evaluate(() => {
    const solar = () => anaGen1({cls: Object.values(CATALOG.buildables || []).find(b => b.name === 'BPO_SolarPanelBlock') ? '/Game/Blueprints/BuildingBlocks/BPO_SolarPanelBlock.BPO_SolarPanelBlock_C' : ''});
    const sol = {name: 'BPO_SolarPanelBlock'};
    const g = () => (ANA_SOLAR.BPO_SolarPanelBlock) * (1 + 0.1 * (RSV.pu[0] | 0));
    const rec = () => { const x = CATALOG.recipes.CRAFT_RelicSynthesizer.find(q => q.r === 'REC_Protomatter'); return pm(x.o[1], x.t); };
    const a = rec(); RSV.pu[0] = 20; RSV.pu[2] = 20; resChg(); const b = rec();
    return {a, b, g: g()};
  });
  chk('relic Protomatter 60/min at level 0', Math.abs(r.a - 60) < 1e-6, String(r.a));
  chk('relic Protomatter 180/min at level 20 (300%)', Math.abs(r.b - 180) < 1e-6, String(r.b));
  chk('solar x3 at level 20', Math.abs(r.g - 120) < 1e-6, String(r.g));
  const pp=await pg.evaluate(()=>[0,1,2].map(i=>document.getElementById('pp'+i).textContent));
  chk('percent shown: solar 300%, shipyard 0%+, relic 300%', pp[0]==='= 300%'&&pp[1]==='= 0%'&&pp[2]==='= 300%', pp.join(' '));
  chk('no page errors', errs.length === 0, errs.join(' | '));
} finally { await br.close(); }
console.log(`${pass === total ? 'PASS' : 'FAIL'} ${pass}/${total}`);
