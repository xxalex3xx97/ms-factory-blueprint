const plcMmax=(a,f=x=>x)=>{let m=-Infinity;for(const x of a){const v=f(x);if(v>m)m=v}return m},plcMmin=(a,f=x=>x)=>{let m=Infinity;for(const x of a){const v=f(x);if(v<m)m=v}return m};   // spread-free min/max: Math.max(...big) overflows the call stack on huge layouts
// Build factory (Step 1): single-recipe, single-raw-input plan -> ghost. Layout is pure.
const PLC_BELT=["DAT_ConveyorBelt","DAT_ConveyorBelt2","DAT_ConveyorBelt3"],PLC_SPL=["DAT_Splitter","DAT_Splitter_2","DAT_Splitter_3"];
let PLC_BOX="DAT_Container";   // everything reads it as a constant
const PL_STD=["BPO_Station_01","BPO_Station_2x1","BPO_Station_02"];   // smallest first; floors 14x14, 30x14, 30x30
const PL_ALL=[...PL_STD,"BPO_Station_03"];   // + 2x2 C (floor 30x30); not in PL_STD: prefab.js uses its last entry as the biggest block
const PLC_UG=["DAT_UndergroundBelt","DAT_UndergroundBelt_2","DAT_UndergroundBelt_3"];const plcCls=nm=>Object.keys(BASE).find(k=>BASE[k].kind==="b"&&BASE[k].name===nm);
const PLC_SRC=Infinity;   // containers have no throughput cap
let PLC_BANK=false;   // test hook only (slice 1): bank layout instead of the lane layout
var CMP_ENGINE=true;   // composer (js/compose.js) is the default; ?engine=old = legacy
let PLC_G=0;   // test hook: force band count
const PLC_BIG=12;   // blocks above which the modal asks to confirm (not a limit)
const plcPp=(cls,rot)=>portsOf({cls,x:0,y:0,rot,off:[]});
function plcMach(cls,inN,outN){
  for(let r=0;r<4;r++){const ps=plcPp(cls,r),i=ps.find(p=>p.nx===inN[0]&&p.ny===inN[1]&&p.dir!=="out"),o=ps.find(p=>p.nx===outN[0]&&p.ny===outN[1]&&p.dir!=="in");
    if(i&&o){const e=dim({cls,rot:r});return{rot:r,inP:i,outP:o,off:ps.filter(p=>p!==i&&p!==o),w:e.w,h:e.h}}}
  return null;
}
// 2-input machine variant: ML (side 1) takes both inputs on its E face and outputs on W; MR (side -1) mirrors it. Null + reason when a face has < 2 input ports.
function plcMach2(cls,side){
  for(let r=0;r<4;r++){const ps=plcPp(cls,r),ins=ps.filter(p=>p.nx===side&&p.dir!=="out").sort((a,b)=>a.y-b.y),outs=ps.filter(p=>p.nx===-side&&p.dir!=="in");
    if(ins.length>=2&&outs.length>=1){const i2=ins.slice(0,2),o=outs[0],e=dim({cls,rot:r});
      return{rot:r,ins:i2,outP:o,off:ps.filter(p=>!i2.includes(p)&&p!==o),w:e.w,h:e.h}}}
  return null;
}
// 3-input machine variant 'A': 2 inputs on face side (sorted by y) + 1 input on the face (0,-side); output on -side. side -1 = ML rotated 180 (3rd from S). Null when the faces lack ports.
function plcMach3(cls,side,variant){
  if(variant!=='A')return null;
  for(let r=0;r<4;r++){const ps=plcPp(cls,r),ins=ps.filter(p=>p.nx===side&&p.dir!=="out").sort((a,b)=>a.y-b.y),ts=ps.filter(p=>p.nx===0&&p.ny===-side&&p.dir!=="out").sort((a,b)=>a.x-b.x),outs=ps.filter(p=>p.nx===-side&&p.dir!=="in");
    if(ins.length>=2&&ts.length>=1&&outs.length>=1){const i2=ins.slice(0,2),t=ts[0],o=outs[0],e=dim({cls,rot:r});
      return{rot:r,ins:i2,inT:t,outP:o,off:ps.filter(p=>!i2.includes(p)&&p!==t&&p!==o),w:e.w,h:e.h}}}
  return null;
}
// 3-input machine variant 'C': the first 3 input ports on face side (sorted by y) and the output on the opposite face. Null when that face has fewer than 3 input ports.
function plcMachC(cls,side){
  for(let r=0;r<4;r++){const ps=plcPp(cls,r),ins=ps.filter(p=>p.nx===side&&p.dir!=="out").sort((a,b)=>a.y-b.y),outs=ps.filter(p=>p.nx===-side&&p.dir!=="in");
    if(ins.length>=3&&outs.length>=1){const i3=ins.slice(0,3),o=outs[0],e=dim({cls,rot:r});
      return{rot:r,ins:i3,outP:o,off:ps.filter(p=>!i3.includes(p)&&p!==o),w:e.w,h:e.h}}}
  return null;
}
function plcSpl(cls,rot){
  const ps=plcPp(cls,rot),e=dim({cls,rot}),f=rot===1?[0,1]:[0,-1],i=ps.find(p=>p.dir==="in"),o=ps.filter(p=>p.dir==="out");
  return i&&e.w===1&&e.h===1&&i.nx===-f[0]&&i.ny===-f[1]&&o.some(p=>p.nx===f[0]&&p.ny===f[1])&&o.some(p=>p.nx===1&&p.ny===0)&&o.some(p=>p.nx===-1&&p.ny===0)?{i,o}:null;
}
// wrapper: adds act = the actual input per machine at the planned rate (what a trunk really carries)
function plcStage(n,eI,eU,mk,spMk,eI2,eI3,more){const r=plcStageA(n,eI,eU,mk,spMk,eI2,eI3,more);if(r.ok){const NM=r.N;r.act=Math.max(eI.flow/NM,eI2?eI2.flow/NM:0,eI3?eI3.flow/NM:0)}return r}
function plcStageA(n,eI,eU,mk,spMk,eI2,eI3,more){
  const no=why=>({ok:false,why}),cb=plnCb(n.crafter);if(!cb)return no("No machine builds "+plnNm(n.item));
  const d=def(cb.id),inF=n.pmach*eI.flow/eU.flow,inF2=eI2?n.pmach*eI2.flow/eU.flow:0,inF3=eI3?n.pmach*eI3.flow/eU.flow:0,m0=Math.floor(MKS[mk][1]/Math.max(n.pmach,inF,inF2,inF3)+1e-9);
  // a machine at full speed may need more than one belt carries; at the planned load it may not: one machine per trunk, running below full speed, when the actual input per machine fits the belt
  // more (retry only, after no Mk fits): round the machine count UP so each machine's share fits the requested belt (more machines than planned is fine)
  const NM=more?Math.max(1,n.machines,Math.ceil(Math.max(eI.flow,eI2?eI2.flow:0,eI3?eI3.flow:0)/MKS[mk][1]-1e-9)):Math.max(1,n.machines),act=Math.max(eI.flow/NM,eI2?eI2.flow/NM:0,eI3?eI3.flow/NM:0);
  if(m0<1&&act>MKS[mk][1])return no("One machine needs "+plnR2(act)+"/min of input at the planned rate but a "+MKS[mk][0]+" belt carries "+MKS[mk][1]+"/min: pick a higher belt Mk");
  const m=Math.max(1,m0);
  if(eI3){   // three inputs: 2 on one face + 1 on the adjacent face of each machine column; one gap row between stages (pitch h+2)
    const ML=PLC_VC_FIRST?null:plcMach3(d.key,1,'A'),MR=PLC_VC_FIRST?null:plcMach3(d.key,-1,'A');   // PLC_VC_FIRST: test hook, variant C only
    const VC=plcMachC(d.key,1),VCR=plcMachC(d.key,-1);
    if(!PLC_NOVC&&VC&&VCR&&VC.w===VCR.w&&VC.h===VCR.h&&VC.ins.map(p=>p.y).join()===VCR.ins.map(p=>p.y).join()){   // variant C: 3 inputs on the trunk-facing face, no gap rows, width 2w+9
      const sc=PLC_SPL[spMk];if(!plcSpl(sc,1)||!plcSpl(sc,3))return no("Bank: splitter ports not as expected (Mk id unverified?)");
      if(VC.off.concat(VCR.off).some(p=>!p.tg))return no("Bank: machine has an unused port that cannot be disabled");
      return{ok:true,n,dk:d.key,inF,m,N:NM,ML:VC,MR:VCR,w:VC.w,h:VC.h,cin:VC.ins[0].y,Wb:2*VC.w+9,pitch:VC.h,sc,rec:rk(n.rec),two:{ya:VC.ins[0].y,yb:VC.ins[1].y,inF2},three:{yc:VC.ins[2].y,xc:0,xcR:0,inF3,vc:true}};
    }
    if(!ML||!MR)return no("Bank: "+plnNm(n.item)+" machine has no face with 2 input ports plus 1 on the adjacent face (3-input stage needs them)");
    if(ML.w!==MR.w||ML.h!==MR.h||ML.ins.map(p=>p.y).join()!==MR.ins.map(p=>p.y).join())return no("Bank: the two machine columns do not line up (input ports on different rows)");
    if(ML.off.concat(MR.off).some(p=>!p.tg))return no("Bank: machine has an unused port that cannot be disabled");
    const sc=PLC_SPL[spMk];if(!plcSpl(sc,1)||!plcSpl(sc,3))return no("Bank: splitter ports not as expected (Mk id unverified?)");
    return{ok:true,n,dk:d.key,inF,m,N:NM,ML,MR,w:ML.w,h:ML.h,cin:ML.ins[0].y,Wb:2*ML.w+9,pitch:ML.h+2,sc,rec:rk(n.rec),two:{ya:ML.ins[0].y,yb:ML.ins[1].y,inF2},three:{yc:ML.inT.y,xc:ML.inT.x,xcR:MR.inT.x,inF3}}
  }
  if(eI2){   // two inputs: both on one face of each machine column
    const ML=plcMach2(d.key,1),MR=plcMach2(d.key,-1);
    if(!ML||!MR)return no("Bank: "+plnNm(n.item)+" machine has no face with 2 input ports (2-input stage needs 2 ports on one face)");
    if(ML.w!==MR.w||ML.h!==MR.h||ML.ins.map(p=>p.y).join()!==MR.ins.map(p=>p.y).join())return no("Bank: the two machine columns do not line up (input ports on different rows)");
    if(ML.off.concat(MR.off).some(p=>!p.tg))return no("Bank: machine has an unused port that cannot be disabled");
    const sc=PLC_SPL[spMk];if(!plcSpl(sc,1)||!plcSpl(sc,3))return no("Bank: splitter ports not as expected (Mk id unverified?)");
    return{ok:true,n,dk:d.key,inF,m,N:NM,ML,MR,w:ML.w,h:ML.h,cin:ML.ins[0].y,Wb:2*ML.w+7,sc,rec:rk(n.rec),two:{ya:ML.ins[0].y,yb:ML.ins[1].y,inF2}}
  }
  const ML=plcMach(d.key,[1,0],[-1,0]),MR=plcMach(d.key,[-1,0],[1,0]);
  if(!ML||!MR)return no("Bank: the machine needs an input port and an output port on opposite faces");
  if(ML.w!==MR.w||ML.h!==MR.h||ML.inP.y!==MR.inP.y)return no("Bank: the two machine columns do not line up (input ports on different rows)");
  if(ML.off.concat(MR.off).some(p=>!p.tg))return no("Bank: machine has an unused port that cannot be disabled");
  const sc=PLC_SPL[spMk];if(!plcSpl(sc,1)||!plcSpl(sc,3))return no("Bank: splitter ports not as expected (Mk id unverified?)");
  return{ok:true,n,dk:d.key,inF,m,N:NM,ML,MR,w:ML.w,h:ML.h,cin:ML.inP.y,Wb:2*ML.w+3,sc,rec:rk(n.rec)};
}
function plcChain(P,item){
  if(P.cycle||P.raw.length!==1)return null;
  const ch=[],seen=new Set();let it=item;
  while(it!==P.raw[0].item){const n=P.nodes[it];
    if(!n||!n.rec||seen.has(it)||n.rec.i.length!==1)return null;
    seen.add(it);ch.unshift(n);it=n.rec.i[0][0]}
  return ch.length&&ch.length===Object.values(P.nodes).filter(n=>n.rec).length?ch:null;}
