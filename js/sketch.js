// Sketch layer: CAD-style planning marks drawn over the canvas (mouse + touch). Pure overlay: never touches S.blocks, the game export or the sim.
// Marks live in cell units of the current view, one set per view+level, in localStorage (msfb.sketch). ponytail: one global set, no per-station storage.
(function(){
if(typeof cv==="undefined"||!$("stage"))return;
const KEY="msfb.sketch",COL=["#22d3ee","#fbbf24","#f87171","#4ade80","#c4b5fd","#f1f5f9"],WID=[1,2,4];
const T=[["sel","Select / move (S)","M5 3l12 8-5 1-3 6z"],["line","Line (L)","M4 20L20 4"],["poly","Polyline (P): tap points, Enter / Done to finish","M3 18l5-9 5 6 8-10"],
 ["rect","Rectangle (R)","M4 6h16v12H4z"],["circ","Circle (C): centre, then radius","M12 4a8 8 0 100 16 8 8 0 000-16z"],["arrow","Arrow / leader (A)","M4 20L19 5M11 5h8v8"],
 ["dim","Dimension (D): length in cells","M4 8v8M20 8v8M4 12h16M7 10l-3 2 3 2M17 10l3 2-3 2"],["meas","Measure (M): distance, dx/dy, angle","M3 15l6 6 12-12-6-6zM9 9l2 2M12 6l2 2M6 12l2 2"],
 ["text","Text note (T)","M5 5h14M12 5v14M9 19h6"],["pen","Freehand (F)","M4 20c4-1 3-7 8-8s2-8 8-8"],["erase","Eraser (E)","M7 20h12M5 14l8-8 6 6-6 6H9z"]];
let D={},tool=null,cur=null,sel=new Set(),col=COL[0],wid=1,dash=false,hatch=false,snapOn=true,ortho=false,vis=true,open=false,drag=null,mp=null,snapPt=null,rev=1,uid=1,undoS=[],redoS=[];
try{D=JSON.parse(localStorage.getItem(KEY)||"{}")||{}}catch(e){D={}}
uid=1+Math.max(0,...Object.values(D).flat().map(s=>s.id|0));
const dk=()=>view+"|"+layer,L=()=>D[dk()]||(D[dk()]=[]);
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(D))}catch(e){}};
const push=()=>{undoS.push(JSON.stringify(D));if(undoS.length>100)undoS.shift();redoS=[]};
const mark=()=>{rev++;save();sync()};
function undo(){if(!undoS.length)return;redoS.push(JSON.stringify(D));D=JSON.parse(undoS.pop());sel=new Set();cur=null;mark()}
function redo(){if(!redoS.length)return;undoS.push(JSON.stringify(D));D=JSON.parse(redoS.pop());sel=new Set();mark()}
const ov=document.createElement("canvas");ov.id="skCv";ov.setAttribute("aria-hidden","true");cv.after(ov);const g=ov.getContext("2d");
const bar=document.createElement("div");bar.id="skBar";
const ic=p=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
bar.innerHTML=`<button id="skT" class="skb" aria-expanded="false" aria-label="Sketch tools" title="Sketch tools: CAD-style marks for planning">${ic("M4 20l1-5L16 4l4 4L9 19zM14 6l4 4")}</button><div id="skP" hidden><div id="skG">`+
 T.map(t=>`<button class="skb" data-t="${t[0]}" title="${t[1]}" aria-label="${t[1]}">${ic(t[2])}</button>`).join("")+
 `<button class="skb" id="skDone" title="Finish polyline (Enter)" aria-label="Finish polyline" hidden>&#10003;</button>`+
 `<button class="skb" id="skSn" title="Snap to grid and to shape points" aria-pressed="true">Snap</button><button class="skb" id="skOr" title="Ortho: lock to 45&deg; steps (hold Shift)" aria-pressed="false">Ortho</button>`+
 `<button class="skb" id="skDa" title="Dashed lines" aria-pressed="false">&#8943;</button><button class="skb" id="skHa" title="Hatch fill: no-build zone (rect, circle, polyline). Also applies to the selection" aria-pressed="false">&#9638;</button><button class="skb" id="skW" title="Line width" aria-label="Line width">1px</button></div>`+
 `<div id="skC">`+COL.map((c,i)=>`<button class="skc" data-c="${c}" style="background:${c}" aria-label="Colour ${i+1}" aria-pressed="${i===0}"></button>`).join("")+`<label class="skc skrgb" title="Custom RGB colour" aria-label="Custom RGB colour"><input type="color" id="skRgb" value="${COL[0]}"></label></div>`+
 `<div id="skG2"><button class="skb" id="skUn" title="Undo sketch (Ctrl+Z)" aria-label="Undo sketch">&#8630;</button><button class="skb" id="skRe" title="Redo sketch" aria-label="Redo sketch">&#8631;</button>`+
 `<button class="skb" id="skDel" title="Delete selected (Del)" aria-label="Delete selected">&#10005;</button><button class="skb" id="skVi" title="Show / hide sketch" aria-pressed="true">&#128065;</button>`+
 `<button class="skb" id="skClr" title="Clear this level's sketch" aria-label="Clear sketch">&#128465;</button>`+
 `<button class="skb" id="skEx" title="Export sketch as JSON (separate file, not part of the blueprint)" aria-label="Export sketch">&#11015;</button><button class="skb" id="skIm" title="Import a sketch JSON" aria-label="Import sketch">&#11014;</button></div></div><input type="file" id="skF" accept=".json,application/json" hidden>`;
