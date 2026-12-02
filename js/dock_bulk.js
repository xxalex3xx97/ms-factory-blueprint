// dock bulk edits (pure, no DOM): all bays one item, name tags, number duplicate names. Each fn calls pre() once before its first change (pass push -> one undo step) and returns the changed count.
const DOCK_TAGS=[...Object.values(CMP_ORETAG),'MISC','PARKING','AUTO-FILTER','REFUEL','HYDROGEN','DEUTERIUM','WARP'];
const dockTagRe=/\[[^\]]+\]/g;
// toggle "[TAG]" in a name; ore tags are one-ore-each (adding one removes the other ores' tags)
function toggleTag(name,TAG){
  const t='['+TAG+']',has=(name||'').includes(t),ores=Object.values(CMP_ORETAG);
  let n=name||'';
  if(has)n=n.split(t).join('');
  else{if(ores.includes(TAG))for(const o of ores)n=n.split('['+o+']').join('');n=t+' '+n}
  return n.replace(/\s+/g,' ').trim()}
// set one item key on ALL bays of the given docks (ids = Set or array of block ids; dn = dkN); item '' clears. Keeps bLoading.
function setAllBays(blocks,ids,item,dn,pre){
  const S_=new Set(ids);let c=0;
  for(const b of blocks){const n=S_.has(b.id)&&dn(b.cls);if(!n)continue;
    const a=Array.from({length:n},(_,j)=>({item:'',bLoading:0,...((b.df||[])[j]||{})}));
    if(a.every(f=>f.item===item))continue;
    if(!c&&pre)pre();c++;
    a.forEach(f=>f.item=item);
    if(a.some(f=>f.item))b.df=a;else delete b.df;
    delete b.cfgKeep}
  return c}
// same base name (tags ignored) among named nmOk blocks -> " 1", " 2"... in array (placement) order; tags kept; singletons untouched
function numberDuplicates(blocks,pre){
  const base=b=>(b.nm||'').replace(dockTagRe,'').replace(/\s+/g,' ').trim().replace(/(^|\s)\d+$/,''),tg=b=>(b.nm||'').match(dockTagRe)||[],key=b=>base(b)||tg(b).join(' ').toUpperCase(),G=new Map(),okc=b=>dkN(b.cls)||/^BPO_ShipyardCore/.test((def(b.cls)||{}).name||'');   // docks + shipyards only (elevators/teleporters may be paired by name); trailing number dropped so reruns do not stack
  for(const b of blocks){if(!okc(b)||!key(b))continue;const k=key(b);if(!G.has(k))G.set(k,[]);G.get(k).push(b)}   // tag-only names ("[TITANIUM]") group by their tags
  let c=0;
  for(const [k,L] of G){if(L.length<2)continue;
    L.forEach((b,i)=>{const tags=tg(b).join(' '),bs=base(b),nn=(tags?tags+' ':'')+(bs?bs+' ':'')+(i+1);
      if(nn===b.nm)return;if(!c&&pre)pre();c++;b.nm=nn;delete b.cfgKeep})}
  return c}