// shape of a plan for the layout: single-input chain (plcChain, unchanged) or a 2-input final stage fed by two single-input chains
function plcTree(P,item){
  const no=why=>({ok:false,why}),T=P.nodes[item];
  const G=Object.values(P.nodes).find(n=>n.rec&&n.rec.i.some(([x])=>x===n.item));if(G)return no("Step 1: only single-input single-recipe plans. Growth recipe "+plnNm(G.item)+": the feedback layout (output back into the input) is not built yet; the planned machines and seed are in the plan");
  if(P.cycle)return no("Step 1: only single-input single-recipe plans. Recipe loop: "+(P.loop||[]).map(plnNm).join(" -> ")+": no recipe choice breaks it");
  if(!T||!T.rec)return no("Step 1: only single-input single-recipe plans");
  if(T.rec.i.length===1){const ch=plcChain(P,item);return ch?{ok:true,ch,two:null,raw:P.raw[0].item}:no("Step 1: only single-input single-recipe plans")}
  if(T.rec.i.length<2||T.rec.i.length>3)return no("Bank: "+T.rec.i.length+" inputs per machine: only 1, 2 or 3 are supported");
  const side=top=>{const c=[],seen=new Set();let x=top;
    for(;;){const n=P.nodes[x];if(!n)return null;if(!n.rec)return{c,raw:x};
      if(seen.has(x)||n.rec.i.length!==1||P.edges.filter(e=>e.from===x).length!==1)return null;
      seen.add(x);c.unshift(n);x=n.rec.i[0][0]}};
  // B/C input: a single-input chain, or any sub-tree (nested multi-input) that placerBank lays out recursively; the sub-tree's top is last in c
  const sub=top=>{const c=[],raws=[],seen=new Set();const walk=x=>{const n=P.nodes[x];if(!n)return;if(!n.rec){if(!raws.includes(x))raws.push(x);return}if(seen.has(x))return;seen.add(x);n.rec.i.forEach(([y])=>walk(y));c.push(n)};walk(top);return{c,raw:raws[0],raws}};
  // the main chain is the first input that is a single-input chain; the others are B (and C) sub-trees
  const ins=T.rec.i.map(([x])=>x),sides=ins.map(side),ia=sides.findIndex(Boolean);
  if(ia<0)return no("Bank: no input is a single-input chain (every input has a shared intermediate or a deeper input)");
  const rest=ins.map((x,i)=>i).filter(i=>i!==ia),a=sides[ia],b=sides[rest[0]]||sub(ins[rest[0]]),c=rest[1]!==undefined?(sides[rest[1]]||sub(ins[rest[1]])):null;
  if(!a||!b||(T.rec.i.length===3&&!c))return no("Bank: an input chain is not a single-input chain (a shared intermediate or a deeper input)");
  return{ok:true,ch:[...a.c,T],two:{B:b.c,rawB:b.raw,rawsB:b.raws||[b.raw]},raw:a.raw,...(c?{three:{C:c.c,rawC:c.raw,rawsC:c.raws||[c.raw]}}:{})};
}
function plcBanks(g,it){
  const {ML,MR,sc,w,h,cin,dk,rec,two,three,sp:spc=0,pitch:P=h}=g.S,{cnt,X0,fRow,lRow,Y0,R,up,xf,xe,bc,mk}=g,s=up?-1:1,vr=up?3:1,Yb=Y0+(R-1)*P+h+(three&&!three.vc?1:0);
  const bt=(x,y,r)=>({cls:bc,x,y,h:0,rot:r,pid:0}),ug=(x,y,r)=>({cls:PLC_UG[mk],x,y,h:0,rot:r,pid:0}),mc=(M,x,y)=>({cls:dk,x,y,h:0,rot:M.rot,pid:0,rec,off:M.off.map(p=>p.key)});
  const my=r=>up?Y0+(R-1-r)*P:Y0+r*P;
  cnt.forEach((n,k)=>{
    // two inputs: pair = ML | cL | TA | G | TB | cR | MR (TB is the B trunk, built later by plcTwoTB)
    const x0=X0[k],Tx=x0+w+(two?2:1),mrx=three?x0+w+8:Tx+(two?4:1)+spc,xr=mrx+w,nl=Math.ceil(n/2),nr=n-nl,fr=fRow[k],lr=lRow[k],ys=my(nl-1)+cin,sp=new Set(Array.from({length:nl},(_,r)=>my(r)+cin));
    for(let r=0;r<nl;r++)it.push(mc(ML,x0+1,my(r)));
    for(let r=0;r<nr;r++)it.push(mc(MR,mrx,my(r)));
    // A feed row: an earlier trunk's G and cR cells are an underground pair under its B trunk (TB cell is left to plcTwoTB)
    const cross=new Set(),tbc=new Set();if(two)for(let j=0;j<k;j++){cross.add(X0[j]+w+3);cross.add(X0[j]+w+5);tbc.add(X0[j]+w+4)}
    for(let x=xf;x<Tx;x++){if(tbc.has(x))continue;it.push(cross.has(x)?ug(x,fr,0):bt(x,fr,0))}
    for(let y=fr;up?y>=ys:y<=ys;y+=s)it.push(sp.has(y)?{cls:sc,x:Tx,y,h:0,rot:vr,pid:0,off:[]}:bt(Tx,y,vr));
    if(two)for(let r=0;r<nl;r++){const ya=my(r)+cin,yb=my(r)+two.yb;
      it.push(bt(x0+w+1,ya,2),ug(x0+w+1,yb,2),ug(x0+w+3,yb,2))}   // cL: belt west into ML (ya), UG exit west into ML (yb); G: UG entrance west under TA
    if(two)for(let r=0;r<nr;r++){const ya=my(r)+cin,yb=my(r)+two.yb;
      if(three){it.push(ug(x0+w+3,ya,0),ug(x0+w+7,ya,0),ug(x0+w+5,yb,0),ug(x0+w+7,yb,0));continue}   // 3 inputs: cR and the TB east feed pass under TB and TC
      it.push(ug(x0+w+3,ya,0),ug(x0+w+5,ya,0),bt(x0+w+5,yb,0));for(let j=0;j<spc;j++)it.push(bt(x0+w+6+j,ya,0),bt(x0+w+6+j,yb,0))}   // G: UG entrance east under TB; cR: UG exit east into MR (ya), belt east into MR (yb); spacer: plain east belts (the wall cut sits between them)
    for(let y=up?Yb-1:Y0;up?y>lr:y<lr;y+=s){it.push(bt(x0,y,vr));if(nr)it.push(bt(xr,y,vr))}
    for(let x=x0;x<xe;x++)it.push(bt(x,lr,0));
  });
}
// 2-input: the B trunk of each consumer trunk (column TB = x0+w+4) from its B feed row frB to the last yb row, splitters on yb rows, and the B feed belt along frB
function plcTwoTB(g,it){
  const {S,cnt,X0,Y0,R,up,xf,frB,bc}=g,w=S.w,h=S.h,P=S.pitch||h,yb=S.two.yb,sc=S.sc,s=up?-1:1,vr=up?3:1,my=r=>up?Y0+(R-1-r)*P:Y0+r*P;
  // extra feed rows (the sub-band has more trunks than the consumer): the row runs east to the last consumer trunk's G column (TB-1-j, clear of the hub stack) and side-loads into the last consumer feed row
  const TBl=X0[cnt.length-1]+w+4;
  frB.slice(cnt.length).forEach((e,j)=>{const t=frB[cnt.length-1],xc=TBl-1-j,sg=t>e?1:-1,rv=sg>0?1:3;
    for(let x=xf;x<xc;x++)it.push({cls:bc,x,y:e,h:0,rot:0,pid:0});
    for(let y=e;y!==t;y+=sg)it.push({cls:bc,x:xc,y,h:0,rot:rv,pid:0})});
  cnt.forEach((n,k)=>{
    const TB=X0[k]+w+4,nl=Math.ceil(n/2),ysb=my(nl-1)+yb,sp=new Set(Array.from({length:nl},(_,r)=>my(r)+yb));
    for(let y=frB[k];up?y>=ysb:y<=ysb;y+=s)it.push(sp.has(y)?{cls:sc,x:TB,y,h:0,rot:vr,pid:0,off:[]}:{cls:bc,x:TB,y,h:0,rot:vr,pid:0});
    for(let x=xf;x<TB;x++)it.push({cls:bc,x,y:frB[k],h:0,rot:0,pid:0});
  });
}
// 3-input (single trunk per stage): C trunk column TC = x0+w+6 from its feed row frC toward the stage. Splitter on each gap row S(j)=Y0+j*P+h (j=-1..R-1): west = UG under TB/TA, then belts into the N-face port of ML(j+1); east = belts into the S-face port of MR(j).
// variant C: C trunk column TC = x0+w+6; a splitter on each machine's C port row (no gap rows); west = UG under TB and TA into the ML east port; east = belt into the MR west port
function plcVC(g,it,k){
  const {S,cnt,X0,Y0,R,up,xf,frC:frCa,bc,mk}=g,frC=frCa[k],w=S.w,h=S.h,P=S.pitch,sc=S.sc,vr=up?3:1,s=up?-1:1,x0=X0[k],TC=x0+w+6,nl=Math.ceil(cnt[k]/2),nr=cnt[k]-nl,yc=S.three.yc;
  const bt=(x,y,r)=>({cls:bc,x,y,h:0,rot:r,pid:0}),ug=(x,y,r)=>({cls:PLC_UG[mk],x,y,h:0,rot:r,pid:0});
  const rowR=j=>up?R-1-j:j,Yj=j=>Y0+j*P+yc,hasML=j=>rowR(j)<nl,hasMR=j=>rowR(j)<nr;
  const js=[];for(let j=0;j<R;j++)if(hasML(j)||hasMR(j))js.push(j);
  if(!js.length)return;
  const spl=new Set(js.map(Yj)),yEnd=up?Yj(js[0]):Yj(js[js.length-1]);
  for(let x=xf;x<TC;x++)it.push(bt(x,frC,0));
  for(let y=frC;up?y>=yEnd:y<=yEnd;y+=s)it.push(spl.has(y)?{cls:sc,x:TC,y,h:0,rot:vr,pid:0,off:[]}:bt(TC,y,vr));
  for(const j of js){const y=Yj(j);
    if(hasML(j))it.push(ug(x0+w+5,y,2),ug(x0+w+1,y,2));
    if(hasMR(j))it.push(bt(TC+1,y,0))}
}
function plcThreeTC(g,it){if(g.S.three.vc){g.cnt.forEach((n,k)=>plcVC(g,it,k));return}g.cnt.forEach((n,k)=>plcThreeTCk(g,it,k))}   // one C trunk per consumer trunk (each with its own C feed row)
function plcThreeTCk(g,it,k){
  const {S,cnt,X0,Y0,R,up,xf,frC:frCa,bc,mk}=g,frC=frCa[k],w=S.w,h=S.h,P=S.pitch,sc=S.sc,vr=up?3:1,s=up?-1:1,x0=X0[k],TC=x0+w+6,nl=Math.ceil(cnt[k]/2),nr=cnt[k]-nl,xc=S.three.xc,xcR=S.three.xcR;
  const bt=(x,y,r)=>({cls:bc,x,y,h:0,rot:r,pid:0}),ug=(x,y,r)=>({cls:PLC_UG[mk],x,y,h:0,rot:r,pid:0});
  const Sr=j=>Y0+j*P+h,rowR=j=>up?R-1-j:j,hasML=j=>j+1<R&&rowR(j+1)<nl,hasMR=j=>j>=0&&rowR(j)<nr;
  const js=[];for(let j=-1;j<R;j++)if(hasML(j)||hasMR(j))js.push(j);
  const spl=new Set(js.map(Sr)),yEnd=up?Sr(js[0]):Sr(js[js.length-1]);  for(let x=xf;x<TC;x++)it.push(bt(x,frC,0));
  for(let y=frC;up?y>=yEnd:y<=yEnd;y+=s)it.push(spl.has(y)?{cls:sc,x:TC,y,h:0,rot:vr,pid:0,off:[]}:bt(TC,y,vr));
  for(const j of js){const y=Sr(j);
    if(hasML(j)){const px=x0+1+xc;   // west: splitter -> UG entrance (TC-2) -> UG exit (cL column) -> belts west -> turn down into ML N face
      it.push(ug(x0+w+5,y,2),ug(x0+w+1,y,2));for(let x=x0+w;x>px;x--)it.push(bt(x,y,2));it.push(bt(px,y,1),bt(px,y+1,1))}
    if(hasMR(j)){const px=x0+w+8+xcR;   // east: splitter -> belts east -> turn up into MR S face
      for(let x=TC+1;x<px;x++)it.push(bt(x,y,0));it.push(bt(px,y,3))}}
}
// cut a bank layout into floor-wide segments: put(x,wid,ctr) places a wid-wide part at x; if it overflows the floor, cut at the free column c (entrance c-1, exit c), c >= segment start + lo
function plcSeg(fw,lo,fc,pad=[]){const q={s:0,i:0,cuts:[],bad:"",put(x,wid,ctr,at){
  if(at&&!fc){const x1=q.put(x,at,false);q.cuts.push(x1+at);q.s=x1+at;q.put(x1+at,wid-at,false);return x1}
  if(fc){while(q.i<fc.length&&x>fc[q.i])q.i++;   // forced cuts (band copies of a B chain reuse band 0 cuts)
    if(q.i<fc.length&&x+wid>=fc[q.i]){const c=fc[q.i++];q.s=c;x=ctr?c+1:c;
      if(x+wid-q.s>fw)q.bad="a "+wid+" cell wide part does not fit a floor "+fw+" wide: tick a bigger block";return x}
    if(fw&&x+wid+1-q.s>fw)q.bad="internal: band cut mismatch";return x}
  if(fw&&x+wid+1-q.s>fw){const c=Math.max(x,q.s+lo)+(pad[q.cuts.length]||0);   // pad: spare columns added to this cut (retry when the cut column is not free)
    if(c-q.s>fw)q.bad="an underground belt cannot reach across the wall (needs "+lo+" free cells, floor is "+fw+" wide)";
    q.cuts.push(c);q.s=c;x=ctr?c+1:c;
    if(x+wid-q.s>fw)q.bad="a "+wid+" cell wide part does not fit a floor "+fw+" wide: tick a bigger block";}
  return x}};return q}
