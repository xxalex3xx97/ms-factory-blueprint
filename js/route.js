// route of a belt: upstream to sources, downstream to sinks, through belts/undergrounds/splitters/balancers
function routeOf(o,blocks,L,id,mode){
  const nxt=new Map(),prv=new Map(),add=(a,b)=>{(nxt.get(a)||nxt.set(a,[]).get(a)).push(b);(prv.get(b)||prv.set(b,[]).get(b)).push(a)};
  o.nx.forEach((t,u)=>add(u,t));
  const spR=new Map(),srcM=new Map(),snkM=new Map();
  const push=(m,k,v)=>{(m.get(k)||m.set(k,[]).get(k)).push(v)};
  o.ports.forEach(e=>{const c=(def(e.m.cls)||{}).category,d=DIR[e.b.rot],p=e.port,into=d[0]===-p.nx&&d[1]===-p.ny;
    if(c==="Splitters"||c==="Balancers"){let r=spR.get(e.m.id);if(!r){r={ins:[],outs:[]};spR.set(e.m.id,r)}
      if(into&&p.dir!=="out")r.ins.push(e.b.id);else if(!into&&p.dir!=="in")r.outs.push(e.b.id);return}
    if(into)push(snkM,e.b.id,e.m);else push(srcM,e.b.id,e.m)});
  spR.forEach(r=>r.ins.forEach(i=>r.outs.forEach(q=>add(i,q))));
  dockBelts(blocks,o.belts,L).forEach((r,bid)=>{if(r.v)push(snkM,bid,r.b);else if(r.s)push(srcM,bid,r.b)});
  const one=mode==="path",walk=(map)=>{const seen=new Set([id]),q=[id];while(q.length){const a=q.pop();let l=map.get(a)||[];if(one)l=l.slice(0,1);l.forEach(b=>{if(!seen.has(b)){seen.add(b);q.push(b)}})}return seen};
  const dn=walk(nxt),up=walk(prv),cells0=new Set([...dn,...up]);
  const uniq=(m,cs)=>{const s=new Set();cs.forEach(i=>(m.get(i)||[]).forEach(x=>s.add(x)));return[...s]};
  const src=uniq(srcM,cells0);   // START = machines that feed the clicked belt's own run
  // full tree: keep going THROUGH every machine the route reaches (belt -> refinery -> its output belts -> next assembler -> ...), all branches; a machine is only expanded once
  const mid=[],mOut=new Map();
  if(!one){srcM.forEach((ms,bid)=>ms.forEach(m=>push(mOut,m.id,bid)));
    const ext=(a)=>{if(dn.has(a))return;const q=[a];dn.add(a);while(q.length){const x=q.pop();(nxt.get(x)||[]).forEach(b=>{if(!dn.has(b)){dn.add(b);q.push(b)}})}},done=new Set();
    for(let ch=true;ch;){ch=false;[...dn].forEach(c=>(snkM.get(c)||[]).forEach(m=>{if(done.has(m.id))return;done.add(m.id);
      const outs=(mOut.get(m.id)||[]).filter(bid=>!dn.has(bid));if(outs.length){mid.push(m);outs.forEach(ext);ch=true}}))}}
  const cells=new Set([...dn,...up]),midIds=new Set(mid.map(m=>m.id)),snk=uniq(snkM,cells).filter(m=>!midIds.has(m.id));   // END = machines where the tree stops
  const ld=o.load&&o.load.get(id),it=ld&&[...ld.items].sort((a,b)=>b[1]-a[1])[0];
  return{L,id,mode:one?"path":"tree",cells,src,snk,mid,n:[...cells].filter(i=>i>=0).length,item:it?it[0]:null}}
// ponytail: item label = catalog display name (ITEMS[id].n) or raw id
function routeToast(r){const nm=m=>nameOf(m),s=r.src.map(nm),k=r.snk.map(nm),j=a=>a.length?a[0]+(a.length>1?" +"+(a.length-1):""):"nothing",it=r.item?((ITEMS[r.item]&&ITEMS[r.item].n)||r.item):"";return(r.mode==="path"?"Path: ":"Full tree: ")+"from "+j(s)+(it?" ("+it+")":"")+" to "+j(k)+", "+r.n+" belts"+(r.mid&&r.mid.length?", through "+r.mid.length+" machine"+(r.mid.length>1?"s":""):"")}
