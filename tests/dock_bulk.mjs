// dock bulk edits (js/dock_bulk.js): toggleTag, DOCK_TAGS, setAllBays, numberDuplicates. Run: node tests/dock_bulk.mjs
import {createRequire} from 'module';import path from 'path';import {fileURLToPath,pathToFileURL} from 'url';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PW||'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const PAGE=pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)),'..','index.html')).href;
const b=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),p=await b.newPage();const errs=[];p.on("pageerror",e=>{errs.push(String(e));console.log("PAGEERR",e)});
await p.goto(PAGE);let bad=0;const ok=(n,c)=>{if(!c)bad++;console.log((c?'PASS ':'FAIL ')+n)};
// toggleTag
const t=await p.evaluate(()=>[toggleTag('Dock A','REFUEL'),toggleTag('[REFUEL] Dock A','REFUEL'),toggleTag('[TITANIUM] X','NICKEL'),toggleTag('[TITANIUM] [PARKING] X','COBALT')]);
ok("toggleTag adds tag: "+t[0],t[0]==='[REFUEL] Dock A');
ok("toggleTag removes tag: "+t[1],t[1]==='Dock A');
ok("toggleTag ore swap (one ore each): "+t[2],t[2]==='[NICKEL] X');
ok("toggleTag keeps other tags: "+t[3],t[3]==='[COBALT] [PARKING] X');
// DOCK_TAGS
const dt=await p.evaluate(()=>({n:DOCK_TAGS.length,warp:DOCK_TAGS.includes('WARP')}));
ok("DOCK_TAGS has 14 entries ("+dt.n+")",dt.n===14);
ok("DOCK_TAGS includes WARP",dt.warp);
// setAllBays on 8-bay dock + non-dock block
const sa=await p.evaluate(()=>{
  S.blocks=[];const cls8=CATALOG.blocks.find(q=>q.name==="BPO_Dock_2").class;
  const d=uid++,s=uid++;S.blocks.push({id:d,cls:cls8,x:0,y:0,h:0,rot:0,pid:0,mid:0});S.blocks.push({id:s,cls:"DAT_Splitter",x:5,y:0,h:0,rot:0,pid:0,mid:0});
  let calls=0;const pre=()=>calls++;
  const r1=setAllBays(S.blocks,[d,s],'waterice',dkN,pre);
  const c1=calls,df=S.blocks[0].df,sdf=S.blocks[1].df;
  const r2=setAllBays(S.blocks,[d,s],'waterice',dkN,pre);
  const c2=calls;
  const r3=setAllBays(S.blocks,[d,s],'',dkN,pre);
  return{r1,c1,df,sdf,r2,c2,r3,c3:calls,cleared:S.blocks[0].df}});
ok("setAllBays sets all 8 bays to waterice, returns 1",sa.r1===1&&!!sa.df&&sa.df.length===8&&sa.df.every(f=>f.item==='waterice'));
ok("setAllBays pre called once on first run ("+sa.c1+")",sa.c1===1);
ok("setAllBays non-dock id untouched",sa.sdf===undefined);
ok("setAllBays second run returns 0, pre not called again",sa.r2===0&&sa.c2===1);
ok("setAllBays item '' clears df, returns 1",sa.r3===1&&sa.cleared===undefined);
// numberDuplicates
const nd=await p.evaluate(()=>{
  S.blocks=[];const cls2=CATALOG.blocks.find(q=>q.name==="BPO_Dock").class;
  const mk=nm=>{const id=uid++;S.blocks.push({id,cls:cls2,x:0,y:0,h:0,rot:0,pid:0,mid:0,nm});return id};
  mk('A');mk('[PARKING] A');mk('B');mk('');
  let calls=0;const pre=()=>calls++;
  const r1=numberDuplicates(S.blocks,pre);
  const names=S.blocks.map(q=>q.nm),c1=calls;
  const r2=numberDuplicates(S.blocks,pre);
  return{r1,r2,names,c1,c2:calls}});
ok("numberDuplicates names: "+JSON.stringify(nd.names),nd.names[0]==='A 1'&&nd.names[1]==='[PARKING] A 2'&&nd.names[2]==='B'&&nd.names[3]==='');
ok("numberDuplicates pre called once ("+nd.c1+")",nd.c1===1&&nd.c2===1);
ok("numberDuplicates first run returns 2, second run returns 0",nd.r1===2&&nd.r2===0);
const nt=await p.evaluate(()=>{
  S.blocks=[];const cls2=CATALOG.blocks.find(q=>q.name==="BPO_Dock").class;
  [ '[TITANIUM]','[TITANIUM]','[NICKEL]' ].forEach(nm=>S.blocks.push({id:uid++,cls:cls2,x:0,y:0,h:0,rot:0,pid:0,mid:0,nm}));
  const r1=numberDuplicates(S.blocks),names=S.blocks.map(q=>q.nm),r2=numberDuplicates(S.blocks);
  return{r1,r2,names}});
ok("numberDuplicates tag-only names "+JSON.stringify(nt.names),nt.r1===2&&nt.r2===0&&nt.names[0]==='[TITANIUM] 1'&&nt.names[1]==='[TITANIUM] 2'&&nt.names[2]==='[NICKEL]');
ok("no page errors "+errs.join(";"),!errs.length);
await b.close();process.exit(bad||errs.length?1:0);
