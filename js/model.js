// ---- floor model: block floors + doors (per layer). Door = 6 wide, 2 deep, 4 cells from the wall, one per 14-cell segment per side
const DOORW=6,DOFF=4,EN=["E","S","W","N"];
const dv=b=>{const d=def(b.cls);return !!(d&&d.door&&d.door.verified)};
const sideOpen=(b,ed)=>{const s=((def(b.cls)||{}).door||{}).sides;return !s||s.some(c=>(EN.indexOf(c)+(b.rot&3))%4===ed)};   // door.sides (block frame, E/S/W/N) -> world side after rot; no sides key = all sides
// door slots of floor block b on world side ed: [t0,t1] along that edge (same formula as areas()); none on the shipEnd side or on a closed side
// door.open = {sides,from,to}: no doors, the side is an open gap of the wall line; the 1-thick strip from..to (floor units along the side) is buildable (Station 2x2 C, Adapter W)
const openSide=(b,ed)=>{const o=(def(b.cls)||{}).door;return !!(o&&o.open&&o.open.sides.includes(EN[(ed-(b.rot&3)+4)&3]))};
const opSeg=(b,k)=>{const o=def(b.cls).door.open,lo=Math.max(o.from,FC*k),hi=Math.min(o.to,FC*k+FC);return hi>lo?[lo,hi]:null};
const doorTxt=b=>{const o=(def(b.cls)||{}).door;return dv(b)?"":o&&o.open?(o.open.sides.length>1?"open sides":"open side"):"doors"+" !?"};
function slotIvs(b,ed){const r=floorRect(b);if(!r||SHIPEND(b)&&ed===b.rot||!sideOpen(b,ed))return[];const d=def(b.cls),QI=d.floorInset||0,fo=fcell(b),v=ed%2===0,n=v?fo.ch:fo.cw,fl=d.door&&d.door.flush;
  if(openSide(b,ed))return Array.from({length:n},(_,k)=>opSeg(b,k)).filter(Boolean).map(([a,c])=>{const t=v?r.y:r.x;return[t+a,t+c]});
  return Array.from({length:n},(_,k)=>{const t0=(v?r.y:r.x)+FC*k+(fl?0:DOFF)-QI;return[t0,t0+DOORW]})}
// door passage between b and the floor block nb on b's world side ed: opens only where BOTH blocks have a door over the same slot (else the wall stays)
// connector classes (EA Connectors in floors.json): catalog xl = block-frame sides with a BPO_XLargeConnector (Station 2x2 C, Corridor 2x2, Elevator 2x2, Adapter W side); every other side is a LargeConnector. Only equal classes connect (a large block needs a Station Adapter to meet a normal block)
const connT=(b,ed)=>{const x=(def(b.cls)||{}).xl;return x&&x.includes(EN[(ed-(b.rot&3)+4)&3])?"X":"L"};
const cOk=(b,nb,ed)=>connT(b,ed)===connT(nb,(ed+2)%4);
function passage(b,nb,ed){if(!cOk(b,nb,ed))return false;const o=slotIvs(nb,(ed+2)%4);return slotIvs(b,ed).some(([a,c])=>o.some(([p,q])=>a<q&&p<c))}
// door-match rule (catalog doorMatch, Corner/Corridor only): a pair where either block has it needs a door over the same slot on both sides; every other pair is a plain door passage
const matchRule=(b,nb)=>!!((def(b.cls)||{}).doorMatch||(def(nb.cls)||{}).doorMatch);
// levels a block spans (catalog `levels`, EA BlockBounds height / 4; default 1): block b at level h occupies h..h+levels-1
const lvl=b=>(def(b.cls)||{}).levels||1;
// blocks b (at level L) and o share a level when their level spans intersect
const lvHit=(o,b,L)=>o.h<L+lvl(b)&&L<o.h+lvl(o);
// floor block covering cell (x,y) on level L (cell units), or undefined
function floorAt(L,x,y){return nonM().find(o=>{if(o.h!==L||!floorRect(o))return false;const c=fcell(o);return x>=c.cx&&x<c.cx+c.cw&&y>=c.cy&&y<c.cy+c.ch})}
// floor cell box of a block (cell units): shipEnd = the end opposite the ship direction (rot); else the whole footprint
function fcell(b){const o=dim(b);if(!SHIPEND(b))return{cx:b.x,cy:b.y,cw:o.w,ch:o.h};const D=DIR[b.rot&3];return{cx:b.x+(D[0]<0?o.w-1:0),cy:b.y+(D[1]<0?o.h-1:0),cw:D[0]?1:o.w,ch:D[1]?1:o.h}}
function floorRect(b){
  const d=def(b.cls);if(!d||d.nofloor)return null;   // nofloor: shipyard blocks, BPO_Dock (callers handle null)
  const o=dim(b),known=d.fw!=null&&d.fh!=null,fo=fcell(b);
  // catalog floor "14x30" for a 2x1 block: long side follows the block's long axis
  const lo=known?Math.min(d.fw,d.fh):0,hi=known?Math.max(d.fw,d.fh):0;
  const f=SHIPEND(b)?dimOf({w:d.fw,h:d.fh},b.rot):!known?{w:FC*o.w-2,h:FC*o.h-2}:o.w===o.h?dimOf({w:d.fw,h:d.fh},b.rot):o.w>o.h?{w:hi,h:lo}:{w:lo,h:hi};
  const q=d.floorInset||0;   // elevator: 12x12 buildable inside the 14x14 shell (1-cell input ring)
  // floorCenter (corridor only): strip centred in the tile with the station hull convention (station floor = tile origin, hull 1 unit outside it): top-left = tile + ((16-w)>>1) - 1
  const c=d.floorCenter?[((FC*fo.cw-f.w)>>1)-1,((FC*fo.ch-f.h)>>1)-1]:[0,0];
  return{x:fo.cx*FC+q+c[0],y:fo.cy*FC+q+c[1],w:f.w,h:f.h,known,guess:known&&!!d.floor&&d.floor.verified===false,b};
}
// real hull silhouette (shapes.js, floor frame: origin = floor top-left, rot 0 = ship side east) -> floor-unit coords of the block's floor rect, rotated by b.rot about the floor corner
// nofloor block (solar, turret, drone bay): its own tile is the shape frame (origin = tile top-left); no floor, no buildable area
const nfOut=b=>{const r=nfRect(b),i=(def(b.cls)||{}).inner;return r&&i?{...r,w:i[0],h:i[1]}:r};   // outline/label box: inner (floor-frame) size at the tile origin, like a floor block
function nfRect(b){const d=def(b.cls);if(!d||!d.nofloor||!SHAPES[d.name])return null;const o=dim(b);return{x:b.x*FC,y:b.y*FC,w:FC*o.w,h:FC*o.h,b}}
// NFQ (only no-floor blocks WITH ports or a door gap: drone bays, Command Module, Blueprint Unit, shipyards): the site draws a station floor at tile cells 0..14 (floorRect = tile origin), the real floor is 1..15 (hull wall 1 thick: Station_01 floorOrigin -7 vs hull -8). A no-floor block's shape sits in the REAL tile frame, so it is moved by the same (-NFQ,-NFQ) to line up with the neighbours as the site draws them; world frame, no rot dependence (floorRect has none).
// A block with output ports keeps its ports ON the tile edge: the shift component normal to the ports side is dropped (only the along-edge part, which centres the ports on the neighbour's door slot, stays).
const NFQ=1;
// shipyard chain: block-frame edges (shape.chain.closing keys N/S) of a Side/Core/Core Mk.2 that have NO attached block of the group (same level, same rot, footprint covers the adjacent cell) -> those edges get a closing wall
function chainOpenEdges(b){const d=def(b.cls),sh=d&&SHAPES[d.name],ch=sh&&sh.chain;if(!ch)return[];const o=dim(b),rot=b.rot&3;
  return Object.keys(ch.closing).filter(k=>{const D=DIR[(EN.indexOf(k)+rot)&3],cx=D[0]>0?b.x+o.w:D[0]<0?b.x-1:b.x,cy=D[1]>0?b.y+o.h:D[1]<0?b.y-1:b.y;
    return !S.blocks.some(n=>{if(n===b||n.h!==b.h||(n.rot&3)!==rot)return false;const nd=def(n.cls),ns=nd&&SHAPES[nd.name];if(!ns||!ns.chain||ns.chain.group!==ch.group)return false;const q=dim(n);
      return D[0]?(cy>=n.y&&cy<n.y+q.h&&cx>=n.x&&cx<n.x+q.w):(cx>=n.x&&cx<n.x+q.w&&cy>=n.y&&cy<n.y+q.h)})})}
function shapeTf(b){const fl=floorRect(b),r=fl||nfRect(b),d=def(b.cls),sh=r&&d&&SHAPES[d.name];if(!sh)return null;
  const f0=(u,v)=>{let x=u,y=v,W=b.rot&1?r.h:r.w,H=b.rot&1?r.w:r.h;for(let i=0;i<(b.rot&3);i++){[x,y]=[H-y,x];[W,H]=[H,W]}return[r.x+x,r.y+y]};   // unrotated shape-frame size: rot 1/3 swap the rotated floor's w/h
  if(fl)return{sh,f:f0,f0};
  const gp=sh.gaps&&sh.gaps.length,pt=sh.entrance&&sh.entrance.kind==="ports"&&sh.ports.length;
  if(!pt&&!gp&&sh.hatch!=="interior")return{sh,f:f0,f0};   // no ports and no door (solar, turret, armour): exact tile placement, no shift
  return{sh,f0,f:(u,v)=>{const[p,q]=f0(u,v);return[p-NFQ,q-NFQ]}}}   // f0 = unshifted (real tile frame), f = site floor model frame (Factory floor): every shaped block (ports or door gap) takes the full (-1,-1) like the neighbouring floor blocks
