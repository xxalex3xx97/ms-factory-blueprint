// Route tree (logic only, no DOM): subtree of a belt as nodes + edges with calculated /min. UI = js/route_tree_ui.js
// nodes kind: "m" machine/container/dock, "s" splitter/balancer, "j" belt junction / dead end / start. edges = collapsed straight belt runs.
function treeOf(K,blocks,L,id,dir,cap){
  const out=new Map(),inn=new Map(),blk=new Map();
  const add=(m,a,b)=>{let s=m.get(a);if(!s)m.set(a,s=new Set());s.add(b)},link=(a,b)=>{add(out,a,b);add(inn,b,a)};
  K.nx.forEach((t,u)=>link("b"+u,"b"+t));
  K.ports.forEach(e=>{const m=e.m,c=(def(m.cls)||{}).category,d=DIR[e.b.rot],p=e.port,into=d[0]===-p.nx&&d[1]===-p.ny,bk="b"+e.b.id;
    if(c==="Splitters"||c==="Balancers"){const k="s"+m.id;blk.set(k,m);if(into&&p.dir!=="out")link(bk,k);else if(!into&&p.dir!=="in")link(k,bk);return}
    const k="m"+m.id;blk.set(k,m);if(into)link(bk,k);else link(k,bk)});
  dockBelts(blocks,K.belts,L).forEach((r,bid)=>{const k="m"+r.b.id;if(r.v){blk.set(k,r.b);link("b"+bid,k)}else if(r.s){blk.set(k,r.b);link(k,"b"+bid)}});
  const sk="b"+id;
  if(!K.belts.some(b=>b.id===id))return{id,L,dir,nodes:[],edges:[],more:0};
  const walk=(m,s)=>{const seen=new Set([s]),q=[s];while(q.length){const a=q.pop();(m.get(a)||[]).forEach(b=>{if(!seen.has(b)){seen.add(b);q.push(b)}})}return seen};
  const set=new Set([sk]);if(dir!=="up")walk(out,sk).forEach(k=>set.add(k));if(dir!=="down")walk(inn,sk).forEach(k=>set.add(k));
  if(dir==="both")[...set].filter(k=>k[0]==="m").forEach(k=>walk(out,k).forEach(x=>set.add(x)));   // sibling outputs of machines on the tree
  const o2=k=>[...(out.get(k)||[])].filter(x=>set.has(x)),i2=k=>[...(inn.get(k)||[])].filter(x=>set.has(x));
  const keep=k=>k[0]!=="b"||k===sk||o2(k).length!==1||i2(k).length!==1,edges=[];
  [...set].filter(keep).forEach(a=>o2(a).forEach(n=>{
    const ids=a[0]==="b"?[+a.slice(1)]:[];let cur=n,g=0;
    while(!keep(cur)&&g++<5000){ids.push(+cur.slice(1));cur=o2(cur)[0]}
    const jn=cur[0]==="b"&&o2(cur).length?1:0;   // non-dead-end junction end: its belt is counted by the edge leaving it
    if(cur[0]==="b")ids.push(+cur.slice(1));
    const ld=ids.map(i=>K.load.get(i)).find(Boolean),lf=ids.map(i=>K.loadFull&&K.loadFull.get(i)).find(Boolean),act=ld?ld.tot:0,ex=lf?lf.tot:0,f=act>0?(ex>0?Math.min(1,act/ex):1):0;
    const its=ld?[...ld.items].sort((x,y)=>y[1]-x[1]).map(([it,v])=>[it,r2(v)]):[];
    edges.push({a,b:cur,belts:ids.slice(0,ids.length-jn).filter(i=>i>=0),item:its.length?its[0][0]:null,items:its,rate:r2(act),f,cls:dutyCls(f)})}));
  const adj=new Map(),pa=(k,v)=>{let l=adj.get(k);if(!l)adj.set(k,l=[]);l.push(v)};
  edges.forEach(e=>{pa(e.a,[e.b,1]);pa(e.b,[e.a,-1])});
  const col=new Map([[sk,0]]),ord=[sk];
  for(let i=0;i<ord.length;i++){const k=ord[i];(adj.get(k)||[]).forEach(([n,s])=>{if(!col.has(n)){col.set(n,col.get(k)+s);ord.push(n)}})}
  const shown=ord.slice(0,cap),ok=new Set(shown),c0=Math.min(...shown.map(k=>col.get(k))),rows=new Map();
  const nodes=shown.map(k=>{const b=blk.get(k),cs=col.get(k)-c0,row=rows.get(cs)||0;rows.set(cs,row+1);
    const n={id:k,kind:k[0]==="b"?"j":k[0],bid:+k.slice(1),col:cs,row,start:k===sk};
    if(b){n.name=nameOf(b);const r=k[0]==="m"?recOf(b):null;
      if(r){const mr=machRate(b,K);n.item=r.o[0];n.rec=b.rec||null;n.ins=supplyRows(b,K);n.out=mr?mr.act:null;n.full=mr?mr.full:null;n.f=mr?mr.f:null;n.cls=mr?dutyCls(mr.f):""}
      else if(k[0]==="m"){const si=K.sto&&K.sto.get(b.id);if(si)n.sto={in:si.in,out:si.out}}}
    return n});
  return{id,L,dir,nodes,edges:edges.filter(e=>ok.has(e.a)&&ok.has(e.b)),more:ord.length-shown.length}}
// dir "both"|"up"|"down"; cap = max nodes shown (default 300)
function buildTree(id,dir,cap,L){L=L==null?layer:L;return treeOf(links(L),S.blocks,L,id,dir||"both",cap||300)}