// floor size of a station block class + the shortest underground span (cells) the belt Mk can reach across a wall
const plcFit=(cls,mk)=>{const f=floorRect({cls,x:0,y:0,h:0,rot:0}),d=dim({cls,rot:0});return{fw:f.w,fh:f.h,lo:Math.max(2,d.w*FC+2-def(PLC_UG[mk]).maxApart),lh:Math.max(2,d.h*FC+2-def(PLC_UG[mk]).maxApart)}};
function placerBank(P,item,mk,spMk,o){
  const BX=o.box||PLC_BOX,no=why=>({ok:false,why}),tr=plcTree(P,item),cap=i=>MKS[i][1],SS=[];
  if(!tr.ok)return tr;
  if(tr.three&&o.sep)return no("Bank: 3 inputs: sep layout not built");
  if(tr.three&&!tr.three.C.length)return no("Bank: 3 inputs per machine: a raw 3rd input straight into the machine is not built yet");
  const ch=tr.ch,n=ch.length,G=o.G||PLC_G||1,Bn=tr.two?tr.two.B:[],topB=Bn.length?Bn[Bn.length-1].item:(tr.two&&tr.two.rawB),Cn=tr.three?tr.three.C:[],topC=Cn.length?Cn[Cn.length-1].item:(tr.three&&tr.three.rawC);
  for(let q=0;q<n;q++){const nd=ch[q],eI=P.edges.find(e=>e.from===(q?ch[q-1].item:tr.raw)&&e.to===nd.item),eU=P.edges.find(e=>e.from===nd.item&&(q<n-1?e.to===ch[q+1].item:e.to==null)),eI2=tr.two&&q===n-1?P.edges.find(e=>e.from===topB&&e.to===nd.item):null,eI3=tr.three&&q===n-1?P.edges.find(e=>e.from===topC&&e.to===nd.item):null;
    const S=plcStage(nd,eI,eU,mk,spMk,eI2,eI3,o.more);if(!S.ok)return S;SS.push(S)}
  if(G>1&&tr.three)SS.forEach(S=>{S.N=Math.ceil(S.N/G)*G});   // 3 inputs: every band gets the same machine count (round up, never less)
  if(o.wantT&&o.feedOut){const L=SS[n-1];if(L.N<=o.wantT*L.m)L.N=o.wantT*L.m}   // B/C sub-band: exactly wantT trunks in its last stage (machines rounded up), so its feed rows match the consumer's trunks
  SS.forEach(S=>{S.sp=0;if(S.two&&!S.three&&o.fit&&o.fit.fw&&S.Wb>o.fit.fw){S.sp=4;S.Wb+=4}});   // spacer = UG entrance+exit pair with 1 plain belt of clearance each side, so nothing but straight east belts touches the wall cut
  if(tr.two&&!Bn.length)return no("Bank: a raw input straight into a 2-input machine is not built yet");
  const cp=plcPp(BX,0),cE=cp.filter(p=>p.nx===1).sort((a,b)=>a.y-b.y),cW=cp.filter(p=>p.nx===-1).sort((a,b)=>a.y-b.y),seq=a=>a.every((p,i)=>p.y===a[0].y+i);
  if(!cE.length||!cW.length||!seq(cE)||!seq(cW))return no("Bank: container E/W ports not found or not on consecutive rows");
  const bw=def(BX).w,bh=def(BX).h;
  const dist=(n,t)=>Array.from({length:t},(_,k)=>Math.floor(n/t)+(k<n%t?1:0));
  const bt=(x,y)=>({cls:PLC_BELT[mk],x,y,h:0,rot:0,pid:0}),bx=(x,y,ct)=>({cls:BX,x,y,h:0,rot:0,pid:0,ct});
  const ps=Math.max(1,Math.min(cE.length,cW.length,Math.floor(PLC_SRC/cap(mk))));
  if(o.spl)SS.forEach(S=>{const mm=Math.max(1,Math.floor(Math.min(cap(spMk),cap(mk))/S.act+1e-9));if(mm<S.m)S.m=mm});   // retry: a trunk carries at most one splitter's speed of the actual load
  const Ns=SS.map(S=>S.N),t0s=Ns.map((N,q)=>Math.ceil(N/SS[q].m));
  for(let q=0;q<n;q++){const d0=dist(Ns[q],t0s[q])[0]*SS[q].act;if(cap(spMk)<d0-1e-9){   // trunk too fast for its splitter: retry with fewer machines per trunk (more trunks) instead of refusing
    if(!o.spl)return placerBank(P,item,mk,spMk,{...o,spl:1});return no("Splitter "+MKS[spMk][0]+" is too slow for a trunk ("+plnR2(d0)+"/min): set the splitter Mk higher")}}
  const tbs=t0s.map(t=>Math.ceil(t/G));  for(let q=0;q<n;q++)if(G*tbs[q]>Ns[q])return no("band count "+G+" does not fit "+Ns[q]+" machines");
  const alls=SS.map((S,q)=>dist(Ns[q],G*tbs[q])),nH=[0];   // nH[q]=hub containers per band between stage q-1 and q
  for(let q=1;q<n;q++){const a=tbs[q-1],b=tbs[q],hq=Math.max(Math.ceil(a/ps),Math.ceil(b/ps));if(hq>Math.min(a,b))return no("Hub between stages "+q+" and "+(q+1)+": "+a+" and "+b+" trunks cannot share "+hq+" hub containers ("+ps+" ports a side): pick a higher belt Mk or a bigger container");nH.push(hq)}
  const offs=(t,k,bal,pt)=>{const r=[];if(bal)dist(t,k).forEach((c,j)=>{for(let p=0;p<c;p++)r.push(j*bh+pt[p].y)});else for(let i=0;i<t;i++)r.push(Math.floor(i/ps)*bh+pt[i%ps].y);return r};
  const FT=o.feedOut?(o.wide?Math.max(o.feedOut.nT,tbs[n-1]):o.feedOut.nT):0;   // wide retry: feed rows = the sub-band's own trunks (extra rows are merged into the consumer rows by plcTwoTB)
  const geo=b=>{const gs=[];let B=0;
    for(let q=0;q<n;q++){const S=SS[q],cnt=alls[q].slice(b*tbs[q],(b+1)*tbs[q]),nT=cnt.length,R=Math.ceil(cnt[0]/2),up=q%2===1;
      const nIn=q?nH[q]:Math.ceil(nT/ps),nOut=q<n-1?nH[q+1]:(o.feedOut?Math.ceil(FT/ps):Math.ceil(nT/ps));
      const oi=offs(nT,nIn,q>0,cE),oo=offs(nT,nOut,q<n-1||!!o.feedOut,cW);
      const vc=!!(S.three&&S.three.vc),E=S.three&&!vc?2:0,T1=S.three&&!vc?1:0,HS=(R-1)*(S.pitch||S.h)+S.h,Y0=up?B+oi[0]-HS-T1:B+oi[nT-1]+1+E,Yend=Y0+HS+(up?0:T1),Bo=up?Y0-1-E-oo[nT-1]:Yend-oo[0],ix=k=>up?k:nT-1-k;
      const ge={S,cnt,nT,R,up,nIn,nOut,oi,oo,Y0,Bi:B,Bo,fRow:cnt.map((_,k)=>B+oi[ix(k)]),lRow:cnt.map((_,k)=>Bo+oo[ix(k)])};
      if(q===n-1&&o.feedOut){const oiF=offs(FT,nOut,true,cE);ge.feedRows=Array.from({length:FT},(_,k)=>Bo+oiF[o.feedOut.up?k:FT-1-k])}   // B chain: its out hub E ports feed the consumer B trunks
      gs.push(ge);B=Bo}
    return gs};
  const it=[],sg=o.seg||plcSeg(o.fit&&o.fit.fw,o.fit&&o.fit.lo,undefined,o.pad),hz=[];let xs=0;
  const rBs=[];
  if(tr.two&&o.sep){   // sep layout: B chain copies on the LEFT (own column range, same segments), main chain to their right
    const cI=n-1,eB=P.edges.find(e=>e.from===topB&&e.to===ch[cI].item),bset=new Set(Bn.map(nd=>nd.item));
    const bad=Bn.find(nd=>nd.machines<G);if(bad)return no("band count "+G+" does not fit "+bad.machines+" machines of "+plnNm(bad.item));
    let cB=null,xB=0;
    for(let b=0;b<G;b++){
      const nodesB={};Bn.forEach(nd=>nodesB[nd.item]={...nd,machines:tr.three?Math.ceil(nd.machines/G):dist(nd.machines,G)[b]});
      const fB=alls[cI].slice(b*tbs[cI],(b+1)*tbs[cI]).reduce((a,c)=>a+c,0)/Ns[cI];
      const PB={raw:P.raw.filter(r=>(tr.two.rawsB||[tr.two.rawB]).includes(r.item)),nodes:{...nodesB,...Object.fromEntries((tr.two.rawsB||[]).filter(r=>P.nodes[r]).map(r=>[r,P.nodes[r]]))},cycle:false,edges:P.edges.filter(e=>(bset.has(e.from)||(tr.two.rawsB||[tr.two.rawB]).includes(e.from))&&e.to!==ch[cI].item).concat([{from:topB,to:null,flow:eB.flow}]).map(e=>({...e,flow:e.flow*fB}))};
      const rB=placerBank(PB,topB,mk,spMk,{...o,G:1,feedOut:{nT:tbs[cI],up:cI%2===1},fit:null,sep:false,seg:b?plcSeg(o.fit&&o.fit.fw,o.fit&&o.fit.lo,cB):sg});
      if(!rB.ok)return rB;
      if(!b)cB=sg.cuts.slice();
      rBs.push(rB);xB=Math.max(xB,rB.w)}
    xs=sg.put(xB+1,2*bw+1,false)}
  let x=xs+2*bw+2,xf=xs+2*bw+1;
  for(let q=0;q<n;q++){const X0=[];for(let k=0;k<tbs[q];k++){x=sg.put(x,SS[q].Wb,false,SS[q].sp?SS[q].w+6+SS[q].sp/2:0);X0.push(x);x+=SS[q].Wb+1}
    const xe=sg.put(x,q<n-1||o.feedOut?bw:2*bw+1,true);hz.push({Xs:xs,xf,X0,xe});
    if(q<n-1){xf=xe+bw;x=xe+bw+1}}   // junction q: one hub at xe (out side of stage q = in side of stage q+1); feeders start xe+bw
  if(sg.bad)return no(sg.bad);
  const gb=[];let oy=0,sh0=0;
  for(let b=0;b<G;b++){let gs;try{gs=geo(b)}catch(e){if(o.feedOut&&!o.wide)return placerBank(P,item,mk,spMk,{...o,wide:1});   // B/C sub-band hub needs more ports than a side: retry with one feed row per own trunk (extra rows merged)
    return no("Bank: a hub needs more ports than a box side has: pick a higher belt Mk or a bigger buffer")}   // more trunks per hub than box ports
    const i0=it.length;gb.push(gs);
    gs.forEach((g,q)=>{const {Xs,xf,X0,xe}=hz[q];
      if(q===0){for(let j=0;j<g.nIn;j++){const y=g.Bi+j*bh;if(!o.mod)it.push(bx(Xs,y,[{item:tr.raw,n:0,inf:true}]));it.push(bx(Xs+bw+1,y,[]))}
        g.oi.forEach(r=>{it.push(bt(Xs+bw,g.Bi+r));if(o.mod)for(let xx=Xs;xx<Xs+bw;xx++)it.push(bt(xx,g.Bi+r))})}
      plcBanks({S:g.S,cnt:g.cnt,X0,fRow:g.fRow,lRow:g.lRow,Y0:g.Y0,R:g.R,up:g.up,xf,xe,bc:PLC_BELT[mk],mk},it);
      for(let j=0;j<g.nOut;j++){const y=g.Bo+j*bh;it.push(bx(xe,y,[]));if(q===n-1&&!o.mod&&!o.feedOut)it.push(bx(xe+bw+1,y,[]))}
      if(q===n-1&&!o.feedOut)g.oo.forEach(r=>{it.push(bt(xe+bw,g.Bo+r));if(o.mod)for(let xx=xe+bw+1;xx<xe+2*bw+1;xx++)it.push(bt(xx,g.Bo+r))})});
    // 2-input: this band's share of the B chain (its own copy of the B planner, machines and flows scaled to the band), on the consumer feed side (below an up stage, above a down stage), right-aligned at the consumer input hub
    if(tr.two&&!o.sep){
      const cI=n-1,gC=gs[cI],hC=hz[cI],nodesB={};
      const bad=Bn.find(nd=>nd.machines<G);if(bad)return no("band count "+G+" does not fit "+bad.machines+" machines of "+plnNm(bad.item));
      Bn.forEach(nd=>nodesB[nd.item]={...nd,machines:tr.three?Math.ceil(nd.machines/G):dist(nd.machines,G)[b]});
      const eB=P.edges.find(e=>e.from===topB&&e.to===ch[cI].item),bset=new Set(Bn.map(nd=>nd.item)),fB=alls[cI].slice(b*tbs[cI],(b+1)*tbs[cI]).reduce((a,c)=>a+c,0)/Ns[cI];
      const PB={raw:P.raw.filter(r=>(tr.two.rawsB||[tr.two.rawB]).includes(r.item)),nodes:{...nodesB,...Object.fromEntries((tr.two.rawsB||[]).filter(r=>P.nodes[r]).map(r=>[r,P.nodes[r]]))},cycle:false,edges:P.edges.filter(e=>(bset.has(e.from)||(tr.two.rawsB||[tr.two.rawB]).includes(e.from))&&e.to!==ch[cI].item).concat([{from:topB,to:null,flow:eB.flow}]).map(e=>({...e,flow:e.flow*fB}))};
      const rB=placerBank(PB,topB,mk,spMk,{...o,G:1,feedOut:{nT:tbs[cI],up:gC.up},fit:null,wantT:tbs[cI]});
      if(!rB.ok)return rB;      const bi=it.slice(i0),dx=(cI?hz[cI-1].xe:hz[cI].xf-bw)-rB.feed.x,y0=gC.up?plcMmax(bi,(c=>c.y+dim(c).h))+2:plcMmin(bi,(c=>c.y))-2-rB.h;
      rB.items.forEach(c=>it.push({...c,x:c.x+dx,y:c.y+y0}));
      plcTwoTB({S:gC.S,cnt:gC.cnt,X0:hC.X0,Y0:gC.Y0,R:gC.R,up:gC.up,xf:hC.xf,frB:rB.feed.rows.map(r=>r+y0),bc:PLC_BELT[mk]},it);
    }
    if(tr.three&&!o.sep){const cI=n-1,gC=gs[cI],hC=hz[cI],T3=tbs[cI];   // 3rd input: one C sub-band per consumer trunk (own machines, own feed row frC[k]), stacked beyond the B band; TC trunks via plcThreeTC
      const bad=Cn.find(nd=>nd.machines<G*T3);if(bad)return no("band count "+(G*T3)+" does not fit "+bad.machines+" machines of "+plnNm(bad.item));
      const eC=P.edges.find(e=>e.from===topC&&e.to===ch[cI].item),setC=new Set(Cn.map(nd=>nd.item)),fC=alls[cI].slice(b*T3,(b+1)*T3).reduce((a,c)=>a+c,0)/Ns[cI];
      const frCk=[];
      for(let k=0;k<T3;k++){const nodesC={};Cn.forEach(nd=>nodesC[nd.item]={...nd,machines:Math.ceil(nd.machines/(G*T3))});
        const PC={raw:P.raw.filter(r=>(tr.three.rawsC||[tr.three.rawC]).includes(r.item)),nodes:{...nodesC,...Object.fromEntries((tr.three.rawsC||[]).filter(r=>P.nodes[r]).map(r=>[r,P.nodes[r]]))},cycle:false,edges:P.edges.filter(e=>(setC.has(e.from)||(tr.three.rawsC||[tr.three.rawC]).includes(e.from))&&e.to!==ch[cI].item).concat([{from:topC,to:null,flow:eC.flow}]).map(e=>({...e,flow:e.flow*fC/T3}))};
        const rC=placerBank(PC,topC,mk,spMk,{...o,G:1,feedOut:{nT:1,up:gC.up},fit:null,wantT:1});
        if(!rC.ok)return rC;
        const bi=it.slice(i0),dx=(cI?hz[cI-1].xe:hz[cI].xf-bw)-rC.feed.x,y1=gC.up?plcMmax(bi,(c=>c.y+dim(c).h))+2:plcMmin(bi,(c=>c.y))-2-rC.h;
        rC.items.forEach(c=>it.push({...c,x:c.x+dx,y:c.y+y1}));
        frCk.push(rC.feed.rows[0]+y1);}
      plcThreeTC({S:gC.S,cnt:gC.cnt,X0:hC.X0,Y0:gC.Y0,R:gC.R,up:gC.up,xf:hC.xf,frC:frCk,bc:PLC_BELT[mk],mk},it);}
    if(tr.two&&o.sep){const cI=n-1,gC=gs[cI],hC=hz[cI],rB=rBs[b],bi=it.slice(i0);
      const y0=gC.up?plcMmax(bi,(c=>c.y+dim(c).h))+2:plcMmin(bi,(c=>c.y))-2-rB.h;
      rB.items.forEach(c=>it.push({...c,y:c.y+y0}));
      rB.feed.rows.forEach(r=>{for(let xx=rB.feed.x+bw;xx<hC.xf;xx++)it.push(bt(xx,r+y0))});
      plcTwoTB({S:gC.S,cnt:gC.cnt,X0:hC.X0,Y0:gC.Y0,R:gC.R,up:gC.up,xf:hC.xf,frB:rB.feed.rows.map(r=>r+y0),bc:PLC_BELT[mk]},it);}
    const sl=it.slice(i0),mn=plcMmin(sl,(c=>c.y)),mx=plcMmax(sl,(c=>c.y+dim(c).h));
    if(!b)sh0=oy-mn;sl.forEach(c=>{c.y+=oy-mn});oy+=mx-mn+1}   // band min y -> oy, spare row between bands
  const mnx=plcMmin(it,(b=>b.x)),mny=plcMmin(it,(b=>b.y)),items=it.map(b=>({...b,x:b.x-mnx,y:b.y-mny}));
  const last=n-1,T=ch[last],N=Ns[last],b0=gb[0],hubs=G*nH.reduce((a,c)=>a+c,0),nS=G*b0[0].nIn,nK=G*b0[last].nOut;
  const nt=["Makes "+plnR2(N*T.pmach)+"/min (target "+plnR2(T.rate)+")"];
  if(n===1){
    nt.push(G>1?G+" band(s) of "+tbs[0]+" trunk(s) each ("+alls[0].join("+")+" machines), spare belt row between bands; containers: "+nS+" source, "+nS+" in-buffer, "+nK+" out-buffer, "+nK+" sink"
      :b0[0].nT+" trunk"+(b0[0].nT>1?"s":"")+" ("+b0[0].cnt.join("+")+" machines), "+b0[0].R+" rows, double columns, "+b0[0].nT+" output lane"+(b0[0].nT>1?"s":"")+"; containers: "+b0[0].nIn+" source, "+b0[0].nIn+" in-buffer, "+b0[0].nOut+" out-buffer, "+b0[0].nOut+" sink");
    const m3=mk<2?Math.min(N,Math.floor(MKS[2][1]/Math.max(T.pmach,SS[0].inF)+1e-9)):0;
    if(m3>SS[0].m)nt.push("Mk3 packs "+m3+" machines per trunk (now "+SS[0].m+")");
  }else{
    for(let q=0;q<n;q++)nt.push("Stage "+(q+1)+" "+plnNm(ch[q].item)+": "+Ns[q]+" machines, "+G*tbs[q]+" trunk"+(G*tbs[q]>1?"s":"")+" ("+alls[q].join("+")+"), "+plcMmax(gb,(g=>g[q].R))+" rows");
    for(let q=1;q<n;q++)nt.push("Hub container between stages: "+plnR2(P.edges.find(e=>e.from===ch[q-1].item&&e.to===ch[q].item).flow/(G*nH[q]))+"/min"+(G*nH[q]>1?"; "+G*nH[q]+" hub containers stacked":""));
    if(tr.two&&!tr.three)nt.push("Two inputs into "+plnNm(ch[n-1].item)+": A "+plnNm(ch[n-2].item)+" (main chain) + B "+plnNm(topB)+" ("+Bn.length+" stage"+(Bn.length>1?"s":"")+", own band)");
    if(tr.three)nt.push("Three inputs into "+plnNm(ch[n-1].item)+": A "+plnNm(ch[n-2].item)+" (main chain) + B "+plnNm(topB)+" + C "+plnNm(topC)+" (own bands)");
    if(G>1)nt.push(G+" band(s) (machine counts may differ by 1 between bands), spare belt row between bands");
  }
  if(mk===2||spMk===2)nt.push("Mk3 belt/splitter ids are not verified");
  const W=plcMmax(items,(b=>b.x+dim(b).w)),H=plcMmax(items,(b=>b.y+dim(b).h));
  const feed=o.feedOut?{x:hz[n-1].xe-mnx,rows:gb[0][n-1].feedRows.map(y=>y+sh0-mny)}:null;
  const bandSum=q=>{const s=[];for(let b=0;b<G;b++)s.push(alls[q].slice(b*tbs[q],(b+1)*tbs[q]).reduce((a,c)=>a+c,0));return s.every(v=>v===s[0])};
  const even=SS.every((_,q)=>bandSum(q))&&Bn.every(nd=>nd.machines%G===0);   // every band holds the same machines per stage (uneven = fallback, see placerTile)
  return{ok:true,three:!!tr.three,items,lanes:G*tbs[last],per:alls[last],makes:N*T.pmach,note:nt,mod:!!o.mod,box:BX,mk,pitch:H+1,w:W,h:H,bank:true,trunks:G*tbs[last],rows:Math.max(...gb.flat().map(g=>g.R)),nS,nK,ps,bands:G,tb:tbs[last],t0:Math.max(...t0s),cuts:sg.cuts.map(c=>c-mnx),src:{P,item,mk,spMk,o},tbs,stages:n,hubs,nIn:G*tbs[0],nOut:G*tbs[last],feed,even,two:!!tr.two};
}
function placerPlan(){
  const it=$("plnItem").value,rate=+$("plnRate").value||0,pr=plnProto(),sp=$("plnSp").value,bal=$("plnBal").value,mk=+$("plnMk").value;
  if(!it||!(rate>0))return null;
  return{it,rate,mk,sp:sp===""?null:+sp,P:plan(it,rate,mk,{sp:sp===""?null:+sp,bal:bal===""?null:+bal},PLN_PICK,{proto:pr,enr:$("plnEnr").checked})};
}
// mk / spMk: 0-based MKS index (Mk1 = 0). o={box:container class, mod:bool}. Lanes: nL stacked copies of one row (machines rot 0, trunk y=-1 above, collector y=h below).
// shared intermediates: each consumer gets its own copy of a shared sub-chain, scaled to what that consumer takes (more raw sources, one copy per consumer); the layout then sees a tree
function plcUnshare(P,item){
  if(P.cycle)return P;   // a recipe loop has no tree to copy (plcTree refuses it)
  const cons={};Object.values(P.nodes).forEach(n=>{if(n.rec)n.rec.i.forEach(([x])=>cons[x]=(cons[x]||0)+1)});
  if(!Object.values(cons).some(c=>c>1))return P;
  const isNode=x=>!!(P.nodes[x]&&P.nodes[x].rec),nodes={},edges=[];let k=0;
  const build=(item,key,sc)=>{const o=P.nodes[item];
    const ins=o.rec.i.map(([x])=>{const fl=P.edges.find(e=>e.from===x&&e.to===item).flow*sc;
      if(!isNode(x)){if(P.nodes[x])nodes[x]=P.nodes[x];edges.push({from:x,to:key,flow:fl});return x}
      const ck=build(x,cons[x]>1?x+"#"+(++k):x,fl/P.nodes[x].rate);
      edges.push({from:ck,to:key,flow:fl});return ck});
    nodes[key]={...o,item:key,rec:{...o.rec,i:o.rec.i.map((p,j)=>[ins[j],...p.slice(1)])},rate:o.rate*sc,machines:sc===1?o.machines:Math.max(1,Math.ceil(o.rate*sc/o.pmach-1e-9))};
    return key};
  build(item,item,1);
  return{...P,nodes,edges:edges.concat([{from:item,to:null,flow:P.edges.find(e=>e.from===item&&e.to==null).flow}]),cycle:false};
}
// belt / splitter too slow for the planned load: the layout uses the next higher Mk automatically (the note says so) instead of refusing
function placerLayout(P,item,mk,spMk,o={}){
  o={...o,eng:(typeof CMP_ENGINE!=="undefined"&&CMP_ENGINE)?"cmp":"zones"};   // composer or zones; a refusal is final
  try{return placerLayoutX(P,item,mk,spMk,o)}catch(e){return{ok:false,why:"internal error while laying out this factory ("+e.message+"): tell the developer which item and settings"}}   // a crash shows in the modal with Place disabled, never breaks the page
}
function placerLayoutX(P,item,mk,spMk,o={}){
  const L=placerLayoutA(P,item,mk,spMk,o);
  if(L.ok||!/higher belt Mk|splitter Mk higher/.test(L.why))return L;
  for(let up=1;up<=2;up++){const m2=Math.min(2,mk+up),s2=Math.min(2,spMk+up);
    const L2=placerLayoutA(P,item,m2,s2,o);
    if(L2.ok){L2.note=[...L2.note,"Belt Mk raised to "+MKS[m2][0]+" and splitter Mk to "+MKS[s2][0]+" automatically (the requested Mk cannot carry the planned load)"];return L2}}
  const L3=placerLayoutA(P,item,mk,spMk,{...o,more:1});   // no Mk carries one machine's planned input: more machines (rounded up), each trunk carries less
  if(L3.ok){L3.note=[...L3.note,"More machines than planned: one "+MKS[mk][0]+" belt cannot carry the planned input of one machine, so the machine count is rounded up (each machine gets less)"];return L3}
  return L;
}
// Growth lane, one machine per lane (WIP): seed container C and Biomass container B each feed one machine W input port by a straight belt; the machine output goes straight east into the out container O; O's top port returns the growth item over the top into C's north face; O's bottom ports feed 2 parallel belts down into the sink container S (net). Stacked vertically, one lane per machine.
function plcGrowthLane1(P,item,mk,spMk,o={}){
  const no=why=>({ok:false,why}),BX=o.box||PLC_BOX;
  const T=P.nodes[item],cb=plnCb(T.crafter);if(!cb)return no("No machine builds this recipe");
  const d=def(cb.id),pp=(cls)=>portsOf({cls,x:0,y:0,rot:0,off:[]});
  const mp=pp(d.key);
  const gi=T.rec.i.find(([x])=>x===item),bio=T.rec.i.find(([x])=>x!==item);
  if(!gi||!bio)return no("Growth: recipe needs the growth item and one more input");
  const wIn=mp.filter(p=>p.nx===-1&&p.dir!=="out").sort((a,b)=>a.y-b.y),eOut=mp.find(p=>p.nx===1&&p.dir!=="in");
  if(wIn.length<2||!eOut)return no("Growth: machine needs two W input ports and one E output port");
  const mOff=mp.filter(p=>p!==wIn[0]&&p!==wIn[1]&&p!==eOut);
  if(mOff.some(p=>!p.tg))return no("Growth: machine has an unused port that cannot be disabled");
  const bc=PLC_BELT[mk];
  const cp=pp(BX),pw=cp.find(p=>p.f==="W"),pe=cp.find(p=>p.f==="E");
  if(!pw||!pe||pw.y!==pe.y)return no("Growth: container W/E ports not aligned");
  const nP=cp.filter(p=>p.ny===-1),sP=cp.filter(p=>p.ny===1);
  if(!nP.length||sP.length<2)return no("Growth: container needs a north port and two south ports");
  const bw=def(BX).w,bh=def(BX).h,w=d.w,X0=2*bw+1,rec=rk(T.rec);
  const a=wIn[0],b=wIn[1];
  const seed=gi[1]*1;   // one machine: N = 1
  const bt=(x,y,r=0)=>({cls:bc,x,y,h:0,rot:r,pid:0});
  const box=(x,y,ct)=>({cls:BX,x,y,h:0,rot:0,pid:0,ct});
  const it=[];
  it.push({cls:d.key,x:X0,y:0,h:0,rot:0,pid:0,rec,off:mOff.map(p=>p.key)});
  const C={x:0,y:a.y-pe.y},stag=b.y-a.y<bh,rB=a.y+bh,B={x:0,y:(stag?rB:b.y)-pe.y};   // stag: input ports closer than one container: B goes below C with bends
  it.push(box(C.x,C.y,[{item:gi[0],n:0,inf:true}]));                  // seed container C (Xenoeukarya)
  it.push(box(B.x,B.y,[{item:bio[0],n:0,inf:true}]));                     // Biomass container B
  for(let x=C.x+bw;x<X0+a.x;x++)it.push(bt(x,a.y,0));                     // straight belt C -> machine W port A
  if(!stag)for(let x=B.x+bw;x<X0+b.x;x++)it.push(bt(x,b.y,0));          // straight belt B -> machine W port B
  else{for(let x=B.x+bw;x<X0+b.x-1;x++)it.push(bt(x,rB,0));for(let y=rB;y>b.y;y--)it.push(bt(X0+b.x-1,y,3));it.push(bt(X0+b.x-1,b.y,0))}   // staggered: belt east below C, bend north, bend east into W port B
  // output: machine E port -> straight belt -> out container O
  const OX=X0+w+1,OY=(X0+0)*0+eOut.y-pw.y;
  it.push(bt(X0+eOut.x+1,eOut.y,0));
  for(let x=X0+eOut.x+2;x<OX;x++)it.push(bt(x,eOut.y,0));
  it.push(box(OX,OY,[]));                                                 // O: out container (net leaves through its bottom)
  // return: O top port -> up to ry -> west -> down into C north port
  const ry=Math.min(-2,C.y-3);
  // return (user example): the machine N output port -> belt north -> west over the top -> south into the seed container C north port. rot: 3 = north, 1 = south (game convention)
  const nM=mp.find(p=>p.nx===0&&p.ny===-1&&p.dir!=="in")||mp.find(p=>p.nx===0&&p.ny===-1);if(!nM)return no("Growth: machine has no N output port");
  const cx=C.x+nP[0].x;
  for(let y=-1;y>=ry;y--)it.push(bt(X0+nM.x,y,y===ry?2:3));           // north from the N port (corner at ry turns west)
  for(let x=X0+nM.x-1;x>cx;x--)it.push(bt(x,ry,2));                    // west along the top
  it.push(bt(cx,ry,1));for(let y=ry+1;y<=C.y-1;y++)it.push(bt(cx,y,1));   // south into the seed container north face                          // down into C's north face (corner at (cx,ry) turns south)
  // sink: O bottom ports -> 2 parallel belts down -> S container
  const SY=OY+bh+2,SX=OX;
  for(const sp of [sP[0],sP[1]])for(let y=OY+bh;y<SY;y++)it.push(bt(OX+sp.x,y,1));   // sink belts south
  it.push(box(SX,SY,[]));                                                 // S: sink container (net output)
  let x0=Infinity,y0=Infinity;it.forEach(q=>{if(q.x<x0)x0=q.x;if(q.y<y0)y0=q.y});
  const items=it.map(q=>({...q,x:q.x-x0,y:q.y-y0}));
  let W=0,H=0;items.forEach(q=>{const e=dim(q);if(q.x+e.w>W)W=q.x+e.w;if(q.y+e.h>H)H=q.y+e.h});
  return{ok:true,items,lanes:1,per:[1],makes:T.pmach,note:["Seed: put "+seed+" "+plnNm(gi[0])+" in the seed container before starting (N = machines x input per cycle = 1 x "+gi[1]+")","Growth: the output goes into the out container; its top port returns the growth item into the seed container; its bottom ports feed the sink container (net)"],mod:false,box:BX,mk,pitch:Math.max(1,H+1),w:W,h:H,growth:true,src:{P,item,mk,spMk,o}};
}
// all machines: one lane per machine stacked vertically (each lane is a complete single-machine growth lane)
function plcGrowthLane(P,item,mk,spMk,o={}){
  const r=plcGrowthLane1(P,item,mk,spMk,o);if(!r.ok)return r;
  const N=Math.max(1,P.nodes[item].machines),step=r.h+1,items=[];
  for(let k=0;k<N;k++)r.items.forEach(q=>items.push({...q,y:q.y+k*step}));
  const gi=P.nodes[item].rec.i.find(([x])=>x===item);
  return{...r,items,lanes:N,per:Array(N).fill(1),makes:N*P.nodes[item].pmach,h:N*step-1,pitch:step,note:["Seed: the seed container is infinite (as in your example build): it supplies "+plnNm(gi[0])+" to the loop, no initial amount needed; the machines double it, the net arrives in the sink container",...r.note.slice(1)]};
}
// 4-input stage, lane-based (phase 1): one machine per lane. Ins: 2 W ports (a, b), 1 N port (n), 1 S port (s); out: first E port. Each input is a source container with its own belt; N and S belts come over the top / under the bottom. Unused machine ports are disabled.
function plcFourLane(P,item,mk,spMk,o={}){
  const no=why=>({ok:false,why:"Four: "+why}),BX=o.box||PLC_BOX;
  const T=P.nodes[item],cb=plnCb(T.crafter);if(!cb)return no("No machine builds this recipe");
  const d=def(cb.id),pp=cls=>portsOf({cls,x:0,y:0,rot:0,off:[]});
  const mp=pp(d.key),ins=T.rec.i.map(([x])=>x);
  const Wp=mp.filter(p=>p.nx===-1&&p.dir!=="out").sort((p,q)=>p.y-q.y),Np=mp.filter(p=>p.nx===0&&p.ny===-1&&p.dir!=="out").sort((p,q)=>p.x-q.x),Sp=mp.filter(p=>p.nx===0&&p.ny===1&&p.dir!=="out").sort((p,q)=>p.x-q.x),Ep=mp.filter(p=>p.nx===1&&p.dir!=="in").sort((p,q)=>p.y-q.y);
  if(Wp.length<2||!Np.length||!Sp.length||!Ep.length)return no("machine needs 2 W, 1 N, 1 S input port and 1 E output port");
  const a=Wp[0],b=Wp[1],n=Np[0],s=Sp[0],eOut=Ep[0],used=[a,b,n,s,eOut],mOff=mp.filter(p=>!used.includes(p));
  if(mOff.some(p=>!p.tg))return no("machine has an unused port that cannot be disabled");
  const cp=pp(BX),pe=cp.find(p=>p.f==="E"),pw=cp.find(p=>p.f==="W");
  if(!pe||!pw||pw.y!==pe.y)return no("container W/E ports not aligned");
  const N=Math.max(1,T.machines),fl=x=>{const e=P.edges.find(e=>e.from===x&&e.to===item);return e?e.flow/N:0};
  for(const x of ins)if(fl(x)>MKS[mk][1])return no("one machine needs "+plnR2(fl(x))+"/min of "+plnNm(x)+" but a "+MKS[mk][0]+" belt carries "+MKS[mk][1]+"/min: pick a higher belt Mk");
  const bw=def(BX).w,bh=def(BX).h,w=d.w,h=d.h,X0=2*bw+1,rec=rk(T.rec),bc=PLC_BELT[mk];
  const bt=(x,y,r=0)=>({cls:bc,x,y,h:0,rot:r,pid:0}),box=(x,y,ct)=>({cls:BX,x,y,h:0,rot:0,pid:0,ct}),src=(x,it)=>[{item:x,n:0,inf:true}];
  const it=[{cls:d.key,x:X0,y:0,h:0,rot:0,pid:0,rec,off:mOff.map(p=>p.key)}];
  // W inputs: container C1 -> port a (straight); container C2 -> port b (straight, or staggered below C1 when the ports are closer than one container)
  const C1={x:0,y:a.y-pe.y},stag=b.y-a.y<bh,rB=a.y+bh,C2={x:0,y:(stag?rB:b.y)-pe.y};
  it.push(box(C1.x,C1.y,src(ins[0])),box(C2.x,C2.y,src(ins[1])));
  for(let x=C1.x+bw;x<X0+a.x;x++)it.push(bt(x,a.y,0));
  if(!stag)for(let x=C2.x+bw;x<X0+b.x;x++)it.push(bt(x,b.y,0));
  else{for(let x=C2.x+bw;x<X0+b.x-1;x++)it.push(bt(x,rB,0));for(let y=rB;y>b.y;y--)it.push(bt(X0+b.x-1,y,3));it.push(bt(X0+b.x-1,b.y,0))}
  // N input: container CN above C1, belt east along rN, turn south into the N port
  const yN=Math.min(-1-pe.y,C1.y-bh),rN=yN+pe.y;
  it.push(box(0,yN,src(ins[2])));
  for(let x=bw;x<X0+n.x;x++)it.push(bt(x,rN,0));
  it.push(bt(X0+n.x,rN,1));for(let y=rN+1;y<=-1;y++)it.push(bt(X0+n.x,y,1));
  // S input: container CS below C2, belt east along rS, turn north into the S port
  const yS=Math.max(h-pe.y,C2.y+bh),rS=yS+pe.y;
  it.push(box(0,yS,src(ins[3])));
  for(let x=bw;x<X0+s.x;x++)it.push(bt(x,rS,0));
  it.push(bt(X0+s.x,rS,3));for(let y=rS-1;y>=h;y--)it.push(bt(X0+s.x,y,3));
  // output: machine E port -> straight belt -> out container O (no return, no sink)
  const OX=X0+w+1,OY=eOut.y-pw.y;
  for(let x=X0+eOut.x+1;x<OX;x++)it.push(bt(x,eOut.y,0));
  it.push(box(OX,OY,[]));
  let x0=Infinity,y0=Infinity;it.forEach(q=>{if(q.x<x0)x0=q.x;if(q.y<y0)y0=q.y});
  const lane=it.map(q=>({...q,x:q.x-x0,y:q.y-y0}));
  let W=0,H=0;lane.forEach(q=>{const e=dim(q);if(q.x+e.w>W)W=q.x+e.w;if(q.y+e.h>H)H=q.y+e.h});
  const step=H+1,items=[];
  for(let k=0;k<N;k++)lane.forEach(q=>items.push({...q,y:q.y+k*step}));
  const note=ins.map((x,i)=>"Input "+(i+1)+" "+plnNm(x)+": "+(P.nodes[x]&&P.nodes[x].rec?"made by another factory: build it separately and feed this container":"source container (infinite)"));
  return{ok:true,items,lanes:N,per:Array(N).fill(1),makes:N*T.pmach,h:N*step-1,pitch:step,w:W,mod:false,box:BX,mk,four:true,note:["Four inputs: one machine per lane, "+N+" lane(s)",...note],src:{P,item,mk,spMk,o}};
}
function placerLayoutA(P,item,mk,spMk,o={}){if(PLC_PREFAB&&!o.nopf&&!o.mod){const q=pfCompose(P,item,mk,spMk,o),pin=o.eng&&o.eng!=="auto";if(q.ok&&q.fixedTile)return q;if(q.ok){const bk=placerBk(),T=placerTile(q,bk);if(T.ok){q.tile=T;q.tileBk=bk.join();return q}plcFb=(PLC_ENG[q.eng]||"engine")+" built a layout but the blocks do not fit: "+T.why;if(pin)return{ok:false,why:"Engine "+o.eng+" built a layout but the blocks do not fit: "+T.why}}else if(pin)return q}const FR=P.nodes[item]&&P.nodes[item].rec&&P.nodes[item].rec.i.length===4&&!P.nodes[item].rec.i.some(([x])=>x===item);if(FR){try{return plcFourLane(P,item,mk,spMk,o)}catch(e){return{ok:false,why:"Four: layout not built for this recipe ("+e.message+")"}}}const GR=P.nodes[item]&&P.nodes[item].rec&&P.nodes[item].rec.i.some(([x])=>x===item);if(GR&&P.nodes[item].rec.i.length===2){try{return plcGrowthLane(P,item,mk,spMk,o)}catch(e){return{ok:false,why:"Step 1: only single-input single-recipe plans. Growth recipe "+plnNm(item)+": feedback layout not built for this recipe ("+e.message+")"}}}if(GR)return{ok:false,why:"Step 1: only single-input single-recipe plans. Growth recipe "+plnNm(item)+": the feedback layout for more than one extra input is not built yet"};const GA=Object.values(P.nodes).find(n=>n.rec&&n.rec.i.some(([x])=>x===n.item));if(GA)return{ok:false,why:"Step 1: only single-input single-recipe plans. Growth recipe "+plnNm(GA.item)+": the feedback layout inside a chain is not built yet"};
P=plcUnshare(P,item);
  const BX=o.box||PLC_BOX,no=why=>({ok:false,why});
  const tr=plcTree(P,item);if(!tr.ok)return no(tr.why);
  if(tr.two||tr.ch.length>1)return placerBank(P,item,mk,spMk,o);
  const T=P.nodes[item],N=T.machines,eIn=P.edges.find(e=>e.from===P.raw[0].item&&e.to===item),eOut=P.edges.find(e=>e.to==null);
  const m0=Math.floor(MKS[mk][1]/Math.max(T.pmach,T.pmach*eIn.flow/eOut.flow)+1e-9);   // machines one belt feeds
  if(!o.mod&&(PLC_BANK||o.bank||N>m0||o.more))return placerBank(P,item,mk,spMk,o);
  const cb=plnCb(T.crafter);if(!cb)return no("No machine builds this recipe");
  const d=def(cb.id),pp=cls=>portsOf({cls,x:0,y:0,rot:0,off:[]});
  const mp=pp(d.key),inP=mp.find(p=>p.f==="N"&&p.dir!=="out"),outP=mp.find(p=>p.f==="S"&&p.dir!=="in");
  if(!inP||!outP)return no("Step 1: machine has no N input / S output port");
  const mOff=mp.filter(p=>p!==inP&&p!==outP);
  if(mOff.some(p=>!p.tg))return no("Step 1: machine has an unused port that cannot be disabled");
  const bc=PLC_BELT[mk],sc=PLC_SPL[spMk],sPort=pp(sc).find(p=>p.f==="N");
  if(!sPort)return no("Step 1: splitter ports not found");
  const cap=i=>MKS[i][1],inF=T.pmach*eIn.flow/eOut.flow,m=Math.floor(cap(mk)/Math.max(T.pmach,inF)+1e-9);
  if(m<1)return no("One machine needs "+plnR2(Math.max(T.pmach,inF))+"/min but a "+MKS[mk][0]+" belt carries "+cap(mk)+"/min: pick a higher belt Mk");
  const nL=Math.ceil(N/m),nmax=Math.ceil(N/nL),cnt=[];
  for(let k=0;k<nL;k++)cnt.push(Math.floor(N/nL)+(k<N%nL?1:0));
  if(cap(spMk)<nmax*inF-1e-9)return no("Splitter "+MKS[spMk][0]+" is too slow for a lane ("+plnR2(nmax*inF)+"/min): set the splitter Mk higher");
  const cp=pp(BX),pw=cp.find(p=>p.f==="W"),pe=cp.find(p=>p.f==="E");
  if(!pw||!pe||pw.y!==pe.y)return no("Step 1: container W/E ports not aligned");
  const bw=def(BX).w,w=d.w,h=d.h,X0=2*bw+1,EM=X0+nmax*w,XC=EM+1+bw,rec=rk(T.rec);
  const bt=(x,y,r=0)=>({cls:bc,x,y,h:0,rot:r,pid:0});
  const box=(x,y,ct)=>({cls:BX,x,y,h:0,rot:0,pid:0,ct});
  const lane=n=>{
    const it=[];
    for(let i=0;i<n;i++)it.push({cls:d.key,x:X0+i*w,y:0,h:0,rot:0,pid:0,rec,off:mOff.map(p=>p.key)});
    for(let x=X0;x<=X0+(n-1)*w+inP.x;x++){   // trunk ends at the last splitter (no dead-end stub: a clean column is needed to cross a wall)
      if((x-X0)%w===inP.x)it.push({cls:sc,x,y:-1,h:0,rot:0,pid:0,off:[sPort.key]});
      else it.push(bt(x,-1));
    }
    for(let x=X0;x<=EM;x++)it.push(bt(x,h));
    if(o.mod)for(let x=0;x<=bw;x++)it.push(bt(x,-1));
    else{it.push(box(0,-1-pe.y,[{item:P.raw[0].item,n:0,inf:true}]));it.push(bt(bw,-1))}
    it.push(box(bw+1,-1-pe.y,[]));
    it.push(box(EM+1,h-pw.y,[]));
    if(o.mod){for(let y=h;y>=0;y--)it.push(bt(XC,y,3));it.push(bt(XC,-1),bt(XC+1,-1))}
    else{it.push(bt(XC,h));it.push(box(XC+1,h-pw.y,[]))}
    return it;
  };
  const a=lane(nmax),y0=plcMmin(a,(b=>b.y)),pitch=plcMmax(a,(b=>b.y+dim(b).h))-y0+1;
  const it=[];cnt.forEach((n,k)=>lane(n).forEach(b=>it.push({...b,y:b.y+k*pitch})));
  const mx=plcMmin(it,(b=>b.x)),my=plcMmin(it,(b=>b.y)),items=it.map(b=>({...b,x:b.x-mx,y:b.y-my}));
  const nt=["Makes "+plnR2(N*T.pmach)+"/min (target "+plnR2(T.rate)+")"];
  if(nL>1)nt.push(nL+" parallel lanes ("+cnt.join("+")+" machines), each with its own "+(o.mod?"in/out edge":"source and sink container")+", because one "+MKS[mk][0]+" belt carries "+cap(mk)+"/min");
  if(mk===2||spMk===2)nt.push("Mk3 belt/splitter ids are not verified");
  return{ok:true,items,lanes:nL,per:cnt,makes:N*T.pmach,note:nt,mod:!!o.mod,box:BX,mk,pitch,w:plcMmax(items,(b=>b.x+dim(b).w)),h:plcMmax(items,(b=>b.y+dim(b).h)),src:{P,item,mk,spMk,o}};
}
// unchecked mode: first anchor inside an existing floor where the factory fits (noBuild with STRICT rules)
function placerFit(items,w,h){
  let tries=0;
  for(const r of areas(layer).floors)
    for(let ax=r.x;ax+w<=r.x+r.w;ax++)for(let ay=r.y;ay+h<=r.y+r.h;ay++){
      if(++tries>3000)return null;   // ponytail: brute scan, ceiling 3000 anchors
      if(!noBuild(items.map((b,i)=>mItem({...b,id:-1-i,x:b.x+ax,y:b.y+ay,h:layer}))))return{x:ax,y:ay};
    }
  return null;
}
// smallest standard station block whose floor holds the factory (ok[i] = block type i ticked)
function placerBlock(L,ok=[true,true,true]){
  for(const [i,nm] of PL_STD.entries()){if(!ok[i])continue;
    const cls=Object.keys(BASE).find(k=>BASE[k].kind==="b"&&BASE[k].name===nm),f=cls&&floorRect({cls,x:0,y:0,h:0,rot:0});
    if(f&&L.w<=f.w&&L.h<=f.h)return{cls,f};
  }
  return null;
}
// spread a layout over several blocks of one type: cut it at free columns (a belt crossing = underground pair, entrance+exit = the two cells beside the cut, span <= maxApart), then cut lanes into rows of blocks
// occupancy map cell -> item for a list of placed items (items in layout coordinates)
const K=(x,y)=>(x+2)*1048576+(y+2);   // occupancy key: numeric (string keys were the placerCut hot spot)
function plcOcc(IT){const occ=new Map();IT.forEach(b=>{const e=dim(b);for(let i=0;i<e.w;i++)for(let j=0;j<e.h;j++)occ.set(K(b.x+i,b.y+j),b)});return occ}
// can a wall be cut at column c (entrance c-1, exit c) through the items? returns the underground pairs' cells, or null
function plcTryCut(IT,occ,h,bank,c){
    const isB=b=>!!b&&PLC_BELT.includes(b.cls);
    const mk=[];
    for(let y=0;y<h;y++){const a=occ.get(K(c-1,y)),b=occ.get(K(c,y));
      if(a&&a===b)return null;
      if(bank){   // bank: only east-flowing belt pairs cross the wall; empty cells and vertical belts are fine
        if(a&&b){
          if(!(isB(a)&&isB(b)&&a.rot===b.rot&&(a.rot===0||a.rot===2)))return null;   // same-direction east or west belt pair
          const sd=(q,dy)=>{const n=occ.get(K(q.x,q.y+dy));return !!n&&isB(n)&&n.rot===(dy<0?1:3)};
          if(sd(a,-1)||sd(a,1)||sd(b,-1)||sd(b,1))return null;
          mk.push(a,b);
        }else if(a&&isB(a)&&a.rot===0)return null;   // belt flowing into nothing across the wall (a machine/box beside the wall is fine)
        else if(b&&isB(b)&&b.rot===2)return null;   // west belt at a wall mismatch: flows across the wall into an empty cell
        continue;
      }
      if(isB(a)&&isB(b)&&a.rot===0&&b.rot===0){mk.push(a,b);continue}
      if(isB(a)||isB(b))return null;
    }
    const ms=new Set(mk);
    for(const it of IT){if(isB(it))continue;
      for(const p of portsOf(it)){if(!p.en)continue;const t=occ.get(K(p.x+p.nx,p.y+p.ny));if(!t||!ms.has(t))continue;
        if(p.ny!==0||p.nx!==(t.x===c-1?1:-1))return null}}
    return mk;
}
// k blank columns inserted before column p: items with x>=p move k right, an east belt crossing p is stretched across the new cells; null when a machine/splitter/underground would be split or a west belt feeds across p
function plcBlank(IT,p,k,h,mx){
  const occ=plcOcc(IT),out=IT.map(b=>({...b})),fill=[],isB=b=>!!b&&PLC_BELT.includes(b.cls);
  const uy={};IT.forEach(b=>{if(PLC_UG.includes(b.cls)&&(b.rot&1)===0)(uy[b.y]=uy[b.y]||[]).push(b)});   // a horizontal underground pair that straddles p grows by k: must stay within the Mk span
  for(const y in uy){const l=uy[y].sort((a,b)=>a.x-b.x);for(let i=0;i+1<l.length;i+=2){const a=l[i],b=l[i+1];if(a.x<p&&p<=b.x&&b.x-a.x+k+1>mx)return null}}
  for(let y=0;y<h;y++){const A=occ.get(K(p-1,y)),B=occ.get(K(p,y));
    if(A&&A===B)return null;
    if(B&&(PLC_UG.includes(B.cls)||(isB(B)&&B.rot===2)))return null;
    if(A&&B&&(A.rec||PLC_SPL.includes(A.cls)||PLC_UG.includes(A.cls)))return null;
    if(A&&B&&A.cls.startsWith("DAT_Container")&&portsOf(A).some(q=>q.en&&q.x+q.nx===p&&q.y+q.ny===y)){   // a box port facing the cut column: the new cells must carry its flow, so only an east belt can continue it
      if(!(isB(B)&&B.rot===0))return null;
      for(let j=0;j<k;j++)fill.push({cls:B.cls,x:p+j,y,h:0,rot:0,pid:0});
    }
    if(A&&isB(A)&&A.rot===0)for(let j=0;j<k;j++)fill.push({cls:A.cls,x:p+j,y,h:0,rot:0,pid:0});
  }
  out.forEach(b=>{if(b.x>=p)b.x+=k});
  return out.concat(fill);
}
function placerCut(L,cls){
  const f=floorRect({cls,x:0,y:0,h:0,rot:0}),d=dim({cls,rot:0}),TW=d.w*FC,TH=d.h*FC,Fw=f.w,Fh=f.h,nm=BASE[cls].name;
  const BK=L.bank||L.tall;   // tall: virtual tall canvas (pfBands) cut into the same wall grid as a bank
  const mx=def(PLC_UG[L.mk]).maxApart,per=Math.floor((Fh+1)/L.pitch);
  if(!BK&&per<1)return{ok:false,why:(L.bank?"the factory is ":"one lane is ")+(L.pitch-1)+" cells tall, the "+nm+" floor is only "+Fh};
  const IT=L.items.map(b=>({...b}));let occ,Hh=L.h;   // working copies: a row gap shifts them in place
  const mkOcc=()=>{occ=new Map();IT.forEach(b=>{const e=dim(b);for(let i=0;i<e.w;i++)for(let j=0;j<e.h;j++)occ.set(K(b.x+i,b.y+j),b)})};mkOcc();
  const isB=b=>!!b&&PLC_BELT.includes(b.cls);
  const tryCut=c=>plcTryCut(IT,occ,L.h,BK,c);
  const cuts=[],ugs=[];let s=0;
  if(L.cuts){const cl=L.cuts.slice();
    for(let i=0;i<cl.length;i++){let c=cl[i],r=tryCut(c);
      if(!r){   // not free: insert k blank columns at c (the wall then lands on the first k-shifted free column)
        let done=false;
        const prev=cuts.length?cuts[cuts.length-1]:0;
        for(let p=c;p>Math.max(prev,c-6)&&!done;p--)for(let k=1;k<=6&&!done;k++){const IT2=plcBlank(IT,p,k,L.h,mx);if(!IT2)continue;   // p: insertion column (up to 6 left of the planned cut)
          const c2=p+k,r2=plcTryCut(IT2,plcOcc(IT2),L.h,true,c2);
          const nxt=i+1<cl.length?cl[i+1]:L.w,spill=IT2.some(b=>b.x>=c2&&b.x<nxt&&b.x+dim(b).w-c2>Fw);   // blank cut must not push items past the floor end
          if(r2&&!spill&&c2-prev<=Fw&&c2-prev>=Math.max(2,d.w*FC+2-mx)){IT.splice(0,IT.length,...IT2);mkOcc();for(let j=i+1;j<cl.length;j++)if(cl[j]>=p)cl[j]+=k;c=c2;r=r2;done=true}}
        if(!done)return{ok:false,why:"internal: bank cut column "+c+" is not free even with 6 blank columns"};
      }
      cuts.push(c);ugs.push(...r)}}
  else while(L.w-s>Fw){
    let ok=null,c=0;
    for(let e=Fw;e>=Math.max(2,d.w*FC+2-mx);e--){const r=tryCut(s+e);if(r){ok=r;c=s+e;break}}
    if(!ok)return{ok:false,why:"no free column to cross a wall within "+mx+" underground cells (a machine, splitter or container is in the way): pick a higher belt Mk or a bigger block type"};
    cuts.push(c);ugs.push(...ok);s=c;
  }
  const rc=[];
  if(BK){   // bank: also cut rows (2D tiling); a vertical belt crossing a row wall = underground pair
    const spl=q=>!!q&&PLC_SPL.includes(q.cls),hz=q=>isB(q)&&(q.rot===0||q.rot===2);
    const tryRow=c=>{
      const mk=[],side=(x,yy)=>{const l=occ.get(K(x-1,yy)),r=occ.get(K(x+1,yy));return !!(l&&isB(l)&&l.rot===0)||!!(r&&isB(r)&&r.rot===2)};
      for(let x=0;x<L.w;x++){
        const A=occ.get(K(x,c-1)),B=occ.get(K(x,c));
        if(A&&A===B)return null;
        if(spl(A)||spl(B))return null;
        if(A&&B){
          if(isB(A)&&isB(B)&&A.rot===B.rot&&(A.rot===1||A.rot===3)){
            if(ugs.includes(A)||ugs.includes(B)||side(x,c-1)||side(x,c))return null;
            mk.push(A,B);continue}
          if(hz(A)&&hz(B))continue;
          if(isB(A)||isB(B))return null;
          continue}
        if(A&&isB(A)&&A.rot===1)return null;   // belt flowing into the empty cell across the wall
        if(B&&isB(B)&&B.rot===3)return null;
      }
      const ms=new Set(mk);
      for(const it of IT){if(isB(it))continue;
        for(const p of portsOf(it)){if(!p.en)continue;const t=occ.get(K(p.x+p.nx,p.y+p.ny));if(!t||!ms.has(t))continue;
          if(p.nx!==0||p.ny!==(t.rot===1?1:-1))return null}}
      return mk;
    };
    const bl=q=>isB(q)||spl(q)||PLC_UG.includes(q.cls),vt=q=>bl(q)&&(q.rot===1||q.rot===3),ch=(a,b)=>a.x===b.x&&vt(a)&&vt(b)&&a.rot===b.rot;
    const gapRowOld=r0=>{
     const ix=new Map(IT.map((b,i)=>[b,i])),pa=IT.map((_,i)=>i),fd=i=>{while(pa[i]!==i)i=pa[i]=pa[pa[i]];return i},edges=[];
     IT.forEach((b,i)=>{const e=dim(b);for(let u=0;u<e.w;u++)for(let v=0;v<e.h;v++)for(const [dx,dy] of [[1,0],[0,1]]){
      const m=occ.get(K(b.x+u+dx,b.y+v+dy));if(!m||m===b)continue;
      if(dy&&ch(b,m)){edges.push([b,m,b.rot]);continue}
      if(dy&&!bl(b)&&!bl(m))continue;
      pa[fd(i)]=fd(ix.get(m))}});
     const T=[],Bm=[];IT.forEach((b,i)=>{const r=fd(i),e=dim(b);T[r]=Math.min(T[r]??1e9,b.y);Bm[r]=Math.max(Bm[r]??-1e9,b.y+e.h-1)});
     let best=null;
     for(let e=Fh;e>=Math.max(2,d.h*FC+2-mx);e--){const W=r0+e;
      let D=2;IT.forEach((b,i)=>{const r=fd(i);if(Bm[r]>=W-1&&T[r]<=W)D=Math.max(D,W+1-T[r])});
      if(D>=e||best&&D>=best.D)continue;   // a gap must shrink the remaining height (D<e), else the row loop never ends
      const sh=IT.map((b,i)=>Bm[fd(i)]>=W-1?D:0);
      if(edges.some(([a,b])=>sh[ix.get(b)]<sh[ix.get(a)]))continue;
      const fill=[];edges.forEach(([a,b,r])=>{for(let y=a.y+sh[ix.get(a)]+1;y<b.y+sh[ix.get(b)];y++)fill.push({cls:y===W-1||y===W?PLC_UG[L.mk]:PLC_BELT[L.mk],x:a.x,y,h:0,rot:r,pid:0})});
      const seen=new Set();let bad=false;
      IT.map((b,i)=>({...b,y:b.y+sh[i]})).concat(fill).forEach(m=>{const q=dim(m);for(let i=0;i<q.w;i++)for(let j=0;j<q.h;j++){const k=K(m.x+i,m.y+j);if(seen.has(k))bad=true;else seen.add(k)}});
      if(!bad)best={D,W,sh,fill}}
     return best};
    const gapRowFast=r0=>{
     const n=IT.length,pa=new Int32Array(n);for(let i=0;i<n;i++)pa[i]=i;
     const ix=new Map(IT.map((b,i)=>[b,i])),fd=i=>{while(pa[i]!==i)i=pa[i]=pa[pa[i]];return i},edges=[];
     IT.forEach((b,i)=>{const e=dim(b);for(let u=0;u<e.w;u++)for(let v=0;v<e.h;v++)for(const [dx,dy] of [[1,0],[0,1]]){
      const m=occ.get(K(b.x+u+dx,b.y+v+dy));if(!m||m===b)continue;
      if(dy&&ch(b,m)){edges.push([b,m,b.rot]);continue}
      if(dy&&!bl(b)&&!bl(m))continue;
      pa[fd(i)]=fd(ix.get(m))}});
     if(edges.some(q=>q[1].y!==q[0].y+1||dim(q[0]).h!==1))return gapRowOld(r0);
     const T=[],Bm=[];IT.forEach((b,i)=>{const r=fd(i),e=dim(b);T[r]=Math.min(T[r]??1e9,b.y);Bm[r]=Math.max(Bm[r]??-1e9,b.y+e.h-1)});
     const lo=Math.max(2,d.h*FC+2-mx),rowIt=new Map(),edgeAt=new Map();
     IT.forEach((b,i)=>{const e=dim(b),a=Math.max(b.y,r0+lo-1),z=Math.min(b.y+e.h-1,r0+Fh);for(let y=a;y<=z;y++){let l=rowIt.get(y);if(!l)rowIt.set(y,l=[]);l.push(i)}});
     edges.forEach((q,k)=>{const y=q[0].y;if(y>r0&&y<=r0+Fh){let l=edgeAt.get(y);if(!l)edgeAt.set(y,l=[]);l.push(k)}});
     let best=null;
     for(let e=Fh;e>=lo;e--){const W=r0+e;
      let D=2;for(const y of[W-1,W])for(const i of rowIt.get(y)||[]){const r=fd(i);if(Bm[r]>=W-1&&T[r]<=W)D=Math.max(D,W+1-T[r])}
      if(D>=e||best&&D>=best.D)continue;
      const sh=i=>Bm[fd(i)]>=W-1?D:0,ks=[];let bad=false;
      for(let y=r0+1;y<=W&&!bad;y++)for(const k of edgeAt.get(y)||[]){const q=edges[k],sa=sh(ix.get(q[0])),sb=sh(ix.get(q[1]));if(sb<sa){bad=true;break}if(sb>sa)ks.push(k)}
      if(bad)continue;
      ks.sort((p,q)=>p-q);
      const fill=[],seen=new Set();
      for(const k of ks){const [a,b,r]=edges[k];for(let y=a.y+1;y<b.y+D;y++){
        const c=K(a.x,y),o1=occ.get(c),o2=occ.get(K(a.x,y-D));
        if(seen.has(c)||(o1&&sh(ix.get(o1))===0)||(o2&&sh(ix.get(o2))===D)){bad=true;break}
        seen.add(c);fill.push({cls:y===W-1||y===W?PLC_UG[L.mk]:PLC_BELT[L.mk],x:a.x,y,h:0,rot:r,pid:0})}
       if(bad)break}
      if(!bad)best={D,W,fill}}
     if(!best)return null;
     return{D:best.D,W:best.W,sh:IT.map((b,i)=>Bm[fd(i)]>=best.W-1?best.D:0),fill:best.fill}};
    const gapRow=r0=>{
      if(PLC_GAP_OLD)return gapRowOld(r0);
      const t0=performance.now(),g=gapRowFast(r0),t1=performance.now();
      if(PLC_GAP_CMP){const o=gapRowOld(r0),t2=performance.now(),S=PLC_GAP_STAT;S.n++;S.tNew+=t1-t0;S.tOld+=t2-t1;if(JSON.stringify(g)!==JSON.stringify(o))S.bad++}
      return g};
    let r0=0;
    while(Hh-r0>Fh){
      let ok=null,c=0;
      for(let e=Fh;e>=1;e--){const r=tryRow(r0+e);if(r&&(r.length===0||e>=d.h*FC+2-mx)){ok=r;c=r0+e;break}}   // a wall with nothing crossing it can be any tile height
      if(!ok){const g=gapRow(r0);if(!g)return{ok:false,why:"no free row to cross a wall within "+mx+" underground cells, even with a row gap: pick a higher belt Mk or a bigger block type"};
        IT.forEach((b,i)=>{b.y+=g.sh[i]});IT.push(...g.fill);ugs.push(...g.fill.filter(q=>q.cls===PLC_UG[L.mk]));Hh+=g.D;mkOcc();rc.push(g.W);r0=g.W;continue}
      rc.push(c);ugs.push(...ok);r0=c;
    }
  }
  const ug=new Set(ugs),pc=x=>cuts.filter(c=>c<=x).length,pr=y=>rc.filter(c=>c<=y).length;
  const ms=IT.map(b=>{const i=pc(b.x);let y;
    if(BK){const q=pr(b.y);y=q*TH+b.y-(rc[q-1]||0)}
    else{const g=Math.floor(Math.floor(b.y/L.pitch)/per);y=g*TH+b.y-g*per*L.pitch}
    return{...b,cls:ug.has(b)?PLC_UG[L.mk]:b.cls,x:i*TW+b.x-(i?cuts[i-1]:0),y}});
  const seen=new Set();let ov=0;   // cells claimed by two items: a layout bug, the caller retries or reports it
  for(const m of ms){const e=dim(m);for(let i=0;i<e.w;i++)for(let j=0;j<e.h;j++){const k=K(m.x+i,m.y+j);if(seen.has(k))ov++;else seen.add(k)}}
  const cols=cuts.length+1,rows=BK?rc.length+1:Math.ceil(L.lanes/per),blocks=[];
  for(let g=0;g<rows;g++)for(let i=0;i<cols;i++)
    if(ms.some(m=>m.x>=i*TW&&m.x<(i+1)*TW&&m.y>=g*TH&&m.y<(g+1)*TH))blocks.push({cls,x:i*d.w,y:g*d.h});
  const span=ugPairs(ms.filter(isM)).filter(p=>p&&p.n>mx).length;   // a pair longer than the Mk span (ugPairs pairs same-row UGs in order): layout bug, placerTile skips it
  return{ok:true,blocks,ms,ug:ugs.length,cols,rows,max:mx,rc,ov,span};
}
// best block type among the ticked ones (fewest blocks); no tick fits -> the reason of the last failure
function placerTile(L,ok){
  try{return placerTileX(L,ok)}catch(e){return{ok:false,why:"internal error while fitting the blocks ("+e.message+")",blocks:[]}}
}
function placerTileX(L,ok){const g=placerTileGen(L,ok);for(;;){const s=g.next();if(s.done)return s.value}}
// one (block type, G) run per step: the preview yields between steps so a huge plan does not freeze the page
// One search step per yield (the preview shows progress and stays responsive). Phase 1: the unlimited layout of every (block type, G) and a tile estimate from it (no cutting).
// Phase 2: cut the candidates in estimate order and stop once the best found is no worse than the next estimate.
// Choice rule unchanged: even bands first, then fewest blocks, then squarest, then smaller G, then earlier block type.
// One search step per yield (the preview shows progress and stays responsive). Phase 1: the unlimited layout of every (block type, G) and a tile estimate from it (no cutting).
// Fast path: when the biggest block type's best estimate is within 30% of the best estimate of any type, cut its candidates in estimate order and accept the first even-band cut that succeeds.
// Otherwise (or when no fast candidate succeeds): cut all candidates in estimate order, stop once the best found is no worse than the next estimate.
// Choice rule (old path): even bands first, then fewest blocks, then squarest, then smaller G, then earlier block type.
function* placerTileGen(L,ok){
  const Gs=PLC_G?[PLC_G]:Array.from({length:L.bank?L.t0:1},(_,i)=>i+1),pre=new Map(),cands=[];
  const lay=(cls,G,sep)=>L.bank?placerLayout(L.src.P,L.src.item,L.src.mk,L.src.spMk,{...L.src.o,fit:plcFit(cls,L.mk),G,sep}):L;
  for(let i=0;i<PL_ALL.length;i++){if(!ok[i])continue;const cls=plcCls(PL_ALL[i]),f=floorRect({cls,x:0,y:0,h:0,rot:0});
    for(const G of Gs){yield {phase:1,n:cands.length+1,total:PL_ALL.length*Gs.length,G,cls};
      const L2=lay(cls,G,false);pre.set(i+"|"+G,L2);
      cands.push({i,cls,G,ord:cands.length,est:L2.ok?Math.ceil(L2.w/f.w)*Math.ceil(L2.h/f.h):Infinity})}}
  const bad=q=>Math.max(q.cols,q.rows)>3*Math.max(1,Math.min(q.cols,q.rows));   // grid worse than 3:1 (long thin factory): a squarer candidate wins
  const sq=q=>Math.abs(q.cols-q.rows),ev=q=>q.L.even!==false;
  const rk=q=>[q.L.even!==false?0:1,bad(q)?1:0,q.blocks.length,sq(q),q.G,q.ord];
  const better=(r,b)=>{const x=rk(r),y=rk(b);for(let i=0;i<x.length;i++){if(x[i]!==y[i])return x[i]<y[i]}return false};   // even bands first (existing plans unchanged); uneven bands only when no even band count fits
  // one candidate cut: {r} on success, {fail} with the reason otherwise
  const memo=new Map(),runC=c=>{const k=c.i+"|"+c.G;if(!memo.has(k))memo.set(k,runC0(c));return memo.get(k)},runC0=c=>{const G=c.G;
    const run1=(sep,novc)=>{PLC_NOVC=novc;let L2;try{L2=(!sep&&!novc&&pre.get(c.i+"|"+G))||lay(c.cls,G,sep)}finally{PLC_NOVC=false}
      return L2.ok?nlDockCut(L2,c.cls):{ok:false,why:L2.why}};
    // 3 inputs: variant C is preferred; when its wall rows cannot be cut, the same stage is laid out with variant A
    const run=sep=>{const r1=run1(sep,false);return !r1.ok&&L.bank&&L.three?run1(sep,true):r1};
    let r=run(false);   // legacy layout first; sep layout (B chain segmented, on the left) only when legacy fails or overlaps
    if(L.bank&&L.two&&(!r.ok||r.ov||r.span)){const r2=run(true);if(r2.ok&&!r2.ov&&!r2.span)r=r2}
    if(r.ov)return{fail:"internal: overlap"};
    if(r.span)return{fail:"internal: underground pair longer than the belt span"};
    if(!r.ok)return{fail:r.why};
    r.G=G;r.L=r.L2;r.ord=c.ord;return{r}};
  // fast path: biggest ticked type at its cheapest estimate, unless some type's estimate is at least 30% smaller
  let bigI=-1,minEst=Infinity;cands.forEach(c=>{if(c.est<Infinity&&c.i>bigI)bigI=c.i;if(c.est<minEst)minEst=c.est});
  const bigC=cands.filter(c=>c.i===bigI&&c.est<Infinity).sort((a,b)=>a.est-b.est||a.ord-b.ord);
  if(bigC.length&&!(minEst<=0.7*bigC[0].est)){
    for(let k=0;k<bigC.length;k++){yield {phase:2,n:k+1,total:bigC.length,G:bigC[k].G,cls:bigC[k].cls};
      const x=runC(bigC[k]);if(x.r&&ev(x.r)&&(!L.bank||!bad(x.r)))return x.r}
  }
  // full path: every candidate in estimate order, stop when proven
  const order=cands.slice().sort((a,b)=>a.est-b.est||a.ord-b.ord),fails=[];
  let best=null;
  for(let k=0;k<order.length;k++){const c=order[k],G=c.G;
    yield {phase:2,n:k+1,total:order.length,G,cls:c.cls};
    const x=runC(c);
    if(x.fail)fails[c.ord]=x.fail;
    else{const r=x.r;
      if(!best||better(r,best))best=r;
      const nx=order[k+1];if(nx&&ev(best)&&(!L.bank||!bad(best))&&best.blocks.length<=nx.est)break}   // proven: no remaining estimate beats the best found
  }
  if(best)return best;
  let why="";fails.forEach(w=>{if(w!==undefined)why=w});   // last failure in search order, as before
  return {ok:false,why:"Does not fit: "+why};
}
// plan mirrored (fl, left-right) then rotated n x 90deg clockwise; blocks in cells, machines in FC units, same origin.
// A machine moves with the block whose cell box holds it, relative to that block's FLOOR rect (the floor sits at the top-left of its cell box, so a plain
// box rotation shifted machines out of the rotated floor: root cause of "Cannot build here" on rotated plans). Same transform for ghost and placement.
// DOCKDF flip: remap b.df by nearest bay centre (rot 0<->2 reorders bays). q before, n after mirror, Wc = plan width in cells
const plcDfMir=(q,n,Wc)=>{const A=bayRects({...q,id:-1,h:0}),B=bayRects({...n,id:-1,h:0}),a=Array.from({length:dkN(q.cls)},()=>({item:'',bLoading:0}));
  A.forEach(r=>{if(r.i<0||!(q.df[r.i]||{}).item)return;const cx=Wc-(r.x+r.w/2),cy=r.y+r.h/2;let s=null,m=1e9;B.forEach(t=>{const d=Math.abs(t.x+t.w/2-cx)+Math.abs(t.y+t.h/2-cy);if(d<m){m=d;s=t}});if(s&&s.i>=0)a[s.i]={...q.df[r.i]}});
  return a.some(f=>f.item)?a:undefined};