// dock pods (industrial dock): one per decoded port cell, x extent from arm rows; tr = shape->floor rect fn
const podsOf=(sh,tr)=>sh.ports.map(([bay,x,y])=>{const rs=sh.arms.filter(a=>(a[1]+a[3])/2>=y-.5&&(a[1]+a[3])/2<y+.5);if(!rs.length)return null;
  return{bay,x,y,q:tr(Math.min(...rs.map(a=>a[0])),y-.46,Math.max(...rs.map(a=>a[2])),y+.46)}}).filter(Boolean);
const trOf=t=>(a,c,e,g)=>{const[p,q]=t.f(a,c),[u,v]=t.f(e,g);return{x:Math.min(p,u),y:Math.min(q,v),w:Math.abs(u-p),h:Math.abs(v-q)}};
// filter slots of a dock (BPO_Dock 2, BPO_Dock_2 8): [{i,x,y,w,h}] floor units; i = index into b.df
// drone bay: the cell just inside each output port (floor units); both ports share one ore (b.rs)
function droneCells(b){const t=shapeTf(b);if(!t)return[];const d=DIR[(2+(b.rot|0))&3];
  return t.sh.ports.map(pt=>{const[px,py]=t.f(pt[1],pt[2]);return[Math.floor(px-d[0]*.5),Math.floor(py-d[1]*.5)]})}
function bayRects(b){const t=shapeTf(b);if(!t)return[];const sh=t.sh,tr=trOf(t);
  if(rsOk(b.cls)){const c=droneCells(b);if(!c.length)return[];const x=Math.min(...c.map(q=>q[0])),y=Math.min(...c.map(q=>q[1]));   // one square over both ports, i -1 = the bay's ore (b.rs)
    return[{i:-1,x,y,w:Math.max(...c.map(q=>q[0]))-x+1,h:Math.max(...c.map(q=>q[1]))-y+1}]}
  if(SHIPEND(b)){const pb=podsOf(sh,tr).filter(p=>p.bay!=null);if(!pb.length)return[];const bm=Math.max(...pb.map(p=>p.bay));return pb.map(p=>({i:bm-p.bay,...p.q}))}
  const pr=sh.props[0];if(dkN(b.cls)!==2||!pr)return[];return sh.ports.slice().sort((a,c)=>a[2]-c[2]).map((pt,i)=>({i,...tr(pr[0],pt[2]-.5,pr[2],pt[2]+.5)}))}
// dock belt roles, shared by sim.js simInit and links1 (no canvas). belts need id,x,y,rot. Map belt.id -> {v:1,f,b} void sink (f "" = any item, "?" = unknown item, matches nothing) | {s:1,f,cn,b} infinite source of item f (cn = sim container stub). b = dock block.
function dockBelts(blocks,belts,fl){
  const dkC=plcCls('BPO_Dock'),cells=new Map(),bayAt=new Map(),o=new Map();
  blocks.filter(b=>dkN(b.cls)&&(fl==null||b.h===fl)).forEach(b=>{
    if(b.cls===dkC){const e=dim({cls:b.cls,rot:b.rot||0});for(let i=0;i<e.w*FC;i++)for(let j=0;j<e.h*FC;j++)cells.set(b.h+','+(b.x*FC+i)+','+(b.y*FC+j),b)}
    bayRects(b).forEach(q=>{const k=String(((b.df||[])[q.i]||{}).item||"").replace(/^item_/i,"").toLowerCase(),f=k?Object.keys(ITEMS).find(id=>id.slice(5).toLowerCase()===k)||"?":"",bay={b,f,cn:f&&f!=="?"?{b,st:new Map([[f,{n:0,inf:true}]]),cap:null}:null};
      for(let x=Math.round(q.x);x<Math.round(q.x+q.w);x++)for(let y=Math.round(q.y);y<Math.round(q.y+q.h);y++)bayAt.set(b.h+','+x+','+y,bay)})});
  blocks.filter(b=>b.rs&&rsOk(b.cls)&&(fl==null||b.h===fl)).forEach(b=>{const t=shapeTf(b);if(!t)return;   // drone bay with a selected ore: constant source of it at each output port (the cell inside the port edge is the "bay"; no void sink)
    const f=Object.keys(ITEMS).find(id=>id.slice(5).toLowerCase()===b.rs)||"?",bay={b,f,s:1,cn:f!=="?"?{b,st:new Map([[f,{n:0,inf:true}]]),cap:null}:null};
    droneCells(b).forEach(c=>bayAt.set(b.h+','+c[0]+','+c[1],bay))});
  belts.forEach(b=>{const d=DIR[b.rot];if(!d)return;const fr=bayAt.get(b.h+','+(b.x+d[0])+','+(b.y+d[1]));
    if(fr){if(!fr.s)o.set(b.id,{v:1,f:fr.f,b:fr.b});return}   // drone bay port: a belt pointing into it carries nothing, no sink
    for(const n of [1,2]){const c=cells.get(b.h+','+(b.x+d[0]*n)+','+(b.y+d[1]*n));if(c){o.set(b.id,{v:1,f:"",b:c});return}}
    if(bayAt.has(b.h+','+b.x+','+b.y))return;
    for(const[a,e]of DIR){const nb=bayAt.get(b.h+','+(b.x+a)+','+(b.y+e));if(nb&&nb.cn){o.set(b.id,{s:1,f:nb.f,cn:nb.cn,b:nb.b});break}}});
  return o}
// entrances (Layout marks + inspector): real door slots (same geometry as areas(): per cell along each open side of the floor cell box, none on the dock's ship side)
// or, for a no-floor shaped block whose SHAPES entry says entrance.kind==="ports", the side of its output ports. Points in cell units on the footprint edge; ed = world edge 0..3 (E,S,W,N)
// real=true (Layout): TRUE block-frame positions (door slot +NFQ along the edge = middle of a station tile edge; ports on the real tile edge, f0); default = site floor model positions
function entrances(b,real){
  const d=def(b.cls),sh=d&&SHAPES[d.name],o=[];if(!d)return o;
  if(!floorRect(b)&&sh&&sh.gaps){const t=shapeTf(b);if(!t)return o;   // no-floor doors (Command Module, shipyards): one mark per gap, at the gap centre on the block edge; rot maps the block-frame side to a world side
    sh.gaps.forEach(g=>{const[p,q]=t.f0((g[1]+g[3])/2,(g[2]+g[4])/2);o.push({ed:(EN.indexOf(g[0])+(b.rot&3))%4,x:p/FC,y:q/FC,port:false})});return o}
  if(floorRect(b)&&!dv(b)&&sh&&sh.lgaps){const t=shapeTf(b);if(!t)return o;   // floored block with unverified doors: Layout marks only, at the decoded gap centres (lgaps; floor and areas() untouched)
    sh.lgaps.forEach(g=>{const[p,q]=t.f0((g[1]+g[3])/2,(g[2]+g[4])/2);o.push({ed:(EN.indexOf(g[0])+(b.rot&3))%4,x:p/FC,y:q/FC,port:false,len:Math.hypot(g[3]-g[1],g[4]-g[2])/FC})});return o}
  if(floorRect(b)&&dv(b)){const fo=fcell(b),r=floorRect(b),QI=d.floorInset||0,fl=d.door&&d.door.flush,nq=real?NFQ:0;
    for(let ed=0;ed<4;ed++){if(SHIPEND(b)&&ed===b.rot||!sideOpen(b,ed))continue;const v=ed%2===0,n=v?fo.ch:fo.cw;
      for(let k=0;k<n;k++){const c=((v?r.y:r.x)+FC*k+(fl?0:DOFF)-QI+DOORW/2+nq)/FC;   // door slot centre along the edge (cell units), same slot as areas(); real: +NFQ
        const nb=floorAt(b.h,ed===0?fo.cx+fo.cw:ed===2?fo.cx-1:fo.cx+k,ed===1?fo.cy+fo.ch:ed===3?fo.cy-1:fo.cy+k);if(nb&&nb!==b&&(matchRule(b,nb)||!cOk(b,nb,ed))&&!passage(b,nb,ed))continue;   // no matching door on the neighbour: a wall, no mark
        o.push({ed,x:ed===0?fo.cx+fo.cw:ed===2?fo.cx:c,y:ed===1?fo.cy+fo.ch:ed===3?fo.cy:c,port:false})}}
    return o}
  const t=sh&&sh.entrance&&sh.entrance.kind==="ports"&&sh.ports.length&&shapeTf(b),r=t&&(floorRect(b)||nfRect(b));if(!t)return o;
  const P=sh.ports.map(p=>(real?t.f0:t.f)(p[1],p[2])),px=P.reduce((a,p)=>a+p[0],0)/P.length,py=P.reduce((a,p)=>a+p[1],0)/P.length,
    dist=[r.x+r.w-px,r.y+r.h-py,px-r.x,py-r.y],ed=dist.indexOf(Math.min(...dist));
  o.push({ed,x:(ed===0?r.x+r.w:ed===2?r.x:px)/FC,y:(ed===1?r.y+r.h:ed===3?r.y:py)/FC,port:true});return o}
