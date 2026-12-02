// Windows > Upgrade: set all/selected belts, undergrounds, splitters, balancers to exactly one Mk. Only b.cls changes.
(function(){if(!$("upW"))return;
const FAM=[PLC_BELT,PLC_UG,PLC_SPL,["DAT_BeltBalancer_01","DAT_BeltBalancer_02","DAT_BeltBalancer_03"]];
let mk=0,sc="all";
const famOf=c=>FAM.find(f=>f.includes(c));
const dimOk=(a,b)=>{const x=def(a),y=def(b);return x&&y&&x.w===y.w&&x.h===y.h};
// port keys (face+list index) differ between Mks (Mk1 splitter N1/E2/S3, Mk2/3 N0/E1/S2), so disabled ports follow their face+position+direction, not the key
const pid=p=>p.f+"|"+p.pos+"|"+p.dir;
function upSet(b,c){const o=b.off;if(!o||!o.length){b.cls=c;return}
  const was=portsOf(b).filter(p=>o.includes(p.key)).map(pid);b.cls=c;
  const k=portsOf(b).filter(p=>p.tg&&was.includes(pid(p))).map(p=>p.key);if(k.length)b.off=k;else delete b.off}
function sync(){const n=sel.size;$("upSc").querySelector('[data-s="sel"]').disabled=!n;if(!n&&sc==="sel")sc="all";$("upMk").querySelectorAll("button").forEach(e=>{const on=+e.dataset.m===mk;e.classList.toggle("on",on);e.setAttribute("aria-pressed",on)});$("upSc").querySelectorAll("button").forEach(e=>{const on=e.dataset.s===sc;e.classList.toggle("on",on);e.setAttribute("aria-pressed",on)})}
$("upMk").onclick=e=>{const b=e.target.closest("button");if(b){mk=+b.dataset.m;sync()}};
$("upSc").onclick=e=>{const b=e.target.closest("button");if(b&&!b.disabled){sc=b.dataset.s;sync()}};
$("upB").addEventListener("click",sync);
["pointerup","keyup"].forEach(t=>document.addEventListener(t,()=>setTimeout(sync,0)));   // selection changes while the window is open
$("upGo").onclick=()=>{sync();const inScope=b=>sc==="all"||sel.has(b.id),byId=new Map(S.blocks.map(b=>[b.id,b])),todo=[];let skip=0;
S.blocks.forEach(b=>{const f=famOf(b.cls);if(!f||f[mk]===b.cls)return;if(!inScope(b)&&!(b.pu&&byId.has(b.pu)&&inScope(byId.get(b.pu))))return;if(!dimOk(b.cls,f[mk])){skip++;return}
if(b.pu){const p=byId.get(b.pu);if(p){const n=Math.abs(b.x-p.x)+Math.abs(b.y-p.y)+1,mx=(def(f[mk])||{}).maxApart;if(mx&&n>mx){skip++;return}}}
todo.push([b,f[mk]])});
if(!todo.length){$("upMsg").textContent=skip?"Nothing changed ("+skip+" skipped: size or underground distance).":"Nothing to change.";return}
push();todo.forEach(([b,c])=>{upSet(b,c)});sel=new Set([...sel]);all();
$("upMsg").textContent="Set "+todo.length+" part"+(todo.length>1?"s":"")+" to Mk"+(mk+1)+(skip?", "+skip+" skipped (size or underground distance).":".")};
sync()})();
