// Deleting a dock / drone-bay block drops its in-block machine (kept as a flat S.dm record) so it cannot export as a ghost.
// Run: node tests/del_block_machines.mjs
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import {fileURLToPath} from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of ['config', 'sav_template', 'sav_icon', 'sav_export'])
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js', f + '.js'), 'utf8'), f + '.js');
let bad = 0;
const chk = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) bad++; };
const M = (c, X, Y, H = 0) => ({Class: c, Transform: {GridLocation: {X, Y}, Height: H, GridRotation: 0}});
const B = (c, x, y, r = 0) => ({Class: c, GridLocation: {X: x, Y: y}, Height: 0, GridRotation: r});
const asm = M('BP_Assembler', 5, 5);
let dm = [M('BPO_IndustrialDock', 8 * 10 + 64, 80), M('BPO_IndustrialDock', 8 * 30 + 64, 240), asm];
let r = savDropBlockMachines(dm, [B('BPO_Dock_2', 10, 10)]);
chk('dock block delete drops only its dock', r.length === 2 && r.includes(asm) && r.some(m => m.Transform.GridLocation.X === 8 * 30 + 64));
r = savDropBlockMachines([M('BPO_MiningDroneBay', 80, 80), M('BPO_MiningDroneBay', 400, 80)], [B('BPO_MiningDroneBayBlock', 10, 10)]);
chk('drone bay block delete drops its bay only', r.length === 1 && r[0].Transform.GridLocation.X === 400);
r = savDropBlockMachines([M('BP_BPUnitStoreObj_01', 64, 128)], [B('BPO_BlueprintUnit', 8, 16)]);
chk('BPU store 8 off still matched', r.length === 0);
r = savDropBlockMachines(dm, [B('BPO_Station_01', 10, 10)]);
chk('block without in-block machines drops nothing', r.length === 3);
r = savDropBlockMachines([M('BPO_IndustrialDock', 8 * 10 + 64, 80)], [B('BPO_Dock_2', 50, 50)]);
chk('far block drops nothing', r.length === 1);
process.exit(bad ? 1 : 0);
