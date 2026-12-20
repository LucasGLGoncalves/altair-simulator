// Checks every exercise answer in the workbooks on the simulated machine.
const { makeMachine, runUntilIdle, A8 } = require('./harness');
require('../src/js/software_src.js'); require('../src/js/tapes.js');
const wb = require('../workbooks/build_workbooks.js');
const books = wb.load();
let fails = 0, count = 0;
const ok = (c, msg) => { if (!c) { console.log('  FAIL ' + msg); fails++; } };
const LANGS = ['pt', 'en', 'de', 'fr'];

function runAsm(src, chk) {
  const r = A8.Asm.assemble(src);
  if (r.errors.length) throw new Error(r.errors.map(e => e.line + ' ' + e.msg).join('; '));
  const x = makeMachine(); const m = x.m, c = m.cpu;
  for (const s of r.segments) m.loadBytes(s.addr, s.data);
  for (const [a, v] of Object.entries(chk.init || {})) { const ad = parseInt(a, 16); (Array.isArray(v) ? v : [v]).forEach((b, i) => m.poke(ad + i, b)); }
  if (chk.sw !== undefined) m.switches = chk.sw;
  if (chk.input) x.term.type(chk.input);
  c.pc = chk.start !== undefined ? chk.start : r.start; m.running = true;
  const max = chk.cycles || 20e6; const end = c.cycles + max;
  while (c.cycles < end && !c.halted) { c.step(); if (chk.until !== undefined && c.pc === chk.until) break; }
  return { x, m, c, r };
}
function expectMachine(name, res, exp) {
  const { m, c, x } = res;
  for (const reg of ['a', 'b', 'c', 'd', 'e', 'h', 'l', 'sp', 'pc']) if (exp[reg] !== undefined) ok(c[reg] === exp[reg], `${name}: ${reg}=${c[reg].toString(16)} expected ${exp[reg].toString(16)}`);
  if (exp.hl !== undefined) ok(((c.h << 8) | c.l) === exp.hl, `${name}: HL=${((c.h << 8) | c.l).toString(16)} expected ${exp.hl.toString(16)}`);
  if (exp.halted !== undefined) ok(c.halted === exp.halted, `${name}: halted=${c.halted}`);
  for (const [k, bit] of [['cy', 0x01], ['pf', 0x04], ['zf', 0x40], ['sf', 0x80]]) if (exp[k] !== undefined) ok(((c.fl & bit) !== 0) === !!exp[k], `${name}: flag ${k}`);
  for (const [a, v] of Object.entries(exp.mem || {})) { const ad = parseInt(a, 16); (Array.isArray(v) ? v : [v]).forEach((b, i) => ok(m.peek(ad + i) === b, `${name}: mem ${(ad + i).toString(16)}=${m.peek(ad + i).toString(16)} expected ${b.toString(16)}`)); }
  if (exp.out !== undefined) ok(x.term.out.includes(exp.out), `${name}: output ${JSON.stringify(x.term.out.slice(0, 120))} lacks ${JSON.stringify(exp.out)}`);
  if (exp.printer !== undefined) ok(x.printer.lines.join('\n').includes(exp.printer), `${name}: printer lacks ${exp.printer}`);
  if (exp.vdm !== undefined) { let s = ''; for (let i = 0; i < exp.vdm.length; i++) s += String.fromCharCode(m.peek(0xCC00 + (exp.vdmAt || 0) + i) & 0x7f); ok(s === exp.vdm, `${name}: VDM shows ${JSON.stringify(s)}`); }
}
function runSteps(steps, chk) {
  const x = makeMachine(); const m = x.m, c = m.cpu;
  if (chk.off) { m.power = false; }
  for (const [a, v] of Object.entries(chk.init || {})) { const ad = parseInt(a, 16); (Array.isArray(v) ? v : [v]).forEach((b, i) => m.poke(ad + i, b)); }
  if (chk.sw !== undefined) m.switches = chk.sw;
  for (const [act, val] of steps) {
    switch (act) {
      case 'ON': if (!m.power) m.powerOn(); break;
      case 'OFF': m.power = false; m.running = false; break;
      case 'ADDR': m.switches = val & 0xffff; break;
      case 'SENSE': m.switches = (m.switches & 0x00ff) | (val << 8); break;
      case 'DATA': m.switches = (m.switches & 0xff00) | val; break;
      case 'DEP': if (val !== undefined) m.switches = (m.switches & 0xff00) | val; m.deposit(); break;
      case 'DEPN': if (val !== undefined) m.switches = (m.switches & 0xff00) | val; m.depositNext(); break;
      case 'EXAM': m.examine(); break;
      case 'EXN': m.examineNext(); break;
      case 'RESET': m.resetCpu(); break;
      case 'CLR': m.clr(); break;
      case 'PROT': m.protect(); break;
      case 'UNPROT': m.unprotect(); break;
      case 'STEP': m.singleStep(); break;
      case 'STOP': m.stop(); break;
      case 'RUN': { m.run(); const end = c.cycles + (chk.cycles || 2e6); while (c.cycles < end && m.running) { if (c.halted) { c.step(); if (c.halted) break; } else c.step(); } break; }
      case 'LOOK': break;
      default: throw new Error('unknown step ' + act);
    }
  }
  return { x, m, c };
}

