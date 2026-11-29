// Export guard: a tunnel longer than its belt tier allows must not be exported (Blueprint Unit refuses it: "underground too long").
// Run: node tests/ug_overlong.mjs   (CHROME=path to chrome/edge exe when playwright's own browser is not installed)
import {createRequire} from 'module';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let total = 0, pass = 0;
const chk = (n, c, d = '') => { total++; if (c) { pass++; console.log('PASS ' + n); } else console.log('FAIL ' + n + (d ? '\n     ' + d : '')); };
const b = await chromium.launch({headless: true, executablePath: process.env.CHROME || undefined});
const pg = await b.newPage();
const errs = []; pg.on('pageerror', e => errs.push(String(e)));
await pg.goto(pathToFileURL(path.join(ROOT, 'index.html')).href + '?engine=old');
await pg.click('#imp'); await pg.setInputFiles('#impFile', path.join(ROOT, 'tests/fixtures/ug_pairs.json'));
await pg.waitForTimeout(400); await pg.click('#impGo'); await pg.waitForTimeout(1500);
chk('fixture imports with tunnels', await pg.evaluate(() => ugPairs(S.blocks.filter(isM)).length) > 0);
chk('normal tunnels: no export message', await pg.evaluate(() => ugOverText()) === '');
await pg.click('#exp'); await pg.waitForTimeout(200);
chk('normal tunnels: JSON export opens', await pg.evaluate(() => document.getElementById('dExp').open));
await pg.evaluate(() => document.getElementById('dExp').close());
// stretch one pair: move the exit tile 40 cells further along the line (explicit pair kept)
const info = await pg.evaluate(() => {
  const p = ugPairs(S.blocks.filter(isM))[0], [dx, dy] = DIR[p.u.rot];
  p.t.x += 40 * dx; p.t.y += 40 * dy; return {n: ugPairs(S.blocks.filter(isM)).find(q => q.u.id === p.u.id).n, max: p.max};
});
chk('stretched pair is longer than its tier', info.n > info.max, JSON.stringify(info));
const msg = await pg.evaluate(() => ugOverText());
chk('export message names the problem', /underground tunnel.*longer than the belt tier/.test(msg) && !/Not exported/.test(msg), msg);
await pg.click('#exp'); await pg.waitForTimeout(200);
chk('JSON export is refused (dialog stays closed)', !(await pg.evaluate(() => document.getElementById('dExp').open)));
chk('toast shows the message', /Not exported/.test(await pg.evaluate(() => document.getElementById('toast').textContent)));
chk('no page errors', errs.length === 0, errs.join('|'));
await b.close();
console.log(`${pass === total ? 'PASS' : 'FAIL'} ${pass}/${total}`);
process.exitCode = pass === total ? 0 : 1;
