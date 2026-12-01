// Analyzer window logic (pure). UI = analyzer_ui.js. Units = game power units; solar = PowerGenRate at full sunlight (BPProbe 2026-11-06, 16.16 fixed: 2621440/65536=40, 10485760/65536=160).
const ANA_SOLAR={BPO_SolarPanelBlock:40,BPO_SolarPanelBlock_02:160};
const anaCons=b=>{const d=def(b.cls),s=d&&d.stats;return(s&&s.ConsumePower)||0};
const anaGen1=b=>{const d=def(b.cls);if(!d)return 0;return isM(b)?((d.stats&&d.stats.GeneratesPower)||0):(ANA_SOLAR[d.name]||0)*(1+0.1*(RSV.pu[0]|0))};   // solar powerup: +10% per level
// floor blocks under any cell of a machine/belt (same level)
const anaBlkOf=m=>{const e=dim(m),s=new Set();for(let x=Math.floor(m.x/FC);x<=Math.floor((m.x+e.w-1)/FC);x++)for(let y=Math.floor(m.y/FC);y<=Math.floor((m.y+e.h-1)/FC);y++){const o=floorAt(m.h,x,y);if(o)s.add(o)}return s};
// ext (selection only): Layout selects blocks -> add the machines/belts on them; Factory selects machines/belts -> add the blocks they touch
function anaScope(sc,allFl,ext){let l=S.blocks.filter(b=>sc==="sel"?sel.has(b.id):(allFl||b.h===layer));
  if(sc!=="sel"||!ext)return l;
  if(view==="L"){const ids=new Set(l.filter(b=>!isM(b)).map(b=>b.id));return l.concat(S.blocks.filter(m=>isM(m)&&!sel.has(m.id)&&[...anaBlkOf(m)].some(o=>ids.has(o.id))))}
  const add=new Set();l.filter(isM).forEach(m=>anaBlkOf(m).forEach(o=>{if(!sel.has(o.id))add.add(o)}));return l.concat([...add])}
// v="F": base = machines/belts/everything not a block, inc adds station blocks. v="L": base = blocks, inc adds the rest. Returns plcCost result {rows,noData,total}.
function anaCost(list,v,inc){return plcCost(inc?list:list.filter(b=>(v==="F")===isM(b)),[],false)}
const anaGen=list=>list.reduce((a,b)=>a+anaGen1(b),0);
// f = Map blockId->working fraction (theoProd(true).f); machines missing from f (no recipe) count 0. full = nameplate total.
function anaNeed(list,f){let full=0,avg=0;list.forEach(b=>{const c=anaCons(b);full+=c;avg+=c*((f&&f.get(b.id))||0)});return{full,avg}}
// live series from the running sim: [{t,need}] one point per 5 sim seconds, same scope list. [] when no sim.
function anaLive(list){const Z=SIM;if(!Z||!Z.pws)return[];const c=new Map();list.forEach(b=>{const k=anaCons(b);if(k)c.set(b.id,k)});
  return Z.pws.map(p=>{let n=0;p.w.forEach((k,id)=>{n+=(c.get(id)||0)*k/SIM_SMI});return{t:p.t,need:n}})}
