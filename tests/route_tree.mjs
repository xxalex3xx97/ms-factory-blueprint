// Route tree (js/route_tree.js): buildTree fan-out, up/down, collapse, machine outputs, cap, loop, empty. Run: node tests/route_tree.mjs   Exit 1 on FAIL.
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
  await pg.waitForFunction(() => typeof buildTree === 'function');
  const R = await pg.evaluate(() => {
    const B = PLC_BELT[0], C = 'DAT_Container', o = {};
    const mk = (cls, x, y, rot = 0, extra = {}) => { const q = {id: uid++, cls, x, y, h: 0, rot, pid: 0, mid: 0, ...extra}; S.blocks.push(q); return q };
    const rotOf = (dx, dy) => DIR.findIndex(d => d[0] === dx && d[1] === dy);
    // container placed directly beyond belt cell b in direction d (touching it)
    const cs = dim({cls: C, rot: 0}), place = (b, d) => mk(C, b.x + (d[0] > 0 ? 1 : d[0] < 0 ? -cs.w : 0), b.y + (d[1] > 0 ? 1 : d[1] < 0 ? -cs.h : 0), 0);
    const reset = () => { S.blocks = []; view = 'F'; layer = 0 };
    const kinds = t => { const k = {}; t.nodes.forEach(n => k[n.kind] = (k[n.kind] || 0) + 1); return k };
    // (b) splitter: input belt (west) -> splitter -> 3 output belts (east) -> 3 sink containers; source container behind input (infinite pull at belt speed)
    const scenB = () => {
      reset();
      const sp = mk('DAT_Splitter', 40, 40, 0);
      const ports = portsOf(sp);
      const ins = ports.filter(p => p.dir === 'in'), outs = ports.filter(p => p.dir === 'out');
      const inB = ins.map(p => mk(B, p.x + p.nx, p.y + p.ny, rotOf(-p.nx, -p.ny)));
      const outB = outs.map(p => mk(B, p.x + p.nx, p.y + p.ny, rotOf(p.nx, p.ny)));
      const srcB = place(inB[0], [ins[0].nx, ins[0].ny]);
      srcB.ct = [{item: 'ITEM_Test', n: 0, inf: true}];
      const snkB = outB.map((b, i) => place(b, [outs[i].nx, outs[i].ny]));
      return {sp, inB, outB, srcB, snkB};
    };
    // case 1: fan-out from input belt, both directions
    let g = scenB();
    const t1 = buildTree(g.inB[0].id, 'both', 300, 0);
    const spId = 's' + g.sp.id;
    o.c1 = {kinds: kinds(t1), edges: t1.edges.length,
      outE: t1.edges.filter(e => e.a === spId).map(e => ({belts: e.belts.length, rate: e.rate})),
      inE: t1.edges.filter(e => e.b === spId).map(e => ({belts: e.belts.length, rate: e.rate})),
      cls: t1.edges.map(e => e.cls)};
    // case 2: upstream from first output belt
    g = scenB();
    const t2 = buildTree(g.outB[0].id, 'up');
    o.c2 = {ids: t2.nodes.map(n => n.id), src: 'm' + g.srcB.id, sinks: g.snkB.map(b => 'm' + b.id)};
    // case 3: downstream from input belt
    g = scenB();
    const t3 = buildTree(g.inB[0].id, 'down');
    o.c3 = {ids: t3.nodes.map(n => n.id), src: 'm' + g.srcB.id, sinks: g.snkB.map(b => 'm' + b.id), kinds: kinds(t3)};
    // case 4: collapse - source container, 10 belts east, sink container; start on 5th belt
    reset();
    const cw = dim({cls: C, rot: 0}).w;
    mk(C, 0, 0); const line = []; for (let i = 0; i < 10; i++) line.push(mk(B, cw + i, 0, 0)); mk(C, cw + 10, 0);
    const t4 = buildTree(line[4].id, 'both', 300, 0);
    o.c4 = {kinds: kinds(t4), edges: t4.edges.length, belts: t4.edges.reduce((a, e) => a + e.belts.length, 0)};
    // case 5: machine with 2 outputs, tree from one output belt
    reset();
    const asm = mk('DAT_Assembler', 40, 40, 0, {rec: 'ITEM_TitaniumPlates>ITEM_HullPlates', mid: 1});
    const ps = portsOf(asm);
    o.c5ports = ps.map(p => ({x: p.x, y: p.y, nx: p.nx, ny: p.ny, dir: p.dir}));
    const free = ps.filter(p => p.dir !== 'in').slice(0, 2);
    const ob = free.map(p => mk(B, p.x + p.nx, p.y + p.ny, rotOf(p.nx, p.ny)));
    free.forEach((p, i) => place(ob[i], [p.nx, p.ny]));
    const t5 = buildTree(ob[0].id, 'both', 300, 0);
    const an = t5.nodes.find(n => n.id === 'm' + asm.id) || null;
    o.c5 = {free: free.length, node: an ? {ins: Array.isArray(an.ins), f: an.f, cls: an.cls} : null,
      asmEdges: t5.edges.filter(e => e.a === 'm' + asm.id).length, kinds: kinds(t5)};
    // case 6: cap 3 on fan-out
    g = scenB();
    const t6 = buildTree(g.inB[0].id, 'both', 3, 0);
    const ids6 = new Set(t6.nodes.map(n => n.id));
    o.c6 = {nodes: t6.nodes.length, more: t6.more, endsOk: t6.edges.every(e => ids6.has(e.a) && ids6.has(e.b))};
    // case 7: 4-belt closed loop
    reset();
    const l1 = mk(B, 80, 80, 0), l2 = mk(B, 81, 80, 1), l3 = mk(B, 81, 81, 2), l4 = mk(B, 80, 81, 3);
    const t7 = buildTree(l1.id);
    o.c7 = {nodes: t7.nodes.length, more: t7.more, edges: t7.edges.length};
    // case 8: unknown belt id
    reset();
    o.c8 = {nodes: buildTree(999999).nodes.length};
    return o;
  });
  // 1
  chk('1 fan-out: node kinds {j:1,s:1,m:4}', JSON.stringify(R.c1.kinds) === JSON.stringify({j: 1, s: 1, m: 4}), JSON.stringify(R.c1.kinds));
  chk('1 fan-out: 5 edges', R.c1.edges === 5, 'edges=' + R.c1.edges);
  const outSum = R.c1.outE.reduce((a, e) => a + e.rate, 0), inRate = R.c1.inE.length ? R.c1.inE[0].rate : NaN;
  chk('1 fan-out: 3 splitter out-edges, 1 belt each, rate>0', R.c1.outE.length === 3 && R.c1.outE.every(e => e.belts === 1 && e.rate > 0), JSON.stringify(R.c1.outE));
  chk('1 fan-out: out-edge rates sum to in-edge rate (+-0.05)', Math.abs(outSum - inRate) <= 0.05, 'out=' + outSum + ' in=' + inRate);
  chk('1 fan-out: all edges dty-ok', R.c1.cls.every(c => c === 'dty-ok'), JSON.stringify(R.c1.cls));
  // 2
  chk('2 upstream: has source container, no sink', R.c2.ids.includes(R.c2.src) && !R.c2.sinks.some(s => R.c2.ids.includes(s)), JSON.stringify(R.c2));
  // 3
  chk('3 downstream: no source, 3 sink m nodes', !R.c3.ids.includes(R.c3.src) && R.c3.sinks.every(s => R.c3.ids.includes(s)) && R.c3.kinds.m === 3, JSON.stringify(R.c3));
  // 4
  chk('4 collapse: nodes j:1,m:2', JSON.stringify(R.c4.kinds) === JSON.stringify({j: 1, m: 2}), JSON.stringify(R.c4.kinds));
  chk('4 collapse: 2 edges', R.c4.edges === 2, 'edges=' + R.c4.edges);
  chk('4 collapse: edge belts total 10', R.c4.belts === 10, 'belts=' + R.c4.belts);
  // 5
  chk('5 machine 2 outputs: machine node has ins, f 0, dty-zero', !!R.c5.node && R.c5.node.ins === true && R.c5.node.f === 0 && R.c5.node.cls === 'dty-zero', JSON.stringify(R.c5));
  chk('5 machine 2 outputs: exactly 2 edges from machine', R.c5.asmEdges === 2, 'asmEdges=' + R.c5.asmEdges + ' ' + JSON.stringify(R.c5.kinds));
  // 6
  chk('6 cap 3: 3 nodes, more 3, edge endpoints shown', R.c6.nodes === 3 && R.c6.more === 3 && R.c6.endsOk, JSON.stringify(R.c6));
  // 7
  chk('7 loop terminates', R.c7.nodes >= 1 && R.c7.more === 0, JSON.stringify(R.c7));
  // 8
  chk('8 unknown id: 0 nodes', R.c8.nodes === 0, 'nodes=' + R.c8.nodes);
  chk('no page errors', errs.length === 0, errs.join(';'));
  console.log('c5 ports: ' + JSON.stringify(R.c5ports));
  // UI (slice 3): same case-1 layout, placed on screen
  const U = await pg.evaluate(() => {
    const B = PLC_BELT[0], C = 'DAT_Container';
    const mk = (cls, x, y, rot = 0) => { const q = {id: uid++, cls, x, y, h: 0, rot, pid: 0, mid: 0}; S.blocks.push(q); return q };
    const rotOf = (dx, dy) => DIR.findIndex(d => d[0] === dx && d[1] === dy);
    const cs = dim({cls: C, rot: 0}), place = (b, d) => mk(C, b.x + (d[0] > 0 ? 1 : d[0] < 0 ? -cs.w : 0), b.y + (d[1] > 0 ? 1 : d[1] < 0 ? -cs.h : 0), 0);
    S.blocks = []; view = 'F'; layer = 0;
    const sp = mk('DAT_Splitter', 40, 40, 0), ports = portsOf(sp);
    const ins = ports.filter(p => p.dir === 'in'), outs = ports.filter(p => p.dir === 'out');
    const inB = ins.map(p => mk(B, p.x + p.nx, p.y + p.ny, rotOf(-p.nx, -p.ny)));
    const outB = outs.map(p => mk(B, p.x + p.nx, p.y + p.ny, rotOf(p.nx, p.ny)));
    const srcB = place(inB[0], [ins[0].nx, ins[0].ny]);
    srcB.ct = [{item: 'ITEM_Test', n: 0, inf: true}];
    const snkB = outB.map((b, i) => place(b, [outs[i].nx, outs[i].ny]));
    const k = sc(); V.ox = 100 - 34 * k; V.oy = 100 - 34 * k; all();
    const at = b => { const r = cv.getBoundingClientRect(), s = sc(); return {x: r.left + V.ox + (b.x + .5) * s, y: r.top + V.oy + (b.y + .5) * s} };
    return {inP: at(inB[0]), og: {x: outB[0].x, y: outB[0].y}, snk: snkB.map(b => 'm' + b.id), src: 'm' + srcB.id};
  });
  const ctl = async p => { await pg.keyboard.down('Control'); await pg.mouse.click(p.x, p.y); await pg.keyboard.up('Control') };
  await ctl(U.inP);
  const u1 = await pg.evaluate(() => ({btn: !!document.querySelector('#toast .rt-tb'), hidden: document.getElementById('rtW').hidden}));
  chk('ui: ctrl+click belt -> #toast .rt-tb exists', u1.btn, JSON.stringify(u1));
  await pg.evaluate(() => document.querySelector('#toast .rt-tb').click());
  const u2 = await pg.evaluate(() => ({hidden: document.getElementById('rtW').hidden, m: document.querySelectorAll('#rtC .rt-m').length, eg: document.querySelectorAll('#rtC .rt-eg').length}));
  chk('ui: Tree button -> #rtW open, 4 .rt-m, 5 .rt-eg', !u2.hidden && u2.m === 4 && u2.eg === 5, JSON.stringify(u2));
  const id0 = await pg.evaluate(() => RTS.id);
  // the open window covers the canvas area it was placed over: pan the layout to the top-left so the 2nd belt is clickable
  const outP = await pg.evaluate(g => { const k = sc(), r = cv.getBoundingClientRect(); V.ox = 60 - 40 * k; V.oy = 60 - 40 * k; all(); return {x: r.left + V.ox + (g.x + .5) * k, y: r.top + V.oy + (g.y + .5) * k} }, U.og);
  await ctl(outP);
  const u3 = await pg.evaluate(p => ({id: RTS.id, hit: document.elementFromPoint(p.x, p.y)?.id || document.elementFromPoint(p.x, p.y)?.tagName}), outP);
  chk('ui: ctrl+click another belt -> RTS.id changes', u3.id !== id0 && u3.id != null, JSON.stringify({id0, id: u3.id, u3}));
  await pg.evaluate(() => document.querySelector('#rtDir [data-d=up]').click());
  const u4 = await pg.evaluate(snk => ({sinks: RTS.tree.nodes.filter(n => snk.includes(n.id)).length, dir: RTS.dir}), U.snk);
  chk('ui: Upstream -> no sink .m nodes', u4.sinks === 0 && u4.dir === 'up', JSON.stringify(u4));
  const u5 = await pg.evaluate(() => { const el = document.querySelector('#rtC .rt-m'), nd = RTS.tree.nodes.find(q => q.id === el.dataset.k); return {bid: nd && nd.bid} });
  await pg.evaluate(() => document.querySelector('#rtC .rt-m').click());
  const u6 = await pg.evaluate(() => [...sel]);
  chk('ui: click .rt-m -> sel has its block id', u5.bid != null && u6.includes(u5.bid), JSON.stringify({u5, sel: u6}));
  await pg.evaluate(() => document.querySelector('#rtC .rt-eg').dispatchEvent(new MouseEvent('mouseover', {bubbles: true})));
  const h1 = await pg.evaluate(() => RTHL ? RTHL.size : 0);
  await pg.evaluate(() => document.querySelector('#rtC .rt-eg').dispatchEvent(new MouseEvent('mouseout', {bubbles: true})));
  const h2 = await pg.evaluate(() => RTHL ? RTHL.size : 0);
  chk('ui: .rt-eg mouseover -> RTHL.size>0, mouseout clears', h1 > 0 && h2 === 0, JSON.stringify({h1, h2}));
  const rid = await pg.evaluate(() => ROUTE && ROUTE.id);
  await pg.evaluate(() => document.getElementById('rtW').dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true})));
  const e1 = await pg.evaluate(() => ({hidden: document.getElementById('rtW').hidden, route: ROUTE && ROUTE.id}));
  chk('ui: Escape in #rtW -> hidden, ROUTE unchanged', e1.hidden && e1.route === rid, JSON.stringify({rid, e1}));
  chk('ui: no page errors on index.html', errs.length === 0, errs.join(';'));
  // m.html load
  const pm = await (await br.newContext()).newPage();
  const merr = []; pm.on('pageerror', e => merr.push(String(e)));
  await pm.goto(pathToFileURL(path.join(ROOT, 'm.html')).href);
  await pm.waitForLoadState('load');
  const mh = await pm.evaluate(() => ({rtW: !!document.getElementById('rtW'), rtB: !!document.getElementById('rtB'), rtC: !!document.getElementById('rtC')}));
  chk('m.html: #rtW #rtB #rtC exist', mh.rtW && mh.rtB && mh.rtC, JSON.stringify(mh));
  // known pre-existing: boot.js:5 $("resIgn").checked on m.html (null element) -> "Cannot set properties of null (setting 'checked')"
  const known = merr.filter(e => /setting 'checked'/.test(e)), other = merr.filter(e => !/setting 'checked'/.test(e));
  chk('m.html: no pageerror other than known boot.js resIgn', other.length === 0, other.join(';'));
  console.log('m.html known resIgn pageerrors (ignored): ' + known.length + (known.length ? ' ' + known.join(';') : ''));
} finally {
  await br.close();
}
console.log(bad ? bad + ' FAILED' : 'ALL PASS');
process.exitCode = bad ? 1 : 0;
