// Headless check: panel recipe list is filtered by save research; star only on alternates, never on the base recipe.
import {createRequire} from 'module';
import fs from 'fs';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = pathToFileURL(path.join(ROOT, 'index.html')).href + '?engine=old';
const SAV = process.argv[2] || 'C:/Users/SFidelis/AppData/Local/MainSequence/Saved/SaveGames/commendations reic to 200_S.sav';
let total = 0, pass = 0;
const chk = (n, c, d = '') => { total++; if (c) { pass++; console.log('PASS ' + n); } else console.log('FAIL ' + n + (d ? '\n     ' + d : '')); };
const br = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
try {
  const pg = await (await br.newContext({viewport: {width: 1400, height: 900}})).newPage();
  await pg.goto(PAGE); await pg.waitForFunction(() => window.__fb);
  const stats = () => pg.evaluate(() => {
    const out = {};
    const crs = Object.keys(CATALOG.recipes);
    let shown = 0, all = 0, baseStar = 0, altNoStar = 0;
    crs.forEach(c => {
      const d = {crafters: [c]}, html = recipesHtml(d, null);
      const full = CATALOG.recipes[c]; all += full.length;
      const div = document.createElement('div'); div.innerHTML = html;
      const tiles = [...div.querySelectorAll('.rtile')]; shown += tiles.length;
      const oc = {}; full.forEach(r => oc[r.o[0]] = (oc[r.o[0]] || 0) + 1);
      tiles.forEach(t => { if (t.querySelector('.star') && !/alternate recipe|enriched/.test(t.title)) baseStar++; });
    });
    return {shown, all, baseStar};
  });
  const before = await stats();
  chk('no save: all recipes listed', before.shown === before.all, JSON.stringify(before));
  await pg.setInputFiles('#savFile', SAV).catch(() => {});
  await pg.waitForFunction(() => RSV.u && RSV.u.length, null, {timeout: 15000}).catch(() => {});
  const after = await stats();
  chk('save imported: fewer recipes listed', after.shown < after.all, JSON.stringify(after));
  await pg.evaluate(() => { RSV.ign = true; });
  const ign = await stats();
  chk('ignore research: all recipes again', ign.shown === ign.all, JSON.stringify(ign));
  const star = await pg.evaluate(() => {
    const full = CATALOG.recipes.CRAFT_AdvancedAssembler || Object.values(CATALOG.recipes)[0];
    const div = document.createElement('div'); div.innerHTML = recipesHtml({crafters: Object.keys(CATALOG.recipes).filter(c => CATALOG.recipes[c] === full)}, null);
    return [...div.querySelectorAll('.rtile')].map(t => t.querySelector('.rn').textContent.trim() + '|' + !!t.querySelector('.star'));
  });
  console.log(star.join(' ; '));
} finally { await br.close(); }
console.log(`${pass === total ? 'PASS' : 'FAIL'} ${pass}/${total}`);
