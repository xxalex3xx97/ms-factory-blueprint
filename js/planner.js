// Planner (Stage 2): plan() is pure (no DOM). byOut rebuilt per call so injected recipes count (tests).
const plnR2=v=>Math.round(v*100)/100,plnNm=id=>(ITEMS[id]||{}).n||String(id).replace(/^ITEM_/,"");
// fp (2nd arg) drops recipes of crafters with no footprint (Deep Space Observatory): their outputs become raw inputs unless opts.obs (planner tab keeps them).
// proto off drops the Protomatter chain: RelicSynthesizer recipes and any recipe that consumes Protomatter (Enrichment ores).
const PLN_PROTO_CR="CRAFT_RelicSynthesizer",PLN_PROTO_IT="ITEM_Protomatter";
const plnBy=(proto,fp)=>{const m=new Map();Object.keys(RECS).forEach(c=>{if(fp&&!plnCb(c))return;RECS[c].forEach(r=>{if(!proto&&(c===PLN_PROTO_CR||r.i.some(([x])=>x===PLN_PROTO_IT)))return;const k=r.o[0],l=m.get(k)||[],key=rk(r);if(!l.some(x=>rk(x.r)===key)){l.push({c,r});m.set(k,l)}})});return m};
const plnCb=c=>CATALOG.buildables.find(b=>b.w!=null&&(b.crafters||[]).includes(c));   // footprint unknown (Deep Space Observatory machine) = cannot be planned
const plnCname=c=>{const b=plnCb(c);return b?lab(def(b.id)):c};
const plnCico=c=>{const b=plnCb(c),d=b&&def(b.id),u=d&&iurl(d.icon);return u?`<img class="ic plnCic" alt="" title="${esc(lab(d))}" src="${u}">`:""};
// opts.obs (default false): true keeps Observatory-type recipes plannable (planner tab); false makes their outputs raw (No Limits).
// mk: 0..2 index into MKS (belt). ovr={sp,bal}: splitter/balancer Mk index or null (follow belt). pick={item:recipeKey}.
// opts.proto (default false): false ignores the Protomatter chain (see plnBy). opts.enr (default false): false picks plain-ore recipes by default, true picks the recipe that consumes enriched ores when there is one; an explicit pick always wins.
const PLN_ENR=/^ITEM_Enriched\w*Ore$/;
// a recipe loop is retried once with recipes that do not feed back into the stack; the loop plan is kept only when every choice loops
function plan(item,rate,mk,ovr,pick,opts){const P=planOnce(item,rate,mk,ovr,pick,opts,false);if(!P.cycle)return P;const Q=planOnce(item,rate,mk,ovr,pick,opts,true);return Q.cycle?P:Q}
function planOnce(item,rate,mk,ovr,pick,opts,avoid){
  ovr=ovr||{};pick=pick||{};opts=opts||{};
  const by=plnBy(!!opts.proto,!opts.obs),nodes={},edges=[],st={cycle:false},cap=i=>MKS[i][1],ext=new Set(opts.ext||[]);   // opts.ext: items the player already makes elsewhere: no recipe, they stay plain inputs (the final item is never external)
  const find=it=>{const l=by.get(it)||[];return l.find(x=>rk(x.r)===pick[it])||l.find(x=>rkb(x.r)===pick[it])||l.find(x=>x.r.i.some(([y])=>PLN_ENR.test(y))===!!opts.enr)||l[0]||null};
  const ex=(it,rt,stack)=>{
    if(stack.has(it)){st.cycle=true;if(!st.loop){const a=[...stack];st.loop=a.slice(a.indexOf(it)).concat([it])}return}
    const n=nodes[it]||(nodes[it]={item:it,rate:0,rec:null,crafter:null,alts:(by.get(it)||[]).length,pmach:null,machines:0,util:null,in:[]});
    n.rate+=rt;
    if(stack.size&&ext.has(it))return;
    const pref=[find(it),...(by.get(it)||[])].filter(Boolean),c=(avoid&&stack.size?pref.find(x=>!x.r.i.some(([y])=>stack.has(y))):null)||find(it);if(!c)return;
    n.rec=c.r;n.crafter=c.c;stack.add(it);
    // growth recipe (the item is one of its own inputs and the output is bigger): net output per cycle = out - in; the growth input is fed back from the output (no edge); other inputs scale with the cycles
    const gr=c.r.i.find(([x])=>x===it),net=gr?c.r.o[1]-gr[1]:0,G=net>0&&!opts.seedDock,SD=!!opts.seedDock&&!!gr;   // opts.seedDock (build engine): the growth input comes from a dock, not from the output: full output per cycle, no feedback, the seed is no node
    c.r.i.forEach(([x,q])=>{if((G||SD)&&x===it)return;const f=G?q*rt/net:q*rt/c.r.o[1];edges.push({from:x,to:it,flow:f});ex(x,f,stack)});
    stack.delete(it);
    n.pmach=(G?net:c.r.o[1])*1800/c.r.t;   // items/min per machine (raw, rounded only in display)
    n.machines=n.rate>0?Math.ceil(n.rate/n.pmach-1e-9):0;
    n.util=n.machines?n.rate/(n.machines*n.pmach):0;
  };
  ex(item,rate,new Set());
  edges.push({from:item,to:null,flow:rate});
  const agg=new Map();
  edges.forEach(e=>{const k=e.from+"|"+e.to,a=agg.get(k)||{from:e.from,to:e.to,flow:0};a.flow+=e.flow;agg.set(k,a)});
  const E=[...agg.values()].map(e=>{
    const m=e.to==null?1:nodes[e.to].machines,belts=Math.ceil(e.flow/cap(mk)-1e-9),lane=e.flow/belts;
    let fits=null;for(let i=0;i<MKS.length;i++)if(e.flow<=cap(i)+1e-9){fits=i;break}
    let split="",warn="",note="";
    if(belts===1&&m>1){split="1->3 splitter x"+Math.ceil((m-1)/2);const si=ovr.sp==null?mk:ovr.sp;if(cap(si)<lane-1e-9)warn="splitter "+MKS[si][0]+" below "+plnR2(lane)+"/min; set it to "+MKS[mk][0]+" or higher, or follow belt"}
    else if(belts>=2){split=belts+"->"+Math.max(belts,m)+" balancer";const bi=ovr.bal==null?mk:ovr.bal;if(cap(bi)<lane-1e-9)warn="balancer "+MKS[bi][0]+" below "+plnR2(lane)+"/min; set it to "+MKS[mk][0]+" or higher, or follow belt"}
    if(belts>1)note="needs "+belts+" belts"+(fits!=null?"; "+MKS[fits][0]+" carries it on 1 belt":" (+ balancer); no single belt carries "+plnR2(e.flow)+"/min");
    return {from:e.from,to:e.to,flow:e.flow,m,belts,fits,split,warn,note,label:plnR2(e.flow)+" items/min, "+belts+" belts ("+MKS[mk][0]+")"};
  });
  E.forEach(e=>{if(e.to!=null)nodes[e.to].in.push(e)});
  return {nodes,edges:E,raw:Object.values(nodes).filter(n=>!n.rec),cycle:st.cycle,loop:st.loop,nofp:opts.obs?[]:Object.values(nodes).filter(n=>!n.rec&&!ext.has(n.item)&&(plnBy(!!opts.proto).get(n.item)||[]).length).map(n=>n.item)};
}
// "Inputs I already have": per target item {item: rate/min the player already makes}. Those items are plain inputs (plan opts.ext); while PLN_AUTO the target rate is the highest one that uses 100% of the scarcest input.
const PLN_HK="msfb.have",plnHaveAll=()=>{try{return JSON.parse(localStorage.getItem(PLN_HK)||"{}")||{}}catch(e){return{}}};
let PLN_HAVE=plnHaveAll(),PLN_AUTO=true;
const plnHaveOf=it=>PLN_HAVE[it]||{},plnHaveKeys=it=>Object.keys(plnHaveOf(it)).filter(k=>k!==it&&plnHaveOf(it)[k]>0);
const plnHaveSave=()=>{try{localStorage.setItem(PLN_HK,JSON.stringify(PLN_HAVE))}catch(e){}};
// "To build" checklist: per target item {item: machines already built}. Pure to-do, never changes the plan.
const PLN_BK="msfb.built",plnBuiltAll=()=>{try{return JSON.parse(localStorage.getItem(PLN_BK)||"{}")||{}}catch(e){return{}}};
let PLN_BUILT=plnBuiltAll(),PLN_P=null;
const plnBn=(it,k)=>(PLN_BUILT[it]||{})[k]||0,plnBN=k=>PLN_P&&PLN_P.nodes[k]&&PLN_P.nodes[k].rec?PLN_P.nodes[k].machines:0;
const plnBsave=()=>{try{localStorage.setItem(PLN_BK,JSON.stringify(PLN_BUILT))}catch(e){}};
const plnBput=(it,k,v)=>{const N=plnBN(k),o=PLN_BUILT[it]||(PLN_BUILT[it]={});v=Math.max(0,Math.min(N,v));if(v>0)o[k]=v;else delete o[k];if(!Object.keys(o).length)delete PLN_BUILT[it]};
// X newly done -> upstream parts (ancestors of X) whose consumers are all done/X become done too, to a fixpoint. (plnUncascade is the reverse.)
function plnCascade(it,x){
  const E=PLN_P.edges.filter(e=>e.to!=null),dn=k=>plnBN(k)>0&&Math.min(plnBn(it,k),plnBN(k))>=plnBN(k),anc=new Set(),q=[x];
  while(q.length){const n=q.pop();E.forEach(e=>{if(e.to===n&&!anc.has(e.from)){anc.add(e.from);q.push(e.from)}})}
  for(let ch=true;ch;){ch=false;anc.forEach(u=>{if(!plnBN(u)||dn(u))return;const c=E.filter(e=>e.from===u);if(c.length&&c.every(e=>e.to===x||dn(e.to))){plnBput(it,u,plnBN(u));ch=true}})}
}
// X no longer done -> every part downstream of X (its consumers, up to the target) that was done falls back to 0: it cannot be built without X.
function plnUncascade(it,x){
  const E=PLN_P.edges.filter(e=>e.to!=null),dsc=new Set(),q=[x];
  while(q.length){const n=q.pop();E.forEach(e=>{if(e.from===n&&!dsc.has(e.to)){dsc.add(e.to);q.push(e.to)}})}
  dsc.forEach(d=>{if(plnBN(d)>0&&plnBn(it,d)>=plnBN(d))plnBput(it,d,0)});
}
const plnBuiltSet=(it,k,v)=>setTimeout(()=>{const N=plnBN(k),was=plnBn(it,k)>=N&&N>0;plnBput(it,k,v);const now=plnBn(it,k)>=N&&N>0;if(!was&&now)plnCascade(it,k);else if(was&&!now)plnUncascade(it,k);plnBsave();plnDraw()},0);
const plnBuiltAllSet=(it,on)=>setTimeout(()=>{if(on)Object.values(PLN_P.nodes).forEach(n=>{if(n.rec)plnBput(it,n.item,n.machines)});else delete PLN_BUILT[it];plnBsave();plnDraw()},0);
const plnBuiltClear=it=>setTimeout(()=>{delete PLN_BUILT[it];plnBsave();plnDraw()},0);
function plnBuiltUi(it,P){
  const W=$("plnBuiltW");if(!P||!it){W.hidden=true;W.innerHTML="";return}
  const ps=Object.values(P.nodes).filter(n=>n.rec),bn=n=>Math.min(plnBn(it,n.item),n.machines);
  const done=ps.filter(n=>bn(n)>=n.machines).length,mb=ps.reduce((a,n)=>a+bn(n),0),mt=ps.reduce((a,n)=>a+n.machines,0),wasOpen=!!W.querySelector("details[open]");
  W.hidden=false;
  W.innerHTML=`<details${wasOpen?" open":""}><summary><label class="plnBall" title="Mark every part built / clear all"><input type="checkbox" id="plnBuiltAll" aria-label="All built"> </label><b>To build</b> <span class="sub">${done}/${ps.length} parts done &middot; ${mb}/${mt} machines</span></summary>`
    +ps.map(n=>{const b=bn(n),d=b>=n.machines;return`<div class="plnBrow${d?" done":""}">${itemHtml(n.item)}<span class="plnBct">${d?"&#10003; ":""}${b} / ${n.machines} ${esc(plnCname(n.crafter))}</span><span class="plnBbt"><button type="button" class="plnBb" data-item="${esc(n.item)}" data-d="-1" aria-label="One less ${esc(plnNm(n.item))} built">&minus;</button><button type="button" class="plnBb" data-item="${esc(n.item)}" data-d="1" aria-label="One more ${esc(plnNm(n.item))} built">+</button></span></div>`}).join("")
    +`<button type="button" id="plnBuiltClr">Clear ticks</button></details>`;
  const ma=$("plnBuiltAll");ma.checked=done===ps.length&&ps.length>0;ma.indeterminate=done>0&&done<ps.length;
}
function plnHaveFit(it,mk,ov,pr,hk,hv){   // plan 1 unit of the target: need[k] = how much of input k one unit takes; best = scarcest
  const P1=plan(it,1,mk,ov,PLN_PICK,{proto:pr,enr:$("plnEnr").checked,obs:true,ext:hk}),need={};let best=null;
  hk.forEach(k=>{const q=P1.nodes[k]?P1.nodes[k].rate:0;need[k]=q;if(q>0){const r=hv[k]/q;if(!best||r<best.rate)best={rate:r,lim:k}}});
  return{rate:best?Math.floor(best.rate*1e4+1e-6)/1e4:0,lim:best&&best.lim,need};
}
function plnHaveUi(it,P,mk,ov,pr,hk,hv,fit,rate){
  const L=$("plnHaveL"),S=$("plnHaveS"),SEL=$("plnHaveSel");
  L.innerHTML=hk.map(k=>`<span class="plnHchip">${itemHtml(k)}<input type="number" class="plnHr" data-it="${esc(k)}" min="0" step="any" value="${hv[k]}" aria-label="${esc(plnNm(k))} per minute">/min<button type="button" class="plnHx" data-it="${esc(k)}" aria-label="Remove ${esc(plnNm(k))}" title="Remove">&times;</button></span>`).join("");
  if(it){   // candidates: every craftable part of the plan (without inputs) that is not an input yet
    const cur=plnBy(pr),base=plan(it,rate>0?rate:1,mk,ov,PLN_PICK,{proto:pr,enr:$("plnEnr").checked,obs:true,ext:hk});   // with the current inputs: parts upstream of an input are not offered
    const c=Object.values(base.nodes).filter(n=>n.item!==it&&n.rec&&cur.has(n.item)&&!hk.includes(n.item));
    SEL.innerHTML='<option value="">+ Add input...</option>'+c.map(n=>`<option value="${esc(n.item)}" data-r="${plnR2(n.rate)}">${esc(plnNm(n.item))} (plan needs ${plnR2(n.rate)}/min)</option>`).join("");SEL.hidden=!c.length;
  }else SEL.hidden=true;
  if(!hk.length||!it){S.hidden=true;S.innerHTML="";return}
  S.hidden=false;
  const used=k=>P&&P.nodes[k]?P.nodes[k].rate:0;
  const rows=hk.map(k=>{
    if(fit&&!(fit.need[k]>0))return`<div class="plnWarn">${esc(plnNm(k))}: not used by ${esc(plnNm(it))} (its recipe chain does not need it)</div>`;
    const u=used(k),pc=hv[k]>0?u/hv[k]*100:0,over=pc>100.0001;
    return`<div${over?' class="plnWarn"':""}>${esc(plnNm(k))}: using ${plnR2(u)} of ${plnR2(hv[k])}/min (${plnR2(pc)}%)${PLN_AUTO&&fit&&fit.lim===k&&hk.length>1?" &middot; limits the output":""}${over?" &middot; short by "+plnR2(u-hv[k])+"/min":""}</div>`}).join("");
  const todo=P?Object.values(P.nodes).filter(n=>n.rec).map(n=>`<li>${n.machines} &times; ${esc(plnCname(n.crafter))} &rarr; ${esc(plnNm(n.item))} ${plnR2(n.rate)}/min</li>`).join(""):"";
  S.innerHTML=`<div class="plnHhd"><b>${PLN_AUTO?"Fitted to your inputs":"Manual rate"}: ${plnR2(rate)}/min ${esc(plnNm(it))}</b>`
    +(!PLN_AUTO&&fit&&fit.rate>0?` <button type="button" id="plnHaveFit">Use 100% of ${esc(plnNm(fit.lim))}</button>`:"")+`</div>${rows}`
    +(todo?`<div class="sub plnHtd">Still to build:</div><ul>${todo}</ul>`:"");
}
function plnDraw(){
  const it=$("plnItem").value,pr=plnProto(),mk=+$("plnMk").value,sp=$("plnSp").value,bal=$("plnBal").value,ov={sp:sp===""?null:+sp,bal:bal===""?null:+bal};
  const hv=plnHaveOf(it),hk=it?plnHaveKeys(it):[],fit=hk.length?plnHaveFit(it,mk,ov,pr,hk,hv):null;
  if(fit&&PLN_AUTO&&fit.rate>0)$("plnRate").value=fit.rate;
  const rate=+$("plnRate").value||0;
  if(!it||!(rate>0)){$("plnOut").innerHTML='<div class="sub">Pick a craftable item and a rate above 0.</div>';plnHaveUi(it,null,mk,ov,pr,hk,hv,fit,rate);PLN_P=null;plnBuiltUi(it,null);return}
  const BY=plnBy(pr);
  const P=plan(it,rate,mk,ov,PLN_PICK,{proto:pr,enr:$("plnEnr").checked,obs:true,ext:hk});
  plnHaveUi(it,P,mk,ov,pr,hk,hv,fit,rate);PLN_P=P;plnBuiltUi(it,P);
  const inn={};P.edges.forEach(e=>{if(e.to!=null)(inn[e.to]=inn[e.to]||[]).push(e.from)});
  const stk=new Set(),seen=new Set(),back=new Set(),dfs=n=>{seen.add(n);stk.add(n);(inn[n]||[]).forEach(f=>{if(stk.has(f))back.add(f+"|"+n);else if(!seen.has(f))dfs(f)});stk.delete(n)};dfs(it);   // back-edges (recipe loops) ignored for depth
  const col={[it]:0};   // depth from target (target = rightmost column)
  for(let k=0;k<=Object.keys(P.nodes).length;k++)P.edges.forEach(e=>{if(e.to!=null&&!back.has(e.from+"|"+e.to))col[e.from]=Math.max(col[e.from]||0,(col[e.to]||0)+1)});
  const ns=Object.values(P.nodes),rw=ns.filter(n=>!n.rec).length,D0=Math.max(0,...ns.filter(n=>n.rec).map(n=>col[n.item]||0));
  if(rw)ns.forEach(n=>{if(!n.rec)col[n.item]=D0+1});   // all raw inputs (ores...) in the leftmost column
  const D=rw?D0+1:D0,cols=[];
  for(let d=D;d>=0;d--)cols.push(ns.filter(n=>(col[n.item]||0)===d));
  // i = machine index (expanded view, non-raw nodes only); undefined = the node's single box
  const box=(n,i)=>{
    const m=i!=null,cr=m?Math.min(n.pmach,n.rate-i*n.pmach):n.rate,key=n.item+(m?"#"+i:"");
    const alt=n.alts>1&&(!m||i===0)?`<select class="plnAlt" data-item="${esc(n.item)}" aria-label="Recipe for ${esc(plnNm(n.item))}">${BY.get(n.item).map(x=>`<option value="${esc(rk(x.r))}"${n.rec&&rk(x.r)===rk(n.rec)?" selected":""}>${esc(plnCname(x.c))}: ${x.r.i.map(([y,q])=>q+" "+plnNm(y)).join(" + ")} -&gt; ${x.r.o[1]} ${esc(plnNm(x.r.o[0]))} (${secs(x.r.t)} s)</option>`).join("")}</select>`:"";
    const o=PLN_OFF.get(key),st=o?` style="transform:translate(${o.dx}px,${o.dy}px)"`:"";
    const hv1=!n.rec&&hk.includes(n.item),sub=!n.rec?(hv1?"you have &middot; ":"raw &middot; ")+plnR2(n.rate)+"/min"+(hv1?" of "+plnR2(hv[n.item])+"/min":""):m?"1 x "+esc(plnCname(n.crafter))+" &middot; "+plnR2(cr/n.pmach*100)+"% &middot; "+plnR2(cr)+"/min"
      :n.machines+" x "+esc(plnCname(n.crafter))+" &middot; "+plnR2(n.util*100)+"% &middot; "+plnR2(n.rate)+"/min";
    const bt=n.rec?Math.min(plnBn(it,n.item),n.machines):0,dn=n.rec&&(m?bt>i:bt>=n.machines);
    const bd=n.rec&&!m?`<div class="plnBd"><button type="button" class="plnBb" data-item="${esc(n.item)}" data-d="-1" aria-label="One less built">&minus;</button><span>${dn?"&#10003; ":""}${bt}/${n.machines}</span><button type="button" class="plnBb" data-item="${esc(n.item)}" data-d="1" aria-label="One more built">+</button></div>`:"";
    return `<div class="plnBox${n.rec?"":hv1?" raw have":" raw"}${m?" plnM":""}${dn?" plnDone":""}" data-item="${esc(n.item)}"${m?` data-i="${i}"`:""}${st}><div class="plnTop">${n.rec?plnCico(n.crafter):""}${itemHtml(n.item)}</div><div class="sub">${sub}</div>${alt}${bd}</div>`;
  };
  const boxes=n=>n.rec&&PLN_EX?Array.from({length:n.machines},(_,i)=>box(n,i)):[box(n)];
  const wasOpen=!!$("plnOut").querySelector(".plnFl[open]");
  $("plnOut").innerHTML=`<div class="plnVp"><div class="plnGrid">${cols.filter(c=>c.length).map(c=>`<div class="plnCol">${c.map(n=>boxes(n).join("")).join("")}</div>`).join("")}</div></div>`
    +`<details class="plnFl"${wasOpen?" open":""}><summary>Flows</summary><div class="plnEdges">${P.edges.map(e=>`<div class="plnEdge">${itemHtml(e.from)} &rarr; ${e.to==null?"output":itemHtml(e.to)}: ${esc(e.label)}${e.split?" &middot; "+esc(e.split):""}${e.note?` <span class="sub plnNote">${esc(e.note)}</span>`:""}${e.warn?` <b class="plnWarn">${esc(e.warn)}</b>`:""}</div>`).join("")}</div></details>`
    +(P.cycle?'<div class="sub">Recipe loop detected: flows approximate.</div>':"");
  PLN_E=P.edges;
  plnArrows(P.edges);
}
// Draw arrows + labels over the box grid (layout only). A node's anchor = union box of its boxes.
function plnRoute(E){
  if(PLN_SEL===null||!E.some(e=>e.from===PLN_SEL||e.to===PLN_SEL))return null;
  const R=new Set([PLN_SEL]),q=[PLN_SEL];
  while(q.length){const n=q.pop();E.forEach(e=>{if(e.to===n&&!R.has(e.from)){R.add(e.from);q.push(e.from)}})}
  return R;
}
function plnArrows(E){
  const g=document.querySelector("#plnOut .plnGrid");if(!g)return;
  g.querySelectorAll(".plnSvg,.plnLbl").forEach(n=>n.remove());
  g.style.transformOrigin="0 0";g.style.transform=`translate(${PLN_PX}px,${PLN_PY}px) scale(${PLN_Z})`;   // zoom: rects below are divided by PLN_Z
  const G=g.getBoundingClientRect(),bx={},Z=PLN_Z;
  g.querySelectorAll(".plnBox").forEach(b=>{const r=b.getBoundingClientRect(),L=(r.left-G.left)/Z,R=(r.right-G.left)/Z,T=(r.top-G.top)/Z,B=(r.bottom-G.top)/Z,u=bx[b.dataset.item];
    if(u){u.l=Math.min(u.l,L);u.r=Math.max(u.r,R);u.t=Math.min(u.t,T);u.b=Math.max(u.b,B)}else bx[b.dataset.item]={l:L,r:R,t:T,b:B}});
  const out={},inn={};E.forEach(e=>{(out[e.from]=out[e.from]||[]).push(e);if(e.to!=null)(inn[e.to]=inn[e.to]||[]).push(e)});
  const ys=(b,l,e)=>b.t+(b.b-b.t)*(l.indexOf(e)+1)/(l.length+1);
  const RT=plnRoute(E);
  g.querySelectorAll(".plnBox").forEach(b=>{b.classList.toggle("plnDim",!!RT&&!RT.has(b.dataset.item));b.classList.toggle("plnOn",!!RT&&b.dataset.item===PLN_SEL)});
  let sv="",lb=[];
  E.forEach(e=>{
    const a=bx[e.from];if(!a)return;
    const x1=a.r,y1=ys(a,out[e.from],e);let x2,y2;
    if(e.to==null){x2=x1+110;y2=y1}else{const b=bx[e.to];x2=b.l;y2=ys(b,inn[e.to],e)}
    const c=(x2-x1)/2,cl=(e.warn?"warn":"")+(RT?(RT.has(e.from)&&RT.has(e.to)?" on":" dim"):"");
    sv+=`<path class="plnArr ${cl}" d="M${x1} ${y1}C${x1+c} ${y1} ${x2-c} ${y2} ${x2-7} ${y2}"/><path class="plnHead ${cl}" d="M${x2} ${y2}l-8 -4.5v9z"/>`;
    const lx=e.to==null?x1+55:x2-95;let ly=y1,bd=1e9;
    for(let t=0;t<=1;t+=.02){const s=1-t,X=s*s*s*x1+3*s*s*t*(x1+c)+3*s*t*t*(x2-c)+t*t*t*x2,d=Math.abs(X-lx);if(d<bd){bd=d;ly=s*s*s*y1+3*s*s*t*y1+3*s*t*t*y2+t*t*t*y2}}
    lb.push({x:lx,y:ly,e,cl});
  });
  g.insertAdjacentHTML("afterbegin",`<svg class="plnSvg" aria-hidden="true" width="${g.scrollWidth}" height="${g.scrollHeight}">${sv}</svg>`);
  lb.sort((p,q)=>p.x-q.x||p.y-q.y);
  lb.forEach(o=>g.insertAdjacentHTML("beforeend",`<div class="plnLbl ${o.cl}" aria-hidden="true">${esc(o.e.label)}${o.e.split?`<span class="sp">${esc(o.e.split)}</span>`:""}</div>`));
  const ls=[...g.querySelectorAll(".plnLbl")];
  ls.forEach((d,i)=>{const o=lb[i];let y=o.y;for(let j=0;j<i;j++)if(lb[j].x===o.x&&Math.abs(lb[j].y-y)<ls[j].offsetHeight/2+d.offsetHeight/2+4)y=lb[j].y+ls[j].offsetHeight/2+d.offsetHeight/2+4;o.y=y;d.style.left=o.x+"px";d.style.top=y+"px"});
}
let PLN_SEL=null;   // clicked item: its whole route (every upstream item + the arrows between them) is highlighted, the rest dims
let PLN_PICK={},PLN_OFF=new Map(),PLN_EX=false,PLN_E=[],PLN_DRAG=null,PLN_Z=1,PLN_PX=0,PLN_PY=0,PLN_PAN=null;   // PLN_Z: diagram zoom; PLN_OFF: key (item, or item#machine in expanded) -> {dx,dy}
// Drag any box (not its recipe select). Offset clamped so the box stays inside the grid (left/top >= 0).
const plnKey=b=>b.dataset.item+(b.classList.contains("plnM")?"#"+b.dataset.i:"");
$("plnOut").addEventListener("pointerdown",ev=>{
  const b=ev.target.closest(".plnBox");
  if(!b&&ev.button===0&&ev.target.closest(".plnVp")){PLN_PAN={id:ev.pointerId,x:ev.clientX,y:ev.clientY,px:PLN_PX,py:PLN_PY};$("plnOut").setPointerCapture(ev.pointerId);return}   // drag empty space = pan
  if(!b||ev.button!==0||ev.target.closest(".plnAlt,select,button"))return;
  const G=b.closest(".plnGrid").getBoundingClientRect(),r=b.getBoundingClientRect(),k=plnKey(b),o=PLN_OFF.get(k)||{dx:0,dy:0};
  PLN_DRAG={b,k,id:ev.pointerId,x:ev.clientX,y:ev.clientY,ox:o.dx,oy:o.dy,minX:-1e9,minY:-1e9};   // free move: nodes can go anywhere on the canvas
  b.setPointerCapture(ev.pointerId);b.classList.add("plnDrag");
});
$("plnOut").addEventListener("pointermove",ev=>{
  const P=PLN_PAN;if(P&&ev.pointerId===P.id){PLN_PX=P.px+ev.clientX-P.x;PLN_PY=P.py+ev.clientY-P.y;const g=document.querySelector("#plnOut .plnGrid");if(g)g.style.transform=`translate(${PLN_PX}px,${PLN_PY}px) scale(${PLN_Z})`;return}
  const d=PLN_DRAG;if(!d||ev.pointerId!==d.id)return;
  const dx=Math.max(d.minX,d.ox+(ev.clientX-d.x)/PLN_Z),dy=Math.max(d.minY,d.oy+(ev.clientY-d.y)/PLN_Z);
  PLN_OFF.set(d.k,{dx,dy});d.b.style.transform=`translate(${dx}px,${dy}px)`;plnArrows(PLN_E);
});
const plnUp=ev=>{
  if(PLN_PAN&&ev.pointerId===PLN_PAN.id){const click=Math.hypot(ev.clientX-PLN_PAN.x,ev.clientY-PLN_PAN.y)<4;PLN_PAN=null;if(click&&PLN_SEL!==null){PLN_SEL=null;plnArrows(PLN_E)}}
  if(PLN_DRAG&&ev.pointerId===PLN_DRAG.id){const d=PLN_DRAG,click=ev.type==="pointerup"&&Math.hypot(ev.clientX-d.x,ev.clientY-d.y)<4;d.b.classList.remove("plnDrag");PLN_DRAG=null;if(click){PLN_SEL=PLN_SEL===d.b.dataset.item?null:d.b.dataset.item;plnArrows(PLN_E)}}
};
$("plnOut").addEventListener("pointerup",plnUp);$("plnOut").addEventListener("pointercancel",plnUp);
// Wheel over the diagram = zoom around the cursor; double-click empty space = reset zoom.
$("plnOut").addEventListener("wheel",ev=>{
  const v=ev.target.closest(".plnVp");if(!v||ev.target.closest("select"))return;
  ev.preventDefault();
  const z=Math.min(2.5,Math.max(.3,PLN_Z*(ev.deltaY<0?1.15:1/1.15))),q=v.getBoundingClientRect(),px=ev.clientX-q.left,py=ev.clientY-q.top;
  PLN_PX=px-(px-PLN_PX)*z/PLN_Z;PLN_PY=py-(py-PLN_PY)*z/PLN_Z;PLN_Z=z;plnArrows(PLN_E);   // keep the point under the cursor fixed
},{passive:false});
// Default view: scale (<=1) so the whole diagram fits the viewport; only on open / item change, pan+zoom stay free afterwards.
function plnFit(){const g=document.querySelector("#plnOut .plnGrid"),v=document.querySelector("#plnOut .plnVp");if(!g||!v)return;
  const o=$("plnOpt"),ov=getComputedStyle(o).position==="absolute"?o.offsetWidth:0;   // narrow screens: Options tab overlays the diagram
  PLN_Z=Math.min(1,Math.max(.3,(v.clientWidth-ov)/g.scrollWidth));PLN_PX=PLN_PY=0;plnArrows(PLN_E)}