$("stage").append(bar);
const b$=id=>$(id);
// own modal instead of the browser's prompt()/confirm(): ask(msg,{input,ok}) -> Promise<true|false> (or the text with input, null on cancel)
const dlg=document.createElement("dialog");dlg.id="skM";dlg.innerHTML=`<form method="dialog"><h3 id="skMh"></h3><input id="skMi" type="text" autocomplete="off" hidden><div class="skmb"><button value="no" class="skx">Cancel</button><button value="ok" id="skMo" class="pri">OK</button></div></form>`;document.body.append(dlg);
function ask(msg,o={}){return new Promise(res=>{b$("skMh").textContent=msg;const i=b$("skMi");i.hidden=!o.input;i.value="";b$("skMo").textContent=o.ok||"OK";
  dlg.onclose=()=>res(dlg.returnValue==="ok"?(o.input?i.value:true):(o.input?null:false));dlg.returnValue="no";dlg.showModal();(o.input?i:b$("skMo")).focus()})}
function sync(){
  bar.classList.toggle("on",open);b$("skT").setAttribute("aria-expanded",open);b$("skP").hidden=!open;
  bar.querySelectorAll("[data-t]").forEach(e=>e.setAttribute("aria-pressed",e.dataset.t===tool));
  bar.querySelectorAll("[data-c]").forEach(e=>e.setAttribute("aria-pressed",e.dataset.c===col));
  const rg=b$("skRgb");if(rg){rg.value=col;rg.parentNode.style.background=COL.includes(col)?"":col;rg.parentNode.setAttribute("aria-pressed",!COL.includes(col))}
  b$("skSn").setAttribute("aria-pressed",snapOn);b$("skOr").setAttribute("aria-pressed",ortho);b$("skDa").setAttribute("aria-pressed",dash);b$("skHa").setAttribute("aria-pressed",hatch);b$("skVi").setAttribute("aria-pressed",vis);
  b$("skW").textContent=wid+"px";b$("skDone").hidden=!(tool==="poly"&&cur);
  b$("skUn").disabled=!undoS.length;b$("skRe").disabled=!redoS.length;b$("skDel").disabled=!sel.size;
  ov.classList.toggle("act",!!tool&&open);ov.style.cursor=tool==="sel"?"default":tool==="erase"?"not-allowed":"crosshair";
}
const setTool=t=>{if(cur&&tool==="poly")finish();cur=null;drag=null;tool=t;if(tool!=="sel")sel=new Set();rev++;sync()};
bar.onclick=e=>{const x=e.target.closest("button");if(!x)return;
  if(x.id==="skT"){open=!open;if(!open){cur=null;tool=null}else if(!tool)tool="sel";rev++;sync();return}
  if(x.dataset.t)return setTool(x.dataset.t);
  if(x.dataset.c){col=x.dataset.c;if(sel.size){push();L().forEach(s=>{if(sel.has(s.id))s.c=col});mark()}return sync()}
  ({skSn:()=>snapOn=!snapOn,skOr:()=>ortho=!ortho,skDa:()=>dash=!dash,skHa:()=>{hatch=!hatch;if(sel.size){push();L().forEach(s=>{if(sel.has(s.id))s.h=hatch});mark()}},skW:()=>wid=WID[(WID.indexOf(wid)+1)%WID.length],skVi:()=>vis=!vis,skDone:finish,skEx:exportSk,skIm:()=>b$("skF").click(),skUn:undo,skRe:redo,
   skDel:delSel,skClr:()=>{if(L().length)ask("Clear all sketch marks on this level?",{ok:"Clear"}).then(y=>{if(y){push();D[dk()]=[];sel=new Set();mark()}})}})[x.id]?.();rev++;sync()};
