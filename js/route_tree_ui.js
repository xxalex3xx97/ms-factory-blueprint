// Route tree window (markup in index.html/m.html: #rtW). Logic: js/route_tree.js. Styling: css/route_tree.css (rt-* classes)
let RTS={id:null,L:0,dir:"both",cap:300,tree:null},RTHL=null;
const RTC={cw:190,rh:90,mw:150,mh:80,pad:20};
const rtDim=n=>n.kind==="m"?[RTC.mw,RTC.mh]:n.kind==="s"?[28,28]:[12,12];
const rtPos=n=>{const[w,h]=rtDim(n);return{x:RTC.pad+n.col*RTC.cw,y:RTC.pad+n.row*RTC.rh+(RTC.mh-h)/2,w,h}};
const rtItem=i=>i?((ITEMS[i]&&ITEMS[i].n)||String(i).replace(/^ITEM_/,"")):"";
function rtRender(){
  const c=$("rtC"),inf=$("rtInfo");
  document.querySelectorAll("#rtDir button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.d===RTS.dir));
  if(RTS.id==null){RTS.tree=null;c.innerHTML="";inf.textContent="Ctrl+click a belt on the canvas, or press Tree on the route message.";return}
  const t=RTS.tree=buildTree(RTS.id,RTS.dir,RTS.cap,RTS.L);
  if(!t.nodes.length){c.innerHTML="";inf.textContent="That belt is gone.";return}
  inf.textContent=t.nodes.filter(n=>n.kind==="m").length+" machines, "+t.edges.length+" links";
  const P=new Map(t.nodes.map(n=>[n.id,rtPos(n)]));let mx=0,my=0;P.forEach(p=>{mx=Math.max(mx,p.x+p.w);my=Math.max(my,p.y+p.h)});
  const svg=t.edges.map((e,i)=>{const a=P.get(e.a),b=P.get(e.b),x1=a.x+a.w,y1=a.y+a.h/2,x2=b.x,y2=b.y+b.h/2,m=(x1+x2)/2,col=DTY_COL[e.cls];
    const d=`M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}`,lbl=e.item?rtItem(e.item)+" "+e.rate+"/min":"no flow";
    return`<g class="rt-eg" data-i="${i}"><path class="rt-e" d="${d}" stroke="${col}"/><path class="rt-eh" d="${d}"/><text class="rt-el" x="${Math.max(m,x1+52)}" y="${(y1+y2)/2-4}" text-anchor="middle" fill="${col}">${esc(lbl)}</text></g>`}).join("");
  const nd=t.nodes.map(n=>{const p=P.get(n.id),st=`left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px`,k=` data-k="${n.id}" style="${st}"`;
    if(n.kind==="j")return`<div class="rt-n rt-j${n.start?" rt-start":""}"${k} title="belt"></div>`;
    if(n.kind==="s")return`<div class="rt-n rt-s"${k} title="${esc(n.name||"")}"></div>`;
    const ic=n.item&&iurl(n.item)?`<img class="rt-ic" alt="" src="${iurl(n.item)}">`:"";
    const io=n.sto?"in "+n.sto.in+" / out "+n.sto.out+" /min":n.ins?"in "+(n.ins.map(x=>x.need).join(" + ")||"-")+" / out "+(n.out==null?"?":n.out)+" /min":"";
    const run=n.f==null?"":`<div class="rt-nf">${runHtml({full:n.full,f:n.f,act:n.out})}</div>`;
    return`<div class="rt-n rt-m ${n.cls||""}"${k}><div class="rt-nh">${ic}<span class="rt-nn">${esc(n.name||"")}</span></div>${n.item?`<div class="rt-nr">${esc(rtItem(n.item))}</div>`:""}<div class="rt-nio">${io}</div>${run}</div>`}).join("");
  const more=t.more?`<button type="button" class="rt-more" id="rtMore">+${t.more} more</button>`:"";
  c.innerHTML=`<div class="rt-cv" style="width:${mx+RTC.pad}px;height:${my+RTC.pad}px"><svg class="rt-svg" width="${mx+RTC.pad}" height="${my+RTC.pad}">${svg}</svg>${nd}</div>${more}`}
function rtOpen(id){RTS.id=id;RTS.L=layer;RTS.cap=300;if($("rtW").hidden)winSet("rtB",true);rtRender()}
function rtOnRoute(){if(!$("rtW").hidden&&ROUTE){RTS.id=ROUTE.id;RTS.L=layer;RTS.cap=300;rtRender()}}
function rtToastBtn(){const t=$("toast");t.insertAdjacentHTML("beforeend",' <button type="button" class="rt-tb">Tree</button>');t.querySelector(".rt-tb").onclick=()=>{if(ROUTE)rtOpen(ROUTE.id)};clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("show"),6000)}
function rtAfterRoute(){rtToastBtn();rtOnRoute()}
function rtCentre(b){if(b.h!==layer)return;const r=cv.getBoundingClientRect();W=r.width;H=r.height;const d=dim(b);V.ox=W/2-(b.x+d.w/2)*sc();V.oy=(H+90)/2-(b.y+d.h/2)*sc();sel=new Set([b.id]);all()}
function drawRtHl(s){if(!RTHL||!RTHL.size)return;cx.save();cx.fillStyle="hsla(190,100%,60%,.55)";cx.strokeStyle="hsl(190,100%,65%)";cx.lineWidth=2;
  S.blocks.forEach(b=>{if(b.h!==layer||!RTHL.has(b.id))return;const x=V.ox+b.x*s,y=V.oy+b.y*s;if(x>W||y>H||x+s<0||y+s<0)return;cx.fillRect(x,y,s,s);cx.strokeRect(x+1,y+1,s-2,s-2)});cx.restore()}
$("rtC").addEventListener("click",e=>{
  if(e.target.closest("#rtMore")){RTS.cap+=300;rtRender();return}
  const n=e.target.closest(".rt-n");if(!n||!RTS.tree)return;const nd=RTS.tree.nodes.find(q=>q.id===n.dataset.k),b=nd&&S.blocks.find(q=>q.id===nd.bid);if(b)rtCentre(b)});
$("rtC").addEventListener("mouseover",e=>{const g=e.target.closest(".rt-eg");if(!g||!RTS.tree)return;RTHL=new Set(RTS.tree.edges[+g.dataset.i].belts);draw()});
$("rtC").addEventListener("mouseout",e=>{if(e.target.closest(".rt-eg")&&RTHL){RTHL=null;draw()}});
$("rtDir").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;RTS.dir=b.dataset.d;RTS.cap=300;rtRender()});
$("rtB").addEventListener("click",()=>{if(!$("rtW").hidden){if(RTS.id==null&&ROUTE){RTS.id=ROUTE.id;RTS.L=ROUTE.L}rtRender()}});
$("rtW").addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();WT.rtB(true)}});
