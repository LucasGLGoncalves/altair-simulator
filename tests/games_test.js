// Plays the panel games and LIFE headlessly, and runs the BASIC games with scripted input.
const { makeMachine, runUntilIdle, A8 } = require('./harness');
const fs = require('fs'), path = require('path');
const SW = path.join(__dirname, '../src/software');
let fails = 0;
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FAIL ') + msg); if (!c) fails++; };

function load(file, sw = 0) {
  const r = A8.Asm.assemble(fs.readFileSync(path.join(SW, file), 'utf8'));
  if (r.errors.length) throw new Error(file + ': ' + r.errors.map(e => e.line + ' ' + e.msg).join('; '));
  const x = makeMachine();
  x.m.switches = sw;
  for (const s of r.segments) x.m.loadBytes(s.addr, s.data);
  x.m.cpu.pc = r.start; x.m.running = true;
  x.sym = n => r.symbols.get(n);
  x.run = n => { const end = x.m.cpu.cycles + n; while (x.m.cpu.cycles < end) x.m.cpu.step(); };
  x.until = (pred, max = 50e6) => { const end = x.m.cpu.cycles + max; while (x.m.cpu.cycles < end) { x.m.cpu.step(); if (pred()) return true; } return false; };
  return x;
}

function panelTests() {
// ---------------- PANEL PONG: swing whenever the ball sits at A15
{
  const x = load('pong.asm'), m = x.m, c = m.cpu;
  const HITS = x.sym('HITS'), MISSES = x.sym('MISSES'), DIR = x.sym('DIR');
  let swungFor = -1, approach = 0, lastDir = 0;
  const t0 = c.cycles;
  while (c.cycles - t0 < 200e6 && m.peek(HITS) < 12) {
    x.run(4000);
    const dir = m.peek(DIR);
    if (dir !== lastDir) { if (dir === 0) approach++; lastDir = dir; }
    if (c.d === 0x80 && dir === 0 && swungFor !== approach) { x.run(30000); m.switches ^= 0x8000; swungFor = approach; }
  }
  ok(m.peek(HITS) >= 12 && m.peek(MISSES) === 0, `PONG: ${m.peek(HITS)} hits, ${m.peek(MISSES)} misses while swinging on time`);
  x.run(40e6);   // stop playing: three misses
  ok(m.peek(MISSES) === 3 && c.pc >= x.sym('OVER') && c.pc < x.sym('SHOW') + 20, `PONG: game over after 3 misses (pc=${c.pc.toString(16)})`);
  // an early swing loses the ball
  const y = load('pong.asm'), my = y.m;
  y.run(2e6);
  y.until(() => y.m.cpu.d === 0x20 && my.peek(y.sym('DIR')) === 0);
  my.switches ^= 0x8000;
  y.run(4e6);
  ok(my.peek(y.sym('MISSES')) === 1, 'PONG: an early swing loses the ball');
}

// ---------------- LIGHT MEMORY: start, then repeat the sequence
{
  const x = load('simon.asm'), m = x.m, c = m.cpu;
  x.run(3e6); m.switches ^= 0x0100; // start
  const LEN = x.sym('LEN'), SEQ = x.sym('SEQ'), WAIT = x.sym('WAIT'), HIBIT = x.sym('HIBIT');
  let rounds = 0;
  const t0 = c.cycles;
  while (rounds < 6 && c.cycles - t0 < 200e6) {
    if (x.until(() => c.pc === WAIT, 30e6)) {
      // which answer is expected? count = LEN - C
      const len = m.peek(LEN), idx = len - c.c, bit = m.peek(SEQ + idx);
      m.switches ^= (0x100 << bit);
      x.run(400000);
      if (idx === len - 1) rounds++;
    }
  }
  ok(m.peek(LEN) >= 6, `LIGHT MEMORY: reached length ${m.peek(LEN)} with correct answers`);
  const seq = []; for (let i = 0; i < m.peek(LEN); i++) seq.push(m.peek(SEQ + i));
  ok(new Set(seq).size > 1, 'LIGHT MEMORY: sequence varies: ' + seq.join(','));
  x.until(() => c.pc === WAIT, 50e6);
  const want = m.peek(SEQ + m.peek(LEN) - c.c);
  m.switches ^= (0x100 << ((want + 1) & 7));
  x.run(30e6);
  ok(c.pc >= x.sym('SCORE') && m.peek(LEN) >= 5, `LIGHT MEMORY: a wrong switch ends the game, score ${m.peek(LEN)}`);
}

// ---------------- REACTION TIMER
{
  const x = load('react.asm'), m = x.m, c = m.cpu;
  x.until(() => c.d === 0xFF, 20e6);
  ok(c.d === 0xFF, 'REACT: lights come on after the random wait');
  x.run(2e6 * 0.25); m.switches ^= 0x8000; // react after ~0.25 s
  x.run(2e6);
  const tm = m.peek(x.sym('TIME'));
  ok(tm >= 18 && tm <= 28, `REACT: 0.25 s reaction measured as ${tm} hundredths`);
  const y = load('react.asm'); y.run(1e6); y.m.switches ^= 0x0100; y.run(200000);
  ok(y.m.cpu.pc >= y.sym('FALSE') && y.m.cpu.pc < y.sym('TICK') + 60, 'REACT: early flip = false start');
}

// ---------------- LIFE: gliders move one cell diagonally every 4 generations
{
  const x = load('life.asm', 0x0200), m = x.m, c = m.cpu;
  const GEN = x.sym('GEN'), CUR = 0x1000;
  const cells = () => { const s = []; for (let i = 0; i < 1024; i++) if (m.peek(CUR + i)) s.push(i); return s; };
  let gens = 0, prev = false;
  const snap = [];
  const t0 = c.cycles;
  while (gens < 9 && c.cycles - t0 < 100e6) {
    c.step();
    const at = c.pc === GEN; if (at && !prev) { snap[gens] = cells(); gens++; } prev = at;
  }
  const a = snap[0], b = snap[4], d = snap[8];
  const shift = s => s.map(i => (((i >> 6) + 1) & 15) * 64 + (((i & 63) + 1) & 63)).sort((p, q) => p - q);
  ok(a.length === 25, `LIFE: 25 glider cells at start (${a.length})`);
  ok(JSON.stringify(shift(a)) === JSON.stringify(b) && JSON.stringify(shift(b)) === JSON.stringify(d), 'LIFE: after 4 generations every glider moved one cell down-right');
  let vdm = 0; for (let i = 0; i < 1024; i++) if (m.peek(0xCC00 + i) === 0xA0) vdm++;
  ok(vdm === 25, `LIFE: VDM-1 shows ${vdm} live cells`);
  const z = load('life.asm', 0); let g = 0, pv = false; const tz = z.m.cpu.cycles;
  while (g < 3 && z.m.cpu.cycles - tz < 100e6) { z.m.cpu.step(); const at = z.m.cpu.pc === z.sym('GEN'); if (at && !pv) g++; pv = at; }
  let live = 0; for (let i = 0; i < 1024; i++) if (z.m.peek(0x1000 + i)) live++;
  ok(g === 3 && live > 50, `LIFE: random world evolves (${live} live cells after 2 generations)`);
  console.log(`  ..   LIFE: one generation = ${((z.m.cpu.cycles - tz) / 3 / 2e6).toFixed(2)} s at 2 MHz`);
}

}