// Own file ({MSFBSketch:1,...}), never merged into build(): the blueprint JSON / BPU parser input stays exactly as before.
const KINDS=new Set(["line","poly","rect","circ","arrow","dim","text","pen"]),num=v=>typeof v==="number"&&isFinite(v);
function clean(o){const out={};if(!o||typeof o!=="object"||Array.isArray(o))return null;
  for(const k of Object.keys(o)){if(!/^[LF]\|\d+$/.test(k)||!Array.isArray(o[k]))continue;
    out[k]=o[k].filter(s=>s&&KINDS.has(s.t)&&Array.isArray(s.p)&&s.p.length>0&&s.p.every(q=>Array.isArray(q)&&num(q[0])&&num(q[1]))).map(s=>({id:uid++,t:s.t,p:s.p.map(q=>[q[0],q[1]]),c:/^#[0-9a-f]{6}$/i.test(s.c)?s.c:COL[0],w:WID.includes(s.w)?s.w:1,d:!!s.d,h:!!s.h,...(s.t==="text"?{s:String(s.s||"").slice(0,200)}:{})}))}
  return out}
function exportSk(){const nm=String(S.name||"sketch").replace(/[<>:"\/\\|?*]+/g,"_"),a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify({MSFBSketch:1,Name:S.name,Marks:D},null,1)],{type:"application/json"}));a.download=nm+".sketch.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast("Sketch exported")}
async function importSk(f){if(!f)return;let j;try{j=JSON.parse(await f.text())}catch(e){return toast("Not a JSON file")}
  const m=j&&j.MSFBSketch===1?clean(j.Marks):null;if(!m)return toast("Not a sketch file (blueprint JSON goes in Import JSON)");
  const n=Object.values(m).reduce((a,l)=>a+l.length,0);if(Object.values(D).some(l=>l.length)&&!await ask("Replace the current sketch with "+n+" imported marks?",{ok:"Replace"}))return;
  push();D=m;sel=new Set();mark();toast("Sketch imported: "+n+" marks")}
// custom RGB: live while dragging in the picker, one undo step per pick
let rgbOpen=false;
b$("skRgb").oninput=e=>{col=e.target.value;if(sel.size){if(!rgbOpen){push();rgbOpen=true}L().forEach(s=>{if(sel.has(s.id))s.c=col});mark()}sync()};
b$("skRgb").onchange=()=>{rgbOpen=false};
b$("skF").onchange=e=>{importSk(e.target.files[0]);e.target.value=""};
function delSel(){if(!sel.size)return;push();D[dk()]=L().filter(s=>!sel.has(s.id));sel=new Set();mark()}
// ---- geometry (world = cell units of the current view)
const w2s=p=>[V.ox+p[0]*sc(),V.oy+p[1]*sc()],s2w=(x,y)=>[(x-V.ox)/sc(),(y-V.oy)/sc()],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function segD(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l)):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)}
function segs(s){const p=s.p;if(s.t==="rect")return[[p[0],[p[1][0],p[0][1]]],[[p[1][0],p[0][1]],p[1]],[p[1],[p[0][0],p[1][1]]],[[p[0][0],p[1][1]],p[0]]];
  if(s.t==="poly"||s.t==="pen")return p.slice(1).map((q,i)=>[p[i],q]);if(s.t==="text")return[[p[0],p[0]]];return[[p[0],p[1]]]}
function hitD(s,q){if(s.t==="circ"){return Math.abs(dist(q,s.p[0])-dist(s.p[0],s.p[1]))*sc()}return Math.min(...segs(s).map(([a,b])=>segD(q,a,b)*sc()))}
const hit=q=>{let b=-1,bd=10;L().forEach((s,i)=>{const d=hitD(s,q);if(d<=bd){bd=d;b=i}});return b};
function snaps(){const o=[];L().forEach(s=>{const p=s.p;if(s.t==="circ")o.push([p[0],"c"]);else if(s.t==="rect"){const[a,b]=p;[a,[b[0],a[1]],b,[a[0],b[1]]].forEach(q=>o.push([q,"e"]));o.push([[(a[0]+b[0])/2,(a[1]+b[1])/2],"c"])}
  else if(s.t!=="text"){p.forEach(q=>o.push([q,"e"]));if(s.t!=="pen")segs(s).forEach(([a,b])=>o.push([[(a[0]+b[0])/2,(a[1]+b[1])/2],"m"]))}});return o}
function snap(px,py,from){let w=s2w(px,py);snapPt=null;
  if(snapOn){let bd=12;for(const[q,k]of snaps()){const d=dist(w2s(q),[px,py]);if(d<bd){bd=d;snapPt={p:q,k}}}if(snapPt)return snapPt.p.slice()}
  if(from&&(ortho||shift)){const dx=w[0]-from[0],dy=w[1]-from[1],r=Math.hypot(dx,dy),a=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*Math.PI/4;w=[from[0]+r*Math.cos(a),from[1]+r*Math.sin(a)]}
  if(snapOn)w=w.map(v=>Math.round(v*2)/2);return w}
let shift=false;addEventListener("keydown",e=>{if(e.key==="Shift")shift=true},true);addEventListener("keyup",e=>{if(e.key==="Shift")shift=false},true);
// ---- drawing
const fmt=v=>(Math.round(v*10)/10).toString();
function stroke(s,sel_){g.strokeStyle=sel_?"#fff":s.c;g.fillStyle=s.c;g.lineWidth=(s.w||1)+(sel_?1.5:0);g.setLineDash(s.d?[8,5]:[]);g.lineCap="round";g.lineJoin="round";const p=s.p.map(w2s);g.beginPath();
  if(s.t==="rect"){g.rect(p[0][0],p[0][1],p[1][0]-p[0][0],p[1][1]-p[0][1])}
  else if(s.t==="circ"){g.arc(p[0][0],p[0][1],Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]),0,7)}
  else if(s.t==="text"){g.setLineDash([]);g.font="600 "+Math.max(11,14)+"px system-ui,sans-serif";g.textBaseline="middle";g.lineWidth=3;g.strokeStyle="rgba(10,14,20,.85)";g.strokeText(s.s,p[0][0],p[0][1]);g.fillText(s.s,p[0][0],p[0][1]);return}
  else{p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]))}
  if(s.h&&(s.t==="rect"||s.t==="circ"||s.t==="poly")){if(s.t==="poly")g.closePath();g.save();g.clip();const xs=p.map(q=>q[0]),ys=p.map(q=>q[1]),r=s.t==="circ"?Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]):0,x0=Math.min(...xs)-r,x1=Math.max(...xs)+r,y0=Math.min(...ys)-r,y1=Math.max(...ys)+r;
    g.globalAlpha=.14;g.fillRect(x0,y0,x1-x0,y1-y0);g.globalAlpha=1;g.setLineDash([]);g.lineWidth=1;g.beginPath();for(let x=x0-(y1-y0);x<x1;x+=9){g.moveTo(x,y1);g.lineTo(x+(y1-y0),y0)}g.stroke();g.restore();g.lineWidth=(s.w||1)+(sel_?1.5:0);g.setLineDash(s.d?[8,5]:[]);g.beginPath();
    if(s.t==="rect")g.rect(p[0][0],p[0][1],p[1][0]-p[0][0],p[1][1]-p[0][1]);else if(s.t==="circ")g.arc(p[0][0],p[0][1],r,0,7);else{p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath()}}
  g.stroke();g.setLineDash([]);
  if(s.t==="arrow"||s.t==="dim"){const a=p[0],b=p[1],ang=Math.atan2(b[1]-a[1],b[0]-a[0]),h=10;
    const hd=(q,t)=>{g.beginPath();g.moveTo(q[0],q[1]);g.lineTo(q[0]-h*Math.cos(t-.4),q[1]-h*Math.sin(t-.4));g.moveTo(q[0],q[1]);g.lineTo(q[0]-h*Math.cos(t+.4),q[1]-h*Math.sin(t+.4));g.stroke()};
    hd(b,ang);if(s.t==="dim"){hd(a,ang+Math.PI);const nx=-Math.sin(ang)*7,ny=Math.cos(ang)*7;g.beginPath();g.moveTo(a[0]-nx,a[1]-ny);g.lineTo(a[0]+nx,a[1]+ny);g.moveTo(b[0]-nx,b[1]-ny);g.lineTo(b[0]+nx,b[1]+ny);g.stroke();label(fmt(dist(s.p[0],s.p[1]))+" cells",(a[0]+b[0])/2,(a[1]+b[1])/2,ang)}}}
