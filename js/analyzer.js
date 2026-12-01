// Analyzer window logic (pure). UI = analyzer_ui.js. Units = game power units; solar = PowerGenRate at full sunlight (BPProbe 2026-11-06, 16.16 fixed: 2621440/65536=40, 10485760/65536=160).
const ANA_SOLAR={BPO_SolarPanelBlock:40,BPO_SolarPanelBlock_02:160};
const anaCons=b=>{const d=def(b.cls),s=d&&d.stats;return(s&&s.ConsumePower)||0};
const anaGen1=b=>{const d=def(b.cls);if(!d)return 0;return isM(b)?((d.stats&&d.stats.GeneratesPower)||0):(ANA_SOLAR[d.name]||0)};
function anaScope(sc,allFl){return S.blocks.filter(b=>sc==="sel"?sel.has(b.id):(allFl||b.h===layer))}
// v="F": base = machines/belts/everything not a block, inc adds station blocks. v="L": base = blocks, inc adds the rest. Returns plcCost result {rows,noData,total}.
function anaCost(list,v,inc){return plcCost(inc?list:list.filter(b=>(v==="F")===isM(b)),[],false)}
const anaGen=list=>list.reduce((a,b)=>a+anaGen1(b),0);
// f = Map blockId->working fraction (theoProd(true).f); machines missing from f (no recipe) count 0. full = nameplate total.
function anaNeed(list,f){let full=0,avg=0;list.forEach(b=>{const c=anaCons(b);full+=c;avg+=c*((f&&f.get(b.id))||0)});return{full,avg}}
// live series from the running sim: [{t,need}] one point per 5 sim seconds, same scope list. [] when no sim.
function anaLive(list){const Z=SIM;if(!Z||!Z.pws)return[];const c=new Map();list.forEach(b=>{const k=anaCons(b);if(k)c.set(b.id,k)});
  return Z.pws.map(p=>{let n=0;p.w.forEach((k,id)=>{n+=(c.get(id)||0)*k/SIM_SMI});return{t:p.t,need:n}})}
