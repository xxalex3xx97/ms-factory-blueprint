// Analyzer window: cost to build, energy needed/produced (theoretical + live), scope, UI refresh. Logic = js/analyzer.js, UI = js/analyzer_ui.js, sim hooks = js/sim.js (f, wacc, pws).
// Run: node tests/analyzer.mjs   Exit 1 on FAIL.
import {createRequire} from 'module';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const PAGE = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html')).href + '?engine=old';
let total = 0; const fails = [], errs = [];
const chk = (n, c, d = '') => { total++; if (!c) fails.push(n + ' ' + d); console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + d)); };
const br = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
try {
  const ctx = await br.newContext({viewport: {width: 1280, height: 800}});
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); pg.on('dialog', d => d.dismiss().catch(() => {}));
  await pg.goto(PAGE);
  await pg.waitForFunction(() => typeof anaCost === 'function' && typeof simInit === 'function');

  // pure logic (page globals)
  const logic = await pg.evaluate(() => {
    const out = [];
    const t = (n, f) => { try { const r = f(); out.push([n, r === true, r === true ? '' : JSON.stringify(r)]); } catch (e) { out.push([n, false, 'throw ' + e.message]); } };
    const sum = c => c.reduce((a, x) => a + x[1], 0);
    const near = (a, b) => Math.abs(a - b) < 1e-9;
    const mk = (id, cls, x, y, h = 0, rec) => { const b = {id, cls, x, y, h, rot: 0, pid: 0, mid: 0}; if (rec) b.rec = rec; return b; };
    const bl = CATALOG.blocks.find(b => b.cost && b.cost.length && !/Solar/.test(b.name)).class;
    const mac = CATALOG.buildables.find(d => d.cost && d.cost.length && isM({cls: d.id})).id;
    const pm1d = CATALOG.buildables.find(d => d.stats && d.stats.ConsumePower && recsOf(def(d.id)).some(r => r.i.length && r.t > 0));
    const pm0d = CATALOG.buildables.find(d => d.stats && d.stats.ConsumePower && recsOf(def(d.id)).some(r => !r.i.length && r.t > 0));
    if (!pm1d || !pm0d) return {fixture: 'no input-recipe or no-input-recipe machine found'};
    const pm1 = pm1d.id, pm1rec = rk(recsOf(def(pm1)).find(r => r.i.length && r.t > 0));
    const pm0 = pm0d.id, pm0rec = rk(recsOf(def(pm0)).find(r => !r.i.length && r.t > 0));
    const mc = def(mac).cost, bc = def(bl).cost;
    const SOL1 = CATALOG.blocks.find(b => b.name === "BPO_SolarPanelBlock").class, SOL2 = CATALOG.blocks.find(b => b.name === "BPO_SolarPanelBlock_02").class;

    // 1-3 cost
    let list = [mk(1, mac, 0, 0), mk(2, bl, 5, 0), mk(3, bl, 10, 0)];
    S.blocks = list; sel = new Set(); layer = 0;
    t('1 cost F excl = machines', () => near(anaCost(list, 'F', false).total, sum(mc)) || {v: anaCost(list, 'F', false).total, exp: sum(mc)});
    t('1 cost F incl = machines+blocks', () => near(anaCost(list, 'F', true).total, sum(mc) + 2 * sum(bc)) || {v: anaCost(list, 'F', true).total});
    t('2 cost L excl = blocks', () => near(anaCost(list, 'L', false).total, 2 * sum(bc)) || {v: anaCost(list, 'L', false).total});
    t('2 cost L incl = F incl', () => near(anaCost(list, 'L', true).total, anaCost(list, 'F', true).total) || {v: anaCost(list, 'L', true).total});
    const lcb = [...list, mk(4, 'DAT_LargeConveyorBelt', 15, 0)];
    t('3 noData for LargeConveyorBelt', () => anaCost(lcb, 'F', false).noData.size === 1 && near(anaCost(lcb, 'F', false).total, sum(mc)) || {nd: anaCost(lcb, 'F', false).noData.size});

    // 4 generation
    const gl = [mk(10, SOL1, 20, 0), mk(11, SOL1, 21, 0), mk(12, SOL1, 22, 0), mk(13, SOL2, 23, 0), mk(14, SOL2, 24, 0), mk(15, 'DAT_ReactorMachine', 25, 0)];
    const rg = def('DAT_ReactorMachine').stats.GeneratesPower;
    t('4 gen = 3*40+2*160+reactor', () => anaGen(gl) === 3 * 40 + 2 * 160 + rg && anaGen(gl) === 488 || {v: anaGen(gl), rg});

    // 5 scope
    const solar = mk(7, SOL1, 30, 0, 1);
    S.blocks = [mk(2, bl, 5, 0, 0), solar]; layer = 0;
    sel = new Set([7]);
    t('5 scope sel = 1', () => anaScope('sel', false).length === 1 || {n: anaScope('sel', false).length});
    sel = new Set();
    t('5 scope all excl other floor', () => anaScope('all', false).length === 1 && anaScope('all', false).every(b => b.id !== 7) || {n: anaScope('all', false).length});
    t('5 scope all floors incl', () => anaScope('all', true).length === 2 || {n: anaScope('all', true).length});

    // 5b selection + ext: Layout block -> machines on it; Factory machine -> blocks it touches
    const fb = CATALOG.blocks.find(b => b.cost && b.cost.length && !b.nofloor && !/Solar/.test(b.name)).class;
    S.blocks = [mk(2, fb, 5, 0, 0), mk(1, mac, FC * 5 + 2, 2, 0), mk(9, mac, 900, 900, 0)]; layer = 0; view = 'L'; sel = new Set([2]);
    const ids = l => l.map(b => b.id).sort().join();
    t('5b L sel + ext adds machine on block', () => ids(anaScope('sel', false, true)) === '1,2' || ids(anaScope('sel', false, true)));
    t('5b L sel no ext = block only', () => ids(anaScope('sel', false, false)) === '2' || ids(anaScope('sel', false, false)));
    view = 'F'; sel = new Set([1]);
    t('5b F sel + ext adds touched block', () => ids(anaScope('sel', false, true)) === '1,2' || ids(anaScope('sel', false, true)));
    sel = new Set([9]);
    t('5b F sel off-block machine adds nothing', () => ids(anaScope('sel', false, true)) === '9' || ids(anaScope('sel', false, true)));
    view = 'L'; sel = new Set();

    // 6 f / need
    S.blocks = [mk(1, pm1, 0, 0, 0, pm1rec)]; sel = new Set(); layer = 0;
    const P1 = theoProd(true);
    t('6 f is Map', () => P1.f instanceof Map || {type: typeof P1.f});
    t('6 input machine f=0', () => P1.f.get(1) === 0 || {f: P1.f.get(1)});
    t('6 input machine avg=0, full=ConsumePower', () => { const N = anaNeed(S.blocks, P1.f); return (N.avg === 0 && N.full === def(pm1).stats.ConsumePower) || N; });
    t('6 theoProd keys kept', () => ['byItem', 'byType', 'count'].every(k => Object.keys(P1).includes(k)) || Object.keys(P1));
    t('6 theoProd(false).f is Map', () => theoProd(false).f instanceof Map || {});
    S.blocks = [mk(1, pm0, 0, 0, 0, pm0rec)];
    const P0 = theoProd(true);
    t('6 no-input machine f=1', () => P0.f.get(1) === 1 || {f: P0.f.get(1)});
    t('6 no-input machine avg=ConsumePower', () => { const N = anaNeed(S.blocks, P0.f); return near(N.avg, def(pm0).stats.ConsumePower) || N; });

    // 7 live exact
    S.blocks = [mk(1, pm0, 0, 0, 0, pm0rec)];
    simInit({});
    const c = def(pm0).stats.ConsumePower;
    SIM.pws = [{t: 5, w: new Map([[1, 5]])}, {t: 10, w: new Map([[1, 0]])}, {t: 15, w: new Map([[1, 2]])}];
    t('7 live exact series', () => { const L = anaLive(S.blocks); return (L.length === 3 && L.every((p, i) => p.t === [5, 10, 15][i]) && near(L[0].need, c) && near(L[1].need, 0) && near(L[2].need, c * 2 / 5)) || L; });

    // 7b a cycle that ends and restarts mid-tick, then blocks at the end of the tick, still counts as working
    S.blocks = [mk(1, pm0, 0, 0, 0, pm0rec)]; simInit({});
    { const M = SIM.M.get(1); M.T = SIM_DT * 0.4; for (let i = 0; i < 5; i++) { M.out = 0; simTick(); } t('7b blocked-at-end tick counted working', () => { const w = SIM.pws[SIM.pws.length - 1].w.get(1); return (M.st === 'blocked' && w === 5) || {st: M.st, w}; }); }

    // 8 engine
    S.blocks = [mk(1, pm0, 0, 0, 0, pm0rec), mk(2, pm1, 5, 0, 0, pm1rec)];
    const nameplate = S.blocks.reduce((a, b) => a + def(b.cls).stats.ConsumePower, 0);
    simInit({});
    simRun(60);
    t('8 pws after 60 ticks', () => SIM.pws.length === 12 && SIM.pws[SIM.pws.length - 1].t === 60 || {n: SIM.pws.length});
    t('8 w in 0..5', () => SIM.pws.every(p => [...p.w.values()].every(k => k >= 0 && k <= 5)) || 'out of range');
    t('8 need in 0..nameplate', () => anaLive(S.blocks).every(p => p.need >= 0 && p.need <= nameplate + 1e-9) || anaLive(S.blocks));
    simRun(700);
    t('8 pws capped at 120', () => SIM.pws.length === 120 || {n: SIM.pws.length});
    simReset();
    t('8 simReset clears pws', () => SIM.pws.length === 0 || {n: SIM.pws.length});

    // 9 no sim
    SIM = null;
    t('9 no sim = []', () => { const L = anaLive(S.blocks); return (Array.isArray(L) && L.length === 0) || L; });
    return out;
  });
  if (logic.fixture) chk('fixture', false, logic.fixture);
  else for (const [n, ok, d] of logic) chk(n, ok, d);

  // 10 UI (real clicks / events)
  const ui = await pg.evaluate(async () => {
    const out = [];
    const t = (n, f) => { try { const r = f(); out.push([n, r === true, r === true ? '' : JSON.stringify(r)]); } catch (e) { out.push([n, false, 'throw ' + e.message]); } };
    const $el = id => document.getElementById(id);
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const ptr = async () => { document.dispatchEvent(new Event('pointerup')); await wait(400); };   // analyzer refresh is debounced 300 ms
    const mk = (id, cls, x, y, h = 0) => ({id, cls, x, y, h, rot: 0, pid: 0, mid: 0});
    const bl = CATALOG.blocks.find(b => b.cost && b.cost.length && !/Solar/.test(b.name)).class;
    const mac = CATALOG.buildables.find(d => d.cost && d.cost.length && isM({cls: d.id})).id;
    const pm0d = CATALOG.buildables.find(d => d.stats && d.stats.ConsumePower && recsOf(def(d.id)).some(r => !r.i.length && r.t > 0)), pm0rec = rk(recsOf(def(pm0d.id)).find(r => !r.i.length && r.t > 0));
    S.blocks = [mk(1, mac, 0, 0), mk(2, bl, 5, 0), mk(3, bl, 10, 0), mk(4, pm0d.id, 15, 0, 0)]; S.blocks[3].rec = pm0rec;
    sel = new Set(); layer = 0; SIM = null; setView('F');
    await wait(20);
    t('10 window closed at start', () => $el('costW').hidden === true && $el('pwrW').hidden === true);
    $el('costB').click(); await wait(40);
    $el('pwrB').click(); await wait(40);
    t('10 windows open on #costB/#pwrB', () => $el('costW').hidden === false && $el('pwrW').hidden === false);
    t('10 both on the left, no overlap', () => { const a = $el('costW').getBoundingClientRect(), b = $el('pwrW').getBoundingClientRect(), s = $el('stage').getBoundingClientRect(); const ov = a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1; return (!ov && a.left < s.left + 40 && b.left < s.left + 40 + a.width + 20) || [a.left, a.right, b.left, b.top, s.left, s.top]; });
    t('10 F: incl blocks shown, incl machines hidden', () => !$el('anaIncBlkL').hidden && $el('anaIncMachL').hidden);
    setView('L'); await ptr();
    t('10 L: incl machines shown, incl blocks hidden', () => $el('anaIncBlkL').hidden && !$el('anaIncMachL').hidden);
    setView('F'); await ptr();
    sel = new Set(); await ptr();
    t('10 empty selection disables Selection', () => $el('costSc').querySelector('[data-s="sel"]').disabled === true);
    sel = new Set([2]); await ptr();
    t('10 selection enabled with sel', () => $el('costSc').querySelector('[data-s="sel"]').disabled === false);
    $el('pwrSc').querySelector('[data-s="sel"]').click(); await wait(40);
    t('10 scopes independent', () => $el('pwrSc').querySelector('[data-s="sel"]').classList.contains('on') && $el('costSc').querySelector('[data-s="all"]').classList.contains('on'));
    $el('pwrSc').querySelector('[data-s="all"]').click(); await wait(20);
    sel = new Set(); await ptr();
    t('10 cost text has Total', () => $el('anaCost').textContent.includes('Total') || $el('anaCost').textContent);
    const before = $el('anaCost').textContent;
    $el('anaIncBlk').click(); await wait(40);
    t('10 include-blocks checkbox changes cost', () => $el('anaCost').textContent !== before || 'unchanged');
    t('10 canvas has width', () => $el('anaCv').width > 0 || $el('anaCv').width);
    t('10 note Theoretical without sim', () => $el('anaNote').textContent.includes('Theoretical') || $el('anaNote').textContent);
    simInit({cur: true}); simRun(10); window.anaRefresh(); await wait(20);
    t('10 note Live with sim', () => $el('anaNote').textContent.includes('Live') || $el('anaNote').textContent);
    t('10 current-floor note whenever sim cur is on', () => $el('pwrMsg').textContent.includes('only the current floor') || $el('pwrMsg').textContent);
    sel = new Set([2]); await ptr(); $el('pwrSc').querySelector('[data-s="sel"]').click(); await wait(40);
    t('10 scope without simulated machines says so', () => $el('anaNote').textContent.includes('no machine of this scope') || $el('anaNote').textContent);
    return out;
  });
  for (const [n, ok, d] of ui) chk(n, ok, d);
  // all windows open together: no two visible windows overlap, Theoretical (#dProd) not covered
  const fsm = await import('fs'), BJ = process.env.BASE_JSON || 'C:/Users/SFidelis/Downloads/Main_Base_fixed (1).json';
  if (!fsm.existsSync(BJ)) console.log('SKIP 11 all-windows overlap: ' + BJ + ' missing');
  else { const json = fsm.readFileSync(BJ, 'utf8');
  for (const [vw, vh] of [[1280, 800], [1100, 700], [1440, 900]]) {
    const pg2 = await ctx.newPage(); await pg2.setViewportSize({width: vw, height: vh});
    pg2.on('pageerror', e => errs.push(e.message));
    await pg2.goto(PAGE);
    await pg2.waitForFunction(() => window.__fb && typeof anaCost === 'function');
    await pg2.evaluate(j => __fb.importJson(j), json);
    await pg2.waitForTimeout(400);
    const R = await pg2.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      simInit({}); simRun(60); setView('F');
      for (const [id, w] of [['simB', 'smW'], ['costB', 'costW'], ['pwrB', 'pwrW'], ['prodB', 'dProd'], ['thB', 'dTheo'], ['flwB', 'fwW'], ['lvB', 'lvW'], ['stB', 'stW']]) { if (document.getElementById(w).hidden) document.getElementById(id).click(); await wait(60); }
      await wait(400);
      const ws = [...document.querySelectorAll('.fm,#dProd,#dTheo')].filter(e => !e.hidden && e.getBoundingClientRect().width > 0);
      const rc = e => e.getBoundingClientRect(), bad = [];
      for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) { const a = rc(ws[i]), b = rc(ws[j]); if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(ws[i].id + '/' + ws[j].id); }
      const unc = ['dProd', 'dTheo', 'costW', 'pwrW'].filter(id => { const e = document.getElementById(id), r = rc(e); const t = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 20)); return !e.contains(t); });
      const c = rc(document.getElementById('costW')), p = rc(document.getElementById('pwrW'));
      return {n: ws.length, ids: ws.map(e => e.id), bad, unc, order: c.left < p.left || Math.abs(c.top - p.top) > 2, rects: ws.map(e => [e.id, Math.round(rc(e).left), Math.round(rc(e).top), Math.round(rc(e).right), Math.round(rc(e).bottom)])};
    });
    chk(`11 ${vw}x${vh}: ${R.n} windows open, no overlap`, R.bad.length === 0 && R.n >= 8 && R.ids.includes('dProd'), JSON.stringify(R));
    chk(`11 ${vw}x${vh}: no window covered (elementFromPoint)`, R.unc.length === 0, JSON.stringify(R.unc));
    chk(`11 ${vw}x${vh}: Cost before Power`, R.order, '');
    if (process.env.SHOTS) await pg2.screenshot({path: `${process.env.SHOTS}/allwin-${vw}x${vh}.png`});
    await pg2.close();
  }
  }
} finally {
  await br.close();
}
chk('no pageerror / console error', errs.length === 0, errs.join(' | ').slice(0, 800));
console.log(`\n${total - fails.length}/${total} passed`);
if (fails.length) { console.log('FAILED:\n  ' + fails.join('\n  ')); process.exit(1); }
