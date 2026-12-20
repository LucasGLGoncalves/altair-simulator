const { makeMachine, runUntilIdle, A8 } = require('./harness');
const CODE = require('../manual/code.js');
const PUTC = CODE.asm_print.split('\n').filter(l=>/^(PUTC|PC1|\s+(PUSH|IN|ANI|JZ|POP|OUT|RET))/.test(l)).join('\n');
let fails = 0;
for (const [k, src] of Object.entries(CODE)) {
  let s = src;
  if (k === 'asm_hex') s = '        ORG 100H\n        LXI SP,100H\n        MVI A,0A7H\n        CALL PHEX\n        HLT\n' + src + CODE.asm_print.slice(CODE.asm_print.indexOf('; PUTC'), CODE.asm_print.indexOf('MSG:'));
  if (k === 'asm_mul') s = '        ORG 100H\n        LXI SP,100H\n        MVI B,200\n        MVI C,123\n        CALL MUL8\n        SHLD 80H\n        HLT\n' + src;
  if (k === 'asm_add16') s = '        ORG 100H\n' + src + '        HLT\nNUM1: DW 1234\nNUM2: DW 4321\nRESULT: DS 2\n';
  if (k === 'asm_bcd') s = '        ORG 100H\n' + src + '        STA 80H\n        HLT\n';
  if (k === 'asm_lpt') s = '        ORG 100H\n        LXI SP,100H\n        MVI A,41H\n        CALL LPUT\n        HLT\n' + src;
  const r = A8.Asm.assemble(s);
  if (r.errors.length) { console.log(k, 'ERR', r.errors); fails++; continue; }
  const x = makeMachine();
  const dc = new A8.DiskController(x.m, 'DCDD'); x.m.addDevice(dc);
  const img = new Uint8Array(337568); for (let i = 0; i < 137; i++) img[i] = i; dc.mount(0, img, 'T');
  x.m.addDevice(new A8.VDM1(x.m));
  for (const sg of r.segments) x.m.loadBytes(sg.addr, sg.data);
  x.m.cpu.pc = r.start; x.m.running = true;
  if (k === 'asm_int') { x.term.type('XYZ'); }
  for (let i = 0; i < 400000 && !x.m.cpu.halted; i++) { x.m.cpu.step(); if ((i & 63) === 0) x.m.updateIrq(); }
  const pk = a => x.m.peek(a);
  let res = '';
  switch (k) {
    case 'ml_double': res = 'mem80=' + pk(0x80) + ' (switches 0)'; break;
    case 'ml_sum': res = 'sum=' + pk(0x85); break;
    case 'ml_sub': res = 'x4=' + pk(0x80); break;
    case 'ml_char': case 'asm_print': case 'asm_hex': res = JSON.stringify(x.term.out); break;
    case 'asm_mul': res = 'mul=' + (pk(0x80) | pk(0x81) << 8) + ' expect ' + 200 * 123; break;
    case 'asm_add16': res = 'add16=' + (pk(r.symbols.get('RESULT')) | pk(r.symbols.get('RESULT') + 1) << 8); break;
    case 'asm_bcd': res = 'bcd=' + pk(0x80).toString(16); break;
    case 'asm_sort': res = 'sorted=' + Array.from({ length: 8 }, (_, i) => pk(r.symbols.get('TABLE') + i)).join(','); break;
    case 'asm_int': res = 'echo=' + JSON.stringify(x.term.out) + ' counter=' + (pk(0x80) | pk(0x81) << 8); break;
    case 'asm_vdm': res = 'vdm=' + String.fromCharCode(...Array.from({ length: 10 }, (_, i) => pk(0xCC00 + i))); break;
    case 'asm_lpt': res = 'printer=' + JSON.stringify(x.printer.lines); break;
    case 'asm_disk': res = 'disk=' + Array.from({ length: 6 }, (_, i) => pk(0x200 + i)).join(',') + '...' + pk(0x200 + 136); break;
  }
  console.log(k.padEnd(10), 'ok', res, x.m.cpu.halted ? 'HALT' : 'running');
}
process.exit(fails);
