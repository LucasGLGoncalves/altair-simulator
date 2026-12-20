// Test suite: assembler, BASIC interpreter, loaders/boot PROM/cassette, manual examples.
// Optional: CPU exercisers (set CPU_TESTS=/path/to/cpu_tests, see tests/fetch_cpu_tests.sh).
const { execFileSync } = require('child_process');
const path = require('path'), fs = require('fs');
const { makeMachine, runUntilIdle, A8 } = require('./harness');
require('../src/js/software_src.js'); require('../src/js/tapes.js');
let fails = 0, passes = 0;
const ok = (cond, name, extra = '') => { if (cond) { passes++; console.log('  ok   ' + name); } else { fails++; console.log('  FAIL ' + name + ' ' + extra); } };

console.log('assembler');
for (const id of Object.keys(A8.SOFTWARE)) { if (id === 'stage1') continue; let e = null; try { A8.Software.build(id); } catch (x) { e = x.message; } ok(!e, 'assemble ' + id, e || ''); }
const r1 = A8.Asm.assemble('X EQU 10\n ORG 100H\nL: MVI A,X*2+1\n LXI H,L\n DB \'AB\',0\n DW L\n JMP $\n');
ok(!r1.errors.length && Array.from(r1.segments[0].data).join(',') === '62,21,33,0,1,65,66,0,0,1,195,10,1', 'encodings', Array.from(r1.segments[0].data).join(','));

console.log('BASIC');
const x = makeMachine(); const b = A8.Software.build('basic');
for (const s of b.segments) x.m.loadBytes(s.addr, s.data);
x.m.cpu.pc = b.start; x.m.running = true; runUntilIdle(x.m, x.term);
ok(/TINY BASIC 8800/.test(x.term.out) && /BYTES FREE/.test(x.term.out), 'banner');
const run = (lines) => { x.term.out = ''; for (const l of lines) { x.term.type(l + '\r'); runUntilIdle(x.m, x.term, 50e6); } return x.term.out.replace(/\r/g, ''); };
ok(/ 14 /.test(run(['PRINT 2+3*4'])), 'arithmetic');
ok(/-3 /.test(run(['PRINT -7/2'])), 'signed division');
ok(/ALTAIR 8800/.test(run(['A$="ALTAIR":B$=" 8800":PRINT A$+B$'])), 'strings');
ok(/LTA/.test(run(['PRINT MID$("ALTAIR",2,3)'])), 'MID$');
run(['NEW', '10 S=0', '20 FOR I=1 TO 100', '30 S=S+I', '40 NEXT I', '50 PRINT "SUM";S']);
ok(/SUM 5050/.test(run(['RUN'])), 'FOR/NEXT program');
run(['NEW', '10 GOSUB 100', '20 PRINT "BACK"', '30 END', '100 PRINT "SUB":RETURN']);
ok(/SUB\nBACK/.test(run(['RUN'])), 'GOSUB/RETURN');
run(['NEW', '10 READ A,B$', '20 PRINT A;B$', '30 DATA 42,"X"']);
ok(/ 42 X/.test(run(['RUN'])), 'READ/DATA');
ok(/DIVISION BY ZERO/.test(run(['PRINT 1/0'])), 'error message');
run(['NEW', '10 LPRINT "TO PRINTER"']); run(['RUN']);
ok(x.printer.lines.some(l => l.includes('TO PRINTER')), 'LPRINT');
run(['NEW', '10 PRINT "TAPE"']); x.deck.press('REC'); run(['CSAVE "T"']); x.deck.press('STOP'); x.deck.pos = 0;
run(['NEW']); x.deck.press('PLAY'); run(['CLOAD "T"']);
ok(/TAPE/.test(run(['RUN'])), 'CSAVE/CLOAD');

console.log('loaders');
for (const variant of ['2sioB', 'prom', 'acr']) {
  const y = makeMachine(); const tty = new A8.Teletype('ASR33'); y.aciaB.port.attach(tty);
  const tape = A8.Software.binaryTape(b.segments, b.start, 'BASIC');
  if (variant === 'prom') { y.m.setRom(0xFF00, A8.Software.build('bootprom').segments[0].data); y.m.cpu.pc = 0xFF00; tty.loadReader(tape); tty.reader.state = 'START'; }
  else if (variant === 'acr') { y.m.loadBytes(0, A8.Software.stage1('acr')); y.m.cpu.pc = 0; y.deck.insert({ name: 'B', data: tape.data.slice() }); y.deck.press('PLAY'); }
  else { y.m.loadBytes(0, A8.Software.stage1('2sioB')); y.m.cpu.pc = 0; tty.loadReader(tape); tty.reader.state = 'START'; }
  y.m.running = true; let n = 0;
  while (!y.term.out.includes('OK') && n++ < 400) y.m.runFrame(50);
  ok(y.term.out.includes('TINY BASIC'), 'boot BASIC via ' + variant);
}

console.log('front panel');
{
  const z = makeMachine(); z.m.stop();
  const dep = (addr, bytes) => { z.m.switches = addr; z.m.examine(); bytes.forEach((v, i) => { z.m.switches = v; i ? z.m.depositNext() : z.m.deposit(); }); };
  dep(0, [0x3A, 0x80, 0x00, 0x47, 0x3A, 0x81, 0x00, 0x80, 0x32, 0x82, 0x00, 0x76]);
  dep(0x80, [5, 3]);
  z.m.switches = 0; z.m.examine();
  let steps = 0; z.m.stepMode = 'cycle';
  while (!z.m.cpu.halted && steps++ < 100) z.m.singleStep();
  z.m.switches = 0x82; z.m.examine();
  ok(z.m.busD === 8, 'deposit/examine/single-step add program', 'got ' + z.m.busD + ' steps ' + steps);
  ok(steps > 6, 'single step works by machine cycle', 'steps ' + steps);
  z.m.switches = 0x0400; z.m.examine(); z.m.protect(); z.m.switches = 0x55; z.m.deposit();
  ok(z.m.peek(0x400) !== 0x55, 'PROTECT blocks writes');
}

console.log('manual examples');
for (const t of [['manual_code_test.js'], ['manual_basic_test.js', 'pt'], ['manual_basic_test.js', 'en'], ['manual_basic_test.js', 'de'], ['manual_basic_test.js', 'fr']]) {
  const out = execFileSync('node', [path.join(__dirname, t[0]), ...t.slice(1)], { encoding: 'utf8' });
  ok(!/ERR|<<</.test(out), t.join(' '));
}

for (const t of ['games_test.js', 'workbook_test.js']) {
  let out = '', good = true;
  try { out = execFileSync('node', [path.join(__dirname, t)], { encoding: 'utf8', maxBuffer: 64e6 }); } catch (e) { good = false; out = (e.stdout || '') + (e.stderr || ''); }
  ok(good && !/FAIL/.test(out), t);
  if (!good || /FAIL/.test(out)) console.log(out.split('\n').filter(l => /FAIL/.test(l)).join('\n'));
}

const ct = process.env.CPU_TESTS;
if (ct && fs.existsSync(ct)) {
  console.log('CPU exercisers');
  for (const f of ['TST8080.COM', 'CPUTEST.COM', '8080PRE.COM'].concat(process.env.FULL ? ['8080EXM.COM'] : [])) {
    const out = execFileSync('node', [path.join(__dirname, 'cpu_test.js'), path.join(ct, f)], { encoding: 'utf8' });
    ok(/OPERATIONAL|TESTS OK|tests complete|Tests complete/i.test(out) && !/ERROR \*\*\*\*/.test(out), f);
  }
}
console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
