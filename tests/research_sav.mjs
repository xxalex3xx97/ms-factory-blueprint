// Headless check: JS parseResearch(buf) deep-equals extract/research_state.py (unlocked, total, pu) on several saves; savOpen fills RSV.
// Run: node tests/research_sav.mjs [path/to/_S.sav]
import {createRequire} from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {execFileSync} from 'child_process';
import {isDeepStrictEqual} from 'util';
import {fileURLToPath, pathToFileURL} from 'url';

const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const PAGE = pathToFileURL(path.join(ROOT, 'index.html')).href + '?engine=old';
const DIR = 'C:/Users/SFidelis/AppData/Local/MainSequence/Saved/SaveGames/';
const SAVS = process.argv[2] ? [process.argv[2]] : ['New Game 1-Autosave_S.sav', 'commendations_S.sav', 'commendations solar to 200_S.sav', 'commendations shipyard limit to 100-_S.sav', 'commendations reic to 200_S.sav'].map(n => DIR + n);
for (const s of SAVS) if (!fs.existsSync(s)) { console.error(`save not found: ${s}`); process.exit(1); }

let total = 0, pass = 0;
const fails = [], errs = [];
function chk(name, cond, detail = '') {
  total++;
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fails.push({name, detail}); console.log(`FAIL ${name}${detail ? '\n     ' + detail : ''}`); }
}

const br = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
try {
  const ctx = await br.newContext({viewport: {width: 1400, height: 900}});
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push(`pageerror: ${e.message}`));
  pg.on('console', m => { if (m.type() === 'error') errs.push(`console.error: ${m.text()}`); });
  pg.on('dialog', d => { d.dismiss().catch(() => {}); });
  await pg.goto(PAGE);
  await pg.waitForFunction(() => window.__fb && typeof CATALOG !== 'undefined');

  for (const SAV of SAVS) {
    const b = path.basename(SAV);
    const o = JSON.parse(execFileSync(process.env.PY || 'python', ['-I', path.join(ROOT, 'extract', 'research_state.py'), SAV], {encoding: 'utf8'}));
    await pg.evaluate(() => localStorage.removeItem('msfb.research'));
    await pg.setInputFiles('#savFile', SAV);
    await pg.waitForTimeout(1500);
    const got = await pg.evaluate(async () => {
      const f = document.getElementById('savFile').files[0], r = parseResearch(await f.arrayBuffer());
      return {r, RSV: {u: RSV.u, pu: RSV.pu}, ls: JSON.parse(localStorage.getItem('msfb.research') || 'null')};
    });
    chk(`${b}: unlocked deep-equals oracle (${o.unlocked.length})`, !!got.r && isDeepStrictEqual(got.r.u, o.unlocked));
    chk(`${b}: total = ${o.total}`, !!got.r && got.r.n === o.total);
    chk(`${b}: pu deep-equals oracle ${JSON.stringify(o.pu)}`, !!got.r && isDeepStrictEqual(got.r.pu, o.pu), JSON.stringify(got.r && got.r.pu));
    chk(`${b}: savOpen filled RSV (u, pu) + localStorage`, isDeepStrictEqual(got.RSV.u, o.unlocked) && isDeepStrictEqual(got.RSV.pu, o.pu) && !!got.ls && isDeepStrictEqual(got.ls.pu, o.pu));
    await pg.evaluate(() => { for (const id of ['dSav']) { const d = document.getElementById(id); if (d && d.open) d.close(); } });
  }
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