function plT(P,n,fl){let b=P.blocks,m=P.ms;
  const fr=q=>{const r=floorRect({...q,id:-1});if(r)return r;const o=fcell(q);return{x:o.cx*FC,y:o.cy*FC,w:o.cw*FC,h:o.ch*FC}};
  const step=(tb,tm)=>{const ow=new Map(),fl=b.map(q=>floorRect({...q,id:-1}));b.forEach((q,i)=>{const o=fcell(q);for(let a=0;a<o.cw;a++)for(let c=0;c<o.ch;c++)ow.set((o.cx+a)+","+(o.cy+c),i)});
    const Hc=Math.max(1,plcMmax(b,q=>q.y+dim(q).h),plcMmax(m,q=>Math.ceil((q.y+dim(q).h)/FC))),nb=b.map(q=>tb(q,Hc));
    m=m.map(q=>{let i=ow.get(Math.floor(q.x/FC)+","+Math.floor(q.y/FC));
      if(i!=null&&!fl[i]){const j=fl.findIndex(r=>r&&(q.x>=r.x-1&&q.x<r.x+r.w+1&&q.y>=r.y&&q.y<r.y+r.h||q.y>=r.y-1&&q.y<r.y+r.h+1&&q.x>=r.x&&q.x<r.x+r.w));if(j>=0)i=j}   // a no-floor block (dock): its door column next to a floor belongs to that floor (else it lands 2 units off the wall after a 180/270 turn)
      return tm(q,i==null?null:fr(b[i]),i==null?null:fr(nb[i]),Hc)});b=nb};
  if(fl){const W=plcMmax(b,q=>q.x+dim(q).w),rs=q=>(def(q.cls)||{}).portsLayout?null:{rot:q.rot===0?2:q.rot===2?0:q.rot};
    step(q=>{const n={...q,x:W-q.x-dim(q).w,...(rs(q)||{})};if(q.df){const d=plcDfMir(q,n,W*FC);if(d)n.df=d;else delete n.df}return n},(q,F,G)=>{const d=dim(q);return{...q,...(mirM(q)||rs(q)||{}),x:F?G.x+F.w-(q.x-F.x)-d.w:W*FC-q.x-d.w}})}
  for(let k=0;k<(n&3);k++)step((q,Hc)=>({...q,x:Hc-q.y-dim(q).h,y:q.x,rot:((q.rot||0)+1)&3}),
    (q,F,G,Hc)=>{const d=dim(q),r={rot:((q.rot||0)+1)&3};return F?{...q,...r,x:G.x+F.h-(q.y-F.y)-d.h,y:G.y+q.x-F.x}:{...q,...r,x:Hc*FC-q.y-d.h,y:q.x}});
  return{blocks:b,ms:m}}