const entText=b=>{const e=entrances(b);return e.length?{kind:e[0].port?"Outputs":"Entrances",sides:[...new Set(e.map(q=>EN[q.ed]))].sort((a,c)=>EN.indexOf(a)-EN.indexOf(c))}:null};
const ENT_HINT="Arrows mark the entrances: station doors, or the output ports for blocks without doors";
const shapeRects=(b,k)=>{const t=shapeTf(b);return t?t.sh[k].map(([a,c,e,g])=>{const[p,q]=t.f(a,c),[u,v]=t.f(e,g);return{x:Math.min(p,u),y:Math.min(q,v),w:Math.abs(u-p),h:Math.abs(v-q)}}):[]};
function polyCells(sh){if(sh._pc)return sh._pc;const P=sh.polys,W=Math.ceil(Math.max(...P.flat().map(v=>v[0]))),H=Math.ceil(Math.max(...P.flat().map(v=>v[1])));const inP=(x,y)=>P.some(p=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>y)!==(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c});const ok=[],cut=[];for(let j=0;j<H;j++)for(const[arr,want]of[[ok,true],[cut,false]]){let s=-1;for(let i=0;i<=W;i++){const m=i<W&&inP(i+.5,j+.5)===want;if(m&&s<0)s=i;if(!m&&s>=0){arr.push([s,j,i,j+1]);s=-1}}}return sh._pc={ok,cut}}
function polyRects(b){const t=shapeTf(b);if(!t||!t.sh.polys||!floorRect(b))return null;const c=polyCells(t.sh),m=l=>l.map(([a,d,e,g])=>{const[p,q]=t.f(a,d),[u,v]=t.f(e,g);return{x:Math.min(p,u),y:Math.min(q,v),w:Math.abs(u-p),h:Math.abs(v-q)}});return{ok:m(c.ok),cut:m(c.cut)}}
const elvRect=b=>{const d=def(b.cls),r=d&&d.elevator&&!d.elevator.hid&&floorRect(b);return r?{x:r.x+((r.w-d.elevator.w)>>1),y:r.y+((r.h-d.elevator.h)>>1),w:d.elevator.w,h:d.elevator.h,b}:null};
let TNC=null;const tallNob=L=>{const k=SV+":"+S.blocks.length+":"+L;if(TNC&&TNC.k===k)return TNC.v;const T=areas(L,true),v=T.floors.map(r=>{const Q=((def(r.b.cls)||{}).floorInset)||0;return{x:r.x-Q,y:r.y-Q,w:r.w+2*Q,h:r.h+2*Q}}).concat(T.nfb.map(nfRect));TNC={k,v};return v};   // cached; floor + inset ring (elevator wall band) of the tall blocks from lower levels   // footprint of the tall blocks from lower levels (floor and no-floor ones): no-build on level L
function areas(L,tall){   // tall: only the multi-level blocks standing on lower levels (their walls above their base level)
  const fb=[],floors=[],doors=[],gaps=[],strips=[],blocked=[],mis=[],own=new Map(),pn=new Set();   // pn: cells of no-floor blocks with ports (dock, drone bay): a station door next to them is 1 deep (station side only)
  const inL=tall?(b=>b.h<L&&L<b.h+lvl(b)):(b=>b.h===L);
  S.blocks.forEach(b=>{if(!inL(b)||!nfRect(b))return;const sh=SHAPES[(def(b.cls)||{}).name];if(!sh||!sh.ports||!sh.ports.length)return;const c=fcell(b);for(let i=0;i<c.cw;i++)for(let j=0;j<c.ch;j++)pn.add((c.cx+i)+","+(c.cy+j))});
  S.blocks.filter(b=>inL(b)&&!isM(b)).forEach(b=>{
    const r=floorRect(b);if(!r)return;
    const f={b,d:dim(b),r};r.cuts=[[],[],[],[]];r.wcuts=[[],[],[],[]];floors.push(r);fb.push(f);   // cuts: ring floor in door slots; wcuts: band cut only where a door passage joins two blocks
    const fo=fcell(b);for(let i=0;i<fo.cw;i++)for(let j=0;j<fo.ch;j++)own.set((fo.cx+i)+","+(fo.cy+j),f);
    const e=elvRect(b);if(e)blocked.push(e);
  });
  fb.forEach(f=>{const{b,r}=f,QI=(def(b.cls)||{}).floorInset||0,fo=fcell(b);   // QI: floor inset inside the shell (elevator 1); fo: floor cell box (shipEnd: station side only)
    for(let ed=0;ed<4;ed++){if(SHIPEND(b)&&ed===b.rot||!sideOpen(b,ed))continue;   // Industrial Dock: doors on every side except the ship side (rot = ship direction); user screenshot 2026-11-07: station side 2 doors, both short ends 1 each; positions = station rule, unverified
      const v=ed%2===0,n=v?fo.ch:fo.cw;
      const op=openSide(b,ed);
      for(let k=0;k<n;k++){
        const sg=op&&opSeg(b,k);if(op&&!sg)continue;
        const nk=(ed===0?fo.cx+fo.cw:ed===2?fo.cx-1:fo.cx+k)+","+(ed===1?fo.cy+fo.ch:ed===3?fo.cy-1:fo.cy+k),nf=own.get(nk),pb=!nf&&pn.has(nk),sp=pb?1:DW;   // pb: ports block behind the door (no floor): strip = station-side column only
        const t0=(v?r.y:r.x)+(op?sg[0]:FC*k+(((def(b.cls)||{}).door||{}).flush?0:DOFF)-QI),ex=ed===0?r.x+r.w+QI:ed===2?r.x-QI-sp:t0,ey=ed===1?r.y+r.h+QI:ed===3?r.y-QI-sp:t0;
        const p=!!nf&&nf!==f&&cOk(b,nf.b,ed)&&(!matchRule(b,nf.b)||passage(b,nf.b,ed));
        if(nf&&nf!==f&&ed<2&&!cOk(b,nf.b,ed))mis.push(v?{x:(ed===0?r.x+r.w:r.x)-1,y:r.y+FC*k,w:2,h:FC}:{x:r.x+FC*k,y:(ed===1?r.y+r.h:r.y)-1,w:FC,h:2});   // connector mismatch (large block vs normal block): hint, no doorway   // real neighbour: door passage (Corner/Corridor pairs: only if it has a door over this slot too)
        if(op)strips.push(v?{x:ed===0?r.x+r.w:r.x-1,y:t0,w:1,h:sg[1]-sg[0]}:{x:t0,y:ed===1?r.y+r.h:r.y-1,w:sg[1]-sg[0],h:1});   // open gap: 1-thick strip in the wall line, buildable even next to a refused neighbour
        if(nf&&nf!==f&&!p){   // neighbour with no matching door (corridor long side, corner/dock open side): the wall stays, no door; the inset ring strip of the slot is still buildable (user 2026-11-22: elevator 1x6)
          if(QI&&!op)strips.push(v?{x:ed===0?r.x+r.w:r.x-QI,y:t0,w:QI,h:DOORW}:{x:t0,y:ed===1?r.y+r.h:r.y-QI,w:DOORW,h:QI});
          continue}
        const dl=op?sg[1]-sg[0]:DOORW;
        r.cuts[ed].push([t0,t0+dl]);
        if(p||op)r.wcuts[ed].push([t0,t0+dl]);
        if(op){if(p&&ed<2)gaps.push(v?{x:r.x+r.w,y:t0,w:2,h:dl}:{x:t0,y:r.y+r.h,w:dl,h:2});continue}   // open gap: no door object, nothing drawn or labelled as a door
           // passage between two real blocks: both walls open here
        if(p&&ed>1)continue;   // the E/S side owns the shared door (gap strip + door)
        if(p)gaps.push(v?{x:ex,y:r.y+FC*k,w:sp,h:FC}:{x:r.x+FC*k,y:ey,w:FC,h:sp});
        const key=`${L}|${fo.cx}|${fo.cy}|${EN[ed]}|${k}`;   // anchor = floor cell box (fcell): dock rot 2/3 floor is offset from the footprint anchor
        doors.push({key,open:!S.closed.includes(key),paired:!!p,ver:dv(b)&&(!p||dv(nf.b)),ed,bx:fo.cx,by:fo.cy,k,x:ex,y:ey,w:v?sp:DOORW,h:v?DOORW:sp,
          lg:p?(ed===0?`${L}|${fo.cx+fo.cw}|${Math.max(fo.cy,fcell(nf.b).cy)}|V`:`${L}|${Math.max(fo.cx,fcell(nf.b).cx)}|${fo.cy+fo.ch}|H`):null});
      }
    }
  });
  // elevator ring: inset strip (floorInset Q) inside each open door slot, same geometry as draw.js paintFloorBase
  const ring=[];floors.forEach(r=>{const Q=((def(r.b.cls)||{}).floorInset)||0;if(!Q)return;
    for(let ed=0;ed<4;ed++)r.cuts[ed].forEach(([a0,a1])=>ring.push(ed===0?{x:r.x+r.w,y:a0,w:Q,h:a1-a0}:ed===2?{x:r.x-Q,y:a0,w:Q,h:a1-a0}:ed===1?{x:a0,y:r.y+r.h,w:a1-a0,h:Q}:{x:a0,y:r.y-Q,w:a1-a0,h:Q}))});
  return{floors,doors,gaps,strips,blocked,mis,rects:floors.flatMap(r=>{const pr=polyRects(r.b);return pr?pr.ok:[r]}).concat(doors.filter(d=>d.open),strips,ring),nob:floors.flatMap(r=>{const pr=polyRects(r.b);return pr?pr.cut:[]}).concat(tall?[]:tallNob(L)),nfb:tall?S.blocks.filter(b=>inL(b)&&nfRect(b)):[]};   // a tall block from below: its footprint is no-build on this level
}
// elevator shaft (blocked 4x4 centre): machines may not overlap it
let STRICT=true;   // Settings: keep buildables on the floor (no outside / across walls); overlaps are always refused
let KEEPF=false;   // Settings: delete/replace of a block keeps the machines/belts on its floor
let NMBC=null;const nonM=()=>{const k=SV+":"+S.blocks.length;if(!NMBC||NMBC.k!==k)NMBC={k,l:S.blocks.filter(b=>!isM(b))};return NMBC.l};   // the non-machine blocks (tiles), cached: a ghost over a 130k-piece factory scanned every piece on every mouse move
const hitR=(i,e)=>i.x<e.x+e.w&&i.x+i.w>e.x&&i.y<e.y+e.h&&i.y+i.h>e.y;
function noBuild(it){const c={},ids=new Set(it.map(i=>i.id).filter(x=>x!=null));
  // a big paste into a big factory: machine cells and floor rects are looked up in a 64-cell bucket index (it was every item against every block: minutes for 4k items vs 130k blocks)
  let mIdx=null;const big=it.length*S.blocks.length>2e6;
  if(big){mIdx=new Map();S.blocks.forEach(o=>{if(!isM(o))return;const e=mItem(o);for(let bx=e.x>>6;bx<=(e.x+e.w-1)>>6;bx++)for(let by=e.y>>6;by<=(e.y+e.h-1)>>6;by++){const k=e.l+"|"+bx+"|"+by;let l=mIdx.get(k);if(!l)mIdx.set(k,l=[]);l.push(e)}})}
  const hitM=i=>{if(!mIdx)return S.blocks.find(o=>o.h===i.l&&isM(o)&&!ids.has(o.id)&&!(i.belt&&isBelt(o))&&hitR(i,mItem(o)));
    const seen=new Set();for(let bx=i.x>>6;bx<=(i.x+i.w-1)>>6;bx++)for(let by=i.y>>6;by<=(i.y+i.h-1)>>6;by++){const l=mIdx.get(i.l+"|"+bx+"|"+by);if(l)for(const e of l){if(seen.has(e))continue;seen.add(e);if(!ids.has(e.id)&&!(i.belt&&e.belt)&&hitR(i,e))return e}}return null};
  const why=i=>{const a=c[i.l]=c[i.l]||areas(i.l);
    if(a.blocked.some(e=>hitR(i,e))||a.nob.some(e=>hitR(i,e)))return"elevator shaft";
    if(i.id==null)return"";   // preview-only probes without id: shaft check only
    if(STRICT&&!onArea(i.x,i.y,i.w,i.h,a.rects))return a.rects.some(e=>hitR(i,e))?"across a wall":"off the floor";
    const o=hitM(i);return o?"overlap with "+o.cls+"@"+o.x+","+o.y:""};
  return noBuild.mode?it.map(i=>({i,why:why(i)})).filter(r=>r.why):it.some(i=>!!why(i))}