for (const [bk, B] of Object.entries(books)) {
  B.chapters.forEach((ch, ci) => ch.exercises.forEach((ex, ei) => {
    const name = `${bk} ${ci + 1}.${ei + 1} ${ex.id}`;
    count++;
    for (const l of LANGS) {
      ok(typeof ex.t === 'object' && ex.t[l], `${name}: title ${l}`);
      ok(typeof ex.q === 'object' && ex.q[l], `${name}: statement ${l}`);
      ok(typeof ex.a === 'object' && ex.a[l] !== undefined, `${name}: answer ${l}`);
    }
    const chk = ex.check || {};
    try {
      if (ex.asm && !chk.skip) {
        const r = A8.Asm.assemble(ex.asm); ok(!r.errors.length, `${name}: assembles ` + JSON.stringify(r.errors));
        if (chk.bytes) { const got = r.segments.flatMap(s => Array.from(s.data)); ok(JSON.stringify(got) === JSON.stringify(chk.bytes), `${name}: bytes ${got.map(b => b.toString(8)).join(' ')}`); }
        if (chk.expect) expectMachine(name, runAsm(ex.asm, chk), chk.expect);
      }
      if (ex.steps && chk.expect) {
        const res = runSteps(ex.steps, chk);
        const e = chk.expect;
        expectMachine(name, res, e);
        if (e.busA !== undefined) ok(res.m.busA === e.busA, `${name}: address lights ${res.m.busA.toString(8)} expected ${e.busA.toString(8)}`);
        if (e.busD !== undefined) ok(res.m.busD === e.busD, `${name}: data lights ${res.m.busD.toString(8)} expected ${e.busD.toString(8)}`);
        if (e.running !== undefined) ok(res.m.running === e.running, `${name}: running`);
        if (e.prot) for (const [blk, v] of Object.entries(e.prot)) ok(!!res.m.prot[+blk] === v, `${name}: protect block ${blk}`);
      }
      if (ex.basic && !chk.skip) {
        const x = makeMachine(); const r = A8.Software.build('basic'); for (const s of r.segments) x.m.loadBytes(s.addr, s.data); x.m.cpu.pc = r.start; x.m.running = true; runUntilIdle(x.m, x.term);
        if (chk.sw !== undefined) x.m.switches = chk.sw;
        for (const ln of ex.basic.trim().split('\n')) { ok(ln.length <= 79, `${name}: line too long`); x.term.type(ln + '\r'); runUntilIdle(x.m, x.term); }
        const listed = x.term.out; x.term.out = '';
        x.term.type((chk.cmd || 'RUN') + '\r'); runUntilIdle(x.m, x.term, 300e6, 300);
        for (const inp of chk.inputs || []) { x.term.type(inp + '\r'); runUntilIdle(x.m, x.term, 300e6, 300); }
        const out = x.term.out.replace(/\r/g, '');
        ok(!/ERROR/.test(listed) && !/ERROR/.test(out), `${name}: BASIC error\n${(listed + out).slice(-600)}`);
        for (const e of chk.out || []) ok(out.includes(e), `${name}: output lacks ${JSON.stringify(e)}\n${out.slice(0, 900)}`);
        if (chk.printer) ok(x.printer.lines.join('\n').includes(chk.printer), `${name}: printer lacks ${chk.printer}`);
        for (const [a, v] of Object.entries(chk.mem || {})) { const ad = parseInt(a, 16); (Array.isArray(v) ? v : [v]).forEach((b, i) => ok(x.m.peek(ad + i) === b, `${name}: mem ${(ad + i).toString(16)}`)); }
        if (process.env.SHOW === ex.id) console.log(out);
      }
      if (chk.decode !== undefined) {
        const bytes = ex.show && ex.show.tape ? ex.show.tape : ex.tapeAns;
        ok(String.fromCharCode(...bytes.map(b => b & 0x7f)) === chk.decode, `${name}: tape decodes to ${JSON.stringify(String.fromCharCode(...bytes))}`);
      }
      if (chk.fn) { const r = chk.fn(A8); ok(r === true, `${name}: ${r}`); }
    } catch (e) { ok(false, `${name}: ${e.message}`); }
  }));
}
console.log(`workbooks: ${count} exercises checked, ${fails ? fails + ' FAILED' : 'all ok'}`);
process.exit(fails ? 1 : 0);