$("plnOut").addEventListener("dblclick",ev=>{if(ev.target.closest(".plnVp")&&!ev.target.closest(".plnBox")){PLN_Z=1;PLN_PX=PLN_PY=0;plnArrows(PLN_E)}});
$("plnGx").onclick=()=>{PLN_EX=!PLN_EX;$("plnGx").setAttribute("aria-pressed",PLN_EX);$("plnGx").textContent=PLN_EX?"Expanded":"Grouped";plnDraw()};
const plnProto=()=>$("plnProto").value==="1";
// craftable items for the current Protomatter setting; keeps the selection if it is still craftable
const plnFillItems=()=>{const cur=$("plnItem").value;$("plnItem").innerHTML='<option value="">(none)</option>'+[...plnBy(plnProto()).keys()].sort((a,b)=>plnNm(a).localeCompare(plnNm(b))).map(k=>`<option value="${esc(k)}">${esc(plnNm(k))}</option>`).join("");if([...$("plnItem").options].some(o=>o.value===cur))$("plnItem").value=cur;if(typeof plnItemRefresh==="function")plnItemRefresh()};
// item picker: icon + search dropdown (inlinePick, as the dock filters) on a button; the hidden select keeps the value for the rest of the planner
const plnItemRefresh=()=>{const v=$("plnItem").value,b=$("plnItemB");b.innerHTML=(v&&iurl(v)?'<img class="ic" alt="" src="'+iurl(v)+'">':'<span class="ic"></span>')+'<span>'+esc(v?plnNm(v):"(none)")+'</span><span class="ar" aria-hidden="true">▾</span>'};
const plnItemFill=()=>{const sl=$("plnItem");plnItemRefresh();$("plnItemB").onclick=()=>inlinePick($("plnItemB"),[...plnBy(plnProto()).keys()].filter(k=>ITEMS[k]).sort((a,b)=>plnNm(a).localeCompare(plnNm(b))),id=>{sl.value=id;sl.dispatchEvent(new Event("change"));$("plnItemB").focus()},"(none)")};
plnFillItems();plnItemFill();$("plnItem").addEventListener("change",plnItemRefresh);
$("plnB").onclick=()=>{const d=$("pln");d.hidden=!d.hidden;$("plnB").setAttribute("aria-pressed",!d.hidden);if(!d.hidden&&PLNO===null)plnOptFold(d.clientWidth<720);plnDraw();if(!d.hidden)plnFit()};
$("plnX").onclick=()=>{$("pln").hidden=true;$("plnB").setAttribute("aria-pressed",false);$("plnB").focus()};
$("plnC").onclick=()=>{const c=$("pln").classList.toggle("col");$("plnC").setAttribute("aria-expanded",!c);$("plnC").title=c?"Expand":"Collapse to title bar";if(!c)plnDraw()};   // arrows are measured from the boxes: a redraw while collapsed (hidden, zero size) leaves them broken, so redraw on expand
// rate default = what one machine of the crafter makes at 100% (plan pmach), rounded down to 2 decimals, min 1
const plnDefRate=()=>{const it=$("plnItem").value;if(!it)return;const P=plan(it,1,+$("plnMk").value,{},{},{proto:plnProto(),enr:$("plnEnr").checked,obs:true}),m=P.nodes[it]&&P.nodes[it].pmach;if(m)$("plnRate").value=Math.max(1,Math.floor(m*100+1e-9)/100)};
$("plnItem").onchange=()=>{PLN_PICK={};PLN_OFF=new Map();PLN_AUTO=true;plnDefRate();plnDraw();plnFit()};
$("plnEnr").onchange=plnDraw;
$("plnProto").onchange=()=>{plnFillItems();plnDraw()};   // PLN_OFF kept: drag offsets survive
// rate fields take a calculation (30*36, 1200/4, (10+5)*2): evaluated on Enter / leaving the field; no replan while an operator is being typed
const rateCalc=s=>{s=String(s).replace(/[x×]/gi,"*").replace(/,/g,".").trim();if(!/^[\d\s.+\-*/()]+$/.test(s)||!/[+*/()]|.-/.test(s))return null;try{const v=Function('"use strict";return ('+s+')')();return Number.isFinite(v)&&v>0?Math.round(v*1e6)/1e6:null}catch(e){return null}};
["input","change"].forEach(t=>document.addEventListener(t,e=>{const el=e.target;if(!el||!el.dataset||el.dataset.calc===undefined)return;
  if(t==="input"){if(/[+*/()x×]|.-/i.test(el.value))e.stopImmediatePropagation()}else{const v=rateCalc(el.value);if(v!=null)el.value=v}},true));