function label(t,x,y,ang,col_){g.save();g.translate(x,y);if(ang!==undefined){let a=ang;if(Math.abs(a)>Math.PI/2)a+=Math.PI;g.rotate(a)}g.font="600 12px system-ui,sans-serif";g.textAlign="center";g.textBaseline="bottom";g.lineWidth=3;g.strokeStyle="rgba(10,14,20,.9)";g.fillStyle=col_||"#fff";g.strokeText(t,0,-4);g.fillText(t,0,-4);g.restore()}
function meas(a,b){const dx=b[0]-a[0],dy=b[1]-a[1];return fmt(Math.hypot(dx,dy))+" cells  dx "+fmt(dx)+"  dy "+fmt(dy)+"  "+fmt((Math.atan2(-dy,dx)*180/Math.PI+360)%360)+"°"}
function paint(){const r=cv.getBoundingClientRect(),d=window.devicePixelRatio||1;if(ov.width!==Math.round(r.width*d)||ov.height!==Math.round(r.height*d)){ov.width=Math.round(r.width*d);ov.height=Math.round(r.height*d)}
  g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,r.width,r.height);if(!vis&&!(open&&tool))return;
  if(vis)L().forEach(s=>stroke(s,sel.has(s.id)));
  if(cur){const s=cur.s;if(tool==="meas"){g.strokeStyle="#fff";g.lineWidth=1;g.setLineDash([6,4]);const p=s.p.map(w2s);g.beginPath();g.moveTo(...p[0]);g.lineTo(...p[1]);g.stroke();g.setLineDash([]);label(meas(s.p[0],s.p[1]),(p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2)}
    else{g.globalAlpha=.8;stroke(s);g.globalAlpha=1;if(s.t==="rect"||s.t==="circ"||s.t==="line"||s.t==="poly")label(s.t==="rect"?fmt(Math.abs(s.p[1][0]-s.p[0][0]))+" x "+fmt(Math.abs(s.p[1][1]-s.p[0][1])):s.t==="circ"?"r "+fmt(dist(s.p[0],s.p[1])):fmt(dist(s.p[s.p.length-2]||s.p[0],s.p[s.p.length-1])),...w2s(s.p[s.p.length-1]).map((v,i)=>v+(i?-8:0)))}}
  if(drag&&drag.box){const[a,b]=drag.box;g.fillStyle="rgba(34,211,238,.12)";g.strokeStyle="#22d3ee";g.lineWidth=1;g.setLineDash([5,3]);g.fillRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);g.strokeRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);g.setLineDash([])}
  if(snapPt&&open&&tool&&tool!=="sel"&&tool!=="erase"){const q=w2s(snapPt.p);g.strokeStyle="#fde047";g.lineWidth=2;g.setLineDash([]);g.beginPath();if(snapPt.k==="e")g.rect(q[0]-5,q[1]-5,10,10);else if(snapPt.k==="c")g.arc(q[0],q[1],6,0,7);else{g.moveTo(q[0],q[1]-6);g.lineTo(q[0]+6,q[1]+5);g.lineTo(q[0]-6,q[1]+5);g.closePath()}g.stroke()}}
