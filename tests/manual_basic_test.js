// Runs every BASIC example (<pre class="code"> starting with a line number) of a manual language file.
const { makeMachine, runUntilIdle, A8 } = require('./harness');
require('../src/js/software_src.js'); require('../src/js/tapes.js');
const fs = require('fs');
const lang = process.argv[2] || 'pt';
const html = fs.readFileSync(__dirname + '/../manual/content/' + lang + '.html', 'utf8');
const blocks = [...html.matchAll(/<pre class="code">([\s\S]*?)<\/pre>/g)].map(m => m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
const x = makeMachine(); const r = A8.Software.build('basic');
for (const s of r.segments) x.m.loadBytes(s.addr, s.data);
x.m.cpu.pc = r.start; x.m.running = true; runUntilIdle(x.m, x.term);
let n = 0;
for (const b of blocks) {
  if (!/^\d+ |^PRINT /.test(b.trim())) continue;
  n++;
  x.term.out = '';
  x.term.type('NEW\r'); runUntilIdle(x.m, x.term);
  for (const l of b.trim().split('\n')) { x.term.type(l + '\r'); runUntilIdle(x.m, x.term); }
  if (/^\d/.test(b.trim())) { x.term.type('RUN\r'); runUntilIdle(x.m, x.term, 30e6); }
  // feed answers for INPUT
  for (const a of ['ALTAIR', '42', '7', '-3', 'ARARA']) { if (/\? $/.test(x.term.out)) { x.term.type(a + '\r'); runUntilIdle(x.m, x.term, 30e6); } }
  x.term.type('\x03'); runUntilIdle(x.m, x.term);
  const out = x.term.out.replace(/\r/g, '');
  const err = /\?[A-Z ]+ERROR/.exec(out);
  console.log(`--- example ${n}${err ? '  <<< ' + err[0] : ''}\n` + out.split('\n').filter(l => !/^\d+ /.test(l)).slice(0, 14).join('\n'));
}