// ---------------- BASIC games with scripted input
const { boot } = (() => {
  require('../src/js/software_src.js'); require('../src/js/tapes.js');
  return { boot: () => { const x = makeMachine(); const r = A8.Software.build('basic'); for (const s of r.segments) x.m.loadBytes(s.addr, s.data); x.m.cpu.pc = r.start; x.m.running = true; runUntilIdle(x.m, x.term); return x; } };
})();
function playBasic(name, inputs, budget = 400e6, driver = null) {
  const x = boot();
  x.term.type('NEW\r'); runUntilIdle(x.m, x.term);
  for (const l of A8.BASIC_PROGRAMS[name].trim().split('\n')) { x.term.type(l.replace(/\r$/, '') + '\r'); runUntilIdle(x.m, x.term); }
  const listed = x.term.out;
  x.term.out = ''; x.term.type('RUN\r'); runUntilIdle(x.m, x.term, budget, 400);
  for (const inp of inputs) { x.term.type(inp + '\r'); runUntilIdle(x.m, x.term, budget, 400); }
  if (driver) for (let i = 0; i < 400; i++) { const o = x.term.out.replace(/\r/g, ''); if (/\nOK\n$/.test(o)) break; const inp = driver(o); if (inp == null) break; x.term.type(inp + '\r'); runUntilIdle(x.m, x.term, budget, 400); }
  return { out: x.term.out.replace(/\r/g, ''), listed, x };
}
// drivers answer the game's last prompt, for games whose course depends on random numbers
const last = o => o.slice(o.lastIndexOf('\n', o.length - 2) + 1);
const DRIVERS = {
  WUMPUS: o => { const l = last(o); if (/PLAY AGAIN/.test(l)) return 'N';
    const m = o.match(/TUNNELS LEAD TO([ 0-9]+)\n[^\n]*$/) || [...o.matchAll(/TUNNELS LEAD TO([ 0-9]+)/g)].pop();
    const rooms = m ? m[1].trim().split(/ +/) : ['1'];
    if (/SHOOT OR MOVE/.test(l)) return (DRIVERS.n = (DRIVERS.n || 0) + 1) % 3 ? 'S' : 'M';
    if (/NUMBER OF ROOMS/.test(l)) return '1';
    if (/ROOM #/.test(l) || /WHERE TO/.test(l)) return rooms[DRIVERS.n % 3];
    return 'N'; },
  HAMURABI: o => { const l = last(o); if (/PLAY AGAIN/.test(l)) return 'N';
    const pop = +[...o.matchAll(/POPULATION: (\d+)/g)].pop()[1], land = +[...o.matchAll(/LAND: (\d+)/g)].pop()[1], st = +[...o.matchAll(/STOREHOUSE: (\d+)/g)].pop()[1];
    const price = +[...o.matchAll(/LAND COSTS (\d+)/g)].pop()[1];
    if (/TO BUY/.test(l)) { DRIVERS.sold = 0; return '0'; }
    if (/TO SELL/.test(l)) { const need = pop * 20 + Math.min(land, pop * 10) / 2 + 20 - st; DRIVERS.sold = need > 0 ? Math.min(land - 1, Math.ceil(need / price)) : 0; return String(DRIVERS.sold); }
    const st2 = st + DRIVERS.sold * price, land2 = land - DRIVERS.sold;
    if (/FEED/.test(l)) { DRIVERS.fed = Math.min(st2, pop * 20); return String(DRIVERS.fed); }
    if (/TO PLANT/.test(l)) return String(Math.max(0, Math.min(land2, pop * 10, (st2 - DRIVERS.fed) * 2 - 2)));
    return '0'; },
  BAGELS: o => { const l = last(o); if (/PLAY AGAIN/.test(l)) return 'N';
    const tries = ['012', '345', '678', '901', '234', '567', '890', '135', '246', '357', '468', '579', '680', '791', '802', '913', '147', '258', '369', '470'];
    if (/GUESS/.test(l)) { DRIVERS.b = (DRIVERS.b || 0) + 1; return tries[(DRIVERS.b - 1) % 20]; } return 'N'; },
  LUNAR: o => { const l = last(o); if (/TRY AGAIN/.test(l)) return 'N';
    const r = [...o.matchAll(/^ *(\d+) +(-?\d+) +(-?\d+) +(\d+) +\|/gm)].pop(); const a = +r[2], v = +r[3];
    const want = Math.max(2, Math.floor(a / 8)); return String(Math.max(0, Math.min(30, 5 + v - want))); },
  MATCHES: o => { const l = last(o); if (/PLAY AGAIN/.test(l)) return (DRIVERS.mm = (DRIVERS.mm || 0) + 1) < 2 ? 'Y' : 'N'; if (/GO FIRST/.test(l)) return 'Y';
    if (/HOW MANY/.test(l)) { const n = +([...o.matchAll(/THERE ARE (\d+)/g)].pop() || [0, 23])[1]; return String(Math.max(1, Math.min(3, n))); } return 'N'; }
};
module.exports = { playBasic, DRIVERS };
if (require.main === module) {
  if (!process.env.ONLY) panelTests();
  const games = JSON.parse(fs.readFileSync(path.join(__dirname, 'games_script.json'), 'utf8'));
  for (const [name, g] of Object.entries(games)) {
    if (process.env.ONLY && process.env.ONLY !== name) continue;
    for (const l of A8.BASIC_PROGRAMS[name].split('\n')) { if (l.length > 79) ok(false, name + ' line too long: ' + l.slice(0, 20)); for (const q of l.match(/"[^"]*"/g) || []) if (q.length - 2 > 63) ok(false, name + ' string too long: ' + q.slice(0, 20)); }
    if (!A8.BASIC_PROGRAMS[name]) { ok(false, name + ' missing'); continue; }
    const r = playBasic(name, g.inputs || [], 400e6, DRIVERS[name]);
    const bad = /ERROR|\?SN|\?OM|\?UL/.test(r.listed) || /ERROR/.test(r.out);
    const miss = (g.expect || []).filter(e => !r.out.includes(e));
    ok(!bad && !miss.length, `${name}: ${r.out.length} chars of play` + (miss.length ? ' missing: ' + miss.join(' | ') : '') + (bad ? ' ERROR' : ''));
    if (process.env.SHOW === name) console.log(r.out);
    if (bad || miss.length) console.log(r.out.slice(-1500));
  }
  console.log(fails ? `${fails} FAILED` : 'games ok');
  process.exit(fails ? 1 : 0);
}
