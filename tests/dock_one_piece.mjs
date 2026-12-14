// Dock / drone bay + their machine are one piece: import folds the flat machine into the block, so move / rotate / delete take it along.
// Run: node tests/dock_one_piece.mjs
import {createRequire} from 'module';import path from 'path';import {fileURLToPath,pathToFileURL} from 'url';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PW||'C:/Users/SFidelis/AppData/Roaming/npm/node_modules/omniroute/node_modules/playwright-core');
const PAGE=pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)),'..','index.html')).href + '?engine=old';
const br=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const pg=await (await br.newContext({viewport:{width:1400,height:900}})).newPage();
await pg.goto(PAGE);await pg.waitForFunction(()=>window.__fb&&typeof CATALOG!=='undefined');
const r=await pg.evaluate(()=>{
  const GX=40,GY=40,hex=cfgEnc('dock',{name:'MyDock',filters:Array.from({length:8},()=>({item:'',bLoading:0}))});
  const j={Version:2,DisplayName:'t',Blocks:[{Class:'/Game/Blueprints/BuildingBlocks/BPO_Dock_2.BPO_Dock_2_C',GridLocation:{X:GX,Y:GY},Height:0,GridRotation:0,BlockID:1,PaletteID:0},
      {Class:'/Game/Blueprints/BuildingBlocks/BPO_MiningDroneBayBlock.BPO_MiningDroneBayBlock_C',GridLocation:{X:200,Y:GY},Height:0,GridRotation:0,BlockID:2,PaletteID:0,Resource:'silica'}],
    DefaultMachines:[{Class:'BPO_IndustrialDock',Transform:{GridLocation:{X:8*GX+64,Y:8*GY},Height:0,GridRotation:2},MachineID:1,PaletteID:0,ConfigHex:hex},
      {Class:'BPO_MiningDroneBay',Transform:{GridLocation:{X:8*200,Y:8*GY},Height:0,GridRotation:0},MachineID:2,PaletteID:0,ConfigHex:cfgEnc('dronebay',{resource:'silica'})}]};
  importJson(JSON.stringify(j),true);
  const out={};out.dmAfterImport=S.dm.length;out.nm=(S.blocks.find(b=>/BPO_Dock_2/.test(b.cls))||{}).nm;
  const ex=()=>savExport(build(),{});
  const cnt=()=>{const o=savLoad(ex().bytes),bp=o.props.find(x=>x.name==='Blueprint').val[1];const ms=savFind(bp,'Machines').val[1].length;
    const blks=savFind(bp,'Blocks').val[1];return{flat:ms,inblock:blks.reduce((a,b)=>a+savFind(b,'DefaultMachines').val[1].length,0)}};
  out.base=cnt();
  const d=S.blocks.find(b=>/BPO_Dock_2/.test(b.cls));d.x+=10;
  out.moved=cnt();
  sel=new Set([d.id]);del();
  out.deleted=cnt();
  return out;
});
console.log(JSON.stringify(r));
const ok=r.dmAfterImport===0&&r.nm==='MyDock'&&r.base.flat===0&&r.base.inblock===2&&r.moved.flat===0&&r.moved.inblock===2&&r.deleted.flat===0&&r.deleted.inblock===1;
console.log(ok?'PASS dock and drone bay are one piece with their machine':'FAIL');
await br.close();process.exit(ok?0:1);
