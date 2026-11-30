// Every Protomatter synthesis recipe has a game recipe name (import of Material Synth station left Water Ice unselected). Run: node tests/recnames_synth.mjs
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const D=path.join(path.dirname(fileURLToPath(import.meta.url)),'..','js');const c={};vm.createContext(c);
vm.runInContext(fs.readFileSync(path.join(D,'catalog.js'),'utf8')+';'+fs.readFileSync(path.join(D,'recnames.js'),'utf8')+';this.C=CATALOG;this.R=RECNAMES',c);
const miss=c.C.recipes.CRAFT_Enrichment.filter(r=>r.i.length===1&&r.i[0][0]==='ITEM_Protomatter').map(r=>'ITEM_Protomatter>'+r.o[0]).filter(k=>!c.R[k]);
console.log(miss.length?'FAIL missing '+miss:'PASS all synthesis recipes named');process.exit(miss.length?1:0)
