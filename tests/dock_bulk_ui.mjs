// dock bulk UI in the inspector (js/panel.js dockBulkHtml): all-bays item, tag chips, number duplicates; index.html + m.html (390x800). Run: node tests/dock_bulk_ui.mjs
import {createRequire} from 'module';import path from 'path';import {fileURLToPath,pathToFileURL} from 'url';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PW||'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const b=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
let bad=0;const ok=(n,c)=>{if(!c)bad++;console.log((c?'PASS ':'FAIL ')+n)};
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));

async function run(file,label,vp){
  const p=await b.newPage({viewport:vp});const errs=[];p.on("pageerror",e=>{errs.push(String(e));console.log("PAGEERR",e)});
  await p.goto(pathToFileURL(path.join(ROOT,file)).href);await p.waitForTimeout(300);
  const expKey=await p.evaluate(()=>{const id=FITEMS.find(id=>ITEMS[id].n.toLowerCase().includes("water"));return id?fkey(id):null});
  // two industrial docks, selected together
  const ids=await p.evaluate(()=>{const c=CATALOG.blocks.find(q=>q.name==="BPO_Dock_2").class;S.blocks=[0,1].map(i=>({id:uid++,cls:c,x:2+i*12,y:2,h:0,rot:0,pid:0,mid:0}));sel=new Set(S.blocks.map(q=>q.id));layer=0;view="F";V.z=Math.max(V.z,1);all();return S.blocks.map(q=>q.id)});
  await p.waitForTimeout(200);
  if(vp.width<=600)await p.evaluate(()=>document.getElementById('dock').classList.add('mopen'));// touch: inspector is a bottom sheet
  const sec=async()=>p.evaluate(()=>{document.querySelectorAll('#insp details[data-sec="bulk"],#insp details[data-sec="filt"]').forEach(d=>d.open=true)});
  await sec();
  const nTag=await p.evaluate(()=>document.querySelectorAll('#insp [data-tag]').length);
  ok(label+": #bAllBays exists",await p.evaluate(()=>!!document.querySelector('#insp #bAllBays')));
  ok(label+": 14 tag chips ("+nTag+")",nTag===14);
  // all bays one item
  await p.click('#bAllBays');await p.waitForTimeout(200);
  await p.fill("#bayIn","water");await p.press("#bayIn","Enter");await p.waitForTimeout(200);
  const df=await p.evaluate(ids=>S.blocks.filter(q=>ids.includes(q.id)).map(q=>q.df||[]),ids);
  ok(label+": both docks 8 bays, all "+expKey,df.every(d=>d.length===8&&d.every(f=>f.item===expKey)));
  // tag chip: add, then remove
  const tagOn=(t)=>p.evaluate(t=>{const c=document.querySelector('#insp [data-tag="'+t+'"]');return c?c.classList.contains('on'):null},t);
  const nm=()=>p.evaluate(ids=>S.blocks.filter(q=>ids.includes(q.id)).map(q=>q.nm),ids);
  await p.click('#insp [data-tag="REFUEL"]');await p.waitForTimeout(150);
  const n1=await nm();
  ok(label+": REFUEL added to both names "+JSON.stringify(n1),n1.every(n=>(n||"").startsWith('[REFUEL]')));
  ok(label+": REFUEL chip on",(await tagOn('REFUEL'))===true);
  await p.click('#insp [data-tag="REFUEL"]');await p.waitForTimeout(150);
  const n2=await nm();
  ok(label+": REFUEL removed, names cleared "+JSON.stringify(n2),n2.every(n=>n===undefined));
  // ore tags are one-each
  await p.click('#insp [data-tag="TITANIUM"]');await p.waitForTimeout(150);
  await p.click('#insp [data-tag="NICKEL"]');await p.waitForTimeout(150);
  const n3=await nm();
  ok(label+": TITANIUM then NICKEL -> '[NICKEL]' "+JSON.stringify(n3),n3.every(n=>n==='[NICKEL]'));
  // number duplicates: both named X -> X 1, X 2; one undo reverts both
  await p.evaluate(ids=>{S.blocks.forEach((q,i)=>{if(ids.includes(q.id))q.nm='X'});all()},ids);
  await p.click('#bNumDup');await p.waitForTimeout(150);
  const n4=await nm();
  ok(label+": numbered "+JSON.stringify(n4),n4[0]==='X 1'&&n4[1]==='X 2');
  await p.evaluate(()=>document.activeElement&&document.activeElement.blur());
  await p.keyboard.press('Control+z');await p.waitForTimeout(150);
  const n5=await nm();
  ok(label+": Ctrl+Z once -> both back to 'X' "+JSON.stringify(n5),n5.every(n=>n==='X'));
  if(vp.width<=600){
    const h=await p.evaluate(()=>document.querySelector('#insp [data-tag="WARP"]').getBoundingClientRect().height);
    ok(label+": touch chip height >=44 ("+h+")",h>=44);
  }
  ok(label+": no page errors "+errs.join(";"),!errs.length);
  await p.close();
}
await run("index.html","desktop",{width:1400,height:900});
await run("m.html","mobile",{width:390,height:800});
await b.close();process.exit(bad?1:0);
