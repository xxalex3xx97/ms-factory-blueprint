// Headless: same class+cell+height machines are dropped on import / export; a move drag may pass over anything but a drop on an occupied cell snaps back.
// Run: node tests/dup_same_cell.mjs   (SITE=<dir> to test another checkout)   Inputs: Downloads/Main_Base_fixed (2).json (2 stacked belts), Main_Base (20).json (clean).
import {createRequire} from 'module';
import fs from 'fs';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const ROOT = process.env.SITE || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = 'C:/Users/SFidelis/Downloads';
let fail = 0;
const chk = (n, c, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'} ${n}${c || !d ? '' : '\n     ' + d}`); if (!c) fail++; };
const dups = o => { const s = new Set(); let n = 0; for (const e of o.DefaultMachines) { const t = e.Transform, k = [e.Class, t.GridLocation.X, t.GridLocation.Y, t.Height].join('|'); if (s.has(k)) n++; else s.add(k); } return n; };
const br = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
try {
  const pg = await (await br.newContext({viewport: {width: 1400, height: 900}})).newPage();
  const errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  pg.on('dialog', d => d.dismiss().catch(() => {}));
  await pg.goto(pathToFileURL(path.join(ROOT, 'index.html')).href + '?engine=old');
  await pg.waitForFunction(() => window.__fb && typeof CATALOG !== 'undefined');
  const bad = fs.readFileSync(path.join(DIR, 'Main_Base_fixed (2).json'), 'utf8'), badIn = JSON.parse(bad);
  chk('input has 2 duplicates', dups(badIn) === 2);
  await pg.evaluate(t => __fb.importJson(t, false), bad);
  const toast = await pg.evaluate(() => document.getElementById('toast').textContent);
  chk('import warns with count + floor coords', /Dropped 2 duplicate machine\(s\).*h0/.test(toast), toast);
  const out = await pg.evaluate(() => __fb.build());
  chk('import: 0 duplicates after build, 2 machines fewer', dups(out) === 0 && out.DefaultMachines.length === badIn.DefaultMachines.length - 2, `${out.DefaultMachines.length}`);
  const clean = fs.readFileSync(path.join(DIR, 'Main_Base (20).json'), 'utf8');
  await pg.evaluate(t => __fb.importJson(t, true), clean);
  const o2 = await pg.evaluate(() => { const S = __fb.S, b = S.blocks.find(isBelt); S.blocks.push({...b, id: uid++, mid: 0}); return __fb.build(true); });
  chk('export of a stacked factory: 0 duplicates', dups(o2) === 0);
  // real drag: belt A dropped on belt B must snap back to A's old cell (dragging over it is allowed)
  await pg.evaluate(t => __fb.importJson(t, true), clean);
  const g = await pg.evaluate(() => {
    const S = __fb.S, M = S.blocks.filter(b => isBelt(b) && !b.pu), k = new Map(M.map(b => [b.h + '|' + b.x + '|' + b.y, b]));
    const A = M.find(b => k.has(b.h + '|' + (b.x + 1) + '|' + b.y)), B = k.get(A.h + '|' + (A.x + 1) + '|' + A.y);
    view = 'F'; layer = A.h; V.z = Math.max(V.z, 24 / CELLS.F); V.ox = 400 - A.x * sc(); V.oy = 300 - A.y * sc(); all();
    const [ax, ay] = __fb.px(A.x, A.y), [bx, by] = __fb.px(B.x, B.y);
    return {ax, ay, bx, by, A: {id: A.id, x: A.x, y: A.y}, u: undoS.length};
  });
  await pg.mouse.move(g.ax, g.ay); await pg.mouse.down(); await pg.mouse.move((g.ax + g.bx) / 2, g.ay, {steps: 3}); await pg.mouse.move(g.bx, g.by, {steps: 3});
  const mid = await pg.evaluate(id => { const q = __fb.S.blocks.find(b => b.id === id); return {x: q.x, bad: !!(__fb.drag && __fb.drag.bad)}; }, g.A.id);
  await pg.mouse.up();
  const aft = await pg.evaluate(id => { const q = __fb.S.blocks.find(b => b.id === id); return {x: q.x, y: q.y, u: undoS.length}; }, g.A.id);
  chk('drag over a belt is allowed (ghost follows, flagged bad)', mid.x === g.A.x + 1 && mid.bad, JSON.stringify(mid));
  chk('release on a belt: back at the old cell, no undo entry', aft.x === g.A.x && aft.y === g.A.y && aft.u === g.u, JSON.stringify({aft, A: g.A, u: g.u}));
  chk('no page errors', errs.length === 0, errs.join('\n'));
} finally { await br.close(); }
process.exit(fail ? 1 : 0);
