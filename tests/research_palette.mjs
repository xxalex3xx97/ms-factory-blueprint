// Headless check: save research filters the block palette and planner recipes; no save or ign = no filter.
// Run: node tests/research_palette.mjs [path/to/_S.sav]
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

  // no save: no filter
  const base = await count(pg);
  chk('no save: palette shows blocks (baseline > 0)', base > 0, `count=${base}`);
  chk('no save: resOK true for every block', await pg.evaluate(() => Object.keys(BASE).filter(c => BASE[c].kind === 'b').every(c => resOK(def(c)))));

  // import save: locked blocks disappear
  await pg.setInputFiles('#savFile', SAV);
  await pg.waitForTimeout(1500);
  const filtered = await count(pg);
  chk('save imported: palette shrinks', filtered < base, `base=${base} filtered=${filtered}`);
  const locked = await pg.evaluate(() => {
    const c = Object.keys(BASE).find(k => BASE[k].kind === 'b' && (def(k).research || []).length && !resOK(def(k)));
    return c ? {cls: c, n: (def(c).research || []).length} : null;
  });
  chk('save imported: a block with locked research exists', !!locked);
  if (locked) {
    const shown = await pg.evaluate(c => !!document.querySelector(`#palList .item[data-cls="${c}"]`), locked.cls);
    chk('save imported: locked block absent from palette', !shown, locked.cls);
  }

  // ignore save research: back to full palette
  await pg.evaluate(() => { RSV.ign = true; palette(); });
  const ign = await count(pg);
  chk('ign on: palette back to baseline', ign === base, `base=${base} ign=${ign}`);
  await pg.evaluate(() => { RSV.ign = false; palette(); });

  // planner: a recipe whose REC is locked is dropped from plnBy; shown again with ign
  const rec = await pg.evaluate(() => {
    const e = Object.entries(CATALOG.recUnlock || {}).find(([rc, k]) => !rscOn(k));
    if (!e) return null;
    const cr = Object.keys(RECS).find(c => RECS[c].some(r => r.r === e[0]));
    if (!cr) return null;
    const r = RECS[cr].find(x => x.r === e[0]);
    return {rec: e[0], item: r.o[0], key: rk(r)};
  });
  chk('planner: locked recipe found in catalog', !!rec, JSON.stringify(rec));
  if (rec) {
    const inPlan = () => pg.evaluate(([item, key]) => (plnBy(true, true).get(item) || []).some(x => rk(x.r) === key), [rec.item, rec.key]);
    chk('planner: locked recipe absent with save', !(await inPlan()));
    await pg.evaluate(() => { RSV.ign = true; });
    chk('planner: locked recipe present with ign', await inPlan());
    await pg.evaluate(() => { RSV.ign = false; });
  }

  // no save again: count returns to baseline
  await pg.evaluate(() => { RSV.u = null; palette(); });
  chk('save cleared: palette back to baseline', (await count(pg)) === base);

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
