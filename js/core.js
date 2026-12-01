globalThis.fbProgress=globalThis.fbProgress||function(){};   // compute progress hook (phase,detail,frac 0..1|-1): real in the worker (tools/worker_bundle.mjs TAIL), no-op on the main thread
const $=s=>document.getElementById(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const HUES={Basic:200,Vertical:335,Defence:20,"Functional Blocks":150,Shipyards:265};
const ORDER=["Basic","Vertical","Defence","Functional Blocks","Shipyards","Balancers","Conveyors","Machine","Splitters","Undergrounds","Storage"];
const hue=c=>HUES[c]!=null?HUES[c]:[...c].reduce((a,ch)=>(a*31+ch.charCodeAt(0))%360,7);
const FILLM=new Map();const fill=(c,a)=>{const k=c+"|"+a;let v=FILLM.get(k);if(!v){v=`hsla(${hue(c)},55%,48%,${a})`;FILLM.set(k,v)}return v};
const short=n=>n.replace(/^(BPO_|DAT_)/,"").replace(/_C$/,"");
const shortCls=c=>short((c.split(".").pop()||c));
const lab=d=>d.label||short(d.name);

// ---- catalog: blocks (key=class) + buildables (key=DAT id); OV keyed by key
const BASE={},RES=CATALOG.research||{},ICONS=CATALOG.icons||{};
CATALOG.blocks.forEach(b=>{b.key=b.class;b.kind="b";b.fw=b.floor?b.floor.w:null;b.fh=b.floor?b.floor.h:null;BASE[b.key]=b});
CATALOG.buildables.forEach(b=>{b.key=b.id;b.kind="m";BASE[b.key]=b});
// shape iports (green port bars of the 2x2 elevator) = real elevator ports: platform = bbox of the bars, one port per bar, io = belt pointing into the platform
CATALOG.blocks.forEach(b=>{const sh=typeof SHAPES!=="undefined"&&SHAPES[b.name],ip=sh&&sh.iports;if(!ip||b.elevator)return;
  const ys=ip.filter(q=>q[0]==='N'||q[0]==='S').map(q=>q[2]),lo=Math.floor(Math.min(...ys)),hi=Math.ceil(Math.max(...ys));   // platform = edge of the bars (6..24)
  b.elevator={hid:1,w:hi-lo,h:hi-lo,portsLayout:{toggleable:false,line:true,verified:false,source:"user 2026-11-18: ports = the green bars (shape iports)",ports:ip.map(([f,x,y])=>({face:f,pos:"cell",cx:Math.floor(x),cy:Math.floor(y)}))}}});
const OVK="msfb.catalog4";
let OV={};
try{OV=JSON.parse(localStorage.getItem(OVK)||"{}")||{}}catch(e){OV={}}
const DEFC={};
const saveOV=()=>{for(const k in DEFC)delete DEFC[k];try{localStorage.setItem(OVK,JSON.stringify(OV))}catch(e){}};
const def=c=>BASE[c]?(DEFC[c]||(DEFC[c]=Object.assign({},BASE[c],OV[c]||{}))):null;
const kindOf=c=>BASE[c]?BASE[c].kind:"b";   // unknown classes behave as blocks
const catSort=(a,b)=>{const i=ORDER.indexOf(a),j=ORDER.indexOf(b);return (i<0?99:i)-(j<0?99:j)||(a<b?-1:a>b?1:0)};
const cats=k=>[...new Set(Object.keys(BASE).filter(c=>BASE[c].kind===k).map(c=>def(c).category))].sort(catSort);
function setOV(cls,f,v){SV++;
  const o=OV[cls]=OV[cls]||{};
  if(JSON.stringify(v)===JSON.stringify(BASE[cls][f]))delete o[f];else o[f]=v;
  if(!Object.keys(o).length)delete OV[cls];
  saveOV();
}

// ---- icons (blob URLs made once, Image objects cached)
const IURL={},IMG={};
function iurl(k){
  if(!k||!ICONS[k])return null;
  if(!IURL[k]){const s=ICONS[k],bin=atob(s.slice(s.indexOf(",")+1)),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);IURL[k]=URL.createObjectURL(new Blob([u],{type:"image/png"}))}
  return IURL[k];
}
function img(k){
  if(!k||!ICONS[k])return null;
  if(!IMG[k]){const i=new Image();i.onload=()=>draw();i.src=iurl(k);IMG[k]=i}
  return IMG[k];
}

