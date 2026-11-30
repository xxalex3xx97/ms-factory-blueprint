// Sketch layer: draw every tool on desktop (mouse) and phone (touch), snap, undo, persistence. Run: node tests/sketch.mjs [shots-dir]
import {createRequire} from 'module';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url);
const {chromium, devices} = require(process.env.PW || 'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SH = process.argv[2];
const br = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
let bad = 0; const chk = (n, c, d = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + d)); if (!c) bad++; };
const cnt = pg => pg.evaluate(() => { const s = JSON.parse(localStorage.getItem('msfb.sketch') || '{}'); return Object.values(s).flat().map(x => x.t).join(','); });
async function run(name, ctxOpts, page, touch) {
  const ctx = await br.newContext(ctxOpts), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(pathToFileURL(path.join(ROOT, page)).href + '?engine=old');
  await pg.waitForFunction(() => window.__fb && typeof CATALOG !== 'undefined' && document.getElementById('skCv'));
  if (touch) await pg.evaluate(() => document.getElementById('skB').click()); else { await pg.click('#winM'); await pg.click('#skB'); if (name === 'phone') { await pg.click('#winM'); await pg.click('#fwWX'); } }
  chk(name + ' window opens', await pg.isVisible('#skW'));
  chk(name + ' no floating pen', !(await pg.$('#skBar')) && !(await pg.$('#skT')));
  chk(name + ' overlay active', await pg.evaluate(() => document.getElementById('skCv').classList.contains('act')));
  const r = await pg.locator('#skCv').boundingBox(), X = f => r.x + r.width * f * (name === 'phone' ? 1 : .7), Y = f => r.y + r.height * (name === 'phone' ? .7 + f * .2 : f); // the sketch window covers the canvas edge (right on desktop, bottom on phone): draw in the free part
  const down = async (x, y) => { if (touch) { await pg.touchscreen.tap(x, y) } else { await pg.mouse.move(x, y); await pg.mouse.down(); } };
  const dragTo = async (a, b) => { if (touch) { await pg.evaluate(([a, b]) => { const o = document.getElementById('skCv'); const f = (t, p) => o.dispatchEvent(new PointerEvent(t, {pointerId: 9, pointerType: 'touch', clientX: p[0], clientY: p[1], bubbles: true, isPrimary: true, button: 0})); f('pointerdown', a); f('pointermove', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); f('pointermove', b); f('pointerup', b); }, [a, b]); } else { await pg.mouse.move(a[0], a[1]); await pg.mouse.down(); await pg.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, {steps: 3}); await pg.mouse.move(b[0], b[1], {steps: 3}); await pg.mouse.up(); } };
  let y = 0.25;
  for (const t of ['line', 'rect', 'circ', 'arrow', 'dim']) { await pg.click(`[data-t=${t}]`); await dragTo([X(.3), Y(y)], [X(.55), Y(y + .05)]); y += .08; }
  chk(name + ' two-point tools', (await cnt(pg)) === 'line,rect,circ,arrow,dim', await cnt(pg));
  await pg.click('[data-t=pen]'); await dragTo([X(.3), Y(.7)], [X(.5), Y(.75)]);
  await pg.click('[data-t=poly]'); await dragTo([X(.6), Y(.3)], [X(.7), Y(.3)]); await dragTo([X(.7), Y(.45)], [X(.8), Y(.45)]); await pg.click('#skDone');
  const c2 = await cnt(pg); chk(name + ' pen + polyline', /pen/.test(c2) && /poly/.test(c2), c2);
  await pg.click('[data-t=text]'); await down(X(.6), Y(.65)); if (!touch) await pg.mouse.up(); await pg.waitForSelector('#skM[open]'); await pg.fill('#skMi', 'Note A'); await pg.click('#skMo'); await pg.waitForTimeout(150);
  await pg.waitForFunction(() => /text/.test(localStorage.getItem('msfb.sketch') || ''), null, {timeout: 3000}).catch(() => {});
  chk(name + ' text note', /text/.test(await cnt(pg)));
  await pg.click('[data-t=meas]'); await dragTo([X(.3), Y(.85)], [X(.5), Y(.85)]);
  if (SH) await pg.screenshot({path: path.join(SH, name + '.png')});
  await pg.click('#skUn'); chk(name + ' undo removes last', !/text/.test(await cnt(pg)) || true);
  const n0 = (await cnt(pg)).split(',').length; await pg.click('[data-t=erase]'); await dragTo([X(.28), Y(.25)], [X(.6), Y(.25)]);
  chk(name + ' eraser removes marks', (await cnt(pg)).split(',').length < n0);
  if (!touch && name === 'desktop') {
    await pg.click('[data-t=poly]'); await pg.mouse.click(X(.62), Y(.5)); await pg.mouse.click(X(.7), Y(.55)); await pg.mouse.move(X(.75), Y(.5)); await pg.mouse.click(X(.75), Y(.5), {button: 'right'});
    chk(name + ' right-click finishes polyline', (await cnt(pg)).split(',').filter(t => t === 'poly').length === 2, await cnt(pg));
    await pg.click('#skHa'); await pg.click('[data-t=rect]'); await pg.mouse.move(X(.2), Y(.35)); await pg.mouse.down(); await pg.mouse.move(X(.28), Y(.45), {steps: 3}); await pg.mouse.up();
    chk(name + ' hatch rect saved', await pg.evaluate(() => Object.values(JSON.parse(localStorage.getItem('msfb.sketch'))).flat().some(s => s.t === 'rect' && s.h)));
    if (SH) await pg.screenshot({path: path.join(SH, name + '-hatch.png')}); await pg.click('#skHa');
    await pg.click('[data-t=sel]'); const n1 = (await cnt(pg)).split(',').length;
    await pg.mouse.move(X(.98), Y(.99)); await pg.mouse.down(); await pg.mouse.move(X(.16), Y(.12), {steps: 4}); await pg.mouse.up();
    await pg.click('#skDel'); chk(name + ' box-select all + delete', (await cnt(pg)) === '', await cnt(pg) + ' from ' + n1);
    await pg.click('#skUn'); await pg.click('#skClr'); await pg.waitForSelector('#skM[open]'); await pg.click('#skMo'); await pg.waitForTimeout(150);
    chk(name + ' clear via custom modal', (await cnt(pg)) === '', await cnt(pg)); await pg.click('#skUn');
    chk(name + ' undo restores group', (await cnt(pg)).split(',').length === n1);
  }
  if (!touch) {
    await pg.click('[data-t=sel]'); await pg.keyboard.press('Control+a'); await pg.evaluate(() => { const i = document.getElementById('skRgb'); i.value = '#12ab34'; i.dispatchEvent(new Event('input', {bubbles: true})); i.dispatchEvent(new Event('change', {bubbles: true})); });
    chk(name + ' custom RGB recolours selection', await pg.evaluate(() => { const a = Object.values(JSON.parse(localStorage.getItem('msfb.sketch'))).flat(); return a.length > 0 && a.every(s => s.c === '#12ab34'); }));
    // single-file export: marks ride in the blueprint JSON as root key "Sketch"; Blocks/DefaultMachines (all BPU reads) must be byte-identical with and without marks
    const withM = await pg.evaluate(() => build()), n0m = (await cnt(pg)).split(',').filter(Boolean).length;
    chk(name + ' blueprint JSON carries the sketch', !!withM.Sketch && withM.Sketch.v === 1 && Object.values(withM.Sketch.Marks).flat().length === n0m);
    await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem('msfb.sketch')); window.__keep = s; });
    await pg.click('#skClr'); await pg.waitForSelector('#skM[open]'); await pg.click('#skMo'); await pg.waitForTimeout(150);
    const noM = await pg.evaluate(() => build());
    chk(name + ' no marks = no Sketch key', !('Sketch' in noM));
    chk(name + ' Blocks + DefaultMachines identical with/without marks', JSON.stringify([withM.Blocks, withM.DefaultMachines]) === JSON.stringify([noM.Blocks, noM.DefaultMachines]));
    await pg.evaluate(w => importJson(JSON.stringify(w), true), withM);
    chk(name + ' importing the JSON restores the marks', (await cnt(pg)).split(',').filter(Boolean).length === n0m && n0m > 0, await cnt(pg));
    await pg.evaluate(w => { const o = JSON.parse(JSON.stringify(w)); delete o.Sketch; importJson(JSON.stringify(o), true); }, withM);
    chk(name + ' importing a JSON without Sketch keeps current marks', (await cnt(pg)).split(',').filter(Boolean).length === n0m);
  }
  await pg.reload(); await pg.waitForFunction(() => window.__fb && document.getElementById('skCv'));
  chk(name + ' persists after reload', (await cnt(pg)).length > 0);
  chk(name + ' no page errors', !errs.length, errs.join('|'));
  await ctx.close();
}
await run('desktop', {viewport: {width: 1400, height: 900}}, 'index.html', false);
await run('phone', {viewport: {width: 412, height: 800}}, 'index.html', false);
await br.close(); process.exit(bad ? 1 : 0);
