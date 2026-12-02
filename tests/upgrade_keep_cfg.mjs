// Upgrade/downgrade keeps splitter/balancer config: disabled ports follow face+position (port keys differ per Mk), filters and priority stay. Run: node tests/upgrade_keep_cfg.mjs
import {createRequire} from 'module';import {pathToFileURL} from 'url';import path from 'path';import {fileURLToPath} from 'url';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PW||'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const b=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),p=await b.newPage();
const errs=[];p.on('pageerror',e=>{errs.push(String(e));console.log('PAGEERR',e)});
await p.goto(pathToFileURL(path.join(ROOT,'index.html')).href+'?engine=old');await p.waitForTimeout(800);
let bad=0;const ok=(n,c,d='')=>{console.log((c?'PASS ':'FAIL ')+n+(d?'  '+d:''));if(!c)bad++};
// roles of the disabled ports as "face|pos|dir" so Mk1 vs Mk2 keys do not matter
const run=(fam,mk,disFace)=>p.evaluate(([fam,mk,disFace])=>{
  const F=fam==='spl'?PLC_SPL:["DAT_BeltBalancer_01","DAT_BeltBalancer_02","DAT_BeltBalancer_03"];
  const idf=q=>q.f+'|'+q.pos+'|'+q.dir,get=()=>({off:portsOf(B).filter(q=>!q.en).map(idf).sort(),fl:B.fl&&B.fl.join(),pr:B.pr&&B.pr[0]});
  S.blocks=[];const B={id:uid++,cls:F[0],x:5,y:5,h:0,rot:0,pid:0,mid:1,fl:fam==='spl'?['titaniumore','','nickelore']:['titaniumore',''],pr:[0,-1]};S.blocks.push(B);
  const pk=portsOf(B).filter(q=>q.tg&&q.dir==='out'&&q.f===disFace)[0];B.off=[pk.key];delete B.pr;   // disable one output, no priority
  const before=get(),res=[];sel=new Set([B.id]);
  const go=m=>{document.querySelector('#upMk [data-m="'+m+'"]').click();document.querySelector('#upSc [data-s="all"]').click();$('upGo').click();return get()};
  mk.forEach(m=>res.push({m,...go(m),cls:B.cls}));
  return{before,res}},[fam,mk,disFace]);
for(const [fam,face] of [['spl','E'],['spl','N'],['bal','E']]){
  const r=await run(fam,[1,2,1,0],face);
  ok(fam+' '+face+': one port disabled before',r.before.off.length===1,JSON.stringify(r.before.off));
  r.res.forEach(x=>ok(fam+' '+face+' -> Mk'+(x.m+1)+': same disabled port '+JSON.stringify(x.off)+', filters '+x.fl,JSON.stringify(x.off)===JSON.stringify(r.before.off)&&x.fl===(fam==='spl'?'titaniumore,,nickelore':'titaniumore,')));
}
ok('no page errors '+errs.join(';'),!errs.length);
await b.close();process.exit(bad||errs.length?1:0);