let pk="";(function loop(){const k=[view,layer,V.ox,V.oy,V.z,rev,cv.clientWidth,cv.clientHeight].join("|");if(k!==pk){pk=k;try{paint()}catch(e){console.error(e)}}requestAnimationFrame(loop)})();
// ---- input: one pointer draws / moves, two pointers pinch + pan, wheel zooms, middle or right button pans
const tp=new Map();let pin=null,panning=null,rc=null;
const P=e=>{const r=ov.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
const pinSet=()=>{if(tp.size<2){pin=null;return}const[a,b]=[...tp.values()];pin={d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,x:(a[0]+b[0])/2,y:(a[1]+b[1])/2}};
function pinMove(){const[a,b]=[...tp.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1])||1,x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,z0=V.z,z=Math.min(60,Math.max(.01,z0*d/pin.d));V.ox=x-(pin.x-V.ox)*(z/z0)+0;V.oy=y-(pin.y-V.oy)*(z/z0);V.z=z;pin={d,x,y};draw(true)}
function mk(t,p){return{id:uid++,t,p,c:col,w:wid,d:dash,h:hatch}}
const TWO=["line","rect","circ","arrow","dim","meas"];
function commit(s){if(!s||s.t==="meas")return;if(s.t!=="pen"&&s.t!=="poly"&&dist(s.p[0],s.p[s.p.length-1])<.01)return;push();L().push(s);mark()}
function finish(){if(cur&&tool==="poly"){const s=cur.s;s.p=s.p.slice(0,-1);if(s.p.length>1)commit(s);cur=null;rev++;sync()}}
ov.addEventListener("pointerdown",e=>{try{ov.setPointerCapture(e.pointerId)}catch(x){}const q=P(e);tp.set(e.pointerId,q);
  if(tp.size>1){cur=cur&&cur.wait&&TWO.includes(tool)?cur:null;drag=null;pinSet();return}
  if(e.button===1||e.button===2){panning=q;rc=e.button===2?q:null;return}
  mp=q;const w=snap(q[0],q[1],cur&&cur.s.p[cur.s.p.length-2]);
  if(tool==="sel"){const i=hit(s2w(q[0],q[1])),id=i>=0?L()[i].id:0,add=e.shiftKey||e.ctrlKey||e.metaKey||e.pointerType==="touch"&&sel.size;
    if(id){if(add)sel.has(id)?sel.delete(id):sel.add(id);else if(!sel.has(id))sel=new Set([id]);if(sel.has(id)){push();drag={last:s2w(q[0],q[1]),moved:false}}}
    else{if(!add)sel=new Set();drag={box:[q,q],add}}rev++;sync()}
  else if(tool==="erase"){const i=hit(s2w(q[0],q[1]));if(i>=0){push();L().splice(i,1);mark()}drag={er:true}}
  else if(tool==="text"){drag={txt:true}}
  else if(tool==="pen"){cur={s:mk("pen",[w])}}
  else if(tool==="poly"){if(!cur)cur={s:mk("poly",[w,w.slice()])};else{cur.s.p[cur.s.p.length-1]=w;cur.s.p.push(w.slice())}rev++;sync()}
  else if(TWO.includes(tool)){if(cur&&cur.wait){cur.s.p[1]=w;cur.done=true}else cur={s:mk(tool,[w,w.slice()])};rev++}
});
ov.addEventListener("pointermove",e=>{const q=P(e);if(tp.has(e.pointerId))tp.set(e.pointerId,q);
  if(tp.size>1&&pin){pinMove();return}
  if(panning){V.ox+=q[0]-panning[0];V.oy+=q[1]-panning[1];panning=q;draw(true);return}
  const base=cur&&(tool==="poly"?cur.s.p[cur.s.p.length-2]:cur.s.p[0]);
  if(tool&&tool!=="sel"&&tool!=="erase"&&tool!=="text"){const w=snap(q[0],q[1],base);
    if(cur&&tool==="pen"&&tp.size){const l=cur.s.p[cur.s.p.length-1];if(dist(w2s(l),q)>3)cur.s.p.push(s2w(q[0],q[1]))}
    else if(cur&&tool==="poly")cur.s.p[cur.s.p.length-1]=w;
    else if(cur&&TWO.includes(tool)&&(cur.wait||tp.size))cur.s.p[1]=w}
  if(drag&&drag.last&&tp.size){const w=s2w(q[0],q[1]),dx=snapOn?Math.round((w[0]-drag.last[0])*2)/2:w[0]-drag.last[0],dy=snapOn?Math.round((w[1]-drag.last[1])*2)/2:w[1]-drag.last[1];
    if(dx||dy){L().forEach(s=>{if(sel.has(s.id))s.p.forEach(p=>{p[0]+=dx;p[1]+=dy})});drag.last=[drag.last[0]+dx,drag.last[1]+dy];drag.moved=true}}
  if(drag&&drag.box&&tp.size)drag.box[1]=q;
  if(drag&&drag.er&&tp.size){const i=hit(s2w(q[0],q[1]));if(i>=0){L().splice(i,1);mark()}}
  rev++});