$("plnRate").oninput=()=>{PLN_AUTO=false;plnDraw()};   // typing a rate = manual; "Use 100%" turns auto back on
const plnHaveSet=(it,k,v)=>setTimeout(()=>{const o=PLN_HAVE[it]||(PLN_HAVE[it]={});if(v==null)delete o[k];else o[k]=v;if(!Object.keys(o).length)delete PLN_HAVE[it];plnHaveSave();PLN_AUTO=true;plnDraw();plnFit()},0);   // deferred: the inputs row is re-rendered, not while its own blur/change handler runs
$("plnHaveSel").onchange=ev=>{const s=ev.target,it=$("plnItem").value,k=s.value;if(!it||!k)return;plnHaveSet(it,k,Math.max(.001,+s.selectedOptions[0].dataset.r||1))};
$("plnHaveL").onchange=ev=>{const t=ev.target;if(t.classList.contains("plnHr")){const v=+t.value;plnHaveSet($("plnItem").value,t.dataset.it,v>0?v:null)}};
$("plnHaveW").onclick=ev=>{const x=ev.target.closest(".plnHx");if(x)plnHaveSet($("plnItem").value,x.dataset.it,null);else if(ev.target.id==="plnHaveFit"){PLN_AUTO=true;plnDraw();plnFit()}};$("plnRate").onchange=()=>{if(!(+$("plnRate").value>0)){$("plnRate").value=1;plnDraw()}};   // redraw only when clamped: a plain blur must not re-render the diagram under a pointer press
$("plnMk").onchange=$("plnSp").onchange=$("plnBal").onchange=plnDraw;
const plnBclick=ev=>{const b=ev.target.closest(".plnBb");if(b){plnBuiltSet($("plnItem").value,b.dataset.item,plnBn($("plnItem").value,b.dataset.item)+ +b.dataset.d);return}if(ev.target.id==="plnBuiltClr")plnBuiltClear($("plnItem").value);if(ev.target.id==="plnBuiltAll")plnBuiltAllSet($("plnItem").value,ev.target.checked)};
$("plnOut").addEventListener("click",plnBclick);$("plnBuiltW").addEventListener("click",plnBclick);
$("plnOut").onchange=ev=>{const t=ev.target;if(t.classList.contains("plnAlt")){PLN_PICK[t.dataset.item]=t.value;plnDraw()}};
const sgn=v=>(v>0?"+":"")+v,
  tm=v=>v==null?"n/a":v+" min";