function placerPaste(){
  const P0=pasting.pl,P={...P0,...plT(P0,pasting.rot,pasting.fl)},bs=P.blocks.map(q=>({id:uid++,cls:q.cls,x:hover.x+q.x,y:hover.y+q.y,h:layer,rot:q.rot||0,pid:0,...(q.nm?{nm:q.nm}:{}),...(q.df?{df:q.df.map(f=>({...f}))}:{})}));   // nm: dock names of the build engine
  const hit=bs.some(b=>{const d=dim(b);return nonM().some(o=>{if(!lvHit(o,b,layer))return false;const e=dim(o);return hitR({x:o.x,y:o.y,w:e.w,h:e.h},{x:b.x,y:b.y,w:d.w,h:d.h})})});
  if(hit){const f=bs.find(b=>{const d=dim(b);return nonM().some(o=>{if(!lvHit(o,b,layer))return false;const e=dim(o);return hitR({x:o.x,y:o.y,w:e.w,h:e.h},{x:b.x,y:b.y,w:d.w,h:d.h})})}),d=dim(f);
    placeRefused([{i:{cls:f.cls,x:f.x,y:f.y,l:layer,w:d.w,h:d.h,rot:f.rot},why:"block overlaps another block"}],"Build plan",pasting.rot,pasting.fl,bs.length,P.ms.length,{x:hover.x,y:hover.y});return}
  const ms=P.ms.map(m=>({...m,id:uid++,mid:0,pid:0,x:hover.x*FC+m.x,y:hover.y*FC+m.y,h:layer}));
  const pushAll=(a,l)=>{for(let i=0;i<l.length;i+=20000)a.push(...l.slice(i,i+20000))};   // a spread of 100k+ items overflows the call stack
  const n0=S.blocks.length;pushAll(S.blocks,bs);const bad=noBuildWhy(ms.map(mItem));S.blocks.length=n0;
  if(bad.length){placeRefused(bad,"Build plan",pasting.rot,pasting.fl,bs.length,ms.length,{x:hover.x,y:hover.y});return}
  placeOk("Build plan",pasting.rot,pasting.fl,bs.length,ms.length);push();pushAll(S.blocks,bs);cutBelts(ms.filter(isBelt));pushAll(S.blocks,ms);plcPlan=P.plan||null;sel=new Set();pasting=null;all();
}
let plcL=null;
let plcPlan=null;
let PLC_GAP_OLD=false,PLC_GAP_CMP=false,PLC_GAP_STAT={n:0,bad:0,tOld:0,tNew:0};   // test hooks
let PLC_NOVC=false;   // set while placerTile retries a stage with variant A (variant C wall rows could not be cut)
let PLC_VC_FIRST=false;   // test hook: force 3-input variant C instead of variant A   // the last placed planner factory {item, rate}: drives the sim shortfall warning; not saved
// sim shortfall warning: mean of the last 12 samples of the planned item vs the requested rate (warns only, never blocks; no planned factory = no warning)
function plcWarn(ser){
  let e=$("prWarn");if(!e){e=document.createElement("div");e.id="prWarn";e.style.cssText="color:#ffb74d;font-weight:600;padding:4px 6px";const b=$("prBody");if(b)b.prepend(e)}
  const pl=plcPlan;if(!e||!pl||!ser||ser.length<12){if(e)e.textContent="";return}
  const got=ser.slice(-12).reduce((a,s)=>a+(s.it[pl.item]||0),0)/12;
  e.textContent=got<pl.rate*0.95?"Simulation returned "+Math.round(got)+"/min, you asked for "+pl.rate+"/min ("+plnNm(pl.item)+")":"";
}
const PLC_BKV=PL_ALL;
const placerBk=()=>PLC_BKV.map(c=>c===($("plnBk").value==="auto"?"BPO_Station_02":$("plnBk").value));   // "auto" = composer picks (cmpCompose sets CMP_BK)
const placerDock=()=>{const i=$("plnDkI").checked,o=$("plnDkO").checked;if(!i&&!o)return null;const t=$("plnDk").value;return{in:i?t:null,out:o?($("plnDkOT").value||t):null}};
// UI speed: result cache (last 8 layouts), coalesced + deferred compute with a "Building..." paint first (composer only: older engines stay synchronous for their tests)
let plcRunTok=0,plcBusyF=false,plcDebT=0,plcPv=null,plcT0=0,plcBI=0;const plcLC=new Map();
const plcAsync=()=>typeof CMP_ENGINE!=="undefined"&&CMP_ENGINE;
const plcKey=(x,dk)=>JSON.stringify([x.it,x.rate,x.mk,x.sp,$("plnBal").value,plnProto(),$("plnEnr").checked,PLN_PICK,$("plnBk").value,$("plnBuf").value,dk,["CMP_ENGINE","CMP_GROUPS","CMP_GROUPS_AUTO","CMP_BLK","CMP_MEMO","RB_ENGINE"].map(k=>window[k])]);
function plcApply(L){
  const dl=$("plnPrev");plcBusyF=false;$("plnPrevMap").style.opacity="";plcProgHide();
  $("plnEngBadge").textContent=L.ok?(L.eng==="cmp"?"Template: "+plcEngName(L):"Template: Zones"):"";
  if(L.ok&&L.rbWhy){const b=$("plnEngBadge"),w=String(L.rbWhy);b.textContent+=" - Strips fallback: "+(w.length>140?w.slice(0,139)+"…":w);b.title=w}else $("plnEngBadge").title="";
  {const dn=L.ok&&(L.note||[]).find(n=>/^Industrial dock not built/.test(n));if(dn){const b=$("plnEngBadge");b.textContent+=" - NO DOCKS: "+(dn.length>140?dn.slice(0,139)+"…":dn);b.title=(b.title?b.title+" | ":"")+dn}}
  if(!L.ok){plcL=null;plcT=null;placerClear();$("pvLine").textContent="";$("plnPrevErr").textContent=/^(Pick an item|internal error)/.test(L.why)?L.why:"Not supported yet: "+String(L.why).replace(/^BL: /,"").replace(/ \(NL used\)$/,"").replace(/^Engine zones built a layout but /,"");$("plnPlace").disabled=true;if(!dl.open)dl.showModal();return}
  plcL=L;placerPreview(L);
}
// worker: the deferred compute runs in a Blob worker (file:// cannot load worker files); any failure falls back to the synchronous placerRun
var plcNoWorker=false;let plcW=null,plcWId=0;
const plcKill=()=>{if(plcW){plcW.terminate();plcW=null}};
const plcSpawn=()=>{if(plcW)return plcW;if(typeof Worker==="undefined"||typeof FB_WORKER_SRC==="undefined"||window.plcNoWorker)return null;try{plcW=new Worker(URL.createObjectURL(new Blob(["self.__OV="+JSON.stringify(localStorage.getItem(OVK))+";self.__RSV="+JSON.stringify(localStorage.getItem(RSK))+";"+FB_WORKER_SRC])))}catch(_){plcNoWorker=true;return null}return plcW};
function plcRunW(open,x,dk,key,tok){
  plcKill();const w=plcSpawn();if(!x||!w)return placerRun(open);
  const id=++plcWId;
  w.onmessage=ev=>{if(ev.data.id!==id||tok!==plcRunTok)return;if(ev.data.prog){if(window.__progLog)window.__progLog.push(ev.data.prog);plcPv=ev.data.prog;plcBP();return}plcKill();const d=ev.data;if(d.err){plcNoWorker=true;return placerRun(open)}
    window.CMP_BK=d.bk;plcFb=d.fb;if(key){plcLC.set(key,{L:d.L,bk:d.bk,fb:d.fb});if(plcLC.size>8)plcLC.delete(plcLC.keys().next().value)}plcApply(d.L)};
  w.onerror=ev=>{ev.preventDefault();plcKill();plcNoWorker=true;if(tok===plcRunTok)placerRun(open)};
  const flags={};for(const k of Object.keys(window)){if(/^(CMP_|RB_)/.test(k)){const v=window[k];if(v==null||typeof v!=="object"&&typeof v!=="function")flags[k]=v}}
  try{w.postMessage({id,P:x.P,it:x.it,mk:x.mk,spMk:x.sp??x.mk,o:{box:$("plnBuf").value,mod:false,dock:dk},pick:PLN_PICK,bkval:$("plnBk").value,flags})}catch(_){plcKill();plcNoWorker=true;placerRun(open)}
}
function placerRun(open,defer){
  const dl=$("plnPrev");if(!open&&!dl.open)return;
  const dk=placerDock(),x=placerPlan();let key=null;try{if(x)key=plcKey(x,dk)}catch(_){}
  const hit=key&&plcLC.get(key);
  if(hit){plcLC.delete(key);plcLC.set(key,hit);++plcRunTok;window.CMP_BK=hit.bk;plcFb=hit.fb;return plcApply(hit.L)}   // seen state: instant
  if(defer&&plcAsync()){   // paint first, compute after; a newer request makes this one stale
    const tok=++plcRunTok;plcBusyF=true;if(!dl.open)dl.showModal();
    $("plnPlace").disabled=true;$("pvLine").textContent="Building...";$("plnPrevMap").style.opacity=".45";
    plcPv=null;plcT0=performance.now();clearInterval(plcBI);plcBI=setInterval(plcBP,250);plcBP();
    plcKill();requestAnimationFrame(()=>setTimeout(()=>{if(tok===plcRunTok)plcRunW(open,x,dk,key,tok)},0));return}
  ++plcRunTok;plcFb=null;
  const L=x?placerLayout(x.P,x.it,x.mk,x.sp??x.mk,{box:$("plnBuf").value,mod:false,dock:dk}):{ok:false,why:"Pick an item and a rate first"};
  if(key){plcLC.set(key,{L,bk:window.CMP_BK,fb:plcFb});if(plcLC.size>8)plcLC.delete(plcLC.keys().next().value)}
  plcApply(L);
}
function placerGo(){$("pvMk").value=$("plnMk").value;$("pvSp").value=$("plnSp").value;$("pvRate").value=$("plnRate").value;placerRun(true,true)}
// live modal: build settings re-run the preview; errors show inside the modal with Place off
const placerLive=()=>{clearTimeout(plcDebT);placerRun(false,true)};
let plcFb=null;const PLC_ENG={cmp:"Composer",zones:"Zones"};
const plcEngName=L=>L.eng!=="cmp"?"Zones":L.bl&&L.bl.cmp&&L.bl.cmp.rb?"Composer (recursive)":globalThis.RB_ENGINE?"Composer (strips fallback)":"Composer";   // which engine actually built it
   // names only: still read by gallery/old tests
