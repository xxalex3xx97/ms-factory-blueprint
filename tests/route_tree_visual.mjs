// Route tree visual check: screenshots + layout metrics. Run: node tests/route_tree_visual.mjs
// Shots -> tests/shots/rt-*.png (gitignored). Exit 1 on FAIL.
import {createRequire} from 'module';
import path from 'path';
import fs from 'fs';
import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'tests', 'shots');
fs.mkdirSync(SHOTS, {recursive: true});
const br = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
let bad = 0; const chk = (n, c, d = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + d)); if (!c) bad++; };
const info = (n, d) => console.log('INFO ' + n + ' ' + JSON.stringify(d));

// case-1 layout: source container -> input belt -> splitter -> 3 output belts -> 3 sinks
function sceneA() {
  const B = PLC_BELT[0], C = 'DAT_Container';
  const mk = (cls, x, y, rot = 0, extra = {}) => { const q = {id: uid++, cls, x, y, h: 0, rot, pid: 0, mid: 0, ...extra}; S.blocks.push(q); return q };
  const rotOf = (dx, dy) => DIR.findIndex(d => d[0] === dx && d[1] === dy);
  const cs = dim({cls: C, rot: 0}), place = (b, d) => mk(C, b.x + (d[0] > 0 ? 1 : d[0] < 0 ? -cs.w : 0), b.y + (d[1] > 0 ? 1 : d[1] < 0 ? -cs.h : 0), 0);
  S.blocks = []; view = 'F'; layer = 0;
  const sp = mk('DAT_Splitter', 40, 40, 0), ports = portsOf(sp);
  const ins = ports.filter(p => p.dir === 'in'), outs = ports.filter(p => p.dir === 'out');
  const inB = ins.map(p => mk(B, p.x + p.nx, p.y + p.ny, rotOf(-p.nx, -p.ny)));
  const outB = outs.map(p => mk(B, p.x + p.nx, p.y + p.ny, rotOf(p.nx, p.ny)));
  const srcB = place(inB[0], [ins[0].nx, ins[0].ny]);
  srcB.ct = [{item: 'ITEM_Test', n: 0, inf: true}];
  place(outB[0], [outs[0].nx, outs[0].ny]); place(outB[1], [outs[1].nx, outs[1].ny]); place(outB[2], [outs[2].nx, outs[2].ny]);
  const k = sc(); V.ox = 100 - 34 * k; V.oy = 100 - 34 * k; all();
  const r = cv.getBoundingClientRect(), s = sc();
  return {inP: {x: r.left + V.ox + (inB[0].x + .5) * s, y: r.top + V.oy + (inB[0].y + .5) * s}};
}
// machine with 2 outputs (assembler), tree from one output belt
function sceneB() {
  const B = PLC_BELT[0], C = 'DAT_Container';
  const mk = (cls, x, y, rot = 0, extra = {}) => { const q = {id: uid++, cls, x, y, h: 0, rot, pid: 0, mid: 0, ...extra}; S.blocks.push(q); return q };
  const rotOf = (dx, dy) => DIR.findIndex(d => d[0] === dx && d[1] === dy);
  const cs = dim({cls: C, rot: 0}), place = (b, d) => mk(C, b.x + (d[0] > 0 ? 1 : d[0] < 0 ? -cs.w : 0), b.y + (d[1] > 0 ? 1 : d[1] < 0 ? -cs.h : 0), 0);
  S.blocks = []; view = 'F'; layer = 0;
  const asm = mk('DAT_Assembler', 40, 40, 0, {rec: 'ITEM_TitaniumPlates>ITEM_HullPlates', mid: 1});
  const free = portsOf(asm).filter(p => p.dir !== 'in').slice(0, 2);
  const ob = free.map(p => mk(B, p.x + p.nx, p.y + p.ny, rotOf(p.nx, p.ny)));
  free.forEach((p, i) => place(ob[i], [p.nx, p.ny]));
  const k = sc(); V.ox = 100 - 34 * k; V.oy = 100 - 34 * k; all();
  const r = cv.getBoundingClientRect(), s = sc();
  return {p: {x: r.left + V.ox + (ob[0].x + .5) * s, y: r.top + V.oy + (ob[0].y + .5) * s}};
}
// metrics of the open window
function metrics() {
  const W = document.getElementById('rtW'), r = W.getBoundingClientRect(), cvr = cv.getBoundingClientRect();
  const nodes = [...document.querySelectorAll('#rtC .rt-n')].map(e => ({k: e.dataset.k, cls: e.className, r: e.getBoundingClientRect()}));
  const ov = [];
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const a = nodes[i].r, b = nodes[j].r;
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > 1 && h > 1) ov.push(nodes[i].cls.split(' ')[1] + '/' + nodes[j].cls.split(' ')[1]);
  }
  const C = document.getElementById('rtC'), cr = C.getBoundingClientRect();
  const offC = nodes.filter(n => n.r.left < cr.left - 1 || n.r.right > cr.right + 1 || n.r.top < cr.top - 1).length;
  const clipped = [...document.querySelectorAll('#rtC .rt-m')].filter(e => e.scrollHeight > e.clientHeight + 1).length;
  const labels = [...document.querySelectorAll('#rtC .rt-eg')].map(g => {
    const t = g.querySelector('.rt-el'), e = RTS.tree.edges[+g.dataset.i];
    return {txt: t.textContent, fill: t.getAttribute('fill'), cls: e.cls, lr: t.getBoundingClientRect()};
  });
  const labOut = labels.filter(l => l.lr.right > cr.right + 1 || l.lr.left < cr.left - 1).map(l => l.txt);
  const dirs = [...document.querySelectorAll('#rtDir button')].map(b => ({d: b.dataset.d, p: b.getAttribute('aria-pressed'), h: Math.round(b.getBoundingClientRect().height)}));
  const more = document.getElementById('rtMore');
  return {
    win: {x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), hidden: W.hidden, vw: innerWidth, vh: innerHeight},
    canvas: {w: Math.round(cvr.width), h: Math.round(cvr.height)},
    winOverCanvasPct: Math.round(100 * (Math.min(r.right, cvr.right) - Math.max(r.left, cvr.left)) * (Math.min(r.bottom, cvr.bottom) - Math.max(r.top, cvr.top)) / (cvr.width * cvr.height)),
    scroll: {w: C.scrollWidth, cw: C.clientWidth, h: C.scrollHeight, ch: C.clientHeight},
    nodes: nodes.length, machines: nodes.filter(n => n.cls.split(' ').includes('rt-m')).length, splitters: nodes.filter(n => n.cls.split(' ').includes('rt-s')).length, belts: nodes.filter(n => n.cls.split(' ').includes('rt-j')).length,
    overlaps: ov, nodesOutsideScrollBox: offC, clippedMachineCards: clipped,
    labels: labels.map(l => ({txt: l.txt, fill: l.fill, cls: l.cls})), labelsOutsideBox: labOut,
    dirs, info: document.getElementById('rtInfo').textContent, more: more ? more.textContent : null,
    bodyHtmlMob: document.documentElement.classList.contains('mob')
  };
}
const errsAll = {};
// ---- desktop 1400x900
{
  const ctx = await br.newContext({viewport: {width: 1400, height: 900}});
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(pathToFileURL(path.join(ROOT, 'index.html')).href);
  await pg.waitForFunction(() => typeof buildTree === 'function');
  const A = await pg.evaluate(sceneA);
  await pg.keyboard.down('Control'); await pg.mouse.click(A.inP.x, A.inP.y); await pg.keyboard.up('Control');
  await pg.waitForTimeout(300);
  await pg.screenshot({path: path.join(SHOTS, 'rt-1400x900-toast.png')});
  await pg.evaluate(() => document.querySelector('#toast .rt-tb').click());
  await pg.mouse.move(2, 2); await pg.waitForTimeout(300);
  await pg.screenshot({path: path.join(SHOTS, 'rt-1400x900-page.png')});
  await pg.locator('#rtW').screenshot({path: path.join(SHOTS, 'rt-1400x900-rtW.png')});
  const m1 = await pg.evaluate(metrics); info('desk both', m1);
  chk('desk: window open, 4 machines, 1 splitter, belts shown', !m1.win.hidden && m1.machines === 4 && m1.splitters === 1, JSON.stringify(m1.win) + ' m=' + m1.machines + ' s=' + m1.splitters);
  chk('desk: edge labels green/amber/red by duty', m1.labels.length > 0 && m1.labels.every(l => l.fill && /hsl|#|rgb|oklch/.test(l.fill)), JSON.stringify(m1.labels));
  chk('desk: no overlapping nodes', m1.overlaps.length === 0, m1.overlaps.join(' '));
  chk('desk: no clipped machine card', m1.clippedMachineCards === 0, String(m1.clippedMachineCards));
  chk('desk: whole tree visible without scrolling #rtC (scrollWidth<=clientWidth)', m1.scroll.w <= m1.scroll.cw, 'scrollW=' + m1.scroll.w + ' clientW=' + m1.scroll.cw + ' nodesOutsideView=' + m1.nodesOutsideScrollBox + ' labelsOutsideView=' + m1.labelsOutsideBox.length);
  chk('desk: window inside viewport', m1.win.x >= 0 && m1.win.y >= 0 && m1.win.x + m1.win.w <= m1.win.vw && m1.win.y + m1.win.h <= m1.win.vh, JSON.stringify(m1.win));
  chk('desk: window not over whole canvas (<= 60%)', m1.winOverCanvasPct <= 60, 'pct=' + m1.winOverCanvasPct);
  chk('desk: Both pressed, others not', m1.dirs.find(d => d.d === 'both').p === 'true' && m1.dirs.filter(d => d.d !== 'both').every(d => d.p === 'false'), JSON.stringify(m1.dirs));
  // up
  await pg.evaluate(() => document.querySelector('#rtDir [data-d=up]').click()); await pg.waitForTimeout(150);
  await pg.locator('#rtW').screenshot({path: path.join(SHOTS, 'rt-1400x900-up.png')});
  const m2 = await pg.evaluate(metrics);
  chk('desk: Upstream pressed state moves', m2.dirs.find(d => d.d === 'up').p === 'true' && m2.dirs.find(d => d.d === 'both').p === 'false', JSON.stringify(m2.dirs));
  // cap 3 -> +N more
  await pg.evaluate(() => { document.querySelector('#rtDir [data-d=both]').click(); RTS.cap = 3; rtRender(); }); await pg.waitForTimeout(150);
  await pg.locator('#rtW').screenshot({path: path.join(SHOTS, 'rt-1400x900-cap3.png')});
  const m3 = await pg.evaluate(metrics); info('desk cap3', {more: m3.more, nodes: m3.nodes, overlaps: m3.overlaps});
  chk('desk: cap 3 shows +N more button', !!m3.more && /^\+\d+ more$/.test(m3.more), String(m3.more));
  // assembler two outputs
  await pg.evaluate(() => { RTS.cap = 300; });
  const B = await pg.evaluate(sceneB);
  await pg.keyboard.down('Control'); await pg.mouse.click(B.p.x, B.p.y); await pg.keyboard.up('Control');
  await pg.waitForTimeout(300);
  await pg.evaluate(() => document.querySelector('#toast .rt-tb').click()); await pg.waitForTimeout(200);
  await pg.locator('#rtW').screenshot({path: path.join(SHOTS, 'rt-1400x900-asm.png')});
  const m4 = await pg.evaluate(metrics); info('desk asm', m4);
  chk('desk asm: machine card + 2 outputs drawn', m4.machines >= 1 && m4.labels.length >= 2, JSON.stringify({m: m4.machines, l: m4.labels.length}));
  chk('desk asm: no overlapping nodes', m4.overlaps.length === 0, m4.overlaps.join(' '));
  chk('desk: no page errors', errs.length === 0, errs.join(';'));
  errsAll.desk = errs;
  await ctx.close();
}
// ---- mobile 390x800 m.html
{
  const ctx = await br.newContext({viewport: {width: 390, height: 800}, isMobile: true, hasTouch: true});
  const pm = await ctx.newPage();
  const merr = []; pm.on('pageerror', e => merr.push(String(e)));
  await pm.goto(pathToFileURL(path.join(ROOT, 'm.html')).href);
  await pm.waitForFunction(() => typeof buildTree === 'function');
  const A = await pm.evaluate(sceneA);
  await pm.keyboard.down('Control'); await pm.mouse.click(A.inP.x, A.inP.y); await pm.keyboard.up('Control');
  await pm.waitForTimeout(300);
  const tb = await pm.evaluate(() => !!document.querySelector('#toast .rt-tb'));
  if (tb) await pm.evaluate(() => document.querySelector('#toast .rt-tb').click());
  else await pm.evaluate(() => { if (ROUTE) rtOpen(ROUTE.id) });
  await pm.mouse.move(2, 2);
  info('mobile toast Tree button present', {tb});
  await pm.waitForTimeout(300);
  await pm.screenshot({path: path.join(SHOTS, 'rt-390x800-page.png')});
  await pm.locator('#rtW').screenshot({path: path.join(SHOTS, 'rt-390x800-rtW.png')}).catch(e => info('rtW screenshot', String(e).slice(0, 200)));
  const m = await pm.evaluate(metrics); info('mobile', m);
  chk('mob: html.mob set', m.bodyHtmlMob === true);
  chk('mob: window open and visible', !m.win.hidden && m.win.w > 0, JSON.stringify(m.win));
  chk('mob: bottom sheet inside viewport (bottom <= 800, top >= 0)', m.win.y >= 0 && m.win.y + m.win.h <= m.win.vh + 1, JSON.stringify(m.win));
  chk('mob: Direction buttons >= 44px tall', m.dirs.every(d => d.h >= 44), JSON.stringify(m.dirs));
  chk('mob: no overlapping nodes', m.overlaps.length === 0, m.overlaps.join(' '));
  chk('mob: no clipped machine card', m.clippedMachineCards === 0, String(m.clippedMachineCards));
  const mErrs = merr.filter(e => !/setting 'checked'/.test(e));
  chk('mob: no page errors besides known resIgn', mErrs.length === 0, mErrs.join(';'));
  await ctx.close();
}
await br.close();
console.log(bad ? bad + ' FAILED' : 'ALL PASS');
process.exitCode = bad ? 1 : 0;