function storeHtml(b){
  const ct=b.ct||[],si=links(layer).sto.get(b.id);
  let h=(ct.length?ct.map((x,i)=>`<div class="ctrow">${itemHtml(x.item)}<input type="number" min="0" step="1" aria-label="Quantity" data-ct="n" data-i="${i}" value="${x.n}"><label class="chk"><input type="checkbox" data-ct="inf" data-i="${i}" ${x.inf?"checked":""}> infinite</label><button data-ctdel="${i}" aria-label="Remove">&times;</button></div>`).join(""):`<div class="sub">Empty.</div>`)
    +`<div style="margin-top:6px"><button type="button" id="bCtAdd" class="pri" style="width:100%">+ Add item</button></div>`;
  if(!si)return sec("store","Contents",h);
  h+=`<div class="row"><label>Slots</label><span>${si.used==null?"? / "+(si.slots==null?"?":si.slots)+" (stack size unknown)":si.used+" / "+si.slots}</span></div>`
    +`<div class="row"><label>Stack size</label><span>${si.stack==null?"unknown":si.stack+" (raw, unverified)"}</span></div>`
    +`<div class="row"><label>Flow</label><span>In ${si.in}/min &middot; Out ${si.out}/min &middot; Net ${sgn(si.net)}/min</span></div>`
    +`<div class="row"><label>Time to full</label><span>${tm(si.toFull)}</span></div>`
    +si.rows.map(r=>`<div style="margin-top:5px">${itemHtml(r.item)}<br><span class="sub">in ${r.in} &middot; out ${r.out} &middot; net ${sgn(r.net)}/min${r.toEmpty!=null?" &middot; empty in "+r.toEmpty+" min":""}</span></div>`).join("")
  return sec("store","Contents &amp; capacity",h);
}
const beltMax=b=>{const d=def(b.cls);return d&&d.speed&&d.speed.itemsPerMin||null};
function beltRateHtml(b){
  const K=links(layer),ms=K.chainMachines(b).filter(recOf),cap=beltMax(b),o=new Map(),n=new Map();
  ms.forEach(m=>{const r=recOf(m);r.i.forEach(x=>n.set(x[0],(n.get(x[0])||0)+(pm(x[1],r.t)||0)));o.set(r.o[0],(o.get(r.o[0])||0)+(pm(r.o[1],r.t)||0))});
  const tot=m=>[...m.values()].reduce((a,v)=>a+v,0),line=(lbl,m)=>{const t=Math.round(tot(m)*100)/100;
    return m.size?`<div class="row rate"><label>${lbl}</label><span style="display:flex;flex-wrap:wrap">${[...m].map(([id,v])=>`<span class="it">${iurl(id)?`<img class="ic" alt="" src="${iurl(id)}">`:""}${Math.round(v*100)/100}/min</span>`).join("")}</span></div>`
      +(cap&&t>cap?`<div class="warnline">${lbl} total ${t}/min exceeds this belt (${cap}/min)</div>`:""):""};
  const ld=BN?bnK().load.get(b.id):null,lh=BN?`<div class="row rate"><label>Load</label><span>${ld?`${Math.round(ld.util*100)}% (${Math.round(ld.tot*100)/100}/min of ${ld.cap}/min)`+(ld.mixed?" &middot; Mixed items":""):"none"}</span></div>`:"";
  return sec("belt","Belt rate",`<div class="sub">${MKS.map(([k,v])=>k+" "+v).join(" &middot; ")} items/min. This belt: ${cap==null?"unknown":cap+"/min"}.</div>`+lh
    +(ms.length?line("Linked machines out",o)+line("Linked machines in",n):`<div class="sub">No linked machine has a recipe.</div>`)
  );
}
const SL={ConsumePower:"Power use",GeneratesPower:"Power generated",StoresItems:"Slots",StackSize:"Stack size (raw)"};
function factsHtml(d){
  const st=Object.entries(d.stats||{}).filter(([k])=>SL[k]),cost=d.cost||[];
  if(!st.length&&!cost.length)return"";
  return st.map(([k,v])=>`<div class="row"><label>${SL[k]}</label><span>${esc(v)}${/Power$/.test(k)?" MW":""}</span></div>`).join("")+(cost.length?`<div class="row"><label>Cost</label><span style="display:flex;flex-wrap:wrap">${cost.map(c=>itemHtml(c[0],c[1])).join("")}</span></div>`:"")
}