function noBuildWhy(it){noBuild.mode=1;try{return noBuild(it)}finally{noBuild.mode=0}}   // failing items [{i,why}], same rule code as noBuild
const mItem=b=>{const d=dim(b);return{cls:b.cls,rot:b.rot||0,id:b.id,x:b.x,y:b.y,w:d.w,h:d.h,l:b.h,belt:isBelt(b)}};
// refused paste/place: structured log (console, window.__placeLog, clipboard) + toast naming the first refused item. bad = noBuildWhy result
function placeRefused(bad,src,rot,flip,n,items,anchor){
  const log={t:Date.now(),when:new Date().toISOString(),src,rot,flip,blocks:n,items,first10:bad.slice(0,10).map(r=>({cls:r.i.cls,x:r.i.x,y:r.i.y,h:r.i.l,w:r.i.w,hh:r.i.h,rot:r.i.rot,why:r.why})),anchor,strict:STRICT,sBlocks:S.blocks.length};
  console.warn("[PLACE-REFUSED] "+JSON.stringify(log));
  (window.__placeLog=window.__placeLog||[]).push(log);if(window.__placeLog.length>20)window.__placeLog.shift();
  const f=log.first10[0],m="Cannot build here: "+f.cls+" @"+f.x+","+f.y+" "+f.why+" (rot "+rot+")";
  toast(m);
  try{navigator.clipboard.writeText(JSON.stringify(log,null,1)).then(()=>toast(m+" - log copied"),()=>{})}catch(e){}
}
const placeOk=(src,rot,flip,n,items)=>console.log("[PLACE-OK] "+JSON.stringify({src,rot,flip,blocks:n,items}));
const NOBUILD="Cannot build here: overlap, elevator shaft, or off the floor / across a wall";
const RIDX=new WeakMap();
function onArea(x,y,w,h,R){
  if(R.length>300){let g=RIDX.get(R);if(!g){g=new Map();R.forEach(r=>{for(let bx=r.x>>6;bx<=(r.x+r.w-1)>>6;bx++)for(let by=r.y>>6;by<=(r.y+r.h-1)>>6;by++){const k=bx+","+by;let l=g.get(k);if(!l)g.set(k,l=[]);l.push(r)}});RIDX.set(R,g)}
    for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++){const l=g.get((i>>6)+","+(j>>6));if(!l||!l.some(r=>i>=r.x&&i<r.x+r.w&&j>=r.y&&j<r.y+r.h))return false}
    return true}
  for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++)
    if(!R.some(r=>i>=r.x&&i<r.x+r.w&&j>=r.y&&j<r.y+r.h))return false;
  return true;
}
const outside=(b,R)=>{const d=dim(b);return !onArea(b.x,b.y,d.w,d.h,R)};
const WARN="Not fully on the buildable floor (block floors + open doors). Allowed, but may not work in game";
// underground belts: entrance+exit = two UG machines of the same class/height/rotation on one line. Per line, sorted along the flow, pair 1+2, 3+4 ...
// (skip a tile whose follower is too far when the next one is in range). n = cells entrance..exit inclusive; the game limit is d.maxApart (Mk max length).
// explicit pu (partner id, set when the player places entrance+exit, pasted, or imported) wins, so nested / overlapping pairs follow the order they were drawn
function ugPairs(ms){
  const g=new Map(),out=[],byId=new Map(),used=new Set();
  ms.forEach(u=>{const d=def(u.cls);if(d&&d.category==="Undergrounds")byId.set(u.id,u)});
  byId.forEach(u=>{
    const t=byId.get(u.pu);if(!t||t.pu!==u.id||used.has(u.id)||used.has(t.id)||t.cls!==u.cls||t.h!==u.h||t.rot!==u.rot)return;
    const[dx,dy]=DIR[u.rot];if(dx?t.y!==u.y:t.x!==u.x)return;const n=dx?(t.x-u.x)*dx+1:(t.y-u.y)*dy+1;if(n<2)return;
    used.add(u.id);used.add(t.id);out.push({u,t,n,max:def(u.cls).maxApart});
  });
  ms.forEach(u=>{if(used.has(u.id))return;const d=def(u.cls);if(!d||d.category!=="Undergrounds")return;const[dx]=DIR[u.rot],k=[u.cls,u.h,u.rot,dx?u.y:u.x].join("|");(g.get(k)||g.set(k,[]).get(k)).push(u)});
  g.forEach(l=>{
    const[dx,dy]=DIR[l[0].rot],pos=u=>dx?u.x*dx:u.y*dy,mx=def(l[0].cls).maxApart;l.sort((a,b)=>pos(a)-pos(b));
    for(let i=0;i+1<l.length;i++){
      const n=pos(l[i+1])-pos(l[i])+1;
      if(n>mx&&i+2<l.length&&pos(l[i+2])-pos(l[i+1])+1<=mx)continue;
      out.push({u:l[i],t:l[i+1],n,max:mx});i++;
    }
  });
  return out;
}
// add the partner of every selected underground to the id Set (move / rotate / numeric edit keep pairs together); returns the same Set
function ugMates(ids){ugPairs(S.blocks.filter(isM)).forEach(({u,t})=>{if(ids.has(u.id)||ids.has(t.id)){ids.add(u.id);ids.add(t.id)}});return ids}
// new {x,y,rot} for both halves of b's tunnel turned to `rot`: entrance stays, exit swings round it keeping the length; null when b has no partner
function ugSpin(b,rot){const p=ugPairs(S.blocks.filter(isM)).find(q=>q.u.id===b.id||q.t.id===b.id);if(!p)return null;const r=rot&3,d=DIR[r];
  return new Map([[p.u.id,{x:p.u.x,y:p.u.y,rot:r}],[p.t.id,{x:p.u.x+d[0]*(p.n-1),y:p.u.y+d[1]*(p.n-1),rot:r}]])}
