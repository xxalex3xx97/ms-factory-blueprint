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
await b.close();process.exit(bad||errs.length?1:0);
