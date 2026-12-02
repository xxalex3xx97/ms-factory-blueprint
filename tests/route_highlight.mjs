// Ctrl-click route (js/route.js): routeOf chains through belts, splitters, undergrounds; cycles terminate; toast text. Run: node tests/route_highlight.mjs   Exit 1 on FAIL.
import {createRequire} from 'module';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const br = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
let bad = 0; const chk = (n, c, d = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + d)); if (!c) bad++; };
const pg = await (await br.newContext()).newPage();
const errs = []; pg.on('pageerror', e => errs.push(String(e)));
try {
  await pg.goto(pathToFileURL(path.join(ROOT, 'index.html')).href);
  await pg.waitForFunction(() => window.__fb && typeof routeOf === 'function' && typeof portsOf === 'function');
  const R = await pg.evaluate(() => {
    const B = PLC_BELT[0], U = PLC_UG[0], C = 'DAT_Container', o = {};
    const mk = (cls, x, y, rot = 0, extra = {}) => { const q = {id: uid++, cls, x, y, h: 0, rot, pid: 0, mid: 0, ...extra}; S.blocks.push(q); return q };
    const route = id => { view = 'F'; layer = 0; return routeOf(links(0), S.blocks, 0, id) };
    const summ = r => ({n: r.n, cells: [...r.cells].sort((a, b) => a - b), src: r.src.map(m => m.id), snk: r.snk.map(m => m.id), toast: routeToast(r)});
    const rotOf = (dx, dy) => DIR.findIndex(d => d[0] === dx && d[1] === dy);
    // container placed directly beyond belt cell b in direction d (touching it)
    const cs = dim({cls: C, rot: 0}), place = (b, d) => mk(C, b.x + (d[0] > 0 ? 1 : d[0] < 0 ? -cs.w : 0), b.y + (d[1] > 0 ? 1 : d[1] < 0 ? -cs.h : 0), 0);
    // (a) source container -> 3 belts -> sink container, start on the middle belt
    S.blocks = [];
    const cw = dim({cls: C, rot: 0}).w;
    const srcA = mk(C, 0, 0), a1 = mk(B, cw, 0), a2 = mk(B, cw + 1, 0), a3 = mk(B, cw + 2, 0), snkA = mk(C, cw + 3, 0);
    o.a = summ(route(a2.id));
    o.aOk = {src: srcA.id, snk: snkA.id, belts: [a1.id, a2.id, a3.id]};
    // (b) splitter: input belt (west) -> splitter -> 2 output belts (east) -> 2 sink containers; source container behind input
    S.blocks = [];
    const sp = mk('DAT_Splitter', 40, 40, 0);
    const ports = portsOf(sp);
    const ins = ports.filter(p => p.dir === 'in'), outs = ports.filter(p => p.dir === 'out');
    o.bPorts = {ins: ins.length, outs: outs.length, all: ports.length};
    const inB = ins.map(p => mk(B, p.x + p.nx, p.y + p.ny, rotOf(-p.nx, -p.ny)));
    const outB = outs.map(p => mk(B, p.x + p.nx, p.y + p.ny, rotOf(p.nx, p.ny)));
    const srcB = inB.length ? place(inB[0], [ins[0].nx, ins[0].ny]) : null;
    const snkB = outB.map((b, i) => place(b, [outs[i].nx, outs[i].ny]));
    o.bUp = summ(route(inB[0].id));
    o.bBranch = summ(route(outB[0].id));
    o.bIds = {src: srcB && srcB.id, in: inB.map(b => b.id), out: outB.map(b => b.id), sp: sp.id};
    // (c) underground pair in a line: in belt -> entrance -> exit -> out belt
    S.blocks = [];
    const u1 = mk(U, 60, 60, 0), u2 = mk(U, 63, 60, 0);
    u1.pu = u2.id; u2.pu = u1.id;
    const uIn = mk(B, 59, 60, 0), uOut = mk(B, 64, 60, 0);
    o.c = summ(route(uOut.id));
    o.cIds = {u1: u1.id, u2: u2.id};
    // (d) closed loop of 4 belts terminates
    S.blocks = [];
    const l1 = mk(B, 80, 80, 0), l2 = mk(B, 81, 80, 1), l3 = mk(B, 81, 81, 2), l4 = mk(B, 80, 81, 3);
    o.d = summ(route(l1.id));
    S.blocks = [];
    return o;
  });
  // (a)
  chk('(a) middle belt: 3 cells', R.a.n === 3 && R.a.cells.length === 3, JSON.stringify(R.a));
  chk('(a) src = source container, snk = sink container', R.a.src.length === 1 && R.a.src[0] === R.aOk.src && R.a.snk.length === 1 && R.a.snk[0] === R.aOk.snk, JSON.stringify(R.a));
  // (b)
  chk('(b) splitter ports found (1 in, 3 out as in catalog)', R.bPorts.ins === 1 && R.bPorts.outs === 3, JSON.stringify(R.bPorts));
  chk('(b) from input belt: snk = every output sink, all branch belts in cells', R.bUp.snk.length === 3 && R.bIds.out.every(i => R.bUp.cells.includes(i)), JSON.stringify(R.bUp));
  chk('(b) from one branch: upstream has splitter in-belt + source, not the other branch', R.bBranch.src.includes(R.bIds.src) && R.bBranch.cells.includes(R.bIds.in[0]) && !R.bBranch.cells.includes(R.bIds.out[1]), JSON.stringify(R.bBranch));
  // (c)
  chk('(c) underground pair both cells in route', R.c.cells.includes(R.cIds.u1) && R.c.cells.includes(R.cIds.u2), JSON.stringify(R.c));
  // (d)
  chk('(d) loop terminates, 4 cells, no src/snk', R.d.n === 4 && R.d.src.length === 0 && R.d.snk.length === 0, JSON.stringify(R.d));
  // (e)
  chk('(e) toast matches from/to/belts', /^from .+ to .+, \d+ belts$/.test(R.a.toast), R.a.toast);
  // UI: Ctrl+click a belt cell -> ROUTE set + toast; Esc -> cleared
  const pos = await pg.evaluate(() => {
    const B = PLC_BELT[0], s = sc();
    view = 'F'; layer = 0; S.blocks = [];
    [200, 201, 202].forEach((x, i) => S.blocks.push({id: uid++, cls: B, x, y: 200, h: 0, rot: 0, pid: 0, mid: 0}));
    V.ox = 100 - 200 * s; V.oy = 100 - 200 * s;
    all();
    const r = cv.getBoundingClientRect();
    return {x: r.left + V.ox + 201.5 * s, y: r.top + V.oy + 200.5 * s};
  });
  await pg.keyboard.down('Control');
  await pg.mouse.click(pos.x, pos.y);
  await pg.keyboard.up('Control');
  const ui = await pg.evaluate(() => ({on: ROUTE !== null, n: ROUTE && ROUTE.n, toast: document.getElementById('toast').textContent, shown: document.getElementById('toast').classList.contains('show')}));
  chk('ctrl+click belt: ROUTE set (3 belts) and toast shown', ui.on && ui.n === 3 && ui.shown && /^from .+ to .+, 3 belts$/.test(ui.toast), JSON.stringify(ui));
  const pxl = await pg.evaluate(() => { const s = sc(); paint(); const g = (x, y) => [...cx.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data].join(','); const P = [V.ox + 201.3 * s, V.oy + 200.3 * s]; const on = g(...P); const keep = ROUTE; ROUTE = null; paint(); const off = g(...P); ROUTE = keep; paint(); return {on, off}; });
  chk('route belt pixel differs vs ROUTE=null', pxl.on !== pxl.off, JSON.stringify(pxl));
  await pg.keyboard.press('Escape');
  const esc = await pg.evaluate(() => ROUTE === null);
  chk('Escape clears ROUTE', esc, 'ROUTE still set');
  chk('no page errors', errs.length === 0, errs.join(';'));
} finally {
  await br.close();
}
console.log(bad ? bad + ' FAILED' : 'ALL PASS');
process.exitCode = bad ? 1 : 0;
