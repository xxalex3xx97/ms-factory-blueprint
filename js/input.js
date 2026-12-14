// ---- interaction
let drag=null,space=false,hoverIn=false;
// mode: null | del | copy | cfgcopy | cfgpaste (paste = pasting set; syncMode in draw.js). cfgClip = {cls, rec, recn, ct, off, fl, pr}: config of one machine
let mode=null,cfgClip=null;
// underground = click, click: 1st click places the entrance and starts ugPend {id,cls,c0,cur}; a line (n / max) follows the mouse on the 4 axes; 2nd click places the exit if valid; Esc / right click removes the entrance
let ugPend=null;
const ugOk=g=>{const d=def(ugPend.cls);if(g.n<2)return false;const q={id:-1,cls:ugPend.cls,x:g.b.x,y:g.b.y,h:layer,rot:g.rot,pid:0};
  return !S.blocks.some(o=>o.h===layer&&isM(o)&&o.x===q.x&&o.y===q.y)&&!noBuild([mItem(q)])};
function ugCancel(){if(!ugPend)return false;const i=ugPend.id;ugPend=null;if(S.blocks.some(b=>b.id===i)){S.blocks=S.blocks.filter(b=>b.id!==i);sel=new Set();undoS.pop();all()}return true}
const pt=e=>{const r=cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
// ctrl-click route (js/route.js): routeOf result; null = no route shown. Esc clears it (snippets.js)
let ROUTE=null;
let RMODE="path";try{if(localStorage.getItem("ms.routeMode")==="tree")RMODE="tree"}catch(e){}
function setRMode(m){RMODE=m==="tree"?"tree":"path";try{localStorage.setItem("ms.routeMode",RMODE)}catch(e){}
  document.querySelectorAll("[data-rtm]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.rtm===RMODE)));
  if(ROUTE){ROUTE=routeOf(HLK(ROUTE.L),S.blocks,ROUTE.L,ROUTE.id,RMODE);draw()}}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-rtm]");if(b)setRMode(b.dataset.rtm)});
document.addEventListener("DOMContentLoaded",()=>setRMode(RMODE));
// hit-test index: cell -> blocks covering it (in S.blocks order), rebuilt when the blocks or layer/view change; topmost in-view block wins, as before
let HIX=null;const HK=(x,y)=>(x+524288)*1048576+(y+524288);
const hit=c=>{const k=PK+"|"+layer+"|"+view;
  if(!HIX||HIX.k!==k){HIX={k,m:new Map()};for(const b of S.blocks){if(!onLv(b))continue;const d=dim(b);for(let i=0;i<d.w;i++)for(let j=0;j<d.h;j++){const q=HK(b.x+i,b.y+j);let a=HIX.m.get(q);if(!a)HIX.m.set(q,a=[]);a.push(b)}}}
  const a=HIX.m.get(HK(c.x,c.y));if(!a)return null;
  for(let i=a.length-1;i>=0;i--)if(inView(a[i]))return a[i];return null};
// hover memo: areas and the link graph are built once per paint (PK) instead of on every mouse move (both are full scans of all blocks)
let HARC={k:null,v:null},HLKC={k:null,v:null};
const HAR=L=>{const k=PK+"|"+L+"|"+S.blocks.length;if(HARC.k!==k){HARC.k=k;HARC.v=areas(L)}return HARC.v};
const HLK=L=>{const k=PK+"|"+L+"|"+LK+"|"+S.blocks.length;if(HLKC.k!==k){HLKC.k=k;HLKC.v=links(L)}return HLKC.v};
let HLC="";   // hovered cell + view/layer/paint: the hover work (tooltip, warnings, port links) runs only when this changes
cv.addEventListener("contextmenu",e=>e.preventDefault());
// touch: 1 finger = the mouse tool as before; 2 fingers = pinch zoom + pan (the one-finger gesture in progress is dropped)
const tp=new Map();let pin=null;
const pinSet=()=>{if(tp.size<2){pin=null;return}const[a,b]=[...tp.values()];pin={d:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
const pinMove=()=>{const[a,b]=[...tp.values()],d=Math.hypot(a.x-b.x,a.y-b.y)||1,x=(a.x+b.x)/2,y=(a.y+b.y)/2,z0=V.z,z=Math.min(60,Math.max(.01,z0*d/pin.d));
  V.ox=x-(pin.x-V.ox)*(z/z0);V.oy=y-(pin.y-V.oy)*(z/z0);V.z=z;pin={d,x,y};draw(true)};
function pinAbort(){if(!drag)return;if(drag.k==="move"&&drag.moved){S.blocks.forEach(q=>{const o=drag.orig.get(q.id);if(o){q.x=o.x;q.y=o.y}});if(drag.cr)drag.cr(0,0)}if(drag.k==="box")sel=new Set();drag=null;cv.style.cursor="";all()}
// mobile (m.html sets class "mob" on <html>): 1-finger drag on empty space pans unless touchSel (Select mode) or a tool is active; tap on empty deselects; 500 ms long-press = right-click
const MOB=document.documentElement.classList.contains("mob");
// touch placing mode: a tool is active -> ghost fixed at the canvas centre (draw.js paint), 1-finger drag only pans, #mPlace bar (mobile.js) places
const touchPlace=()=>MOB&&active&&!pasting&&!mode;
// ghost fixed at the canvas centre: placing a tool or stamping a paste; touchModal = a mode or paste is on (bar with Done)
const touchGhost=()=>touchPlace()||MOB&&!!pasting,touchModal=()=>MOB&&!!(mode||pasting);
// belt on touch: tb.tr = path cells from the first anchor to the last anchor (straight segments); preview = tr + straight run to the ghost cell
let tb={tr:[],cls:null,view:null,layer:0};
const tbBelt=()=>MOB&&active&&view==="F"&&runTool(def(active));
function tbSync(){if(tb.tr.length&&(!tbBelt()||tb.cls!==active||tb.view!==view||tb.layer!==layer))tb.tr=[]}
function tbEnd(){const l=tb.tr[tb.tr.length-1],dx=hover.x-l.x,dy=hover.y-l.y;return Math.abs(dx)>=Math.abs(dy)?{x:hover.x,y:l.y}:{x:l.x,y:hover.y}}
function tbPrev(){if(!tb.tr.length)return null;const g={tr:tb.tr.slice()};beltStep(g,tbEnd());return beltCells(g)}
function tbAnchor(){if(!tbBelt())return;hover=toCell(W/2,H/2);if(!tb.tr.length){tb={tr:[{x:hover.x,y:hover.y}],cls:active,view,layer};all();return}beltStep(tb,tbEnd());all()}
function tbConfirm(){if(!tb.tr.length)return;hover=toCell(W/2,H/2);const cells=tbPrev();tb.tr=[];if(cells&&cells.length)beltPut(cells);all()}
function tbCancel(){tb.tr=[];all()}
let touchSel=false;function setTouchSel(v){touchSel=!!v;all()}
let lp=null;const lpCancel=()=>{if(lp){clearTimeout(lp.t);lp=null}};
function lpFire(L){if(lp!==L)return;lp=null;if(!drag||tp.size!==1||(drag.k!=="pan"&&drag.k!=="move"))return;
  const k=drag.k,c=toCell(L.x,L.y),b=hit(c);drag=null;cv.style.cursor="";
  if(k==="move"){if(b)sel=new Set([b.id]);all();return}   // touch safety: long-press on a block only selects it, never deletes
  ctxOpen(L.cx,L.cy)}
cv.addEventListener("pointerdown",e=>{
  cv.focus();const p=pt(e);try{cv.setPointerCapture(e.pointerId)}catch(_){}
  if(e.pointerType==="touch"){tp.set(e.pointerId,p);if(tp.size>1){lpCancel();pinAbort();pinSet();return}}
  if(MOB&&e.pointerType==="touch"&&e.button===0&&!space&&touchGhost()){drag={k:"pan",px:p.x,py:p.y,d:0,rc:false};return}   // placing mode: a finger only pans (the Place bar places)
  if(e.button===1||e.button===2||(e.button===0&&space)){const uc=e.button===2&&ugCancel();drag={k:"pan",px:p.x,py:p.y,d:0,rc:e.button===2&&!uc};cv.style.cursor="grabbing";return}
  if(e.button!==0)return;
  if(MOB&&e.pointerType==="touch"&&!pasting&&!mode&&!active){const L={id:e.pointerId,x:p.x,y:p.y,cx:e.clientX,cy:e.clientY};L.t=setTimeout(()=>lpFire(L),500);lp=L}
  const bh=!pasting&&!mode&&BAYHIT.find(q=>p.x>=q.x&&p.x<=q.x+q.w&&p.y>=q.y&&p.y<=q.y+q.h),bmod=e.ctrlKey||e.metaKey;
  if(bh&&!bmod&&!sel.has(bh.b.id)){bayFilter(bh.b,bh.i,e.shiftKey);return}   // unselected block: picker at once; selected block: picker on click without drag (end())
  const c=toCell(p.x,p.y);
  if(bmod&&view==="F"&&!pasting&&!mode&&!active&&!bh){const b=hit(c);
    if(b&&isBelt(b)){const o=HLK(layer);ROUTE=routeOf(o,S.blocks,layer,b.id,e.shiftKey?(RMODE==="path"?"tree":"path"):RMODE);toast(routeToast(ROUTE));draw();return}
    if(ROUTE){ROUTE=null;draw();return}}
  if(ROUTE&&!bmod){ROUTE=null;draw()}   // a normal click anywhere clears the route; the click itself still does its normal job
  if(pasting){hover=c;pasteAt();return}
  if(mode){
    if(mode==="cfgcopy"){const b=hit(c);if(!b){toast("Click one building to copy its config");return}sel=new Set([b.id]);if(cfgCopy())setMode("cfgpaste");return}
    if(mode==="del"){const b=hit(c);if(b){sel=new Set([b.id]);del();return}}
    drag={k:"box",sx:p.x,sy:p.y,px:p.x,py:p.y,add:false,base:new Set()};sel=new Set();panel();draw();return
  }
  if(active){
    if(view==="F"&&runTool(def(active))){drag={k:"belt",c0:c,cur:c,tr:[c]};draw();return}
    if(ugPend&&(active!==ugPend.cls||view!=="F"||!S.blocks.some(b=>b.id===ugPend.id)))ugPend=null;
    if(view==="F"&&ugTool(def(active))){
      if(ugPend){   // 2nd click: exit only when the line is valid, else nothing
        const g=ugDrag(ugPend),en=S.blocks.find(b=>b.id===ugPend.id);
        if(ugOk(g)){const x={id:uid++,cls:active,x:g.b.x,y:g.b.y,h:layer,rot:g.rot,pid:0,pu:en.id};en.rot=g.rot;en.pu=x.id;S.blocks.push(x);sel=new Set();placeRot=g.rot;ugPend=null;all()}
        return;
      }
      const b={id:uid++,cls:active,x:c.x,y:c.y,h:layer,rot:placeRot,pid:0};
      if(noBuild([mItem(b)])){toast(NOBUILD);return}
      push();cutBelts([b]);S.blocks.push(b);sel=new Set();ugPend={id:b.id,cls:active,c0:c,cur:c};all();return}
    const b={id:uid++,cls:active,x:c.x,y:c.y,h:layer,rot:placeRot,pid:0};if(isM(b)&&noBuild([mItem(b)])){toast(NOBUILD);return}if(!isM(b)&&replaceOver(b))return;push();if(isBelt(b))cutBelts([b]);S.blocks.push(b);sel=new Set();all();return}
  if(view==="F"){const q=portAt(p);if(q){push();(e.shiftKey&&hasPrio(q.b.cls)?togglePrio:togglePort)(q.b,q.p.key);all();return}}
  const b=hit(c)||(bh&&!bmod?bh.b:null);   // bay square of a selected block may lie outside its cells
  if(b){
    if(e.shiftKey&&!(bh&&!bmod)){sel.has(b.id)?sel.delete(b.id):sel.add(b.id)}
    else if(!sel.has(b.id))sel=new Set([b.id]);
    if(!e.shiftKey)ugMates(sel);   // an underground moves with its partner (no orphans)
    drag={k:"move",dx:0,dy:0,c0:c,orig:new Map(S.blocks.filter(q=>sel.has(q.id)).map(q=>[q.id,{x:q.x,y:q.y}])),moved:false,cr:view==="L"?carryOf(S.blocks.filter(q=>sel.has(q.id)&&!isM(q))):null,bay:bh&&!bmod?{b:bh.b,i:bh.i,x:p.x,y:p.y}:null};
    panel();draw();
  }else if(MOB&&e.pointerType==="touch"&&!touchSel){
    drag={k:"pan",px:p.x,py:p.y,d:0,rc:false,tap:true};
  }else{
    drag={k:"box",sx:p.x,sy:p.y,px:p.x,py:p.y,add:e.shiftKey,base:new Set(sel)};
    if(!e.shiftKey)sel=new Set();
    panel();draw();
  }
});
const PORTLINK="Port link (informational): an enabled machine port faces a belt cell. Input/output direction is unknown, so this link is undirected.";
// belt hover tooltip: load of ANY belt cell (live sim value when simLive(), else static estimate); port-link text only as a secondary line
function btip(b,pl,ev,w){
  let t=$("btip");if(!t){t=document.createElement("div");t.id="btip";document.body.appendChild(t)}
  if(!b){t.style.display="none";t.textContent="";return}
  const e=bnK().load.get(b.id),cap=beltMax(b),r=v=>Math.round(v*100)/100,nm=id=>esc((ITEMS[id]||{}).n||String(id).replace(/^ITEM_/,""));
  const its=e?[...e.items].map(([id,v])=>`<span class="it">${iurl(id)?`<img class="ic" alt="" src="${iurl(id)}">`:""}${nm(id)} ${r(v)}/min</span>`).join(""):"";
  t.innerHTML=(its?`<div>${its}</div>`:"")+`<div>${e&&e.util!=null?`Load ${Math.round(e.util*100)}% (${r(e.tot)}/min of ${e.cap}/min)${e.mixed?"; mixed items":""}`:`Load none (0/min${cap?" of "+cap+"/min":""})`}${simLive()?" &middot; live avg 30 s &middot; "+(smS().steady?"steady":"settling"):" &middot; estimate"}</div>`+(pl?`<div class="sub">${PORTLINK}</div>`:"")+(w?`<div class="warnline">${esc(WARN)}</div>`:"");
  cv.title="";if(ev){const R=cv.getBoundingClientRect();t.style.left=Math.min(innerWidth-300,ev.clientX+14)+"px";t.style.top=(ev.clientY+16)+"px"}t.style.display="block";
}
cv.addEventListener("pointermove",e=>{
  if(e.pointerType==="touch"&&tp.has(e.pointerId)){const q=pt(e);if(lp&&lp.id===e.pointerId&&Math.hypot(q.x-lp.x,q.y-lp.y)>8)lpCancel();tp.set(e.pointerId,q);if(tp.size>1){if(pin)pinMove();return}}
  const p=pt(e),c=toCell(p.x,p.y);hover=c;hoverIn=true;if(ugPend){ugPend.cur=c;const en=S.blocks.find(b=>b.id===ugPend.id),g=ugDrag(ugPend);if(en&&g.n>1)en.rot=g.rot}
  $("read").textContent=view==="F"?`floor x ${c.x}  y ${c.y}  block ${Math.floor(c.x/FC)},${Math.floor(c.y/FC)}  h ${layer}  zoom ${Math.round(V.z*100)}%`:`x ${c.x}  y ${c.y}  h ${layer}  zoom ${Math.round(V.z*100)}%`;
  if(!drag&&HLC!==(HLC=c.x+","+c.y+","+view+","+layer+","+PK)){
    let w=false;
    if(view==="F"){
      const R=HAR(layer).rects;
      if(active){const d=def(active);if(d.kind==="m"){const dd=dimOf(d,placeRot);w=!onArea(c.x,c.y,dd.w,dd.h,R)}}
      else{const b=hit(c);w=!!(b&&outside(b,R))}
    }
    cv.title=w?WARN:"";
    {const b=view==="F"&&!active?hit(c):null,belt=b&&isBelt(b),pl=b&&LK&&(HLK(layer).nb.get(b.id)||[]).some(e=>e.k==="port");
      if(belt)btip(b,pl,e,w);else{btip(null);if(pl&&!w)cv.title=PORTLINK}}
    if(view==="F"&&!active){const q=portAt(p);if(q){btip(null);cv.title=`Port ${q.p.key} (faces ${FN[q.p.wf]}): ${q.p.en?"enabled":"disabled"}${q.p.pr?", priority output (overflow goes to the others)":""}. Click to toggle.${hasPrio(q.b.cls)?" Shift+click: set/clear priority.":""}`}}
  }
  if(drag){
    if(drag.k==="pan"){drag.d+=Math.abs(p.x-drag.px)+Math.abs(p.y-drag.py);V.ox+=p.x-drag.px;V.oy+=p.y-drag.py;drag.px=p.x;drag.py=p.y}
    else if(drag.k==="belt"){drag.cur=c;beltStep(drag,c)}
    else if(drag.k==="move"){
      const dx=c.x-drag.c0.x,dy=c.y-drag.c0.y;
      if(!drag.moved&&(dx||dy)){push();drag.moved=true}
      if(drag.moved){const mv=(a,b)=>{S.blocks.forEach(q=>{const o=drag.orig.get(q.id);if(o){q.x=o.x+a;q.y=o.y+b}});if(drag.cr)drag.cr(a,b)};
        mv(dx,dy);drag.dx=dx;drag.dy=dy;drag.bad=noBuild(S.blocks.filter(q=>sel.has(q.id)&&isM(q)).map(q=>({...mItem(q),belt:false})));cv.style.cursor=drag.bad?"not-allowed":""}   // drag over anything; the drop is checked on release (belts may not stack either)
    }else{
      drag.px=p.x;drag.py=p.y;
      const r=boxRect(),a=toCell(r.x,r.y),z=toCell(r.x+r.w,r.y+r.h);
      sel=new Set(drag.add?drag.base:[]);
      S.blocks.forEach(b=>{if(!onLv(b)||!inView(b))return;const d=dim(b);if(b.x<=z.x&&b.x+d.w-1>=a.x&&b.y<=z.y&&b.y+d.h-1>=a.y)sel.add(b.id)});
    }
  }
  if(drag||active||pasting||ugPend)draw(!!(drag&&drag.k==="pan"&&!active&&!pasting&&!ugPend&&typeof BIGF==="function"&&BIGF()));   // big factory: a pan is drawn with less detail (full detail 160 ms after the last move); a plain hover changes no painted pixel (tooltip only): no full repaint per mouse move
});
cv.addEventListener("pointerleave",()=>{hoverIn=false;btip(null);draw()});
function beltPut(cells){
  const nb=cells.map(c=>({id:uid++,cls:active,x:c.x,y:c.y,h:layer,rot:c.rot,pid:0}));
  if(noBuild(nb.map(mItem)))toast(NOBUILD);
  else{push();cutBelts(nb);S.blocks.push(...nb);sel=new Set();placeRot=cells[0].rot}
}
const end=e=>{
  if(e.pointerType==="touch"){tp.delete(e.pointerId);pinSet();lpCancel()}
  if(!drag)return;const k=drag.k,bay=drag.bay&&!drag.moved?drag.bay:null,rc=k==="pan"&&drag.rc&&drag.d<4&&e.type==="pointerup"?pt(e):null,tap=k==="pan"&&drag.tap&&drag.d<4&&e.type==="pointerup";
  if(k==="belt"){
    const cells=beltCells(drag);
    beltPut(cells);
  }
  if(k==="box"&&mode){const m=mode;drag=null;cv.style.cursor=space?"grab":"";if(e.type==="pointercancel"){sel=new Set();all();return}boxMode(m);return}   // a cancelled gesture never applies the mode
  if(k==="move"&&drag.moved&&drag.bad){S.blocks.forEach(q=>{const o=drag.orig.get(q.id);if(o){q.x=o.x;q.y=o.y}});if(drag.cr)drag.cr(0,0);undoS.pop();toast(NOBUILD)}   // released on an invalid spot: back to the old place
  drag=null;cv.style.cursor=space?"grab":"";
  if(bay&&e.type==="pointerup"){const q=pt(e);if(Math.abs(q.x-bay.x)<=4&&Math.abs(q.y-bay.y)<=4){bayFilter(bay.b,bay.i,e.shiftKey);return}}   // click (no drag, <=4px) on a selected block's bay square
  if(rc){if(pasting){pasting=null;all();return}const b=hit(toCell(rc.x,rc.y));if(b){sel=new Set([b.id]);del();return}if(active){active=null;all();return}ctxOpen(e.clientX,e.clientY);return}
  if(tap)sel=new Set();
  if(k!=="pan"||tap)all();else draw();
};
cv.addEventListener("pointerup",end);cv.addEventListener("pointercancel",end);cv.addEventListener("lostpointercapture",()=>{if(drag)end({type:"pointercancel"})});
// release outside the canvas (or over the modal/chrome) ends the gesture too; end() is a no-op when no drag is active
addEventListener("pointerup",e=>{if(drag)end(e)});addEventListener("pointercancel",e=>{if(drag)end(e)});addEventListener("blur",()=>{tp.clear();pin=null;if(drag)end({type:"pointercancel"})});
cv.addEventListener("wheel",e=>{
  // wide zoom range: the Layout<->Factory floor sync maps a Layout zoom to a 10x smaller floor zoom
  e.preventDefault();const p=pt(e),z0=V.z,z=Math.min(60,Math.max(.01,z0*(e.deltaY<0?1.12:1/1.12)));
  V.ox=p.x-(p.x-V.ox)*(z/z0);V.oy=p.y-(p.y-V.oy)*(z/z0);V.z=z;draw(true);
},{passive:false});
cv.addEventListener("dblclick",e=>{
  if(view!=="L"||active)return;
  const p=pt(e),b=hit(toCell(p.x,p.y));if(!b)return;
  layer=b.h;if(SIM&&SIM.opts.cur)SIM.sig=null;setView("F");
  const r=floorRect(b)||{x:b.x*FC,y:b.y*FC,w:FC,h:FC};
  frame(r.x,r.y,r.x+r.w,r.y+r.h);
});

function setLayer(n){layer=n;if(SIM&&SIM.opts.cur)SIM.sig=null;sel=new Set([...sel].filter(i=>S.blocks.find(b=>b.id===i&&b.h===n)));all()}
$("lay").onchange=e=>{const v=parseInt(e.target.value,10);if(isFinite(v)&&v-1!==layer)setLayer(v-1);else e.target.value=layer+1};$("lUp").onclick=()=>setLayer(layer+1);$("lDn").onclick=()=>setLayer(layer-1);
$("ghost").onchange=draw;
$("ghostAll").onchange=draw;
function setView(v){
  if(v===view)return;
  smStop();pasting=null;mode=null;
  // sync: the world point under the viewport centre stays under it, and a block cell keeps its on-screen size (Layout cell = CELLS.L*z px, Factory floor block cell = FC floor cells = FC*CELLS.F*z px)
  const o=V,n=v==="F"?VF:VL,pl=CELLS.L,pf=CELLS.F*FC,po=view==="F"?pf:pl,pn=v==="F"?pf:pl,fo=(v==="F"?1:view==="F"?-1:0)*pn/FC,cxc=(W/2-o.ox)/(po*o.z),cyc=(H/2-o.oy)/(po*o.z);   // Factory floor draws the 1-thick hull 1 floor cell outside the tile origin (GRIDOFF): its origin sits 1 cell right/down of the Layout tile edge, so the walls land where Layout draws them
  n.z=o.z*po/pn;n.ox=W/2-cxc*pn*n.z+fo*n.z;n.oy=H/2-cyc*pn*n.z+fo*n.z;if(v==="F")VF.init=true;
  view=v;V=n;tab=v==="F"?"m":"b";active=null;sel=new Set();drag=null;
  all();
}
const RM=matchMedia("(prefers-reduced-motion:reduce)");
const toF=()=>{if(view!=="F")setView("F")};
$("lk").onclick=()=>{toF();LK=!LK;$("lk").classList.toggle("on",LK);$("lk").setAttribute("aria-pressed",LK);draw()};
$("bn").onclick=()=>{toF();BN=!BN;$("bn").classList.toggle("on",BN);$("bn").setAttribute("aria-pressed",BN);bnSub();draw()};
function bnSub(){$("bnF").disabled=$("bnB").disabled=!BN;$("bnF").setAttribute("aria-pressed",BM==="F");$("bnB").setAttribute("aria-pressed",BM==="B")}
$("bnF").onclick=$("bnB").onclick=e=>{toF();BM=e.currentTarget.id==="bnF"?"F":"B";$("bnF").classList.toggle("on",BM==="F");$("bnB").classList.toggle("on",BM==="B");bnSub();draw()};bnSub();
$("vwL").onclick=()=>setView("L");$("vwF").onclick=()=>setView("F");
function rotate(){
  if(pasting){pasting.rot=(pasting.rot+1)&3;all();return}
  if(active&&!sel.size){placeRot=(placeRot+1)&3;all();return}
  if(!sel.size)return;
  ugMates(sel);   // an underground turns with its partner: the exit swings round the entrance (no orphans)
  const mv=new Map();S.blocks.forEach(b=>{if(!sel.has(b.id)||mv.has(b.id))return;const sp=isM(b)&&ugSpin(b,b.rot+1);if(sp)sp.forEach((v,k)=>mv.set(k,v));else mv.set(b.id,{x:b.x,y:b.y,rot:(b.rot+1)&3})});
  if(noBuild(S.blocks.filter(b=>mv.has(b.id)&&isM(b)).map(b=>mItem({...b,...mv.get(b.id)})))){toast(NOBUILD);return}
  push();S.blocks.forEach(b=>{const m=mv.get(b.id);if(m)Object.assign(b,m)});all();
}
$("undo").onclick=undo;$("redo").onclick=redo;
// deleting a block also deletes the machines/belts on its factory floor (same floor box as carryOf; one undo step restores both)
// machines/belts standing on the floor box of the given blocks (same rule as carryOf)
function floorOn(bs){const fl=new Set();bs.forEach(b=>{const d=fcell(b);S.blocks.forEach(q=>{if(isM(q)&&q.h===b.h&&q.x>=d.cx*FC&&q.x<(d.cx+d.cw)*FC&&q.y>=d.cy*FC&&q.y<(d.cy+d.ch)*FC)fl.add(q)})});return fl}
// place-over (Layout): a new block that fully covers old non-machine blocks of the same level replaces them; their floor machines stay. true = handled (replaced or refused)
function replaceOver(b){
  const nr=mItem(b),ov=nonM().filter(o=>o.h===b.h&&hitR(mItem(o),nr));
  if(!ov.length)return false;
  if(ov.some(o=>{const e=mItem(o);return e.x<nr.x||e.y<nr.y||e.x+e.w>nr.x+nr.w||e.y+e.h>nr.y+nr.h}))return false;   // partial cover: not a replace, place as before (overlap is only marked)
  const old=new Set(ov.map(o=>o.id)),keep=[...floorOn(ov)],sv=S.blocks,nb=sv.filter(q=>!old.has(q.id)).concat([b]);
  let bad;S.blocks=nb;SV++;try{bad=keep.length&&noBuild(keep.map(mItem))}finally{S.blocks=sv;SV++}   // dry run: do the kept machines still sit on the new floor
  if(bad&&!KEEPF){toast("Machines would be left off the floor. Turn on 'Keep machines when a block is deleted or replaced' or move them first");return true}
  const ck=new Set(ov.map(o=>{const c=fcell(o);return o.h+"|"+c.cx+"|"+c.cy}));
  push();S.blocks=nb;S.closed=S.closed.filter(k=>{const a=k.split("|");return !ck.has(a[0]+"|"+a[1]+"|"+a[2])});sel=new Set();all();return true}
function del(){if(!sel.size)return;push();ugPairs(S.blocks.filter(isM)).forEach(({u,t})=>{if(sel.has(u.id)||sel.has(t.id)){sel.add(u.id);sel.add(t.id)}});const fl=KEEPF?new Set():floorOn(S.blocks.filter(b=>sel.has(b.id)&&!isM(b)));dmDelBlocks(S.blocks.filter(b=>(sel.has(b.id)||fl.has(b))&&!isM(b)));S.blocks=S.blocks.filter(b=>!sel.has(b.id)&&!fl.has(b));sel=new Set();all()}
// Layout move carries the floor machines inside each block's footprint, plus closed doorways of that block. Call BEFORE mutating blocks; returns (dx,dy,dh) applied relative to the originals (idempotent).
function carryOf(bs){
  const o=bs.map(b=>{const c=fcell(b);return{h:b.h,x:c.cx,y:c.cy}}),cl=S.closed.slice(),s=new Set();   // closed keys use the floor cell anchor (fcell), same as model.js areas()
  bs.forEach(b=>{const d=fcell(b);S.blocks.forEach(q=>{if(isM(q)&&q.h===b.h&&q.x>=d.cx*FC&&q.x<(d.cx+d.cw)*FC&&q.y>=d.cy*FC&&q.y<(d.cy+d.ch)*FC)s.add(q)})});   // floor machines only inside the floor box (shipEnd: berth cells excluded)
  const fl=[...s].map(q=>({q,x:q.x,y:q.y,h:q.h}));
  return(dx,dy,dh=0)=>{
    fl.forEach(f=>{f.q.x=f.x+dx*FC;f.q.y=f.y+dy*FC;f.q.h=f.h+dh});
    S.closed=cl.map(k=>{const a=k.split("|"),m=o.find(p=>p.h===+a[0]&&p.x===+a[1]&&p.y===+a[2]);if(m){a[0]=m.h+dh;a[1]=m.x+dx;a[2]=m.y+dy}return a.join("|")});
  };
}
// cut = copy (stamp ghost) + delete the originals; clip holds the ids (copy completes underground pairs); one undo step
function cut(){if(!sel.size)return;copy();if(!clip.length)return;sel=new Set(clip.map(b=>b.id));del()}
function copy(){if(!sel.size)return;ugPairs(S.blocks.filter(isM)).forEach(({u,t})=>{if(sel.has(u.id)||sel.has(t.id)){sel.add(u.id);sel.add(t.id)}});clip=S.blocks.filter(b=>sel.has(b.id)).map(b=>({...b,raw:null}));if(view==="L"){const fl=floorOn(clip.filter(b=>!isM(b)));if(fl.size)clip=clip.concat([...fl].filter(q=>!sel.has(q.id)).map(b=>({...b,raw:null})))}if(clip.length){toast(clip.length+" copied");paste()}}
// horizontal mirror of a machine: pick the rotation whose port layout is the mirror image (same face/pos/direction), remap disabled ports; null = cannot mirror
function mirM(b){
  const d=def(b.cls);if(!d||!d.portsLayout||d.elevator)return null;
  const T=(rot,off)=>({...b,x:0,y:0,rot,off:off||[]}),dm=dim(b),P0=portsOf(T(b.rot&3));
  for(const r2 of [b.rot&3,(b.rot+2)&3]){
    const P=portsOf(T(r2)),map=new Map();
    for(const p of P0){const j=P.find(q=>q.x===dm.w-1-p.x&&q.y===p.y&&q.nx===-p.nx&&q.ny===p.ny&&q.dir===p.dir);if(!j)break;map.set(p.key,j.key)}
    if(map.size===P0.length){const pp=P0.find(p=>p.pr),pj=pp&&P.find(q=>q.key===map.get(pp.key));return{rot:r2,off:(b.off||[]).map(k=>map.get(k)||k),...(pj?{pr:[prIdx({cls:b.cls},pj),b.pr[1]]}:{})}}
  }
  return null;
}
function clipT(n,fl){   // clip mirrored (fl) then rotated n x 90deg clockwise, origin at 0,0
  let l=clip.map(b=>({...b,raw:null}));   // clones never carry the imported raw coords
  const K=b=>isM(b)&&l.some(q=>!isM(q))?FC:1,WL=b=>K(b)===FC?2:0,ref=()=>l.some(q=>!isM(q))?l.filter(q=>!isM(q)):l;   // Layout clip with floor items: machine coords are FC per block cell; WL: a block's floor sits at the tile origin and is 2 units smaller than its tile, so a mirrored / rotated machine moves 2 units back to stay on the floor
  if(fl){const r=ref(),mx=plcMmin(r,b=>b.x),W=plcMmax(r,b=>b.x-mx+dim(b).w);
    l=l.map(b=>{const m=mirM(b);return{...b,x:K(b)*(2*mx+W)-b.x-dim(b).w-WL(b),...(m||((def(b.cls)||{}).portsLayout?{}:{rot:b.rot===0?2:b.rot===2?0:b.rot}))}})}
  for(let k=0;k<n;k++){
    const r=ref(),mx=plcMmin(r,b=>b.x),my=plcMmin(r,b=>b.y),H=plcMmax(r,b=>b.y-my+dim(b).h);
    l=l.map(b=>{const d=dim(b),c=K(b);return{...b,x:c*H-(b.y-c*my)-d.h-WL(b),y:b.x-c*mx,rot:((b.rot||0)+1)&3}});
  }
  const r=ref(),mx=plcMmin(r,b=>b.x),my=plcMmin(r,b=>b.y),mh=plcMmin(r,b=>b.h);
  return l.map(b=>{const c=K(b);return{...b,x:b.x-c*mx,y:b.y-c*my,h:b.h-mh}});
}
function paste(){
  if(!clip.length||isM(clip[0])!==(view==="F"))return;
  active=null;mode=null;sel=new Set();pasting={rot:0,fl:false};toast("Stamp: click to place copies, R rotates, V flips, Esc or right click stops");all();
}
function pasteAt(){
  if(pasting&&pasting.pl)return placerPaste();
  const K=b=>isM(b)&&clip.some(q=>!isM(q))?FC:1,nb=ugRelink(clipT(pasting.rot,pasting.fl).map(b=>({...b,oid:b.id,id:uid++,mid:0,x:b.x+K(b)*hover.x,y:b.y+K(b)*hover.y,h:b.h+layer})));
  const nn=nb.filter(b=>!isM(b)),nbs=new Set(nn.map(b=>b.id));S.blocks.push(...nn);   // floors of the new blocks must exist for the noBuild check
  let bad;const mi=nb.filter(isM).map(mItem);try{bad=noBuildWhy(mi)}finally{S.blocks=S.blocks.filter(b=>!nbs.has(b.id))}
  if(bad.length){placeRefused(bad,"Layout clip",pasting.rot,pasting.fl,nb.length,mi.length,{x:hover.x,y:hover.y});return}
  const ug=ms=>new Map(ugPairs(ms).flatMap(({u,t})=>[[u.id,t.id],[t.id,u.id]])),old=S.blocks.filter(isM),was=ug(old),now=ug(old.concat(nb.filter(isM)));   // pasted undergrounds must not re-pair existing ones
  if([...was].some(([a,b])=>now.get(a)!==b)){toast("Underground would change an existing pair: move it so it does not sit inside or next to another underground on that line");return}
  placeOk("Layout clip",pasting.rot,pasting.fl,nb.length,mi.length);push();cutBelts(nb.filter(isBelt));S.blocks.push(...nb);sel=new Set();all();   // stamp: stays in paste mode (rot/flip kept) until Esc / right click
}
// ---- modes: del = click or box deletes (X toggles); copy = box then paste like Ctrl+C; cfgcopy = click one machine; cfgpaste = box applies cfgClip to same-class machines
function setMode(m){mode=m||null;if(mode){active=null;pasting=null}all()}
function boxMode(m){   // a box drag ended inside a mode; each action is one undo step
  if(m==="del"){if(sel.size)del();else all();return}
  if(m==="copy"){mode=null;if(!sel.size)toast("Nothing selected to copy");copy();all();return}
  if(m==="cfgpaste"){cfgApplyBox();all()}
}
const CFGK=["rec","recn","ct","off","fl","pr"];
const cfgOf=b=>{const o={cls:b.cls};CFGK.forEach(k=>{if(b[k]!=null)o[k]=JSON.parse(JSON.stringify(b[k]))});return o};
function cfgCopy(){
  const bs=S.blocks.filter(b=>sel.has(b.id));
  if(bs.length!==1||!isM(bs[0])){toast("Select one building to copy its config");return false}
  cfgClip=cfgOf(bs[0]);toast("Config copied");all();return true;
}
function cfgPasteMode(){if(!cfgClip){toast("Copy a building's config first");return}setMode("cfgpaste");toast("Drag a box over buildings of the same type")}
function cfgApplyBox(){
  const ts=S.blocks.filter(b=>sel.has(b.id)&&isM(b)&&b.cls===cfgClip.cls);
  toast(ts.length+" updated");
  if(!ts.length)return;
  push();ts.forEach(b=>CFGK.forEach(k=>{if(cfgClip[k]==null)delete b[k];else b[k]=JSON.parse(JSON.stringify(cfgClip[k]))}));sel=new Set(ts.map(b=>b.id));
}
// ---- right-click menu on an empty cell (built in JS so index.html stays untouched; CSS #ctx / .ctxi in style.css)
let ctxEl=null;
function hideCtx(){if(ctxEl)ctxEl.remove();ctxEl=null}
function ctxOpen(x,y){
  hideCtx();
  const items=[["Delete mode",()=>setMode("del")],["Copy mode",()=>setMode("copy")],["Copy config mode",()=>setMode("cfgcopy")],["Paste mode",paste,!clip.length||isM(clip[0])!==(view==="F")],["Paste config mode",cfgPasteMode,!cfgClip]];
  ctxEl=document.createElement("div");ctxEl.id="ctx";ctxEl.setAttribute("role","menu");
  items.forEach(([t,f,off])=>{const b=document.createElement("button");b.className="ctxi";b.setAttribute("role","menuitem");b.textContent=t;b.disabled=!!off;b.onclick=()=>{hideCtx();f()};ctxEl.appendChild(b)});
  document.body.appendChild(ctxEl);
  ctxEl.style.left=Math.max(0,Math.min(x,innerWidth-ctxEl.offsetWidth-4))+"px";ctxEl.style.top=Math.max(0,Math.min(y,innerHeight-ctxEl.offsetHeight-4))+"px";
}
addEventListener("pointerdown",e=>{if(ctxEl&&!ctxEl.contains(e.target))hideCtx()},true);
