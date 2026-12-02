// Duty cycle: machine output = recipe rate x supply utilisation f (links1 flow + machRate). Hand fixtures: assembler + belts into its ports, supply injected via links1(L, inj); case 6 = planner layout at full supply.
// Run: node tests/duty_cycle.mjs   Exit 1 on FAIL or page error.
import {createRequire} from 'module';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const br = await chromium.launch({executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--js-flags=--max-old-space-size=8192']});
const pg = await (await br.newContext()).newPage();
const errs = [];
pg.on('pageerror', e => errs.push(e.message));
await pg.goto(pathToFileURL(ROOT + '/index.html').href + '?engine=cmp');
await pg.waitForFunction(() => window.__fb && typeof placerLayout === 'function' && typeof links1 === 'function' && typeof theoProd === 'function' && typeof machRate === 'function');
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++ };
const R = await pg.evaluate(() => {
  const ASM = 'DAT_Assembler';
  const beltCls = 'DAT_ConveyorBelt';
  const vr = v => DIR.findIndex(d => d[0] === v[0] && d[1] === v[1]);
  const recs = recsOf(def(ASM)).filter(q => q.t > 0);
  const place = list => { S.blocks = list.map((b, i) => ({id: i + 1, cls: b.cls, x: b.x, y: b.y, h: 0, rot: b.rot || 0, pid: 0, rec: b.rec})); return S.blocks };
  const ports = m => portsOf(m).filter(p => p.en);
  const cell = p => (p.x + p.nx) + ',' + (p.y + p.ny);
  const inBelt = p => ({cls: beltCls, x: p.x + p.nx, y: p.y + p.ny, rot: vr([-p.nx, -p.ny])});
  const occ = b => { const d = dim(b), s = new Set(); for (let i = 0; i < d.w; i++) for (let j = 0; j < d.h; j++) s.add((b.x + i) + ',' + (b.y + j)); return s };
  // one assembler at 0,0 with a belt into each port picked by sel; returns belt ids
  const fx = (rec, sel) => { const m0 = {cls: ASM, x: 0, y: 0, rec: rk(rec)}; place([m0]); const pick = sel(ports(S.blocks[0])); place([m0, ...pick.map(inBelt)]); return pick.map((_, i) => i + 2) };
  const out = {};
  // 1) 1-input, supply 25% of need
  const R1 = recs.find(q => q.i.length === 1), need1 = pm(R1.i[0][1], R1.t);
  let ids = fx(R1, P => [P[0]]);
  out.c1 = links1(0, [{id: ids[0], item: R1.i[0][0], rate: 0.25 * need1}]).f.get(1);
  // 2) no source
  fx(R1, P => [P[0]]);
  out.c2 = links1(0).f.get(1);
  // 3) 2-input: item A at 25% of need, item B at 50% of need -> f = min = 0.25
  const R2 = recs.find(q => q.i.length === 2);
  ids = fx(R2, P => [P[0], P[1]]);
  const [n0, n1] = [pm(R2.i[0][1], R2.t), pm(R2.i[1][1], R2.t)];
  out.c3 = links1(0, [{id: ids[0], item: R2.i[0][0], rate: 0.25 * n0}, {id: ids[1], item: R2.i[1][0], rate: 0.5 * n1}]).f.get(1);
  // 4) chain: A starved (25% of its 1-input need) -> one belt -> B; B's other inputs fed at 101% of need, so B's f = A's output / B's need
  const RA = recs.find(a => a.i.length <= 2 && recs.some(b => b !== a && b.i.length <= 2 && b.i.some(x => x[0] === a.o[0])));
  const RB = recs.find(b => b !== RA && b.i.length <= 2 && b.i.some(x => x[0] === RA.o[0]));
  if (!RA || !RB) return {err: 'no recipe pair for chain case'};
  const A0 = {cls: ASM, x: 0, y: 0, rec: rk(RA)};
  place([A0]); const PA = ports(S.blocks[0]);
  let found = null;
  for (let dx = -8; dx <= 8 && !found; dx++) for (let dy = -8; dy <= 8 && !found; dy++) {
    if (dx === 0 && dy === 0) continue;
    const B0 = {cls: ASM, x: dx, y: dy, rec: rk(RB)};
    place([A0, B0]); const PB = ports(S.blocks[1]), oA = occ(S.blocks[0]), oB = occ(S.blocks[1]);
    for (const p of PA) {
      const c = cell(p);
      const q = PB.find(q => cell(q) === c && q.nx === -p.nx && q.ny === -p.ny);
      if (!q || oA.has(c) || oB.has(c)) continue;
      const used = new Set([c]);
      const aIn = PA.filter(x => x !== p && !oB.has(cell(x)) && !used.has(cell(x)) && !oA.has(cell(x))).slice(0, RA.i.length);
      if (aIn.length < RA.i.length) continue;
      aIn.forEach(x => used.add(cell(x)));
      const extra = PB.filter(x => x !== q && !oA.has(cell(x)) && !oB.has(cell(x)) && !used.has(cell(x))).slice(0, RB.i.length - 1);
      if (extra.length < RB.i.length - 1) continue;
      found = {p, c, aIn, B0, extra};
      break;
    }
  }
  if (!found) return {err: 'no chain geometry'};
  const chain = {cls: beltCls, x: found.p.x + found.p.nx, y: found.p.y + found.p.ny, rot: vr([found.p.nx, found.p.ny])};
  const aBelts = found.aIn.map(inBelt), nA = aBelts.length;
  place([A0, found.B0, chain, ...aBelts, ...found.extra.map(inBelt)]);
  const needX = pm(RB.i.find(x => x[0] === RA.o[0])[1], RB.t);
  // A: first input 25% of need (starved), other inputs 101% (not limiting); B: other inputs 101%
  const inj = RA.i.map((x, k) => ({id: 3 + k + 1, item: x[0], rate: (k === 0 ? 0.25 : 1.01) * pm(x[1], RA.t)}));
  RB.i.filter(x => x[0] !== RA.o[0]).forEach((x, k) => inj.push({id: 3 + nA + 1 + k, item: x[0], rate: 1.01 * pm(x[1], RB.t)}));
  const Kc = links1(0, inj);
  const actA = machRate(S.blocks[0], Kc).act;
  out.c4 = {fA: Kc.f.get(1), fB: Kc.f.get(2), actB: machRate(S.blocks[1], Kc).act, expB: r2(pm(RB.o[1], RB.t) * Math.min(1, actA / needX))};
  // 5) unconnected machine: no belts at all
  place([{cls: ASM, x: 0, y: 0, rec: rk(R1)}]);
  const K5 = links1(0), T5 = theoProd(false);
  out.c5 = {f: K5.f.get(1), act: machRate(S.blocks[0], K5).act, byType: (T5.byType || {})[ASM] || 0, byItem: (T5.byItem || {})[R1.o[0]] || 0, fullType: (T5.fullType || {})[ASM] || 0};
  // 6) planner layout at full supply: theoProd byItem vs sum of machine act
  const name = 'Nickel Plates', rate = 31, rec = [].concat(...Object.values(RECS)).find(q => plnNm(q.o[0]) === name), item = rec.o[0], key = rk(rec);
  const P = plan(item, rate, 1, {}, {[item]: key}, {proto: false, enr: false, obs: false});
  const L = placerLayout(P, item, 1, 1, {box: 'DAT_Container_2', mod: false, dock: {in: null, out: 'nrm'}, bk: 'BPO_Station_02'});
  if (!L.ok) return {err: 'layout refused: ' + L.why};
  const T = L.tile, all = [...T.blocks, ...T.ms];
  S.blocks = all.map((b, i) => ({id: i + 1, cls: b.cls, x: b.x, y: b.y, h: 0, rot: b.rot, pid: 0, off: b.off, ct: b.ct ? b.ct.map(q => ({...q})) : undefined, rec: b.rec}));
  const K6 = links1(0), T6 = theoProd(false);
  const outM = S.blocks.filter(m => isM(m) && !isBelt(m) && !isStore(m) && recOf(m) && recOf(m).o[0] === item);
  out.c6 = {theo: (T6.byItem || {})[item] || 0, sum: outM.reduce((a, m) => a + machRate(m, K6).act, 0), n: outM.length, fMin: outM.length ? Math.min(...outM.map(m => K6.f.get(m.id))) : null};
  // every recipe machine in the planner layout: f < 1 = false alarm (fully supplied layout must be all green)
  const fOf = m => K6.f.has(m.id) ? K6.f.get(m.id) : 1;
  out.c6.low = S.blocks.filter(m => isM(m) && !isBelt(m) && !isStore(m) && recOf(m) && fOf(m) < 1 - 1e-9).map(m => m.cls + '@' + m.id + ' f=' + fOf(m));
  out.c6.nM = S.blocks.filter(m => isM(m) && !isBelt(m) && !isStore(m) && recOf(m)).length;
  // theoretical window numbers for this layout
  thRun(); thDraw();
  out.c6.thCls = [...document.querySelectorAll('#thNow b')].map(e => e.className);
  return out;
});
console.log(JSON.stringify(R));
if (R.err) { check(false, R.err) } else {
  check(Math.abs(R.c1 - 0.25) <= 0.01, 'case 1: 1-input assembler fed 25% of need -> f ' + R.c1 + ' (0.25)');
  check(R.c2 === 0, 'case 2: no source -> f ' + R.c2 + ' (0)');
  check(Math.abs(R.c3 - 0.25) <= 0.01, 'case 3: two inputs 25% / 50% of need -> f ' + R.c3 + ' (0.25)');
  check(Math.abs(R.c4.fA - 0.25) <= 0.01, 'case 4: starved A f ' + R.c4.fA + ' (0.25)');
  check(Math.abs(R.c4.actB - R.c4.expB) <= 0.01, 'case 4: chained B act ' + R.c4.actB + ' = expected ' + R.c4.expB);
  check(R.c5.f === 0 && R.c5.act === 0 && R.c5.byType === 0 && R.c5.byItem === 0, 'case 5: unconnected machine f 0, act 0, theoProd 0 ' + JSON.stringify(R.c5));
  check(R.c5.fullType > 0, 'case 5: starved/unconnected theoProd byType 0 but nameplate fullType ' + R.c5.fullType + ' > 0');
  check(R.c6.n > 0&& Math.abs(R.c6.theo - R.c6.sum) <= 0.01 * Math.max(1, R.c6.sum), 'case 6: theoProd byItem ' + R.c6.theo + ' = sum machRate act ' + R.c6.sum.toFixed(2) + ' (' + R.c6.n + ' machines)');
  check(R.c6.low.length === 0, 'case 6 fully supplied planner layout: every machine f=1 (' + R.c6.nM + ' machines); f<1: ' + JSON.stringify(R.c6.low));
  check(R.c6.thCls.length > 0 && R.c6.thCls.every(c => c === 'dty-ok'), 'case 6 theoretical window numbers all dty-ok: ' + JSON.stringify(R.c6.thCls));
}

// ---- requirements 2-4: inspector text + span classes, theoretical window DOM, CSS classes
const D = await pg.evaluate(() => {
  const ASM = 'DAT_Assembler', beltCls = 'DAT_ConveyorBelt';
  const vr = v => DIR.findIndex(d => d[0] === v[0] && d[1] === v[1]);
  const recs = recsOf(def(ASM)).filter(q => q.t > 0);
  const R1 = recs.find(q => q.i.length === 1), need1 = pm(R1.i[0][1], R1.t), full1 = pm(R1.o[1], R1.t);
  const place = list => { S.blocks = list.map((b, i) => ({id: i + 1, cls: b.cls, x: b.x, y: b.y, h: 0, rot: b.rot || 0, pid: 0, rec: b.rec})); return S.blocks };
  const inBelt = p => ({cls: beltCls, x: p.x + p.nx, y: p.y + p.ny, rot: vr([-p.nx, -p.ny])});
  const m0 = {cls: ASM, x: 0, y: 0, rec: rk(R1)};
  place([m0]); const P = portsOf(S.blocks[0]).filter(p => p.en);
  place([m0, inBelt(P[0])]);           // machine id 1, belt id 2
  const realLinks = links;
  // CSS: computed colour of a probe span per class (file:// sheets are not readable via cssRules)
  const probe = c => { const e = document.createElement('span'); if (c) e.className = c; e.textContent = '1'; document.body.appendChild(e); const col = getComputedStyle(e).color; e.remove(); return col };
  const cssCols = ['dty-ok', 'dty-part', 'dty-zero'].map(probe), plain = probe('');
  const cssHas = c => cssCols[['dty-ok', 'dty-part', 'dty-zero'].indexOf(c)] !== plain && new Set(cssCols).size === 3;
  const feed = inj => { links = L => links1(L, inj); sel = new Set([1]); view = 'F'; layer = 0; panel(); const ins = document.getElementById('insp'); return {txt: ins.innerText, spans: [...ins.querySelectorAll('[class^="dty-"]')].map(e => [e.className, e.textContent])} };
  const out = {css: ['.dty-ok', '.dty-part', '.dty-zero'].map(c => [c, cssHas(c)]), full1};
  out.part = feed([{id: 2, item: R1.i[0][0], rate: 0.25 * need1}]);
  out.zero = feed([]);
  links = realLinks;
  // theoretical window: unconnected machine (zero) -> red 0 for its output item
  place([m0]); thRun(); $('dTheo').hidden = false; thDraw();
  out.theo = [...document.querySelectorAll('#thNow b, #thMt b')].map(e => [e.className, e.textContent]);
  $('dTheo').hidden = true; sel = new Set();
  return out;
});
console.log(JSON.stringify(D));
{
  const full = D.full1, ok = (a, m) => check(a, m);
  ok(D.css.every(x => x[1]), 'req 3 CSS classes .dty-ok/.dty-part/.dty-zero exist: ' + JSON.stringify(D.css));
  const pTxt = 'running 25% (' + Math.round(full * 0.25 * 100) / 100 + ' of ' + full + ' /min)';
  ok(D.part.txt.includes(pTxt), 'req 4 partial inspector text "' + pTxt + '" present: ' + JSON.stringify(D.part.txt.match(/running[^\n]*/)));
  ok(D.part.spans.some(s => s[0] === 'dty-part' && s[1] === '25%'), 'req 2/3 partial "25%" span class dty-part: ' + JSON.stringify(D.part.spans));
  ok(D.part.spans.every(s => /^[\d.]+%?$/.test(s[1])), 'req 3 duty-coloured spans wrap numbers only: ' + JSON.stringify(D.part.spans));
  const zTxt = 'stopped: no supply (0 of ' + full + ' /min)';
  ok(D.zero.txt.includes(zTxt), 'req 4 zero inspector text "' + zTxt + '" present: ' + JSON.stringify(D.zero.txt.match(/stopped[^\n]*/)));
  ok(D.zero.spans.some(s => s[0] === 'dty-zero' && s[1] === '0'), 'req 2/3 zero span class dty-zero "0": ' + JSON.stringify(D.zero.spans));
  ok(D.theo.some(s => s[0].includes('dty-zero') && s[1] === '0'), 'req 2 theoretical unconnected -> red 0 (dty-zero): ' + JSON.stringify(D.theo));
}
// ---- req 1 visual: flow view with the 25% fixture (machine label + belt load); PNG path printed for a human read
await pg.evaluate(() => {
  const ASM = 'DAT_Assembler', beltCls = 'DAT_ConveyorBelt';
  const vr = v => DIR.findIndex(d => d[0] === v[0] && d[1] === v[1]);
  const R1 = recsOf(def(ASM)).filter(q => q.t > 0).find(q => q.i.length === 1), need1 = pm(R1.i[0][1], R1.t);
  const m0 = {cls: ASM, x: 0, y: 0, rec: rk(R1)};
  S.blocks = [{id: 1, cls: ASM, x: 0, y: 0, h: 0, rot: 0, pid: 0, rec: m0.rec}];
  const p = portsOf(S.blocks[0]).filter(q => q.en)[0];
  S.blocks.push({id: 2, cls: beltCls, x: p.x + p.nx, y: p.y + p.ny, h: 0, rot: vr([-p.nx, -p.ny]), pid: 0});
  const inj = [{id: 2, item: R1.i[0][0], rate: 0.25 * need1}];
  window.__dtyLinks = links; links = L => links1(L, inj); view = 'F'; layer = 0; sel = new Set(); all();
});
await pg.waitForTimeout(400);
const shot = path.join(process.env.TEMP || '/tmp', 'duty_flow_' + process.pid + '.png');
await pg.screenshot({path: shot});
await pg.evaluate(() => { links = window.__dtyLinks });
console.log('SHOT ' + shot);
check(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await br.close();
console.log(fails ? fails + ' FAIL' : 'ALL PASS');
process.exit(fails || errs.length ? 1 : 0);