// Export the diagram as a standalone SVG that is a 1:1 snapshot of the canvas: the live DOM (unzoomed, boxes where you dragged them) cloned into a foreignObject with every computed style inlined and icons embedded as data URIs
const plnSnap=async()=>{
  const g=document.querySelector("#plnOut .plnGrid");if(!g||!g.querySelector(".plnBox")){toast("Nothing to export: pick a target item");return null}
  const sv=g.style.transform;g.style.transform="none";   // measure and snapshot at scale 1, no pan
  try{
    const G=g.getBoundingClientRect(),pad=20;let x0=0,y0=0,x1=g.scrollWidth,y1=g.scrollHeight;
    g.querySelectorAll(".plnBox,.plnLbl").forEach(e=>{const r=e.getBoundingClientRect();x0=Math.min(x0,r.left-G.left);y0=Math.min(y0,r.top-G.top);x1=Math.max(x1,r.right-G.left);y1=Math.max(y1,r.bottom-G.top)});
    const cl=g.cloneNode(true),A=[g,...g.querySelectorAll("*")],B=[cl,...cl.querySelectorAll("*")];
    A.forEach((e,i)=>{const c=getComputedStyle(e),t=B[i];let h="";for(let k=0;k<c.length;k++)h+=c[k]+":"+c.getPropertyValue(c[k])+";";t.setAttribute("style",h);
      if(e.tagName==="SELECT")[...t.options].forEach((o,j)=>j===e.selectedIndex?o.setAttribute("selected",""):o.removeAttribute("selected"))});
    cl.style.transform="none";
    await Promise.all([...cl.querySelectorAll("img")].map(async im=>{try{const b=await (await fetch(im.src)).blob();im.src=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)})}catch(e){}}));
    const W=Math.ceil(x1-x0)+2*pad,H=Math.ceil(y1-y0)+2*pad,bg=getComputedStyle($("pln")).backgroundColor,o=document.getElementById("plnOut");
    const body=new XMLSerializer().serializeToString(cl).replace(/^<(\w+)(?![^>]*\sxmlns=)/,'<$1 xmlns="http://www.w3.org/1999/xhtml"');   // some browsers already emit it: a duplicate makes the XML invalid
    const x=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${x0-pad} ${y0-pad} ${W} ${H}"><rect x="${x0-pad}" y="${y0-pad}" width="${W}" height="${H}" fill="${bg}"/><foreignObject x="0" y="0" width="${Math.ceil(x1)}" height="${Math.ceil(y1)}" overflow="visible">${body}</foreignObject></svg>`;
    return {x,W,H};
  }finally{g.style.transform=sv}
};