function up(e){const had=tp.delete(e.pointerId);if(!had)return;pinSet();if(panning){const q=P(e);if(rc&&Math.hypot(q[0]-rc[0],q[1]-rc[1])<5){if(tool==="poly"&&cur)finish();else{cur=null;drag=null}rev++;sync()}panning=rc=null;return}if(tp.size)return;const q=P(e);
  if(drag&&drag.moved){mark()}else if(drag&&drag.last){undoS.pop()}
  if(drag&&drag.box){const[a,b]=drag.box.map(p=>s2w(p[0],p[1])),x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),y0=Math.min(a[1],b[1]),y1=Math.max(a[1],b[1]);
    if(Math.hypot(b[0]-a[0],b[1]-a[1])*sc()>4)L().forEach(s=>{const r=s.t==="circ"?dist(s.p[0],s.p[1]):0,xs=s.p.map(p=>p[0]),ys=s.p.map(p=>p[1]);if(Math.min(...xs)-r<=x1&&Math.max(...xs)+r>=x0&&Math.min(...ys)-r<=y1&&Math.max(...ys)+r>=y0)sel.add(s.id)})}
  if(drag&&drag.txt){const at=snap(q[0],q[1]);ask("Text note",{input:true,ok:"Add"}).then(t=>{if(t&&t.trim()){push();const s=mk("text",[at]);s.s=t.trim();L().push(s);mark()}})}
  if(cur&&TWO.includes(tool)){if(cur.done||(mp&&Math.hypot(q[0]-mp[0],q[1]-mp[1])>8&&!cur.wait)){cur.s.p[1]=snap(q[0],q[1],cur.s.p[0]);if(tool==="meas"){cur.keep=true;cur.done=false;cur.wait=false}else{commit(cur.s);cur=null}}else if(!cur.wait)cur.wait=true;else if(tool==="meas"&&cur.done){cur.done=false}}
  else if(cur&&tool==="pen"){if(cur.s.p.length>1)commit(cur.s);cur=null}
  drag=null;rev++;sync()}
