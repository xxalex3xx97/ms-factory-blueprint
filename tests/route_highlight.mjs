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
    const routeM = (id, m) => { view = 'F'; layer = 0; return routeOf(links(0), S.blocks, 0, id, m) };
    o.bPathIn = summ(routeM(inB[0].id, 'path'));
    o.bTreeIn = summ(routeM(inB[0].id, 'tree'));
    o.bPathBr = summ(routeM(outB[1].id, 'path'));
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
  chk('(b) path from out branch 1: has in-belt+that branch, NOT other out branches, 1 sink', R.bPathBr.cells.includes(R.bIds.in[0]) && R.bPathBr.cells.includes(R.bIds.out[1]) && !R.bPathBr.cells.includes(R.bIds.out[0]) && !R.bPathBr.cells.includes(R.bIds.out[2]) && R.bPathBr.snk.length === 1 && /^Path: /.test(R.bPathBr.toast), JSON.stringify(R.bPathBr));
  chk('(b) path from in-belt: exactly 1 of 3 out branches, 1 sink', R.bPathIn.snk.length === 1 && R.bIds.out.filter(i => R.bPathIn.cells.includes(i)).length === 1, JSON.stringify(R.bPathIn));
  chk('(b) tree from in-belt: all 3 branches + 3 sinks, toast says Full tree', R.bTreeIn.snk.length === 3 && R.bIds.out.every(i => R.bTreeIn.cells.includes(i)) && /^Full tree: /.test(R.bTreeIn.toast), JSON.stringify(R.bTreeIn));
  // (c)
  chk('(c) underground pair both cells in route', R.c.cells.includes(R.cIds.u1) && R.c.cells.includes(R.cIds.u2), JSON.stringify(R.c));
  // (d)
  chk('(d) loop terminates, 4 cells, no src/snk', R.d.n === 4 && R.d.src.length === 0 && R.d.snk.length === 0, JSON.stringify(R.d));
  // (e)
  chk('(e) toast matches from/to/belts', /^(Path|Full tree): from .+ to .+, \d+ belts$/.test(R.a.toast), R.a.toast);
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
  chk('ctrl+click belt: ROUTE set (3 belts) and toast shown', ui.on && ui.n === 3 && ui.shown && /^(Path|Full tree): from .+ to .+, 3 belts$/.test(ui.toast), JSON.stringify(ui));
  const pxl = await pg.evaluate(() => { const s = sc(); paint(); const g = (x, y) => [...cx.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data].join(','); const P = [V.ox + 201.3 * s, V.oy + 200.3 * s]; const on = g(...P); const keep = ROUTE; ROUTE = null; paint(); const off = g(...P); ROUTE = keep; paint(); return {on, off}; });
  chk('route belt pixel differs vs ROUTE=null', pxl.on !== pxl.off, JSON.stringify(pxl));
  await pg.keyboard.press('Escape');
  const esc = await pg.evaluate(() => ROUTE === null);
  chk('Escape clears ROUTE', esc, 'ROUTE still set');
  // replace on next ctrl+click; clear on empty ctrl+click; START marker on source; bay-square ctrl+click leaves ROUTE alone
  const ctl = async p => { await pg.keyboard.down('Control'); await pg.mouse.click(p.x, p.y); await pg.keyboard.up('Control') };
  const at = (gx, gy) => pg.evaluate(([x, y]) => { const s = sc(), r = cv.getBoundingClientRect(); return {x: r.left + V.ox + (x + .5) * s, y: r.top + V.oy + (y + .5) * s} }, [gx, gy]);
  await ctl(await at(201, 200));
  await ctl(await at(202, 200));
  chk('ctrl+click another belt replaces ROUTE (new id)', await pg.evaluate(() => ROUTE !== null && ROUTE.id === S.blocks.find(b => b.x === 202 && b.y === 200).id));
  await ctl(await at(205, 200));
  chk('ctrl+click empty cell clears ROUTE', await pg.evaluate(() => ROUTE === null));
  await pg.evaluate(() => { const cs = dim({cls: 'DAT_Container', rot: 0}); S.blocks.push({id: uid++, cls: 'DAT_Container', x: 200 - cs.w, y: 200, h: 0, rot: 0, pid: 0, mid: 0}); all() });
  await ctl(await at(201, 200));
  const mk = await pg.evaluate(() => {
    const s = sc(), cs = dim({cls: 'DAT_Container', rot: 0}), x0 = Math.round(V.ox + (200 - cs.w) * s), y0 = Math.round(V.oy + 200 * s), w = Math.ceil(4 * s), h = Math.ceil(cs.h * s);
    // count strongly green pixels (START stroke hsl(140,75%,52%) ~ rgb(41,224,102)) in the container's west-edge strip
    const greens = () => { paint(); const d = cx.getImageData(Math.round(x0 * dpr), Math.round(y0 * dpr), Math.ceil(w * dpr), Math.ceil(h * dpr)).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 150 && d[i + 1] > d[i] + 60 && d[i + 1] > d[i + 2] + 60) n++; return n };
    const keep = ROUTE, on = greens(); ROUTE = null; const off = greens(); ROUTE = keep; paint();
    return {on, off, src: keep ? keep.src.length : -1, s};
  });
  chk('START marker: extra green pixels on source container while ROUTE set', mk.src === 1 && mk.on > mk.off + 50, JSON.stringify(mk));
  // modes
  await pg.evaluate(() => { S.blocks = []; view = 'F'; layer = 0; const B = PLC_BELT[0]; [300, 301, 302].forEach(x => S.blocks.push({id: uid++, cls: B, x, y: 300, h: 0, rot: 0, pid: 0, mid: 0})); setRMode('path') });
  chk('setRMode(path) persists', await pg.evaluate(() => localStorage.getItem('ms.routeMode')) === 'path');
  await pg.evaluate(() => { const s = sc(); V.ox = 100 - 300 * s; V.oy = 100 - 300 * s; all() });
  const p2 = await pg.evaluate(() => { const s = sc(), r = cv.getBoundingClientRect(); return {x: r.left + V.ox + 301.5 * s, y: r.top + V.oy + 300.5 * s} });
  await pg.keyboard.down('Control'); await pg.mouse.click(p2.x, p2.y); await pg.keyboard.up('Control');
  chk('ctrl+click uses path mode', await pg.evaluate(() => ROUTE && ROUTE.mode === 'path' && /^Path: /.test(document.getElementById('toast').textContent)));
  await pg.keyboard.down('Control'); await pg.keyboard.down('Shift'); await pg.mouse.click(p2.x, p2.y); await pg.keyboard.up('Shift'); await pg.keyboard.up('Control');
  chk('shift+ctrl+click uses tree, RMODE unchanged', await pg.evaluate(() => ROUTE && ROUTE.mode === 'tree' && RMODE === 'path'));
  await pg.mouse.click(p2.x, p2.y + 120);   // plain click on empty ground clears the route
  chk('plain click on empty ground clears ROUTE', await pg.evaluate(() => ROUTE === null));
  await pg.keyboard.down('Control'); await pg.mouse.click(p2.x, p2.y); await pg.keyboard.up('Control');
  chk('ctrl+click sets ROUTE again', await pg.evaluate(() => ROUTE !== null));
  const cs0 = await pg.evaluate(() => sc());
  await pg.mouse.click(p2.x + cs0, p2.y);   // plain click on the next belt: selects it and clears the route
  chk('plain click on a belt clears ROUTE too', await pg.evaluate(() => ROUTE === null));
  await pg.keyboard.down('Control'); await pg.keyboard.down('Shift'); await pg.mouse.click(p2.x, p2.y); await pg.keyboard.up('Shift'); await pg.keyboard.up('Control');   // route back for the checks below
  await pg.evaluate(() => setRMode('tree'));
  chk('setRMode(tree) re-runs route + persists', await pg.evaluate(() => ROUTE.mode === 'tree' && localStorage.getItem('ms.routeMode') === 'tree'));
  // full tree continues THROUGH machines: C1 -> belts -> C2 -> belts -> C3. Path stops at C2; tree passes C2 (mid), second run lit, END = C3
  const T = await pg.evaluate(() => {
    const B = PLC_BELT[0], C = 'DAT_Container';
    const mk = (cls, x, y, rot = 0) => { const q = {id: uid++, cls, x, y, h: 0, rot, pid: 0, mid: 0}; S.blocks.push(q); return q };
    S.blocks = []; view = 'F'; layer = 0;
    const cw = dim({cls: C, rot: 0}).w;
    const c1 = mk(C, 0, 0), a1 = mk(B, cw, 0), a2 = mk(B, cw + 1, 0), c2 = mk(C, cw + 2, 0), b1 = mk(B, 2 * cw + 2, 0), b2 = mk(B, 2 * cw + 3, 0), c3 = mk(C, 2 * cw + 4, 0);
    const go = m => { const r = routeOf(links(0), S.blocks, 0, a1.id, m); return {cells: [...r.cells], snk: r.snk.map(x => x.id), mid: (r.mid || []).map(x => x.id), src: r.src.map(x => x.id)} };
    return {path: go('path'), tree: go('tree'), ids: {c1: c1.id, c2: c2.id, c3: c3.id, a1: a1.id, a2: a2.id, b1: b1.id, b2: b2.id}};
  });
  chk('path mode stops at the next machine', T.path.snk.length === 1 && T.path.snk[0] === T.ids.c2 && !T.path.cells.includes(T.ids.b1), JSON.stringify(T.path));
  chk('full tree goes through the machine to the next run', T.tree.cells.includes(T.ids.b1) && T.tree.cells.includes(T.ids.b2), JSON.stringify(T.tree));
  chk('full tree: C2 is a pass-through, END is C3', T.tree.mid.includes(T.ids.c2) && T.tree.snk.length === 1 && T.tree.snk[0] === T.ids.c3 && T.tree.src[0] === T.ids.c1, JSON.stringify(T.tree));
  await pg.evaluate(() => setRMode('path'));
  chk('chip toggles mode', await pg.evaluate(()=>{document.querySelector('[data-rtm=tree]').click();const ok=RMODE==='tree'&&document.querySelector('[data-rtm=tree]').getAttribute('aria-pressed')==='true';setRMode('path');return ok}));
  chk('no page errors', errs.length === 0, errs.join(';'));
} finally {
  await br.close();
}
console.log(bad ? bad + ' FAILED' : 'ALL PASS');
process.exitCode = bad ? 1 : 0;
