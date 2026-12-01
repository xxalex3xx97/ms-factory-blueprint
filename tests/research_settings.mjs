// Headless check: Settings "ignore save research" toggle + powerup steppers (persisted in msfb.research; relic time scaled).
// Run: node tests/research_settings.mjs [path/to/_S.sav]
import {createRequire} from 'module';
import fs from 'fs';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';

const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const PAGE = pathToFileURL(path.join(ROOT, 'index.html')).href + '?engine=old';
const SAV = process.argv[2] || 'C:/Users/SFidelis/AppData/Local/MainSequence/Saved/SaveGames/New Game 1-Autosave_S.sav';
if (!fs.existsSync(SAV)) { console.error(`save not found: ${SAV}`); process.exit(1); }

let total = 0, pass = 0;
const fails = [], errs = [];
function chk(name, cond, detail = '') {
  total++;
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fails.push({name, detail}); console.log(`FAIL ${name}${detail ? '\n     ' + detail : ''}`); }
}
const count = pg => pg.evaluate(() => document.querySelectorAll('#palList .item').length);
const ls = pg => pg.evaluate(() => JSON.parse(localStorage.getItem('msfb.research') || 'null'));

const br = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
try {
  const ctx = await br.newContext({viewport: {width: 1400, height: 900}});
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push(`pageerror: ${e.message}`));
  pg.on('console', m => { if (m.type() === 'error') errs.push(`console.error: ${m.text()}`); });
  pg.on('dialog', d => { d.dismiss().catch(() => {}); });
  await pg.goto(PAGE);
  await pg.waitForFunction(() => window.__fb && typeof CATALOG !== 'undefined');
  await pg.evaluate(() => localStorage.removeItem('msfb.research'));
  await pg.reload();
  await pg.waitForFunction(() => window.__fb && typeof CATALOG !== 'undefined');

  await pg.evaluate(() => document.getElementById('stB').click());
  chk('settings: ignore checkbox present, default OFF', (await pg.isChecked('#resIgn')) === false);
  chk('settings: 3 powerup steppers present', (await pg.$$('input[id^="pu"][type="number"]')).length === 3);
  const labels = await pg.evaluate(() => ['pu0', 'pu1', 'pu2'].map(id => document.getElementById(id).closest('label').textContent.trim()));
  chk('settings: stepper order Solar, Shipyard, Relic', /Solar/.test(labels[0]) && /Shipyard/.test(labels[1]) && /Relic/.test(labels[2]), JSON.stringify(labels));

  // import save -> filter on -> ticking ignore raises palette count
  await pg.setInputFiles('#savFile', SAV);
  await pg.waitForTimeout(1500);
  await pg.evaluate(() => { const d = document.getElementById('dSav'); if (d && d.open) d.close(); });
  const filtered = await count(pg);
  await pg.check('#resIgn');
  await pg.waitForTimeout(200);
  const ignored = await count(pg);
  chk('ignore ticked: palette count rises', ignored > filtered, `filtered=${filtered} ignored=${ignored}`);
  let st = await ls(pg);
  chk('ignore ticked: localStorage ign true', !!st && st.ign === true, JSON.stringify(st));
  await pg.uncheck('#resIgn');
  await pg.waitForTimeout(200);
  chk('ignore unticked: palette count back to filtered', (await count(pg)) === filtered);

  // powerup steppers: fill, clamp, persist
  await pg.fill('#pu2', '3');
  await pg.dispatchEvent('#pu2', 'change');
  st = await ls(pg);
  chk('relic stepper 3 persisted as pu[2]', !!st && st.pu[2] === 3, JSON.stringify(st && st.pu));
  const relic = await pg.evaluate(() => {
    const rs = (CATALOG.recipes || {}).CRAFT_RelicSynthesizer || [];
    return rs.length ? rs.every(r => Math.abs(r.t - r.t0 / 1.3) < 1e-9) : null;
  });
  chk('relic recipe time = base / 1.3 at level 3', relic === true, String(relic));
  await pg.fill('#pu0', '99');
  await pg.dispatchEvent('#pu0', 'change');
  chk('solar stepper has no upper limit', (await pg.inputValue('#pu0')) === '99');
  await pg.fill('#pu2', '0');
  await pg.dispatchEvent('#pu2', 'change');

  // reload: values restored
  await pg.fill('#pu1', '4');
  await pg.dispatchEvent('#pu1', 'change');
  await pg.reload();
  await pg.waitForFunction(() => window.__fb && typeof CATALOG !== 'undefined');
  await pg.evaluate(() => document.getElementById('stB').click());
  chk('reload: shipyard stepper restored to 4', (await pg.inputValue('#pu1')) === '4');
  chk('reload: solar stepper restored to 99', (await pg.inputValue('#pu0')) === '99');
  chk('reload: relic stepper restored to 0', (await pg.inputValue('#pu2')) === '0');
  chk('reload: save research still set', !!(await ls(pg)).u);

  chk('no page errors', errs.length === 0, errs.join(' | '));
  await ctx.close();
} finally {
  await br.close();
}
console.log(`PASS ${pass}/${total}`);
if (fails.length) {
  console.log(`FAILED ${fails.length}:`);
  fails.forEach(f => console.log(` - ${f.name}${f.detail ? ' :: ' + f.detail : ''}`));
}
process.exitCode = fails.length ? 1 : 0;
