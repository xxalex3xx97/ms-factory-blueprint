// Underground with no exit is flagged (ugLone), blocks export text, a pair is fine, the entrance being placed (ugPend) is not flagged. Run: node tests/ug_no_exit.mjs
import fs from 'fs';import {createRequire} from 'module';import {pathToFileURL,fileURLToPath} from 'url';import path from 'path';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PW||'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const b=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),p=await b.newPage();
const errs=[];p.on('pageerror',e=>{errs.push(String(e));console.log('PAGEERR',e)});
await p.goto(pathToFileURL(path.join(ROOT,'index.html')).href+'?engine=old');await p.waitForTimeout(800);
let bad=0;const ok=(n,c,d='')=>{console.log((c?'PASS ':'FAIL ')+n+(d?'  '+d:''));if(!c)bad++};
const r=await p.evaluate(()=>{
  const c=PLC_UG[0],mk=(x,y,pu)=>{const q={id:uid++,cls:c,x,y,h:0,rot:0,pid:0,mid:0};if(pu!=null)q.pu=pu;S.blocks.push(q);return q};
  S.blocks=[];const a=mk(3,3);
  const lone1=ugLone().length,txt1=ugOverText();
  const e=mk(7,3);a.pu=e.id;e.pu=a.id;
  const lone2=ugLone().length,txt2=ugOverText();
  const z=mk(12,9);ugPend={id:z.id,cls:c};const lone3=ugLone().length;ugPend=null;const lone4=ugLone().length;
  all();
  return{lone1,txt1,lone2,txt2,lone3,lone4}});
ok('lone entrance flagged',r.lone1===1,String(r.lone1));
ok('export text names it',/no partner/.test(r.txt1),r.txt1.slice(0,80));
ok('pair is fine, no text',r.lone2===0&&r.txt2==='',String(r.lone2));
ok('entrance being placed not flagged',r.lone3===0);
ok('once placing ends it is flagged',r.lone4===1,String(r.lone4));
// real file from the user: x5 y404 is an exit whose entrance is missing (the game refuses it)
const FILE=process.env.UGFILE||'C:/Users/SFidelis/Downloads/Main_Base (20).json';
if(fs.existsSync(FILE)){const lone=await p.evaluate(t=>{__fb.importJson(t);return ugLone().filter(b=>b.x===5&&b.y===404).length},fs.readFileSync(FILE,'utf8'));ok('Main_Base (20): x5 y404 flagged no partner',lone===1,String(lone))}else console.log('SKIP real file not found');
ok('no page errors '+errs.join(';'),!errs.length);
// moving / rotating / editing X of one half takes the partner along (no orphans)
await p.goto(pathToFileURL(path.join(ROOT,'index.html')).href+'?engine=old');await p.waitForTimeout(800);   // fresh page (the big import above leaves state behind)
await p.evaluate(()=>{const c=PLC_UG[0],mk=(x,y)=>{const q={id:uid++,cls:c,x,y,h:0,rot:0,pid:0,mid:0};S.blocks.push(q);return q};
  S.blocks=[];const a=mk(3,3),e=mk(7,3);
  // a block floor under the machines, otherwise the build check refuses the move: first catalog block that makes both buildable
  for(const cb of CATALOG.blocks){S.blocks=[{id:uid++,cls:cb.class,x:0,y:0,h:0,rot:0,pid:0,mid:0},a,e];SV++;if(!noBuild([mItem(a),mItem(e)])&&!noBuild([{...mItem(a),x:5,y:5},{...mItem(e),x:9,y:5}]))break}
  a.pu=e.id;e.pu=a.id;window.__A=a.id;window.__E=e.id;view="F";layer=0;active=null;sel=new Set();V.z=Math.max(V.z,1);V.ox=300;V.oy=250;all()});
const pos=()=>p.evaluate(()=>{const g=i=>S.blocks.find(q=>q.id===i);return[g(__A),g(__E)].map(q=>q.x+','+q.y+','+q.rot).join(' | ')});
const box=await p.evaluate(()=>{const r=cv.getBoundingClientRect(),s=sc();return{x:r.left+V.ox+3.5*s,y:r.top+V.oy+3.5*s,s}});
await p.mouse.move(box.x,box.y);await p.mouse.down();await p.mouse.move(box.x+box.s*2,box.y+box.s*2,{steps:4});await p.mouse.up();
const m1=await pos();ok('drag one half moves both by (2,2): '+m1,m1==='5,5,0 | 9,5,0');
await p.evaluate(()=>{sel=new Set([__A]);rotate()});const m2=await pos();ok('rotate one half rotates both: '+m2,m2==='5,5,1 | 9,5,1'||/,1 \| .*,1$/.test(m2));
const lone=await p.evaluate(()=>ugLone().length);ok('still paired after move+rotate',lone===0,String(lone));
ok('no page errors (move) '+errs.join(';'),!errs.length);
await b.close();process.exit(bad||errs.length?1:0);
