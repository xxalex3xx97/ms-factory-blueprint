// Windows > Cost / Power: cost to build, energy needed/produced, live graph. Logic in analyzer.js.
(function(){if(!$("costW")||!$("pwrW"))return;
const SC={cost:"all",pwr:"all"},FL={};let F=null,SG="";
const sig=()=>blkKey()+"|"+S.blocks.map(b=>b.rec||"").join(",");
const fmt=n=>String(Math.round(n*100)/100);
// shared scope controls of one window (p = "cost"|"pwr"): returns {list,allFl}
function scope(p){
  const sb=$(p+"Sc").querySelector('[data-s="sel"]');sb.disabled=!sel.size;if(!sel.size&&SC[p]==="sel")SC[p]="all";
  $(p+"Sc").querySelectorAll("button").forEach(e=>{const on=e.dataset.s===SC[p];e.classList.toggle("on",on);e.setAttribute("aria-pressed",on)});
  $(p+"AllFl").disabled=SC[p]==="sel";
  const allFl=$(p+"AllFl").checked,list=anaScope(SC[p],allFl);
  $(p+"Msg").textContent=list.length+" part(s) in scope"+(p==="pwr"&&SIM&&SIM.opts&&SIM.opts.cur&&(SC[p]==="sel"||allFl)?". Simulation runs only the current floor: other floors are not in the live line":"");
  return list;
}
function costRefresh(){
  if($("costW").hidden)return;
  const list=scope("cost");
  $("anaIncBlkL").hidden=view!=="F";$("anaIncMachL").hidden=view!=="L";
  const C=anaCost(list,view,view==="F"?$("anaIncBlk").checked:$("anaIncMach").checked);
  $("anaCost").innerHTML=C.rows.size==0&&C.noData.size==0?'<p class="note">Nothing in scope</p>':plcCostHtml(C,false);
}
function pwrRefresh(){
  if($("pwrW").hidden)return;
  const list=scope("pwr"),g=sig();if(!F||g!==SG){F=theoProd(true).f;SG=g}
  const N=anaNeed(list,F),G=anaGen(list);
  $("anaNeed").innerHTML="<div>Average (machines working): <b>"+fmt(N.avg)+"</b></div><div>Full nameplate: <b>"+fmt(N.full)+"</b></div>";
  $("anaGen").innerHTML="<div>Total: <b>"+fmt(G)+'</b></div><div class="sub">at full sunlight; reactors counted as running (need fuel)</div>';
  const live=SIM?anaLive(list):[],cs=getComputedStyle(document.documentElement),gc=cs.getPropertyValue("--line").trim()||"rgba(255,255,255,.12)",tc=cs.getPropertyValue("--dim").trim()||"rgba(200,210,220,.8)",CN="hsl(35,95%,58%)",CP="hsl(140,60%,48%)";
  let t0=0,t1=60,mx=Math.max(G,N.avg);live.forEach(p=>{mx=Math.max(mx,p.need)});mx=mx||1;
  if(live.length){t0=live[0].t;t1=Math.max(live[live.length-1].t,t0+10)}
  const c=$("anaCv"),w=Math.max(180,c.parentNode.clientWidth-2),h=170,r=window.devicePixelRatio||1;
  c.width=Math.round(w*r);c.height=Math.round(h*r);c.style.height=h+"px";
  const x=c.getContext("2d");x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,w,h);
  const L=34,R=8,T=8,B=20,pw=w-L-R,ph=h-T-B,mag=Math.pow(10,Math.floor(Math.log10(mx/4))),stp=[1,2,5,10].map(m=>m*mag).find(v=>v>=mx/4),top=stp*Math.ceil(mx/stp);
  const X=t=>L+(t-t0)/(t1-t0)*pw,Y=v=>T+ph-v/top*ph;
  x.font="10px system-ui,sans-serif";x.lineWidth=1;x.strokeStyle=gc;x.fillStyle=tc;x.textAlign="right";x.textBaseline="middle";
  for(let v=0;v<=top+1e-9;v+=stp){x.beginPath();x.moveTo(L,Math.round(Y(v))+.5);x.lineTo(L+pw,Math.round(Y(v))+.5);x.stroke();x.fillText(fmt(v),L-4,Y(v))}
  x.textAlign="center";x.textBaseline="top";for(let i=0;i<=4;i++){const t=t0+(t1-t0)*i/4;x.fillText(prT(t),X(t),T+ph+5)}
  x.lineJoin="round";x.lineWidth=2;
  x.strokeStyle=CP;x.beginPath();x.moveTo(X(t0),Y(G));x.lineTo(X(t1),Y(G));x.stroke();
  x.strokeStyle=CN;x.beginPath();
  if(live.length)live.forEach((p,i)=>{i?x.lineTo(X(p.t),Y(p.need)):x.moveTo(X(p.t),Y(p.need))});
  else{x.setLineDash([5,4]);x.moveTo(X(t0),Y(N.avg));x.lineTo(X(t1),Y(N.avg))}
  x.stroke();x.setLineDash([]);
  $("anaLeg").innerHTML=`<span><i class="sw" style="background:${CN}"></i>Needed</span><span><i class="sw" style="background:${CP}"></i>Produced</span>`;
  $("anaNote").textContent=live.length?"Live from the simulation (per 5 s, last 10 min)":"Theoretical (no simulation running)";
}
function anaRefresh(){costRefresh();pwrRefresh()}
["cost","pwr"].forEach(p=>{
  $(p+"B").addEventListener("click",anaRefresh);
  $(p+"Sc").onclick=e=>{const b=e.target.closest("button");if(b&&!b.disabled){SC[p]=b.dataset.s;anaRefresh()}};
  $(p+"AllFl").onchange=anaRefresh;
});
["anaIncBlk","anaIncMach"].forEach(i=>$(i).onchange=anaRefresh);
["pointerup","keyup"].forEach(t=>document.addEventListener(t,()=>setTimeout(anaRefresh,0)));
window.addEventListener("resize",anaRefresh);
window.anaRefresh=anaRefresh;
})();