function placerClear(){
  ["pvMach","pvBelt","pvSpl","pvBox","pvUg","pvBlk","pvCell","pvIO"].forEach(i=>{if($(i))$(i).textContent="-"});
  $("plnPrevNote").textContent="";$("plnPrevBig").textContent="";$("pvCostList").textContent="";
  const c=$("plnPrevMap"),g=c.getContext("2d");g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);
}
let plcV={z:1,ox:0,oy:0},plcRaf=0;
let plcT=null;   // last tile result (placerTile) for the open preview
let plcBig=false;   // big-factory confirm asked for the current preview
const plcTT=()=>plcT&&plcT.ok?plcT:{blocks:[{cls:plcCls("BPO_Station_02"),x:0,y:0}],ms:plcL.items};
const plcExt=T=>({w:Math.max(plcMmax(T.blocks,q=>(q.x+dim({cls:q.cls,rot:q.rot||0}).w)*FC),plcMmax(T.ms,m=>m.x+dim(m).w)),h:Math.max(plcMmax(T.blocks,q=>(q.y+dim({cls:q.cls,rot:q.rot||0}).h)*FC),plcMmax(T.ms,m=>m.y+dim(m).h))});
// setting a canvas size reallocates it even when unchanged: only assign when the size really differs (per-frame realloc was the zoom lag)
const plcSetSize=(c,w,h)=>{if(c.width!==w)c.width=w;if(c.height!==h)c.height=h};
function placerSize(){const c=$("plnPrevMap"),v=$("plnPrevView");plcSetSize(c,Math.max(1,v.clientWidth),Math.max(1,v.clientHeight));return{w:c.width,h:c.height}}   // content box (border excluded): canvas CSS size = attribute size, no rescale
const PLC_PAD=1;   // floor cells the drawn shell sticks out beyond a block tile (hull wall, doorway strip), all sides
// pixel box of the last placerShot: alpha >= 140 = block shells, floors, items (grid and axis lines are fainter)
function placerBox(w,h){const d=$("plnPrevMap").getContext("2d").getImageData(0,0,w,h).data;let l=w,t=h,r=-1,b=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>=140){if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y}
  return r<0?null:{l,t,r:r+1,b:b+1}}
