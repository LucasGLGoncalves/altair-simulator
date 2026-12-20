// Headless Altair for tests: machine + boards + a scripted terminal on 2SIO port A.
globalThis.performance = globalThis.performance || require('perf_hooks').performance;
for (const f of ['cpu8080', 'asm8080', 'machine', 'devices/boards', 'devices/peripherals']) require('../src/js/' + f + '.js');
const fs = require('fs');
const A8 = globalThis.A8;

function makeMachine(opts = {}) {
  const m = new A8.Altair();
  m.ramKB = opts.ramKB || 64;
  m.randomRamOnPower = false;
  m.turbo = true;
  const acia = m.addDevice(new A8.ACIA(m, '2sioA', 0x10, 'A', 9600));
  const aciaB = m.addDevice(new A8.ACIA(m, '2sioB', 0x12, 'B', 110));
  const sio = m.addDevice(new A8.SIOBoard(m, 'sio', 0x00, 'SIO', 110));
  const acr = m.addDevice(new A8.SIOBoard(m, 'acr', 0x06, 'ACR', 300));
  const printer = new A8.LinePrinter();
  m.addDevice(new A8.LPC(m, printer));
  const term = { out: '', keys: [], rxAvailable() { return this.keys.length > 0; }, rxTake() { return this.keys.shift(); }, txPut(v) { this.out += String.fromCharCode(v); }, type(s) { for (const c of s) this.keys.push(c.charCodeAt(0)); } };
  acia.port.attach(term);
  const deck = new A8.CassetteDeck();
  acr.port.attach(deck);
  m.powerOn();
  return { m, term, printer, deck, acia, aciaB, sio };
}

function assembleFile(file) {
  const r = A8.Asm.assemble(fs.readFileSync(file, 'utf8'));
  if (r.errors.length) throw new Error(r.errors.map(e => e.line + ': ' + e.msg).join('\n'));
  return r;
}

// run until the terminal has been idle (waiting for input) or a cycle budget is used
function runUntilIdle(m, term, maxCycles = 50e6, idle = 30) {
  const start = m.cpu.cycles;
  let lastLen = -1, stable = 0;
  while (m.cpu.cycles - start < maxCycles) {
    for (let i = 0; i < 20000; i++) m.cpu.step();
    if (term.keys.length === 0 && term.out.length === lastLen) { if (++stable > idle) break; } else stable = 0;
    lastLen = term.out.length;
  }
}

module.exports = { A8, makeMachine, assembleFile, runUntilIdle };
