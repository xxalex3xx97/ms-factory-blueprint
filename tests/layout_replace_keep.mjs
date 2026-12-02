// Layout replace-over / delete / keep-machines (KEEPF) rules. Run: node tests/layout_replace_keep.mjs
import {createRequire} from 'module';import path from 'path';import {fileURLToPath,pathToFileURL} from 'url';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PW||'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const PAGE=pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)),'..','index.html')).href;
const br=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
let bad=0;const chk=(n,c,d='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+d));if(!c)bad++};
const errs=[];
try{
  const pg=await (await br.newContext({viewport:{width:1400,height:900}})).newPage();
  pg.on('pageerror',e=>errs.push(e.message));
  await pg.goto(PAGE);await pg.waitForFunction(()=>window.__fb&&typeof CATALOG!=='undefined');
  const o=await pg.evaluate(()=>{
    STRICT=true;KEEPF=false;setView("L");const o={};
    const mc=CATALOG.buildables.find(b=>b.id==='DAT_Container').id;
    const A='BPO_Station_02',dd=dim({cls:A,rot:0,x:0,y:0,h:0}),dw=dd.w,dh=dd.h;
    const big=CATALOG.blocks.map(b=>b.class).find(id=>{const t={cls:id,rot:0,x:0,y:0,h:0};return def(id)&&!isM(t)&&dim(t).w>=2*dw&&dim(t).h>=dh});
    o.big=big||null; if(!big) return o;
    const bd=dim({cls:big,rot:0,x:0,y:0,h:0});
    const mk=()=>{S.blocks=[];S.closed=[];S.conn=[];sel=new Set();uid=9100;
      S.blocks.push({id:9001,cls:A,x:50,y:50,h:0,rot:0,pid:0,off:[]},{id:9002,cls:A,x:50+dw,y:50,h:0,rot:0,pid:0,off:[]});
      const d=fcell(S.blocks[0]);S.blocks.push({id:9003,cls:mc,x:d.cx*FC+3,y:d.cy*FC+3,h:0,rot:0,pid:0,off:[]});
      const e=fcell(S.blocks[1]);S.blocks.push({id:9004,cls:mc,x:e.cx*FC+3,y:e.cy*FC+3,h:0,rot:0,pid:0,off:[]});undoS=[];redoS=[]};
    const cnt=()=>({b:S.blocks.filter(b=>!isM(b)).length,m:S.blocks.filter(isM).length});
    const nbk=(x,y)=>({id:uid++,cls:big,x,y,h:0,rot:0,pid:0});
    mk();o.r1=replaceOver(nbk(50,50));o.c1=cnt();o.big1=S.blocks.some(b=>b.cls===big);
    undo();o.u1=cnt();
    mk();S.blocks[0]={id:9001,cls:big,x:50,y:50,h:0,rot:0,pid:0,off:[]};S.blocks.splice(1,1);const before=S.blocks.length;o.r2=replaceOver({id:uid++,cls:A,x:50,y:50,h:0,rot:0,pid:0});o.c2=S.blocks.length===before;
    mk();sel=new Set([9001]);del();o.c3=cnt();
    KEEPF=true;mk();sel=new Set([9001]);del();o.c4=cnt();
    const R=areas(0).rects,m4=S.blocks.find(b=>b.id===9003);const e4=mItem(m4);o.orphan=!onArea(e4.x,e4.y,e4.w,e4.h,R);
    undo();o.u4=cnt();
    return o;
  });
  console.log(JSON.stringify(o));
  chk('big block class found',!!o.big,'no big class found');
  if(o.big){
    chk('replace-over big block accepted, machines kept',o.r1===true&&o.big1&&JSON.stringify(o.c1)==='{"b":1,"m":2}',JSON.stringify([o.r1,o.big1,o.c1]));
    chk('undo restores 2 blocks + 2 machines',JSON.stringify(o.u1)==='{"b":2,"m":2}',JSON.stringify(o.u1));
    chk('replace-over too small (half overlap) refused as handled, no change',o.r2===true&&o.c2,JSON.stringify([o.r2,o.c2]));
    chk('delete with KEEPF off removes block + floor machines',JSON.stringify(o.c3)==='{"b":1,"m":1}',JSON.stringify(o.c3));
    chk('delete with KEEPF on keeps machines on floor',JSON.stringify(o.c4)==='{"b":1,"m":2}'&&o.orphan===true,JSON.stringify([o.c4,o.orphan]));
    chk('undo after KEEPF delete restores 2 blocks + 2 machines',JSON.stringify(o.u4)==='{"b":2,"m":2}',JSON.stringify(o.u4));
  }
  chk('no page errors',errs.length===0,errs.join('|'));
}finally{await br.close()}
process.exitCode=bad?1:0;