// pass 1: layout extents + PLC_PAD; pass 2: scale so the measured drawn box (shells, doorways, items) fills the view minus 12px, centred
function placerFitView(){if(!plcL)return;plcCache=null;const {w,h}=placerSize(),E=plcExt(plcTT()),ew=E.w+2*PLC_PAD,eh=E.h+2*PLC_PAD;
  const s=Math.min((w-24)/ew,(h-24)/eh);plcV.z=Math.min(60,Math.max(.0005,s/CELLS.F));/* Fit may go below the wheel floor (.01): a tall factory (3520 cells) needs ~.005 */let k=CELLS.F*plcV.z;plcV.ox=(w-ew*k)/2+PLC_PAD*k;plcV.oy=(h-eh*k)/2+PLC_PAD*k;
  placerShot();
  const bx=placerBox(w,h);if(!bx)return;
  const qx=(bx.l+bx.r)/2-plcV.ox,qy=(bx.t+bx.b)/2-plcV.oy,f=Math.min((w-24)/(bx.r-bx.l),(h-24)/(bx.b-bx.t));
  plcV.z=Math.min(60,Math.max(.0005,plcV.z*f));const r=CELLS.F*plcV.z/k;
  plcV.ox=w/2-qx*r;plcV.oy=h/2-qy*r;placerShot()}
