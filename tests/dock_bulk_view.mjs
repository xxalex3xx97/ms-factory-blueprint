// factory-view bay picker bulk ("Set all bays of this dock" box #bayAll + Shift-click). Run: node tests/dock_bulk_view.mjs
import {createRequire} from 'module';import path from 'path';import {fileURLToPath,pathToFileURL} from 'url';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PW||'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const PAGE=pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)),'..','index.html')).href;
const b=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),p=await b.newPage();const errs=[];p.on("pageerror",e=>{errs.push(String(e));console.log("PAGEERR",e)});
await p.goto(PAGE);let bad=0;const ok=(n,c)=>{if(!c)bad++;console.log((c?'PASS ':'FAIL ')+n)};
// first FITEMS key whose name contains "water" (the picker's Enter picks the first match)
const expKey=await p.evaluate(()=>{const id=FITEMS.find(id=>ITEMS[id].n.toLowerCase().includes("water"));return id?fkey(id):null});
// one BPO_Dock_2 (8 bays) in factory view, panned so BAYHIT[0] centre sits at (300,300)
const d=await p.evaluate(()=>{S.blocks=[];const id=uid++;S.blocks.push({id,cls:CATALOG.blocks.find(q=>q.name==="BPO_Dock_2").class,x:2,y:2,h:0,rot:0,pid:0,mid:0});sel=new Set();layer=0;view="F";V.z=Math.max(V.z,1);all();return id});
await p.waitForTimeout(300);
const hit=await p.evaluate(async()=>{all();const q=BAYHIT[0],cxq=q.x+q.w/2,cyq=q.y+q.h/2;V.ox-=cxq-300;V.oy-=cyq-300;draw(true);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return BAYHIT.length?{n:BAYHIT.length,...BAYHIT[0],b:undefined,cr:cv.getBoundingClientRect().toJSON()}:null});
ok("dock bay squares hit-testable (8)",hit&&hit.n===8);
const clickSq=async shift=>{if(shift)await p.keyboard.down("Shift");await p.mouse.click(hit.cr.left+hit.x+4,hit.cr.top+hit.y+4);if(shift)await p.keyboard.up("Shift");await p.waitForTimeout(200)};
const st=()=>p.evaluate(id=>{const q=S.blocks.find(x=>x.id===id)||{};return{open:$("dBay").open,wv:!$("bayAllW").hidden,chk:$("bayAll").checked,sel:sel.has(id),df:(q.df||[]).map(f=>f.item)}},d);
const reset=selected=>p.evaluate(([id,s])=>{const q=S.blocks.find(x=>x.id===id);delete q.df;sel=s?new Set([id]):new Set();all()},[d,selected]);
const pickWater=async()=>{await p.fill("#bayIn","water");await p.press("#bayIn","Enter");await p.waitForTimeout(200)};

// (1) plain click on square: box shown, unchecked; check it + pick -> all 8 bays
await clickSq(false);
let s=await st();
ok("plain click square: #bayAllW visible, #bayAll unchecked",s.open&&s.wv&&!s.chk);
await p.check("#bayAll");await pickWater();
s=await st();
ok("box checked + pick: all 8 bays = "+expKey,s.df.length===8&&s.df.every(f=>f===expKey));
ok("dialog closed after pick",!s.open);

// (2) Shift+click on a SELECTED dock square: box checked at open, dock stays selected, pick -> all 8
await reset(true);
await clickSq(true);
s=await st();
ok("shift+click selected dock: #bayAll checked at open",s.open&&s.wv&&s.chk);
ok("shift+click selected dock: selection kept (no toggle)",s.sel);
await pickWater();
s=await st();
ok("shift pick: all 8 bays = "+expKey,s.df.length===8&&s.df.every(f=>f===expKey));

// (3) Shift+click on an UNSELECTED dock square: box checked at open, pick -> all 8
await reset(false);
await clickSq(true);
s=await st();
ok("shift+click unselected dock: #bayAll checked at open",s.open&&s.chk);
await pickWater();
s=await st();
ok("shift pick (unselected dock): all 8 bays set",s.df.length===8&&s.df.every(f=>f===expKey));

// (4) plain click on selected dock, no box checked -> only that bay changes
await reset(true);
await clickSq(false);
s=await st();
ok("plain click (no box): #bayAll unchecked",s.open&&!s.chk);
await pickWater();
s=await st();
ok("plain pick without box: exactly one bay set to "+expKey,s.df.filter(Boolean).length===1&&s.df.includes(expKey));

// (5) inspector filter button picker: #bayAllW hidden
await reset(true);
await p.evaluate(()=>{all();const dd=document.querySelector('#insp details[data-sec="filt"]');if(dd)dd.open=true});
await p.click('#insp button[data-df="2"]');await p.waitForTimeout(200);
s=await st();
ok("inspector button picker: #bayAllW hidden",s.open&&!s.wv);
await pickWater();
s=await st();
ok("inspector pick without box: only slot 3 set",s.df[2]===expKey&&s.df.filter(Boolean).length===1);

ok("no page errors",errs.length===0);
await b.close();
console.log(bad?"FAIL "+bad:"ALL PASS");process.exit(bad?1:0);
