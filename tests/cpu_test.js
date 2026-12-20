// Runs the classic 8080 CPU exercisers (CP/M .COM programs) against the core.
// Usage: node tests/cpu_test.js <file.COM> [...]
require('../src/js/cpu8080.js');
const fs = require('fs');
const A8 = globalThis.A8;

function run(file) {
  const mem = new Uint8Array(65536);
  const bin = fs.readFileSync(file);
  mem.set(bin, 0x100);
  mem[0x0005] = 0xC9; // RET for BDOS
  const bus = {
    fetch: a => mem[a], rd: a => mem[a], wr: (a, v) => { mem[a] = v; }, srd: a => mem[a], swr: (a, v) => { mem[a] = v; },
    inp: () => 0, outp: () => {}, haltAck: () => {}, intAck: () => 0xFF
  };
  const cpu = new A8.CPU8080(bus);
  cpu.pc = 0x100; cpu.sp = 0xF000;
  let out = '';
  const t0 = Date.now();
  for (;;) {
    if (cpu.pc === 0x0005) {
      if (cpu.c === 9) { let a = cpu.de; while (mem[a] !== 0x24) out += String.fromCharCode(mem[a++]); }
      else if (cpu.c === 2) out += String.fromCharCode(cpu.e);
      if (out.includes('\n')) { process.stdout.write(out); out = ''; }
    }
    if (cpu.pc === 0x0000) break;
    cpu.step();
  }
  process.stdout.write(out);
  console.log(`\n[${file}] ${cpu.instructions} instr, ${cpu.cycles} cycles, ${(Date.now() - t0) / 1000}s`);
}
for (const f of process.argv.slice(2)) run(f);