// copies carry oid (source id): remap pu to the copied partner, drop it when the partner was not copied
function ugRelink(nb){const m=new Map(nb.map(b=>[b.oid,b.id]));nb.forEach(b=>{if(b.pu!=null){if(m.has(b.pu))b.pu=m.get(b.pu);else delete b.pu}delete b.oid});return nb}
let UWC=null;
function ugWarn(){
  if(LKP&&UWC&&UWC.k===PK)return UWC.v;
  const out=new Map();
  ugPairs(S.blocks.filter(isM)).forEach(({u,t,n,max})=>{if(n>max)out.set(u.id,{n,max,to:t})});
  if(LKP)UWC={k:PK,v:out};
  return out;
}
// export guard: a tunnel longer than its belt tier cannot exist in the game and Blueprint Unit refuses the whole job ("underground too long").
// Such pairs come from tiles paired across a missing exit (ugPairs pairs a tile with the next one on its line); the canvas already shows them red (ugWarn).
// Text for the export / save messages, "" = fine.
function ugOverText(){
  const w=ugWarn(),lo=ugLone(),o=[];
  if(lo.length)o.push(lo.length+" underground belt"+(lo.length>1?"s have":" has")+" no partner (first at cell "+lo[0].x+","+lo[0].y+"). The game cannot build it and Blueprint Unit refuses it. Add the missing entrance or exit, or delete the red belt"+(lo.length>1?"s":"")+".");
  if(w.size){const [id,v]=w.entries().next().value,u=S.blocks.find(b=>b.id===id);
    o.push(w.size+" underground tunnel"+(w.size>1?"s are":" is")+" longer than the belt tier allows"+(u?" (first at cell "+u.x+","+u.y+": "+v.n+" > "+v.max+")":"")+". The game cannot build it and Blueprint Unit refuses it. Delete or shorten the red tunnel"+(w.size>1?"s":"")+".")}
  return o.join(" ")
}
// undergrounds with no partner (entrance without exit, or an exit left alone): red on the canvas, block export. The entrance being placed right now (ugPend) is not flagged yet.
let ULC=null;
function ugLone(){
  const pend=typeof ugPend!=="undefined"&&ugPend?ugPend.id:-1,k=PK+"|"+pend;
  if(LKP&&ULC&&ULC.k===k)return ULC.v;
  const ms=S.blocks.filter(isM),paired=new Set(ugPairs(ms).flatMap(({u,t})=>[u.id,t.id]));
  const v=ms.filter(b=>{const d=def(b.cls);return d&&d.category==="Undergrounds"&&!paired.has(b.id)&&b.id!==pend});
  if(LKP)ULC={k,v};
  return v;
}
// ---- ports: {face N/E/S/W relative to machine rotation, index along face, enabled}; layout per type (guessed), enabled per placed machine (b.off = disabled keys, b.xp = unknown pass-through)
const FN=["N","E","S","W"],NRM=[[0,-1],[1,0],[0,1],[-1,0]];
function portsOf(b){
  const d=def(b.cls);let L=d&&d.portsLayout,ox=b.x,oy=b.y,W=d&&d.w,H=d&&d.h;
  if(d&&d.elevator){const r=floorRect(b);if(!r)return[];L=d.elevator.portsLayout;ox=r.x;oy=r.y;W=r.w;H=r.h}   // elevator: belt ports on the inner wall of the 12x12 floor; the cell outside a port is the input ring
  if(!L||!Array.isArray(L.ports))return[];
  const off=b.off||[],o=[];
  L.ports.forEach((q,i)=>{
    const f=q.face,fi=FN.indexOf(f);if(fi<0)return;
    const len=fi&1?H:W,ET=DOFF-((d&&d.floorInset)||0),c=q.pos==='start'?ET:q.pos==='end'?ET+DOORW-1:Math.max(0,Math.min(len-1,(parseInt(q.pos,10)||1)-1));   // door slot ends (elevator)
    let x=fi===1?W-1:fi===3?0:c,y=fi===2?H-1:fi===0?0:c,w=W,h=H,nx=NRM[fi][0],ny=NRM[fi][1];
    if(q.pos==='cell'){x=q.cx;y=q.cy}   // explicit floor cell (2x2 elevator: platform-edge cell of each bar)
    let ix=0,iy=0;const is=q.pos==='start'?-1:1;if(q.pos==='cell'){ix=-nx;iy=-ny}else if(fi&1)iy=is;else ix=is;   // elevator io: unit step of a belt entering the port along the wall (N/S: start -1,0 end 1,0; E/W: start 0,-1 end 0,1)
    for(let r=0;r<(b.rot&3);r++){[x,y]=[h-1-y,x];[w,h]=[h,w];[nx,ny]=[-ny,nx];[ix,iy]=[-iy,ix]}
    // splitter input (back) face is not a game port: never toggleable, always enabled
    const key=f+i,tg=!!L.toggleable&&!(q.dir==="in"&&isSplitterCls(b.cls));o.push({key,f,i,pos:q.pos,dir:q.dir||null,tg,en:!tg||!off.includes(key),pr:tg&&hasPrio(b.cls)&&q.dir==="out"&&!!b.pr&&b.pr[0]===prIdx(b,{f,pos:q.pos}),wf:(fi+(b.rot&3))%4,x:ox+x,y:oy+y,nx,ny,line:!!L.line,io:d&&d.elevator?[ix,iy]:null});
  });
  return o;
}
// estimate over ALL levels, cached PER LEVEL (a placement only recomputes the level it touched, plus levels whose elevator inflow changed): an elevator input forwards what its belt carries to the same port on the levels above/below (same rule as the sim: even split over existing outputs); passes repeat until the flow stops changing
const sh=s=>{let h=0;s=String(s);for(let i=0;i<s.length;i++)h=(Math.imul(h,31)+s.charCodeAt(i))|0;return h};
const lvHash=()=>{const m=new Map(),cl=sh(JSON.stringify(S.closed||[])+JSON.stringify(OV||{}));   // OV = rate overrides (Settings)
  S.blocks.forEach(b=>{let h=m.has(b.h)?m.get(b.h):cl;h=(Math.imul(h,31)+b.id+b.x*7+b.y*13+b.rot*19+(b.pid|0)*23+(b.mid|0)*29+(b.off?sh(b.off.join()):0)+(b.rec?sh(b.rec):0)+(b.df?sh(JSON.stringify(b.df)):0)+sh(b.cls))|0;
    if(b.ct)b.ct.forEach(x=>{h=(Math.imul(h,31)+(+x.n||0)+(x.inf?7:0)+sh(x.item))|0});m.set(b.h,h)});return m};
const L1M=new Map();
const links1c=(l,inj,hk)=>{const ik=inj&&inj.length?inj.map(x=>x.id+x.item+r2(x.rate)).join():"",k=(hk.get(l)||0)+"|"+ik+"|"+LK,c=L1M.get(l);
  if(c&&c.k===k)return c.res;const res=links1(l,inj);L1M.set(l,{k,res});return res};
