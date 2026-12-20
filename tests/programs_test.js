const { makeMachine, runUntilIdle, A8 } = require('./harness');
require('../src/js/software_src.js'); require('../src/js/tapes.js');
function boot(id) {
  const x = makeMachine(); const r = A8.Software.build(id);
  for (const s of r.segments) x.m.loadBytes(s.addr, s.data);
  x.m.cpu.pc = r.start; x.m.running = true; runUntilIdle(x.m, x.term); return x;
}
let x = boot('basic');
for (const name of ['TABLES', 'TEMPS', 'DICE', 'REPORT']) {
  x.term.out = '';
  x.term.type('NEW\r'); runUntilIdle(x.m, x.term);
  for (const l of A8.BASIC_PROGRAMS[name].trim().split('\n')) { x.term.type(l + '\r'); runUntilIdle(x.m, x.term); }
  x.term.out = ''; x.term.type('RUN\r'); runUntilIdle(x.m, x.term, 200e6);
  console.log('== ' + name + '\n' + x.term.out.replace(/\r/g, ''));
}
console.log('== printer\n' + x.printer.lines.join('\n'));
x = boot('monitor');
for (const c of ['D 0100 011F', 'E 0200', '41', '42', '.', 'D 0200 0203', 'F 0300 030F AA', 'D 0300 030F', 'I FF', 'H', 'X']) { x.term.type(c + '\r'); runUntilIdle(x.m, x.term); }
console.log('== monitor\n' + x.term.out.replace(/\r/g, ''));