// ---- research info
const rs=r=>r.replace(/^RSC_/,"RSC ");
function pre(r,seen=new Set(),out=[]){if(seen.has(r))return out;seen.add(r);((RES[r]||{}).requires||[]).forEach(p=>pre(p,seen,out));out.push(r);return out}
const chain=r=>pre(r).map(rs).join(" → ");
function chip(d){
  const r=d.research||[];
  if(!r.length)return d.researchNote?"free?":"";
  return rs(r[0])+(r.length>1?" +"+(r.length-1):"");
}
function resTip(d){
  const r=d.research||[];
  if(!r.length)return d.researchNote||"";
  return r.map(chain).join("\n");
}
const RSK="msfb.research";let RSV={u:null,pu:[0,0,0],ign:false};
try{Object.assign(RSV,JSON.parse((self.__RSV!==undefined?self.__RSV:localStorage.getItem(RSK))||"{}"))}catch(e){}
if(!Array.isArray(RSV.u))RSV.u=null;if(!Array.isArray(RSV.pu)||RSV.pu.length!==3)RSV.pu=[0,0,0];RSV.pu=RSV.pu.map(v=>Math.max(0,Math.floor(+v)||0));RSV.ign=!!RSV.ign;   // self.__RSV: worker copy (placer.js plcSpawn)
const rsSave=()=>{try{localStorage.setItem(RSK,JSON.stringify(RSV))}catch(e){}};
function resSet(u){RSV.u=u;rsSave();if(typeof puUI==="function")puUI();if(typeof palette==="function")palette()}
const resOn=()=>!!RSV.u&&!RSV.ign;
const rscOn=r=>RSV.u.includes(r.replace(/^RSC_/,"").toLowerCase());
const resOK=d=>!resOn()||!(d.research||[]).length||d.research.some(rscOn);
const recOK=r=>{if(!resOn()||!r.r)return true;const k=(CATALOG.recUnlock||{})[r.r];return !k||rscOn(k)};
// relic synthesizer powerup: recipe time / (1+0.10*level). Base time kept in r.t0; sim, model and planner all read r.t.
const relicApply=()=>{const m=1+0.1*(RSV.pu[2]|0);((CATALOG.recipes||{}).CRAFT_RelicSynthesizer||[]).forEach(r=>{if(r.t==null)return;if(r.t0==null)r.t0=r.t;r.t=r.t0/m})};
relicApply();
// game % per level: shipyard mass limit +10%/level, solar and relic synthesis efficiency 100%+10%/level
const puPct=(i,n)=>(i===1?0:100)+10*n;
const puUI=()=>{[0,1,2].forEach(i=>{const e=document.getElementById("pu"+i),p=document.getElementById("pp"+i);if(e)e.value=RSV.pu[i]|0;if(p)p.textContent="= "+puPct(i,RSV.pu[i]|0)+"%"})};
const resChg=()=>{puUI();relicApply();rsSave();if(typeof palette==="function")palette();if(typeof plnDraw==="function")plnDraw();if(typeof simReset==="function"&&typeof SIM!=="undefined"&&SIM)simReset();if(typeof all==="function")all()};   // reset the live sim + redraw so powerups apply at once

// ---- state
// S.blocks holds blocks (layout cells) AND buildables (floor cells): {id,cls,x,y,h,rot,pid}
let S={name:"Untitled station",blocks:[],dm:[],closed:[],conn:[]};   // closed = doorway keys "h|x|y|V/H"; conn = raw JSON Blocks[] entries of game connector pieces (BPO_*LargeConnector): not player blocks, never drawn, written back on export
let uid=1,layer=0,sel=new Set(),active=null,placeRot=0,clip=[],pasting=null,hover={x:0,y:0};
let view="L",tab="b";
let undoS=[],redoS=[];
const VL={ox:360,oy:220,z:1},VF={ox:60,oy:60,z:1,init:false};
let V=VL;const CELLS={L:32,F:20};
const sc=()=>CELLS[view]*V.z;
const FC=16,DW=2;   // floor cells per block cell, doorway width
const snap=()=>JSON.stringify({b:S.blocks,n:S.name,ov:OV,d:S.dm,c:S.closed,k:S.conn});
let ASH=false,ASO=false,AST=0;const ASK="msfb.state";   // autosave: hold (after New), enabled (after restore), debounce timer
let SIK=null,WINSET=false;   // SIK: station index of the imported .sav (null = none); WINSET: window states came from autosave
let SV=0;   // bumped by push(), restore(), all(), setOV(), impCfg/impPorts: any "block set may differ" event
const nmHash=s=>{let u=0;for(let i=0;i<s.length;i++)u=(Math.imul(u,31)+s.charCodeAt(i))|0;return u};
const blkKey=()=>{let h=SV;const a=S.blocks;for(let i=0;i<a.length;i++){const b=a[i];h=(Math.imul(h,31)+b.id+b.x*7+b.y*13+b.h*17+b.rot*19+(b.pid|0)*23+(b.mid|0)*29+(b.off?b.off.length*37:0)+(b.nm?nmHash(b.nm):0)+(b.rs?nmHash(b.rs):0)+(b.pu?b.pu*41:0)+(b.df?nmHash(JSON.stringify(b.df)):0))|0}return a.length+":"+h};
function push(){SV++;ASH=false;undoS.push(snap());if(undoS.length>200)undoS.shift();redoS=[]}
function restore(s){SV++;ASH=false;const o=JSON.parse(s);S.blocks=o.b;S.name=o.n;OV=o.ov;if(o.d)S.dm=o.d;S.closed=o.c||[];S.conn=o.k||[];saveOV();sel=new Set([...sel].filter(i=>S.blocks.some(b=>b.id===i)));$("name").value=S.name;all()}
function undo(){if(!undoS.length)return;redoS.push(snap());restore(undoS.pop())}
function redo(){if(!redoS.length)return;undoS.push(snap());restore(redoS.pop())}

const dimOf=(d,rot)=>{const w=d?d.w:1,h=d?d.h:1;return rot&1?{w:h,h:w}:{w,h}};
const dim=b=>dimOf(def(b.cls),b.rot);
const catOf=b=>def(b.cls)?def(b.cls).category:null;
const isM=b=>kindOf(b.cls)==="m";
const inView=b=>isM(b)===(view==="F");
const DIR=[[1,0],[0,1],[-1,0],[0,-1]];   // rot 0..3 = east, south, west, north (unverified vs game)
const SHIPEND=b=>{const d=def(b.cls);return !!(d&&d.shipEnd)};   // shipEnd: footprint 3x2, floor on the station side (rot = ship direction)
const dockOrg=rot=>({X:2+((rot&3)===2?4:0),Y:2+((rot&3)===3?4:0)});   // game-coord offset of the footprint's top-left cell (shipEnd); game coords unchanged