let LKM=null,LKI=new Map(),LKS="";   // LKI/LKS: elevator injection of the last full pass (seed for the next, so an unchanged flow costs one pass)
function links(L){
  const hk=lvHash(),k=[...hk].join(";")+"|"+LK;if(LKM&&LKM.k===k&&LKM.res.has(L))return LKM.res.get(L);
  const res=linksAll(L,hk);LKM={k,res};return res.get(L);
}
// elevator transfer, shared by links and theoProd: per port, all input loads (every level) go to ALL levels with an output belt on that port: equal share, each output capped at its belt speed, the unused part goes to outputs with room left
function elvInject(lv,Kf,ldf,prev){   // prev: the injection the Kf results were built with (their belt loads include it)
  const by=new Map(),inj=new Map(lv.map(l=>[l,[]])),sig=[];
  lv.forEach(l=>Kf(l).elvIn.forEach(({k,id})=>{const ld=ldf(l,id);if(!ld)return;
    let e=by.get(k);if(!e)by.set(k,e={src:[],outs:[]});e.src.push({l,items:ld.items})}));
  lv.forEach(h=>{const K=Kf(h);K.elvOut.forEach((id,k)=>{const e=by.get(k);if(!e)return;const bl=K.belts.find(b=>b.id===id);const cap=(bl&&beltMax(bl))||Infinity,ld=K.load.get(id),tot=ld?[...ld.items.values()].reduce((a,v)=>a+v,0):0,pj=((prev&&prev.get(h))||[]).filter(x=>x.id===id).reduce((a,x)=>a+x.rate,0);   // room = belt speed minus what the belt already carries from its own sources
    e.outs.push({h,id,room:Math.max(0,cap-Math.max(0,tot-pj))})})});
  by.forEach((e,k)=>{const got=new Map();   // a source level never feeds its own output belt (same as the sim)
    e.src.forEach(({l,items})=>items.forEach((v,item)=>{
      let left=v,act=e.outs.filter(o=>o.h!==l&&o.room>1e-9);
      while(left>1e-9&&act.length){const sh=left/act.length;let used=0;
        act.forEach(o=>{const g=Math.min(sh,o.room);o.room-=g;used+=g;const q=o.h+"|"+item;got.set(q,{o,item,g:(got.has(q)?got.get(q).g:0)+g})});
        left-=used;act=act.filter(o=>o.room>1e-9);if(used<1e-9)break}}));
    got.forEach(({o,item,g})=>{inj.get(o.h).push({id:o.id,item,rate:g});sig.push(o.h+k+item+r2(g))})});
  return{inj,sig};
}
function linksAll(L,hk){
  const lv=[...new Set(S.blocks.map(b=>b.h))];if(!lv.includes(L))lv.push(L);
  let res=new Map(lv.map(l=>[l,links1c(l,LKI.get(l)||null,hk)])),prev=LKS,used=LKI;
  if(!lv.some(l=>res.get(l).elvIn.length)){LKI=new Map();LKS="";return res}
  for(let pass=0;pass<Math.min(lv.length,6);pass++){
    const{inj,sig}=elvInject(lv,l=>res.get(l),(l,id)=>res.get(l).load.get(id),used);used=inj;
    const sg=sig.join();if(sg===prev)break;prev=sg;LKI=inj;LKS=sg;
    res=new Map(lv.map(l=>[l,links1c(l,inj.get(l),hk)]));
  }
  return res;
}
// ports drawn as bars: splitter input (back) face is not a port, so no bar (draw.js draws a neutral chevron there)
const barPorts=b=>portsOf(b).filter(p=>!(p.dir==="in"&&isSplitterCls(b.cls)));
const setAllPorts=(b,on)=>{const k=portsOf(b).filter(p=>p.tg).map(p=>p.key);if(on)delete b.off;else b.off=k;clrPrio(b)};
const togglePort=(b,k)=>{if(!portsOf(b).some(p=>p.key===k&&p.tg))return;const o=b.off||[];b.off=o.includes(k)?o.filter(q=>q!==k):o.concat(k);clrPrio(b)};
// splitter/balancer output priority (exclusive, stored face-based as b.pr=[index in SPL_FACES,-1]); a disabled port cannot keep it. prioB is kept as imported.
const clrPrio=b=>{if(hasPrio(b.cls)&&b.pr&&portsOf(b).some(p=>p.pr&&!p.en))delete b.pr};
const togglePrio=(b,k)=>{const p=hasPrio(b.cls)&&portsOf(b).find(p=>p.key===k&&p.tg&&p.en&&p.dir==="out");if(!p)return;if(p.pr)delete b.pr;else b.pr=[prIdx(b,p),b.pr?b.pr[1]:-1]};
function portAt(p){
  const s=sc();if(s<14)return null;
  const fx=(p.x-V.ox)/s,fy=(p.y-V.oy)/s;let best=null,bd=9;
  S.blocks.forEach(b=>{if(b.h!==layer)return;barPorts(b).filter(q=>q.tg).forEach(q=>{
    const ex=q.x+.5+q.nx*.5,ey=q.y+.5+q.ny*.5,dn=(fx-ex)*q.nx+(fy-ey)*q.ny,dt=q.nx?fy-ey:fx-ex;
    if(dn>=-.35&&dn<=.25&&Math.abs(dt)<=.35){const dd=Math.hypot(fx-ex,fy-ey);if(dd<bd){bd=dd;best={b,p:q}}}
  })});
  return best;
}
// splitter/balancer output split, demand-limited water-filling: F = flow in, L[j] = what output j can still take downstream, pj = priority output index or -1. Priority first (min(F,L)); the rest get an equal share, outputs below their share take their L, the surplus is re-shared.
function splitShare(F,L,pj){
  const res=L.map(()=>0);let rem=F,free=L.map((_,j)=>j);
  if(pj>=0){res[pj]=Math.min(rem,L[pj]);rem-=res[pj];free=free.filter(j=>j!==pj)}
  while(free.length&&rem>1e-9){
    const sh=rem/free.length,low=free.filter(j=>L[j]<sh);
    if(!low.length){free.forEach(j=>res[j]+=sh);break}
    low.forEach(j=>{res[j]+=L[j];rem-=L[j]});free=free.filter(j=>L[j]>=sh);
  }
  return res;
}
// ctx (links1 only): {acc(beltId,item) = downstream acceptance limit, pr = Map(splitter input belt -> priority output belt)}. Without ctx (sim.js) the old even split stays.
function flowLoad(next,src,cap,sp,ctx,dk0){
  const o=new Map();
  const add=(i,item,rate)=>{let e=o.get(i);if(!e){e={items:new Map(),tot:0,cap:cap.get(i)||null,util:null,mixed:false};o.set(i,e)}
    e.items.set(item,(e.items.get(item)||0)+rate);e.tot+=rate};
  // One pass in topological order: every belt / splitter sums ALL its inflow first, then splits once (a splitter's outs array = one node, so a balancer's in-belts merge).
  // Order = reverse DFS postorder from the sources; a flow that would go back to an earlier node (belt loop) is dropped.
  const dk=ctx&&ctx.dk||dk0,gi=new Map();   // gi: splitter group (outs array) -> its in-belts
  const grp=i=>{const g=sp&&sp.get(i);return g&&g.length?g:null};
  const succ=n=>{if(Array.isArray(n))return n;const g=grp(n);if(g){if(!gi.has(g))gi.set(g,[]);gi.get(g).push(n);return[g]}const t=next.get(n);return t==null?[]:[t]};
  const order=[],mark=new Set();
  [...new Set(src.map(s=>s.id))].sort((a,b)=>a-b).forEach(id=>{if(mark.has(id))return;mark.add(id);const st=[[id,succ(id),0]];   // sorted roots: which loop edge is cut never depends on src order
    while(st.length){const f=st[st.length-1];if(f[2]<f[1].length){const c=f[1][f[2]++];if(!mark.has(c)){mark.add(c);st.push([c,succ(c),0])}}else{order.push(f[0]);st.pop()}}});
  order.reverse();const pos=new Map(order.map((n,i)=>[n,i]));
  const inf=new Map(),put=(n,item,r)=>{let m=inf.get(n);if(!m){m=new Map();inf.set(n,m)}m.set(item,(m.get(item)||0)+r)};
  const rm=new Map(),rej=(n,item)=>{   // chain of plain belts ends in a dock void with another filter item: nothing flows (up to the last splitter)
    if(!dk)return false;const k0=n+"|"+item;if(rm.has(k0))return rm.get(k0);
    const ch=new Set();let i=n,r=false;while(i!=null&&!ch.has(i)){if(grp(i))break;ch.add(i);if(next.get(i)==null){const f=dk.has(i)&&dk.get(i);r=!!(f&&f!==item);break}i=next.get(i)}
    ch.forEach(j=>rm.set(j+"|"+item,r));return r};
  src.forEach(({id,item,rate})=>put(id,item,rate));
  order.forEach(n=>{const m=inf.get(n);if(!m)return;
    if(Array.isArray(n)){   // splitter group: split the summed inflow of each item once
      const ins=gi.get(n);
      const fw=n.map(b=>pos.get(b)>pos.get(n)),nf=fw.filter(Boolean).length;   // an output that loops back to an earlier node takes no share
      m.forEach((T,item)=>{
        const sh=ctx?splitShare(T,n.map((b,j)=>fw[j]?ctx.acc(b,item):0),n.indexOf(ctx.pr.get(ins[0]))):n.map((b,j)=>fw[j]?T/nf:0);
        const got=sh.reduce((a,b)=>a+b,0);if(!(got>1e-9))return;
        ins.forEach(b=>{const r=inf.get(b)&&inf.get(b).get(item);if(r)add(b,item,r*got/T)});   // input belts carry only what the outputs take
        n.forEach((b,j)=>{if(sh[j]>1e-9)put(b,item,sh[j])})});
      return}
    const g=grp(n),t=next.get(n);
    m.forEach((r,item)=>{
      if(g){if(pos.get(g)>pos.get(n))put(g,item,r);else add(n,item,r);return}   // splitter in-belt: the group adds its load (back into an already split group: loop, stop here)
      if(rej(n,item))return;
      add(n,item,r);if(t!=null&&pos.get(t)>pos.get(n))put(t,item,r)})});
  o.forEach(e=>{e.mixed=e.items.size>1;e.util=e.cap?e.tot/e.cap:null});
  return o;
}
const r2=v=>Math.round(v*100)/100;
function storeInfo(m,K){
  const st=(def(m.cls)||{}).stats||{},slots=st.StoresItems||null,stack=st.StackSize||null,ct=m.ct||[];
  const inM=new Map(),outM=new Map();
  K.push.forEach(x=>{if(x.m!==m)return;const l=K.load.get(x.belt.id);if(l)l.items.forEach((v,k)=>inM.set(k,(inM.get(k)||0)+v))});
  K.pull.forEach(x=>{if(x.m===m)outM.set(x.item,(outM.get(x.item)||0)+x.rate)});
  const keys=new Set([...ct.map(x=>x.item),...inM.keys(),...outM.keys()]);
  const rows=[...keys].map(k=>{const c=ct.find(x=>x.item===k)||{n:0,inf:false},i=r2(inM.get(k)||0),o=r2(outM.get(k)||0),net=r2(i-o);
    return{item:k,n:c.n,inf:!!c.inf,in:i,out:o,net,toEmpty:!c.inf&&net<0&&c.n>0?r2(c.n/-net):null}});
  const sum=f=>r2(rows.reduce((a,r)=>a+r[f],0)),fin=rows.filter(r=>!r.inf);
  const have=fin.reduce((a,r)=>a+r.n,0),used=stack?fin.reduce((a,r)=>a+Math.ceil(r.n/stack),0):null,cap=slots&&stack?slots*stack:null,net=sum("net");
  return{slots,stack,used,cap,have,rows,in:sum("in"),out:sum("out"),net,toFull:cap&&net>0&&have<cap?r2((cap-have)/net):null};
}
const supplySt=(need,have)=>!(have>0)?"none":have+1e-9>=need?"ok":"short";
function supplyRows(m,K){const r=recOf(m),s=K.sup.get(m.id)||new Map();return r?r.i.map(x=>{const need=pm(x[1],r.t)||0,have=r2(s.get(x[0])||0);return{item:x[0],need,have,st:supplySt(need,have)}}):[]}
const machRate=(m,K)=>{const r=recOf(m),v=r?pm(r.o[1],r.t):null;if(v==null)return null;const f=K.f&&K.f.has(m.id)?K.f.get(m.id):1;return{full:v,f,act:r2(v*f)}};   // actual = recipe rate x utilisation
const dutyCls=f=>f>=1-1e-9?"dty-ok":f>0?"dty-part":"dty-zero";
const runTxt=mr=>mr.f>=1-1e-9?"running 100%":mr.f>0?"running "+Math.round(mr.f*100)+"% ("+mr.act+" of "+mr.full+" /min)":"stopped: no supply";   // plain text of machRate result
const runHtml=mr=>{const c=n=>`<span class="${dutyCls(mr.f)}">${n}</span>`;return mr.f>=1-1e-9?"running "+c("100%"):mr.f>0?"running "+c(Math.round(mr.f*100)+"%")+" ("+c(mr.act)+" of "+mr.full+" /min)":"stopped: no supply ("+c(0)+" of "+mr.full+" /min)"};   // runTxt with only the numbers in the duty colour
// ---- informational link model (floor view, one layer; no rules, nothing blocked)
let LK=false;
const isBelt=b=>{const d=def(b.cls);return !!(d&&d.directional&&(d.category==="Conveyors"||d.category==="Undergrounds"))};
const isStore=b=>!!(isM(b)&&def(b.cls)&&def(b.cls).category==="Storage");
const ctFirst=b=>(b.ct||[]).find(x=>x.inf||x.n>0)||null;
const nameOf=b=>{const d=def(b.cls);return (d?lab(d):shortCls(b.cls))+" @"+b.x+","+b.y};
function links1(L,inj){
  const ms=S.blocks.filter(b=>b.h===L&&isM(b)),belts=ms.filter(isBelt),occ=new Map();
  ms.forEach(b=>{const d=dim(b);for(let i=0;i<d.w;i++)for(let j=0;j<d.h;j++)occ.set((b.x+i)+","+(b.y+j),b)});
  // 0) splitter/balancer OUTPUT port touching another machine's matching enabled port directly (no belt between): synthetic 1-cell belt (negative id, never in S.blocks) so sim + estimate treat it as a belt
  const vb=[],elvP=S.blocks.filter(b=>b.h===L&&!isM(b)&&def(b.cls)&&def(b.cls).elevator).flatMap(e=>portsOf(e).filter(q=>q.en).map(q=>({t:e,q})));   // elevator ports are not in occ: matched here
  const vr=v=>DIR.findIndex(d=>d[0]===v[0]&&d[1]===v[1]);
  ms.forEach(sp=>{const c=(def(sp.cls)||{}).category;if(c!=="Splitters"&&c!=="Balancers")return;
    portsOf(sp).forEach(p=>{if(!p.en)return;const tx=p.x+p.nx,ty=p.y+p.ny,t=occ.get(tx+","+ty);
      if(!t){   // splitter face on an elevator port edge: output face pushes along the wall (elevator io = input); input (back) face takes the elevator output (flow = its own into direction, not io)
        elvP.forEach(({t:e,q})=>{if(q.x!==tx||q.y!==ty||q.nx!==-p.nx||q.ny!==-p.ny)return;
          const rot=p.dir==="in"?vr([-p.nx,-p.ny]):vr(q.io);
          vb.push({v:{id:-(sp.id*4+p.i+1),cls:"__v",x:tx,y:ty,h:L,rot},sp,p,t:e,q})});return}
      if(t===sp||isBelt(t))return;
      const pull=p.dir==="in";   // input (back) face on a container/machine port pulls from it (game-tested 2026-12-01), like an output face pushes; splitter-to-splitter is linked from the output side
      if(pull&&["Splitters","Balancers"].includes((def(t.cls)||{}).category))return;
      const q=portsOf(t).find(q=>q.en&&(pull?q.dir!=="in":q.dir!=="out")&&q.x===tx&&q.y===ty&&q.nx===-p.nx&&q.ny===-p.ny);if(!q)return;
      vb.push({v:{id:-(sp.id*4+p.i+1),cls:"__v",x:tx,y:ty,h:L,rot:pull?vr([-p.nx,-p.ny]):vr([p.nx,p.ny]),cap:beltMax(sp)},sp,p,t,q})})});
  vb.forEach(e=>belts.push(e.v));
  // underground belts have ONE input (behind the entrance) and ONE output (front of the exit): other contacts never link
  const upr=ugPairs(belts),uEn=new Set(upr.map(q=>q.u.id)),uEx=new Set(upr.map(q=>q.t.id));
  const ugBad=(t,nx,ny)=>{const d=DIR[t.rot];return uEn.has(t.id)&&!(nx===d[0]&&ny===d[1])||uEx.has(t.id)&&!(nx===-d[0]&&ny===-d[1])};   // (nx,ny) = port normal pointing from the machine into belt cell t
  const o={ports:[],off:[],flow:[],ug:[],nb:new Map(),mach:new Map()};
  const nb=(a,b,k,p)=>{if(!o.nb.has(a.id))o.nb.set(a.id,[]);const l=o.nb.get(a.id);let e=l.find(e=>e.b===b&&e.k===k);if(!e){e={b,k,ps:[]};l.push(e)}if(p)e.ps.push(p)};
  const par=new Map(belts.map(b=>[b.id,b.id])),root=i=>{while(par.get(i)!==i)i=par.get(i);return i},uni=(a,b)=>par.set(root(a.id),root(b.id));
  // 1) machine <-> belt: only an ENABLED port facing a belt cell links; a disabled one facing a belt only gets a red tick
  ms.filter(m=>!isBelt(m)).concat(S.blocks.filter(b=>b.h===L&&!isM(b)&&def(b.cls)&&def(b.cls).elevator)).forEach(m=>portsOf(m).forEach(p=>{
    const bx=p.x+p.nx,by=p.y+p.ny,t=occ.get(bx+","+by);if(!t||t===m||!isBelt(t)||ugBad(t,p.nx,p.ny))return;
    const e={b:t,m,bx,by,mx:p.x,my:p.y,port:p};
    if(p.en){o.ports.push(e);nb(t,m,"port",p);nb(m,t,"port",p)}else o.off.push(e);
  }));
  vb.forEach(({v,sp,p,t,q})=>{o.ports.push({b:v,m:sp,bx:v.x,by:v.y,mx:p.x,my:p.y,port:p},{b:v,m:t,bx:v.x,by:v.y,mx:q.x,my:q.y,port:q})});
  // 2) belt -> belt in facing direction (chain / T-join merge)
  const inc=new Map(),fl=[];
  belts.forEach(u=>{const t=occ.get((u.x+DIR[u.rot][0])+","+(u.y+DIR[u.rot][1]));
    if(t&&t!==u&&isBelt(t)&&t.rot!==(u.rot+2)%4&&!uEn.has(u.id)&&!uEx.has(t.id)&&!(uEn.has(t.id)&&t.rot!==u.rot)){fl.push({u,t});inc.set(t.id,(inc.get(t.id)||0)+1)}});
  fl.forEach(({u,t})=>{const side=t.rot!==u.rot;o.flow.push({u,t,merge:side&&inc.get(t.id)>1});uni(u,t);nb(u,t,"out");nb(t,u,"in")});
  // 3) underground pairs (ugPairs, same as the length warning)
  ugPairs(belts).forEach(({u,t})=>{o.ug.push({u,t});uni(u,t);nb(u,t,"pair");nb(t,u,"pair")});
  // chain -> machines
  belts.forEach(b=>{const r=root(b.id);if(!o.mach.has(r))o.mach.set(r,new Set())});
  o.ports.forEach(p=>o.mach.get(root(p.b.id)).add(p.m));
  const dkB=dockBelts(S.blocks,belts,L),dkV=new Map();   // docks: void belts count as a machine at the chain end (not a dead end), source belts below
  dkB.forEach((r,id)=>{if(r.v){o.mach.get(root(id)).add(r.b);dkV.set(id,r.f)}});
  o.chainMachines=b=>isBelt(b)?[...(o.mach.get(root(b.id))||[])]:[...new Set((o.nb.get(b.id)||[]).filter(e=>e.k==="port").flatMap(e=>[...o.mach.get(root(e.b.id))]))].filter(m=>m!==b);
  const nx=new Map(),src=[],cp=new Map();
  belts.forEach(b=>cp.set(b.id,beltMax(b)));
  o.flow.forEach(({u,t})=>nx.set(u.id,t.id));
  o.ug.forEach(({u,t})=>nx.set(u.id,t.id));
  const live=e=>[...o.mach.get(root(e.b.id))].some(m=>m!==e.m);   // belt chain reaches another machine; a dead end carries nothing and takes no share
  const oc=new Map();o.ports.forEach(e=>{if(!recOf(e.m)||!live(e))return;const d=DIR[e.b.rot],p=e.port;if(!(d[0]===-p.nx&&d[1]===-p.ny))oc.set(e.m.id,(oc.get(e.m.id)||0)+1)});   // output belts per machine: the recipe rate is shared equally between them
  o.ports.forEach(e=>{const r=recOf(e.m);if(!r||!live(e))return;const d=DIR[e.b.rot],p=e.port;if(d[0]===-p.nx&&d[1]===-p.ny)return;   // belt feeding INTO this machine carries no output
    const v=pm(r.o[1],r.t)/oc.get(e.m.id);if(v)src.push({id:e.b.id,item:r.o[0],rate:v,m:e.m.id})});
  o.pull=[];o.push=[];
  (inj||[]).forEach(x=>src.push(x));   // elevator transfers from other levels (see links)
  o.ports.forEach(e=>{if(!isStore(e.m))return;const d=DIR[e.b.rot],p=e.port;
    if(!(d[0]===-p.nx&&d[1]===-p.ny)){const it=ctFirst(e.m),c=beltMax(e.b);if(it&&c){src.push({id:e.b.id,item:it.item,rate:c});o.pull.push({m:e.m,belt:e.b,item:it.item,rate:c})}}
    else if(d[0]===-p.nx&&d[1]===-p.ny)o.push.push({m:e.m,belt:e.b})});
  dkB.forEach((r,id)=>{if(!r.s)return;const bl=belts.find(b=>b.id===id),c=beltMax(bl);if(c){src.push({id,item:r.f,rate:c});o.pull.push({m:r.b,belt:bl,item:r.f,rate:c})}});   // belt beside a filtered bay pulls the filter item at belt speed
  o.elvIn=[];o.elvOut=new Map();   // elevator ports on this level: input belt (key, belt id), output belt key -> belt id
  o.ports.forEach(e=>{if(!(def(e.m.cls)||{}).elevator)return;const p=e.port,d=DIR[e.b.rot],k=[e.m.x,e.m.y,p.key].join();
    if(d[0]===p.io[0]&&d[1]===p.io[1])o.elvIn.push({k,id:e.b.id});else o.elvOut.set(k,e.b.id)});
  o.nx=nx;o.cp=cp;o.belts=belts;o.chain=id=>root(id);   // for the simulation snapshot
  const spR=new Map(),sp=new Map();
  o.ports.forEach(e=>{const c=(def(e.m.cls)||{}).category;if(c!=="Splitters"&&c!=="Balancers")return;const d=DIR[e.b.rot],p=e.port;
    let r=spR.get(e.m.id);if(!r){r={ins:[],outs:[]};spR.set(e.m.id,r)}
    if(d[0]===-p.nx&&d[1]===-p.ny&&p.dir!=="out")r.ins.push(e.b.id);else if(!(d[0]===-p.nx&&d[1]===-p.ny)&&p.dir!=="in"){r.outs.push(e.b.id);if(p.pr)r.pr=e.b.id}});
  spR.forEach(r=>r.ins.forEach(i=>sp.set(i,r.outs)));
  // pass 1 of the splitter split: what each belt can still take downstream, per item. Machine input port = its recipe need for the item, store/elevator input = unlimited, dead end = 0, belt/splitter = min(belt cap, sum of downstream). Memo + cycle guard.
  const sinkM=new Map(),infS=new Set();
  o.ports.forEach(e=>{const d=DIR[e.b.rot],p=e.port;if(!(d[0]===-p.nx&&d[1]===-p.ny))return;   // belt points INTO this block
    const df=def(e.m.cls)||{},c=df.category;
    if(isStore(e.m)||df.elevator){infS.add(e.b.id);return}
    if(c==="Splitters"||c==="Balancers")return;
    sinkM.set(e.b.id,e.m)});
  const accM=new Map(),acc=(id,k)=>{const key=id+"|"+k;if(accM.has(key))return accM.get(key);accM.set(key,0);
    const outs=sp.get(id),nxt=nx.get(id),c=cp.get(id);let v=0;
    if(outs&&outs.length)v=outs.reduce((a,b)=>a+acc(b,k),0);
    else if(nxt!=null)v=acc(nxt,k);
    else if(dkV.has(id)){const f=dkV.get(id);v=!f||f===k?Infinity:0}   // dock void: any item (no filter) or only the filter item
    else if(infS.has(id))v=Infinity;
    else if(sinkM.has(id)){const m=sinkM.get(id),r=recOf(m),x=r&&r.i.find(q=>q[0]===k);v=x?pm(x[1],r.t)||0:0}
    v=Math.min(v,c==null?Infinity:c);accM.set(key,v);return v};
  const prM=new Map();spR.forEach(r=>r.ins.forEach(i=>{if(r.pr!=null)prM.set(i,r.pr)}));
  const ctx={acc,pr:prM,dk:dkV};o.acc=acc;o.dk=dkV;
  const mSrc=src.filter(s=>s.m!=null&&s.m>=0),r0=new Map(mSrc.map(s=>[s,s.rate])),fOf=new Map();   // duty cycle: machine output = recipe rate x utilisation f = min(supply/need), same fixed point as theoLevel (sim.js)
  // supply per machine from its input belts; a belt over capacity delivers only its capacity (same v/max(1,util) as theoLevel)
  const supOf=ld=>{const sm=new Map();o.ports.forEach(e=>{if(isStore(e.m))return;const d=DIR[e.b.rot],p=e.port;if(d[0]!==-p.nx||d[1]!==-p.ny)return;const l=ld.get(e.b.id);if(!l)return;const k=Math.max(1,l.util||1);let s=sm.get(e.m.id);if(!s){s=new Map();sm.set(e.m.id,s)}l.items.forEach((v,it)=>s.set(it,(s.get(it)||0)+v/k))});return sm};
  const rm=ms.filter(m=>!isBelt(m)&&!isStore(m)&&recOf(m));
  // unstocked container relays its inflow: each pull belt carries min(belt speed, inflow / pull belts), split by item share; repeat until the relayed flow stops changing (long container->container chains)
  const fed=o.ports.filter(e=>{const p=e.port,d=DIR[e.b.rot];return isStore(e.m)&&!ctFirst(e.m)&&!(d[0]===-p.nx&&d[1]===-p.ny)&&live(e)});   // dead-end output belts take no share (same rule as machine outputs)
  const solve=()=>{   // flow + relays at the CURRENT machine output rates (src rates already scaled by f); sets o.load / o.pull
    o.pull=o.pull.filter(x=>!x.rel);o.load=flowLoad(nx,src,cp,sp,ctx);let ps="";
    for(let pass=0;pass<30&&fed.length;pass++){
      const rel=[];
      fed.forEach(e=>{const c=beltMax(e.b);if(!c)return;const inM=new Map();let tot=0;
        o.push.forEach(x=>{if(x.m!==e.m)return;const l=o.load.get(x.belt.id);if(l)l.items.forEach((v,k)=>{inM.set(k,(inM.get(k)||0)+v);tot+=v})});
        if(!(tot>0))return;const f=Math.min(c,tot/fed.filter(q=>q.m===e.m).length)/tot;
        inM.forEach((v,k)=>rel.push({id:e.b.id,item:k,rate:v*f,m:e.m,belt:e.b}))});
      const sg=rel.map(r=>r.id+r.item+r2(r.rate)).join();if(sg===ps)break;ps=sg;
      o.pull=o.pull.filter(x=>!x.rel).concat(rel.map(r=>({m:r.m,belt:r.belt,item:r.item,rate:r.rate,rel:true})));
      o.load=flowLoad(nx,src.concat(rel),cp,sp,ctx);
    }};
  for(let pass=0;pass<10;pass++){
    mSrc.forEach(s=>s.rate=r0.get(s)*(fOf.has(s.m)?fOf.get(s.m):1));
    solve();if(pass===0)o.loadFull=o.load;   // pass 0 = every machine at f=1, relays included
    const su=supOf(o.load);let dm=0;
    rm.forEach(m=>{const r=recOf(m),s=su.get(m.id)||new Map();let nf=1;r.i.forEach(([it,n])=>{const nd=pm(n,r.t);if(!nd)return;nf=Math.min(nf,Math.min(1,(s.get(it)||0)/nd))});dm=Math.max(dm,Math.abs(nf-(fOf.has(m.id)?fOf.get(m.id):1)));fOf.set(m.id,nf)});
    if(dm<1e-3)break}
  o.f=fOf;
  o.sto=new Map();ms.filter(isStore).forEach(m=>o.sto.set(m.id,storeInfo(m,o)));
  o.sup=supOf(o.load);   // same scaled supply the duty f used, so inspector have/need agrees with f
  return o;
}
