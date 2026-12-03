// Advanced Assembler / Relic Synthesizer / Growth Chamber / Supercomputer game port byte order (user game test 2026-12-03). Run: node tests/ports_probe_machines.mjs   Exit 1 on FAIL.
import fs from 'fs';
import vm from 'vm';
vm.runInThisContext(fs.readFileSync(new URL('../js/port_order.js', import.meta.url), 'utf8') + ';globalThis.PORT_ORDER=PORT_ORDER');
const k = t => t.cells.map(q => q.join(',')).join(' ');
const BIG = '9,0 9,-4 9,4 0,9 -4,9 4,9 -9,0 -9,-4 -9,4 0,-9 -4,-9 4,-9';
const SMALL = '7,-2 7,2 2,7 -2,7 -7,2 -7,-2 -2,-7 2,-7';
let bad = 0;
for (const [n, want] of [['DAT_AdvancedAssembler', BIG], ['DAT_RelicSynthesizer', BIG], ['DAT_GrowthChamber', SMALL], ['DAT_Supercomputer', SMALL]]) {
  const t = PORT_ORDER[n], ok = t && t.verified && k(t) === want;
  console.log((ok ? 'PASS ' : 'FAIL ') + n); if (!ok) bad++;
}
process.exit(bad ? 1 : 0);
