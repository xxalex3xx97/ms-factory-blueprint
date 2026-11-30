// Planner "To build" checklist: +/- counters, clamp, auto-done at N/N, persist, survive rate change, diagram badge. Run: node tests/planner_built.mjs
import {createRequire} from 'module';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url);
const {chromium} = require('C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const PAGE = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html')).href;
let fail = 0;
const chk = (n, ok, d = '') => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${d ? ' :: ' + d : ''}`) };
const br = await chromium.launch({executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
const pg = await (await br.newContext({viewport: {width: 1500, height: 950}})).newPage();
const errs = [];
pg.on('pageerror', e => errs.push(e.message));
await pg.goto(PAGE);
await pg.waitForFunction(() => window.__fb && typeof CATALOG !== 'undefined');
await pg.evaluate(() => { localStorage.removeItem('msfb.built'); $('plnB').click() });
await pg.selectOption('#plnItem', 'ITEM_WarpFuel');
await pg.waitForSelector('#plnBuiltW details');
const head = () => pg.evaluate(() => $('plnBuiltW').querySelector('summary').innerText.replace(/\s+/g, ' '));
let IT;const row0 = () => pg.evaluate(i => $('plnBuiltW').querySelector('.plnBb[data-item="'+i+'"]').closest('.plnBrow').innerText.replace(/\s+/g, ' '), IT);
const wait = () => pg.waitForTimeout(80);
const open = () => pg.evaluate(() => { $('plnBuiltW').querySelector('details').open = true });
await open();
chk('header 0 done', /0\/\d+ parts done · 0\/\d+ machines/i.test(await head()), await head());
IT = await pg.evaluate(() => { for (const r of $('plnBuiltW').querySelectorAll('.plnBrow')) { const n = +r.innerText.match(/\/ (\d+)/)[1]; if (n >= 2) { return r.querySelector('.plnBb').dataset.item } } });
const N = +(await row0()).match(/\/ (\d+)/)[1];
await pg.click(`#plnBuiltW .plnBb[data-item="${IT}"][data-d="1"]`); await wait();
chk('+ -> 1', /1 \//.test(await row0()), await row0());
await pg.click(`#plnBuiltW .plnBb[data-item="${IT}"][data-d="-1"]`); await wait();
chk('- -> 0', /0 \//.test(await row0()));
await pg.click(`#plnBuiltW .plnBb[data-item="${IT}"][data-d="-1"]`); await wait();
chk('clamped at 0', /0 \//.test(await row0()));
for (let i = 0; i < N + 2; i++) { await pg.click(`#plnBuiltW .plnBb[data-item="${IT}"][data-d="1"]`); await wait(); }
chk('clamped at N, done', new RegExp(N + ' / ' + N).test(await row0()) && await pg.evaluate(() => !!$('plnBuiltW').querySelector('.plnBrow.done')), await row0());
chk('panel stays open after redraw', await pg.evaluate(() => $('plnBuiltW').querySelector('details').open));
chk('diagram box done', await pg.evaluate(() => !!document.querySelector('#plnOut .plnBox.plnDone')));
await pg.click(`#plnOut .plnBox[data-item="${IT}"] .plnBb[data-d="-1"]`); await wait();
chk('badge - works, box not selected', await pg.evaluate(() => !document.querySelector('#plnOut .plnBox.plnOn')) && new RegExp((N - 1) + ' / ' + N).test(await row0()), await row0());
chk('persisted', await pg.evaluate(() => /ITEM_WarpFuel/.test(localStorage.getItem('msfb.built') || '')));
await pg.fill('#plnRate', '480'); await pg.dispatchEvent('#plnRate', 'input'); await wait();
chk('stored count survives rate change', JSON.stringify(await pg.evaluate(() => JSON.parse(localStorage.getItem('msfb.built')))).includes(String(N - 1)));
await pg.click('#plnBuiltClr'); await wait();
chk('clear ticks', await pg.evaluate(() => (localStorage.getItem('msfb.built') || '{}') === '{}') && /0\/\d+ parts done · 0\//i.test(await head()));
// cascade + master checkbox
await pg.fill('#plnRate', '1'); await pg.dispatchEvent('#plnRate', 'input'); await wait();
const info = () => pg.evaluate(() => { const P = PLN_P, out = {}; Object.values(P.nodes).forEach(n => { if (n.rec) out[n.item] = [plnBn($('plnItem').value, n.item), n.machines] }); return {out, E: P.edges.filter(e => e.to != null).map(e => [e.from, e.to])} });
const setB = (k, d) => pg.click(`#plnBuiltW .plnBb[data-item="${k}"][data-d="${d}"]`);
let I = await info();
const par = Object.keys(I.out).filter(k => k !== 'ITEM_WarpFuel' && I.E.some(e => e[1] === k));   // has upstream
const X = 'ITEM_EnrichedFuel';   // Deuterium Fuel (catalog name)
chk('cascade candidate found', !!I.out[X], X);
for (let i = 0; i < I.out[X][1]; i++) { await setB(X, 1); await wait(); }
I = await info();
const sole = I.E.filter(e => e[1] === X).map(e => e[0]).filter(u => I.out[u] && I.E.filter(f => f[0] === u).length === 1);
chk('cascade: sole-consumer upstream done', sole.length > 0 && sole.every(u => I.out[u][0] >= I.out[u][1]), sole.join());
const done = k => I.out[k] && I.out[k][0] >= I.out[k][1];
chk('named: Deuterium Fuel done', done(X));
chk('named: Hydrogen Fuel done via cascade', done('ITEM_HydrogenFuel'));
const stored = await pg.evaluate(() => localStorage.getItem('msfb.built') || '');
chk('named: Water Ice NOT in built map, no page error', !('ITEM_WaterIce' in I.out) && !stored.includes('ITEM_WaterIce') && errs.length === 0, errs.join('|'));
const multi = Object.keys(I.out).filter(u => I.E.filter(f => f[0] === u).length > 1);
console.log('INFO multi-consumer parts: ' + (multi.join() || 'none') + ' | edge sources with no counter (raw): ' + [...new Set(I.E.map(e => e[0]))].filter(k => !I.out[k]).join());
const shared = Object.keys(I.out).filter(u => u !== X && I.E.filter(f => f[0] === u).length > 1 && !I.E.some(f => f[0] === u && f[1] === X) === false);
const notDone = Object.keys(I.out).filter(u => u !== X && !sole.includes(u) && I.out[u][0] === 0);
chk('cascade: unrelated parts untouched', notDone.length > 0, notDone.length + ' untouched');
const anc = new Set([X]); for (let c = 1; c;) { c = 0; I.E.forEach(e => { if (anc.has(e[1]) && !anc.has(e[0])) { anc.add(e[0]); c = 1 } }) }
const bad = Object.keys(I.out).filter(u => I.out[u][0] >= I.out[u][1] && !anc.has(u));
chk('cascade: nothing outside upstream of X done', bad.length === 0, bad.join());
const bad2 = [...anc].filter(u => u !== X && I.out[u] && I.out[u][0] >= I.out[u][1] && I.E.filter(f => f[0] === u).some(f => f[1] !== X && !(I.out[f[1]] && I.out[f[1]][0] >= I.out[f[1]][1])));
chk('cascade: shared upstream with not-done consumer stays', bad2.length === 0, bad2.join());
await setB(X, -1); await wait(); I = await info();
chk('un-complete X keeps upstream', sole.every(u => I.out[u][0] >= I.out[u][1]));
// reverse cascade: X un-done -> every done part downstream (its consumers up to the target) falls to 0
const consumers = new Set(); for (let c = 1; c;) { c = 0; I.E.forEach(e => { if ((e[0] === X || consumers.has(e[0])) && !consumers.has(e[1])) { consumers.add(e[1]); c = 1 } }) }
await open(); await pg.click('#plnBuiltAll'); await wait();   // master check: everything done
await setB(X, -1); await wait(); I = await info();
chk('un-complete X: its consumers fall', [...consumers].every(c => !I.out[c] || I.out[c][0] === 0), [...consumers].map(c => c + ':' + (I.out[c] || []).join('/')).join());
chk('un-complete X: unrelated done parts stay', Object.keys(I.out).filter(u => u !== X && !consumers.has(u) && !anc.has(u)).every(u => I.out[u][0] >= I.out[u][1]) && sole.every(u => I.out[u][0] >= I.out[u][1]));
const mstate = () => pg.evaluate(() => { const m = $('plnBuiltAll'); return [m.checked, m.indeterminate] });
chk('master indeterminate when some', (await mstate())[1] === true, JSON.stringify(await mstate()));
await open(); await pg.click('#plnBuiltAll'); await wait(); I = await info();
chk('master check -> all done', Object.values(I.out).every(v => v[0] >= v[1]) && JSON.stringify(await mstate()) === '[true,false]', JSON.stringify(await mstate()));
chk('master panel stays open', await pg.evaluate(() => $('plnBuiltW').querySelector('details').open));
await pg.click('#plnBuiltAll'); await wait(); I = await info();
chk('master uncheck -> none', Object.values(I.out).every(v => v[0] === 0) && JSON.stringify(await mstate()) === '[false,false]' && await pg.evaluate(() => (localStorage.getItem('msfb.built') || '{}') === '{}'));
// shared upstream: Capacitor (X2) <- NickelPlates (U2), and NickelPlates also feeds MagneticCoils (O2, not done, outside X2 upstream)
const X2 = 'ITEM_Capacitor', U2 = 'ITEM_NickelPlates', O2 = 'ITEM_MagneticCoils';
I = await info();
chk('shared: pair exists in plan', I.E.some(e => e[0] === U2 && e[1] === X2) && I.E.some(e => e[0] === U2 && e[1] === O2) && !!I.out[X2] && !!I.out[O2], JSON.stringify([X2, U2, O2]));
for (let i = 0; i < I.out[X2][1]; i++) { await setB(X2, 1); await wait(); }
I = await info();
chk('shared: X2 done', done(X2));
chk('shared: sole-consumer upstream of X2 done (TitaniumPlates)', done('ITEM_TitaniumPlates'));
chk('shared: U2 stays not done after X2 done', !done(U2), JSON.stringify(I.out[U2]));
chk('shared: outside consumer O2 untouched', !done(O2), JSON.stringify(I.out[O2]));
// pencil hidden while #pln open
const sk = () => pg.evaluate(() => { const b = document.getElementById('skBar'); return b ? getComputedStyle(b).display : 'none-missing' });
chk('pencil hidden while planner open', ['none', 'none-missing'].includes(await sk()), await sk());
await pg.evaluate(() => $('plnX').click());
chk('pencil restored after close', (await sk()) !== 'none', await sk());
await pg.evaluate(() => $('plnB').click());
// phone width
await pg.setViewportSize({width: 412, height: 800}); await wait();
await pg.evaluate(() => { $('plnBuiltW').querySelector('details').open = true });
const ph = await pg.evaluate(() => { const s = $('plnBuiltW').querySelector('summary'), r = s.getBoundingClientRect(), W = $('pln').getBoundingClientRect(); return {sw: s.scrollWidth, cw: s.clientWidth, right: r.right, pr: W.right, vw: innerWidth, h: r.height} });
chk('phone: panel header fits', ph.sw <= ph.cw + 1 && ph.right <= ph.vw, JSON.stringify(ph));
const doc = await pg.evaluate(() => ({dw: document.documentElement.scrollWidth, vw: innerWidth, bw: document.body.scrollWidth}));
chk('phone 412: no page horizontal overflow', doc.dw <= doc.vw && doc.bw <= doc.vw, JSON.stringify(doc));
chk('no page errors', errs.length === 0, errs.join('|'));
await br.close();
process.exit(fail ? 1 : 0);