// last full render (offscreen copy) + its view: while panning at the same zoom the copy is shifted; a full repaint follows when the pan stops
let plcCache=null,plcIdle=0;
function placerShot(){
  const L=plcL;if(!L||!$("plnPrev").open)return;
  const {w,h}=placerSize(),T=plcTT();
  if(plcCache&&plcCache.w===w&&plcCache.h===h&&plcCache.T===T){   // zooming/panning: the last full render is shifted and scaled; a full repaint follows when the view stops changing
    const f=plcV.z/plcCache.z,g=$("plnPrevMap").getContext("2d");g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.drawImage(plcCache.c,plcV.ox-f*plcCache.ox,plcV.oy-f*plcCache.oy,w*f,h*f);
    clearTimeout(plcIdle);plcIdle=setTimeout(()=>{plcCache=null;placerShot()},160);return}
  const sv={S:S.blocks,view,layer,V,W,H,dpr,sel,active,pasting,drag,ugPend,mode,SM,OV,hoverIn,cw:cv.width,ch:cv.height};PLC_PREV=true;
  try{
    S.blocks=[...T.blocks.map((q,i)=>({id:i+1,cls:q.cls,x:q.x,y:q.y,h:0,rot:q.rot||0,pid:0,...(q.df?{df:q.df}:{})})),...T.ms.map((it,i)=>({...it,id:T.blocks.length+i+1,h:0}))];
    view="F";layer=0;V={ox:plcV.ox,oy:plcV.oy,z:plcV.z};W=w;H=h;dpr=1;sel=new Set();active=null;pasting=null;drag=null;ugPend=null;mode=null;SM=false;OV={};hoverIn=false;SV++;
    plcSetSize(cv,w,h);
    paint();
    const g=$("plnPrevMap").getContext("2d");g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.drawImage(cv,0,0);
    {const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").drawImage($("plnPrevMap"),0,0);plcCache={c,z:plcV.z,w,h,ox:plcV.ox,oy:plcV.oy,T}}
  }finally{
    S.blocks=sv.S;view=sv.view;layer=sv.layer;V=sv.V;W=sv.W;H=sv.H;dpr=sv.dpr;sel=sv.sel;active=sv.active;pasting=sv.pasting;drag=sv.drag;ugPend=sv.ugPend;mode=sv.mode;SM=sv.SM;OV=sv.OV;hoverIn=sv.hoverIn;SV++;
    cv.width=sv.cw;cv.height=sv.ch;paint();PLC_PREV=false;
  }
}
let plcTok=0;   // preview token: a new preview or a closed dialog cancels the running block search
function placerPreview(L){
  plcBig=false;$("plnPrevBig").textContent="";$("plnPlace").textContent="Place";
  const ok=placerBk();plcT=null;
  if(!ok.some(Boolean))return plcFinish(L);
  if(L.tile&&(L.fixedTile||L.tileBk===ok.join())){plcT=L.tile;return plcFinish(L)}   // tiled once already in placerLayoutA for these ticks
  const dl=$("plnPrev");if(!dl.open){dl.showModal();requestAnimationFrame(placerFitView)}   // open at once, so the progress bar shows during the search
  const tok=++plcTok,g=placerTileGen(L,ok),t00=performance.now();$("plnPlace").disabled=true;
  // runs steps synchronously for up to 200 ms (small plans finish in the same call as before), then yields
  const step=()=>{if(tok!==plcTok)return;let s,t0=performance.now();try{do{s=g.next()}while(!s.done&&performance.now()-t0<200)}catch(e){s={done:true,value:{ok:false,why:"internal error while fitting the blocks ("+e.message+")",blocks:[]}}}
    if(!s.done){plcProg(s.value,performance.now()-t00>150);setTimeout(step,0);return}
    plcT=s.value;plcFinish(L)};
  step();
}
// progress bar + text while the block search runs; shown only after 150 ms, hidden when done or cancelled
function plcProgEl(){let e=document.getElementById("plcProg");
  if(!e){e=document.createElement("div");e.id="plcProg";e.innerHTML='<progress max="100" value="0" style="width:100%;height:6px"></progress><div style="font-size:12px"></div>';e.style.display="none";$("plnPrevErr").before(e)}
  return e}
// while the layout is built: bar (indeterminate when frac<0 / no worker progress) + status line "phase: detail - elapsed s"
function plcBP(){if(!plcBusyF)return;const e=plcProgEl(),p=plcPv,pr=e.querySelector("progress");
  if(p&&p.frac>=0)pr.value=p.frac*100;else pr.removeAttribute("value");
  e.lastChild.textContent=(p?p.detail||p.phase:"Building...")+" - "+((performance.now()-plcT0)/1000).toFixed(1)+" s";e.style.display="block"}
function plcProg(v,show){const e=plcProgEl();
  const pct=v.phase===1?v.n/v.total*30:30+70*v.n/v.total,sz=["1x1","2x1","2x2","2x2 C"][PL_ALL.map(plcCls).indexOf(v.cls)]||"";
  e.querySelector("progress").value=pct;e.lastChild.textContent="Trying "+sz+", "+v.G+" band(s) ("+v.n+" of "+v.total+") - "+Math.round(pct)+"%";
  if(show)e.style.display="block"}
function plcProgHide(){clearInterval(plcBI);const e=document.getElementById("plcProg");if(e)e.style.display="none"}
// material cost of the preview: parts (src) + blocks, each once; withCt adds container items (Restore container items)
function plcCost(src,blocks,withCt){
  const rows=new Map(),noData=new Map();let ctExtra=0,total=0;
  const add=b=>{const d=def(b.cls),c=d&&d.cost;
    if(Array.isArray(c)&&c.length)c.forEach(([id,n])=>rows.set(id,(rows.get(id)||0)+n));
    else{const k=(d&&(d.label||d.name))||b.cls;noData.set(k,(noData.get(k)||0)+1)}};
  src.forEach(add);blocks.forEach(add);
  if(withCt)src.forEach(b=>(b.ct||[]).forEach(x=>{if(!x.inf&&x.n>0){rows.set(x.item,(rows.get(x.item)||0)+x.n);ctExtra+=x.n}}));
  rows.forEach(n=>total+=n);
  return {rows,noData,ctExtra,total};
}
// cost list HTML for a plcCost result (shared with the Analyzer window)
function plcCostHtml(C,withCt){
  const ic=id=>iurl(id)?`<img class="ic" alt="" src="${iurl(id)}">`:'<i class="ic ph"></i>',
    row=(a,b,cls,id)=>`<div${cls?` class="${cls}"`:""}>${cls==="tot"?"":ic(id)}<span>${esc(a)}</span><span class="q">${esc(b)}</span></div>`;
  let h="";
  C.rows.forEach((n,id)=>h+=row(plnNm(id),n,"",id));
  C.noData.forEach((n,k)=>h+=row(k+" x"+n,"no cost data","nodata"));
  if(C.rows.size)h+=row("Total",C.total,"tot");
  else h+='<p class="note">No cost data for any part</p>';
  if(withCt&&C.ctExtra===0)h+='<p class="note">Containers hold no items (0 extra)</p>';
  return h;
}
function plcCostRender(L){
  const withCt=$("pvCtChk").checked,src=plcT&&plcT.ok?plcT.ms:L.items,
    C=plcCost(src,plcT&&plcT.ok?plcT.blocks:[],withCt);
  $("pvCostList").innerHTML=plcCostHtml(C,withCt);
}
$("pvCtChk").addEventListener("change",()=>{if(plcL)plcCostRender(plcL)});
function plcFinish(L){
  plcProgHide();
  const src=plcT&&plcT.ok?plcT.ms:L.items,k={mach:0,belt:0,spl:0,box:0,ug:0},
    kd=b=>b.rec?"mach":PLC_UG.includes(b.cls)?"ug":PLC_BELT.includes(b.cls)?"belt":PLC_SPL.includes(b.cls)?"spl":"box";
  src.forEach(b=>k[kd(b)]++);
  $("pvMach").textContent=k.mach;$("pvBelt").textContent=k.belt;$("pvSpl").textContent=k.spl;$("pvBox").textContent=k.box;
  const bc={};if(plcT&&plcT.ok)plcT.blocks.forEach(q=>bc[BASE[q.cls].name]=(bc[BASE[q.cls].name]||0)+1);
  $("pvBlk").textContent=!plcT?"0 (existing floor)":plcT.ok?Object.entries(bc).map(([n,c])=>c+" x "+n).join(", "):"none fits";
  if($("pvUg"))$("pvUg").textContent=k.ug?k.ug+" ("+k.ug/2+" pairs, span "+(plcT&&plcT.ok&&plcT.max!=null?plcT.max:"-")+" max)":"0";
  $("pvCell").textContent=L.w+" x "+L.h;
  $("pvLine").textContent=k.mach+" machines"+(plcT&&plcT.ok?" · "+plcT.blocks.length+" block"+(plcT.blocks.length>1?"s":""):"")+" · "+(k.mach?(k.belt/k.mach).toFixed(1):"0")+" belts/machine";
  const LL=plcT&&plcT.ok&&plcT.L||L;
  $("pvIO").textContent=L.mod?(L.bank?"IN west ("+LL.nIn+" belt"+(LL.nIn>1?"s":"")+"), OUT east ("+LL.nOut+" belt"+(LL.nOut>1?"s":"")+"), "+LL.hubs+" hub container(s) between stages; copy width "+L.w:"IN west, OUT east (same row"+(L.lanes>1?" per lane":"")+"); copy width "+L.w):L.bank?"closed: "+LL.nS+" source + "+LL.nS+" in-buffer west, "+LL.nK+" out-buffer + "+LL.nK+" sink east"+(LL.stages>1?" + "+LL.hubs+" hub container(s) between stages":""):"closed: source container in, sink container out";
  $("plnPrevNote").textContent=L.note.concat(plcT&&plcT.ok&&plcT.blocks.length>1?["Chose "+plcT.cols+" x "+plcT.rows+" blocks: fewest blocks, then squarest"+(plcT.L.bank?"; "+plcT.G+" band(s) of "+(plcT.L.stages>1?plcT.L.tbs.join("+")+" trunks per stage":plcT.L.tb+" trunk(s)"):"")+"; "+k.ug/2+" underground pairs cross the walls"]:[]).join(". ");
  if(L.bank)$("pvIO").textContent+="; "+k.box+" containers in all";
  plcCostRender(L);
  $("plnPrevErr").textContent=plcT&&!plcT.ok?plcT.why:"";const dl=$("plnPrev");if(!dl.open){dl.showModal();requestAnimationFrame(placerFitView)}$("plnPlace").disabled=!!(plcT&&!plcT.ok);placerFitView();
}
function placerPlace(){
  const L=plcL;if(!L||plcBusyF)return;
  const ok=placerBk();
  if(ok.some(Boolean)){
    const T=plcT||placerTile(L,ok);
    if(!T.ok){$("plnPrevErr").textContent=T.why;return}
    if(T.blocks.length>PLC_BIG&&!plcBig){plcBig=true;$("plnPrevBig").textContent="This factory needs "+T.cols+" x "+T.rows+" blocks ("+T.blocks.length+" blocks). Build it, or lower the output / change belt, splitter or buffer.";$("plnPlace").textContent="Build it";return}
    plcL=null;$("plnPrev").close();
    setView("L");clip=[];active=null;mode=null;sel=new Set();
    pasting={rot:0,fl:false,pl:{blocks:T.blocks,ms:T.ms,plan:{item:L.src.item,rate:+$("plnRate").value}}};
    toast("Click to place the "+T.blocks.length+" block(s), then connect them to your blocks. Esc cancels");all();
  }else{
    if(view!=="F")setView("F");
    if(!placerFit(L.items,L.w,L.h)){$("plnPrevErr").textContent="Does not fit: needs "+L.w+"x"+L.h+" floor cells";return}
    plcL=null;$("plnPrev").close();
    clip=L.items.map(b=>({...b}));paste();
  }
  if(!$("pln").classList.contains("col"))$("plnC").click();
}
const plcDo=()=>{if(!plcRaf)plcRaf=requestAnimationFrame(()=>{plcRaf=0;placerShot()})};
const plcP=e=>{const r=$("plnPrevMap").getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
const plcZ=(p,f)=>{const z0=plcV.z,z=Math.min(60,Math.max(.01,z0*f));plcV.ox=p.x-(p.x-plcV.ox)*(z/z0);plcV.oy=p.y-(p.y-plcV.oy)*(z/z0);plcV.z=z;plcDo()};
$("plnBuild").onclick=placerGo;$("plnPlace").onclick=placerPlace;
$("plnCancel").onclick=()=>$("plnPrev").close();$("plnPrev").addEventListener("close",()=>{plcL=null;plcT=null;plcTok++;plcRunTok++;plcBusyF=false;$("plnPrevMap").style.opacity="";clearTimeout(plcDebT);plcProgHide()});
$("plnPrevMap").addEventListener("wheel",e=>{e.preventDefault();plcZ(plcP(e),e.deltaY<0?1.12:1/1.12)},{passive:false});
let plcSt=null;
const plcM=$("plnPrevMap");
const plcTp=new Map();let plcPin=null;   // touch: 2 fingers = pinch zoom + pan
const plcPinSet=()=>{if(plcTp.size<2){plcPin=null;return}const[a,b]=[...plcTp.values()];plcPin={d:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
plcM.addEventListener("pointerdown",e=>{plcM.setPointerCapture(e.pointerId);if(e.pointerType==="touch"){plcTp.set(e.pointerId,plcP(e));if(plcTp.size>1){plcSt=null;plcPinSet();return}}plcSt={x:e.clientX,y:e.clientY,ox:plcV.ox,oy:plcV.oy}});
plcM.addEventListener("pointermove",e=>{
  if(e.pointerType==="touch"&&plcTp.has(e.pointerId)){plcTp.set(e.pointerId,plcP(e));if(plcPin){const[a,b]=[...plcTp.values()],d=Math.hypot(a.x-b.x,a.y-b.y)||1,x=(a.x+b.x)/2,y=(a.y+b.y)/2,z0=plcV.z,z=Math.min(60,Math.max(.01,z0*d/plcPin.d));
    plcV.ox=x-(plcPin.x-plcV.ox)*(z/z0);plcV.oy=y-(plcPin.y-plcV.oy)*(z/z0);plcV.z=z;plcPin={d,x,y};plcDo();return}}
  if(!plcSt)return;if(e.buttons===0){plcEnd();return}   // button already released (missed up outside): stop panning
  plcV.ox=plcSt.ox+(e.clientX-plcSt.x);plcV.oy=plcSt.oy+(e.clientY-plcSt.y);plcDo()});
const plcEnd=e=>{if(e&&e.pointerType==="touch"){plcTp.delete(e.pointerId);plcPinSet()}plcSt=null;plcCache=null;plcDo()};   // pan stopped: full repaint
plcM.addEventListener("pointerup",plcEnd);plcM.addEventListener("pointercancel",plcEnd);plcM.addEventListener("lostpointercapture",plcEnd);
// release outside the canvas (or over the modal chrome) must end the pan too
window.addEventListener("pointerup",()=>{if(plcSt)plcEnd()});window.addEventListener("pointercancel",()=>{if(plcSt)plcEnd()});window.addEventListener("blur",()=>{if(plcSt)plcEnd()});
$("plnZi").onclick=()=>{const {w,h}=placerSize();plcZ({x:w/2,y:h/2},1.25)};
$("plnZo").onclick=()=>{const {w,h}=placerSize();plcZ({x:w/2,y:h/2},1/1.25)};
$("plnZf").onclick=()=>placerFitView();
// live wiring: build settings in the modal re-run the preview; Belt/Splitter = the planner selects, synced both ways
$("plnBk").addEventListener("change",placerLive);$("plnLbl").addEventListener("change",()=>{PLC_LBL=$("plnLbl").checked;plcCache=null;placerShot()});$("plnBuf").addEventListener("change",placerLive);$("plnMod").addEventListener("change",placerLive);
$("pvMk").addEventListener("change",()=>{$("plnMk").value=$("pvMk").value;$("plnMk").dispatchEvent(new Event("change"))});
$("pvSp").addEventListener("change",()=>{$("plnSp").value=$("pvSp").value;$("plnSp").dispatchEvent(new Event("change"))});
const plcSync=()=>{if(!$("plnPrev").open)return;$("pvMk").value=$("plnMk").value;$("pvSp").value=$("plnSp").value;$("pvRate").value=$("plnRate").value;placerLive()};
$("plnMk").addEventListener("change",plcSync);$("plnSp").addEventListener("change",plcSync);$("plnRate").addEventListener("change",plcSync);
// rate in the modal: same field the planner reads (placerPlan), kept in sync both ways
$("pvRate").addEventListener("change",()=>{$("plnRate").value=$("pvRate").value;placerLive()});
$("pvRate").addEventListener("input",()=>{clearTimeout(plcDebT);plcDebT=setTimeout(()=>{if(+$("pvRate").value>0){$("plnRate").value=$("pvRate").value;placerLive()}},300)});   // typing: one compute 300 ms after the last key (Enter/blur = change = at once)
// Engine switch: Old = the original placer (default), New = prefab factory builder (pfFact2 > pfBands > pfChain, falls back to the old path when it refuses). Remembered once chosen.
// Composer is the default. ?engine=old in the page URL pins the legacy placer (prefab flags off); any other value = composer.
const plcEngine=v=>{CMP_ENGINE=PLC_PREFAB=PF_FACT=(v!=="old");globalThis.RB_ENGINE=v!=="old"&&v!=="cmp"};   // default / ?engine=rb = recursive builder with strip fallback; ?engine=cmp = strips only; ?engine=old = legacy
if(!plcCls("BPO_Station_03"))$("plnBk").querySelector('option[value="BPO_Station_03"]')?.remove();
try{const v=localStorage.getItem("msfb.block");if(PLC_BKV.includes(v))$("plnBk").value=v}catch(_){}
$("plnBk").addEventListener("change",()=>{try{localStorage.setItem("msfb.block",$("plnBk").value)}catch(_){}});
const PLC_DK="msfb.docks",plcDkSave=()=>{try{localStorage.setItem(PLC_DK,JSON.stringify({i:$("plnDkI").checked,o:$("plnDkO").checked,t:$("plnDk").value,ot:$("plnDkOT").value}))}catch(_){}};
try{const s=JSON.parse(localStorage.getItem(PLC_DK)||"{}");$("plnDkI").checked=!!s.i;$("plnDkO").checked=!!s.o;if(["ind","nrm"].includes(s.t))$("plnDk").value=s.t;if(["","ind","nrm"].includes(s.ot))$("plnDkOT").value=s.ot}catch(_){}
["plnDkI","plnDkO","plnDk","plnDkOT"].forEach(id=>$(id).addEventListener("change",()=>{plcDkSave();placerLive()}));
try{plcEngine(new URLSearchParams(location.search).get("engine"))}catch(_){plcEngine()}
window.addEventListener("resize",()=>{if($("plnPrev").open)requestAnimationFrame(placerFitView)});