ov.addEventListener("pointerup",up);ov.addEventListener("pointercancel",e=>{tp.delete(e.pointerId);pinSet();cur=cur&&tool==="meas"?cur:null;drag=null;panning=null;rev++});
ov.addEventListener("dblclick",e=>{if(tool==="poly"&&cur){cur.s.p.pop();finish()}});
ov.addEventListener("contextmenu",e=>e.preventDefault());
ov.addEventListener("wheel",e=>{e.preventDefault();const p=P(e),z0=V.z,z=Math.min(60,Math.max(.01,z0*(e.deltaY<0?1.12:1/1.12)));V.ox=p[0]-(p[0]-V.ox)*(z/z0);V.oy=p[1]-(p[1]-V.oy)*(z/z0);V.z=z;draw(true)},{passive:false});
ov.addEventListener("pointerleave",()=>{snapPt=null;rev++});
// keys only while the tool panel is open, so the game's single-letter shortcuts stay untouched otherwise
addEventListener("keydown",e=>{if(!open||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||e.ctrlKey&&!/^[zya]$/i.test(e.key)||e.altKey||e.metaKey)return;const k=e.key.toLowerCase(),m={s:"sel",l:"line",p:"poly",r:"rect",c:"circ",a:"arrow",d:"dim",m:"meas",t:"text",f:"pen",e:"erase"};
  const stop=()=>{e.preventDefault();e.stopImmediatePropagation()};
  if(e.ctrlKey){if(!tool)return;stop();if(k==="a"){sel=new Set(L().map(s=>s.id));rev++;sync();return}k==="z"&&!e.shiftKey?undo():redo();return}
  if(k==="escape"){if(cur){cur=null;rev++;sync();stop()}else if(tool){setTool(null);stop()}return}
  if(k==="enter"&&tool==="poly"&&cur){stop();finish();return}
  if((k==="delete"||k==="backspace")&&sel.size){stop();delSel();return}
  if(m[k]&&!e.shiftKey){stop();if(tool!==m[k])setTool(m[k])}},true);
sync();
})();
