const { makeMachine, A8 } = require('./harness');
require('../src/js/software_src.js'); require('../src/js/tapes.js');
for (const variant of ['2sioB', 'prom', 'acr']) {
  const { m, term, aciaB, deck } = makeMachine();
  const tty = new A8.Teletype('ASR33'); aciaB.port.attach(tty);
  const basic = A8.Software.build('basic');
  const tape = A8.Software.binaryTape(basic.segments, basic.start, 'BASIC');
  if (variant === 'prom') {
    const rom = A8.Software.build('bootprom'); m.setRom(0xFF00, rom.segments[0].data); m.cpu.pc = 0xFF00; m.switches = 0x0000;
    tty.loadReader(tape); tty.reader.state = 'START';
  } else if (variant === 'acr') {
    m.loadBytes(0, A8.Software.stage1('acr')); m.cpu.pc = 0;
    deck.insert({ name: 'BASIC', data: tape.data.slice() }); deck.press('PLAY');
  } else {
    m.loadBytes(0, A8.Software.stage1('2sioB')); m.cpu.pc = 0;
    tty.loadReader(tape); tty.reader.state = 'START';
  }
  m.turbo = true; m.running = true;
  let t = 0;
  while (!term.out.includes('OK') && t < 4000) { m.runFrame(50); t++; }
  console.log(variant, 'tape bytes', tape.data.length, 'emulated seconds', (m.cpu.cycles / 2e6).toFixed(1), JSON.stringify(term.out));
}