const plnSave=(blob,ext)=>{const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=(S.name.replace(/[^\w.-]+/g,"_")||"planner")+"-planner."+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e3)};
$("plnSv").onclick=async()=>{const r=await plnSnap();if(r)plnSave(new Blob([r.x],{type:"image/svg+xml"}),"svg")};
// PNG: the same snapshot rasterised at 2x
$("plnPng").onclick=async()=>{const r=await plnSnap();if(!r)return;
  const svgFallback=why=>{
    const pe=new DOMParser().parseFromString(r.x,"image/svg+xml").querySelector("parsererror"),
      lg=["planner PNG export failed: "+why,"size "+r.W+"x"+r.H+" svg chars "+r.x.length,"dpr "+devicePixelRatio+" zoom/viewport "+innerWidth+"x"+innerHeight,"ua "+navigator.userAgent,"url "+location.href,"svg xml parse: "+(pe?"ERROR "+pe.textContent.slice(0,400):"ok"),"external refs in svg: "+((r.x.match(/(?:src|href)="(?!data:|#)[^"]{0,80}/g)||[]).slice(0,5).join(" | ")||"none")].join("\n");
    console.error(lg);const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([lg],{type:"text/plain"}));a.download="planner-png-log.txt";a.click();
    plnSave(new Blob([r.x],{type:"image/svg+xml"}),"svg");toast("PNG failed ("+why+"): saved SVG instead")};
  const tryPng=(im,s)=>{try{const c=document.createElement("canvas");c.width=Math.floor(r.W*s);c.height=Math.floor(r.H*s);const k=c.getContext("2d");k.scale(s,s);k.drawImage(im,0,0,r.W,r.H);
    c.toBlob(b=>b?plnSave(b,"png"):s>1?tryPng(im,1):svgFallback("toBlob null"),"image/png")}catch(e){s>1?tryPng(im,1):svgFallback(e.name+": "+e.message)}};   // big canvas / tainted canvas: retry 1x, then SVG
  const im=new Image();im.onload=()=>tryPng(im,Math.max(1,Math.min(2,8192/Math.max(r.W,r.H),Math.sqrt(16e6/(r.W*r.H)))));
  im.onerror=()=>svgFallback("image would not load");im.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(r.x)};   // data: URL, a blob: URL taints the canvas (foreignObject)
