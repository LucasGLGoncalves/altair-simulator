/*
 * Peripheral models (state + behaviour, no drawing):
 *   ADM3A (Lear Siegler CRT terminal), Teletype (ASR-33 / KSR-33 with paper tape reader & punch),
 *   ComterII (MITS 32-character terminal), CassetteDeck (on 88-ACR), LinePrinter (Altair 110 / 88-LP).
 */
(function (A8) {
  'use strict';

  class KeyQueue {
    constructor() { this.q = []; }
    push(s) { const arr = typeof s === 'string' ? Array.from(s) : (Array.isArray(s) ? s : [s]); for (const ch of arr) this.q.push(typeof ch === 'number' ? ch : ch.charCodeAt(0) & 0xff); }
    get length() { return this.q.length; }
    shift() { return this.q.shift(); }
    clear() { this.q = []; }
  }

  // ------------------------------------------------------------------ ADM-3A
  class ADM3A {
    constructor() {
      this.id = 'adm3a'; this.kind = 'terminal'; this.port = null;
      this.cols = 80; this.rows = 24; this.lowercase = true;
      this.buf = new Uint8Array(this.cols * this.rows).fill(32);
      this.cx = 0; this.cy = 0; this.esc = 0; this.escRow = 0;
      this.keys = new KeyQueue(); this.dirty = true; this.onBell = null; this.online = true;
    }
    rxAvailable() { return this.online && this.keys.length > 0; }
    rxTake() { return this.keys.shift(); }
    txPut(v) { if (this.online) this.put(v & 0x7f); }
    type(s) { this.keys.push(s); }
    scroll() { this.buf.copyWithin(0, this.cols); this.buf.fill(32, this.cols * (this.rows - 1)); }
    put(c) {
      this.dirty = true;
      if (this.esc === 1) { this.esc = c === 0x3D ? 2 : 0; return; }
      if (this.esc === 2) { this.escRow = (c - 32) % this.rows; this.esc = 3; return; }
      if (this.esc === 3) { this.cy = Math.max(0, this.escRow); this.cx = Math.max(0, (c - 32) % this.cols); this.esc = 0; return; }
      switch (c) {
        case 0x07: if (this.onBell) this.onBell(); return;
        case 0x08: if (this.cx > 0) this.cx--; else if (this.cy > 0) { this.cy--; this.cx = this.cols - 1; } return;
        case 0x0A: if (this.cy < this.rows - 1) this.cy++; else this.scroll(); return;
        case 0x0B: if (this.cy > 0) this.cy--; return;
        case 0x0C: if (this.cx < this.cols - 1) this.cx++; else { this.cx = 0; this.put(0x0A); } return;
        case 0x0D: this.cx = 0; return;
        case 0x1A: this.buf.fill(32); this.cx = 0; this.cy = 0; return;
        case 0x1B: this.esc = 1; return;
        case 0x1E: this.cx = 0; this.cy = 0; return;
      }
      if (c < 32 || c === 0x7f) return;
      if (!this.lowercase && c >= 0x60) c -= 0x20;
      this.buf[this.cy * this.cols + this.cx] = c;
      this.cx++;
      if (this.cx >= this.cols) { this.cx = 0; if (this.cy < this.rows - 1) this.cy++; else this.scroll(); }
    }
    clear() { this.buf.fill(32); this.cx = this.cy = 0; this.dirty = true; }
    reset() {}
    save() { return { buf: Array.from(this.buf), cx: this.cx, cy: this.cy }; }
    load(s) { this.buf.set(s.buf || []); this.cx = s.cx || 0; this.cy = s.cy || 0; this.dirty = true; }
  }

  // ------------------------------------------------------------------ Paper tape
  class PaperTape {
    constructor(name, data, color) {
      this.name = name || 'TAPE';
      this.data = data ? Array.from(data) : [];
      this.color = color || 'yellow';
    }
    static leader(n = 40) { return new Array(n).fill(0); }
  }

  // ------------------------------------------------------------------ Teletype ASR-33 / KSR-33
  class Teletype {
    constructor(model = 'ASR33') {
      this.model = model; this.id = model === 'ASR33' ? 'asr33' : 'ksr33'; this.kind = 'teletype'; this.port = null;
      this.cols = 72;
      this.lines = ['']; this.col = 0;
      this.keys = new KeyQueue(); this.mode = 'LINE';   // LINE / LOCAL
      this.reader = { tape: null, pos: 0, state: 'STOP', cps: 10 };
      this.punch = { on: false, tape: new PaperTape('PUNCH', PaperTape.leader(0)) };
      this.dirty = true; this.version = 0; this.onBell = null; this.events = [];
      this.hasTape = model === 'ASR33';
    }
    rxAvailable() {
      if (this.mode !== 'LINE') return false;
      if (this.hasTape && this.reader.state === 'START' && this.reader.tape && this.reader.pos < this.reader.tape.data.length) return true;
      return this.keys.length > 0;
    }
    rxTake() {
      const r = this.reader;
      if (this.hasTape && r.state === 'START' && r.tape && r.pos < r.tape.data.length) {
        const v = r.tape.data[r.pos++];
        this.events.push({ t: 'read', v });
        if (r.pos >= r.tape.data.length) r.state = 'STOP';
        return v;
      }
      return this.keys.shift();
    }
    rxCycles(port) {
      const r = this.reader;
      if (this.hasTape && r.state === 'START' && r.tape) {
        if (port.m.turbo || r.cps <= 0) return 0;
        return Math.round(port.m.clockHz / r.cps);
      }
      return port.charCycles();
    }
    txPut(v) { if (this.mode === 'LINE') this.printChar(v); }
    // keyboard: in LINE mode goes to the computer, in LOCAL mode prints (and punches) locally
    type(s) {
      if (this.mode === 'LOCAL') { for (const ch of s) this.printChar(typeof ch === 'number' ? ch : ch.charCodeAt(0)); }
      else this.keys.push(s);
    }
    printChar(v) {
      v &= 0x7f;
      if (this.hasTape && this.punch.on) { this.punch.tape.data.push(v); this.events.push({ t: 'punch', v }); }
      this.dirty = true; this.version++;
      if (v === 0x0d) { this.col = 0; this.events.push({ t: 'cr' }); return; }
      if (v === 0x0a) { this.lines.push(''); if (this.lines.length > 4000) this.lines.splice(0, 1000); this.events.push({ t: 'lf' }); return; }
      if (v === 0x07) { if (this.onBell) this.onBell(); return; }
      if (v < 32 || v === 0x7f) return;
      if (v >= 0x60) v -= 0x20;   // Model 33 prints upper case only
      const ch = String.fromCharCode(v);
      let line = this.lines[this.lines.length - 1];
      if (line.length < this.col) line = line.padEnd(this.col, ' ');
      if (this.col < this.cols) {
        line = line.slice(0, this.col) + ch + line.slice(this.col + 1);
        this.col++;
      }
      this.lines[this.lines.length - 1] = line;
      this.events.push({ t: 'ch', v });
    }
    // punch controls
    punchFeed(n = 10) { for (let i = 0; i < n; i++) { this.punch.tape.data.push(0); this.events.push({ t: 'punch', v: 0 }); } this.dirty = true; }
    punchBackspace() { if (this.punch.tape.data.length) { const i = this.punch.tape.data.length - 1; this.punch.tape.data[i] = 0xff; } this.dirty = true; }
    tearPunch() { const t = this.punch.tape; this.punch.tape = new PaperTape('PUNCH', []); return t; }
    loadReader(tape) { this.reader.tape = tape; this.reader.pos = 0; this.reader.state = 'STOP'; this.dirty = true; }
    clearPaper() { this.lines = ['']; this.col = 0; this.dirty = true; this.version++; }
    reset() {}
    save() { return { lines: this.lines.slice(-400), col: this.col, mode: this.mode, punch: this.punch.tape.data, punchOn: this.punch.on, reader: this.reader.tape ? { name: this.reader.tape.name, data: this.reader.tape.data, pos: this.reader.pos } : null }; }
    load(s) {
      this.lines = s.lines || ['']; this.col = s.col || 0; this.mode = s.mode || 'LINE';
      this.punch.tape = new PaperTape('PUNCH', s.punch || []); this.punch.on = !!s.punchOn;
      if (s.reader) { this.reader.tape = new PaperTape(s.reader.name, s.reader.data); this.reader.pos = s.reader.pos || 0; }
      this.dirty = true;
    }
  }

  // ------------------------------------------------------------------ MITS Comter II
  class ComterII {
    constructor() {
      this.id = 'comter2'; this.kind = 'terminal'; this.port = null;
      this.width = 32; this.line = ''; this.prev = ''; this.col = 0;
      this.keys = new KeyQueue(); this.dirty = true;
    }
    rxAvailable() { return this.keys.length > 0; }
    rxTake() { return this.keys.shift(); }
    type(s) { this.keys.push(s); }
    txPut(v) {
      v &= 0x7f; this.dirty = true;
      if (v === 0x0d) { this.col = 0; return; }
      if (v === 0x0a) { this.prev = this.line; this.line = ''; this.col = 0; return; }
      if (v === 0x08) { if (this.col > 0) this.col--; return; }
      if (v === 0x1a || v === 0x0c) { this.line = ''; this.col = 0; return; }
      if (v < 32 || v === 0x7f) return;
      if (v >= 0x60) v -= 0x20;
      const ch = String.fromCharCode(v);
      if (this.line.length < this.col) this.line = this.line.padEnd(this.col);
      this.line = this.line.slice(0, this.col) + ch + this.line.slice(this.col + 1);
      this.col++;
    }
    view() { const s = this.line.padEnd(this.col); return s.length > this.width ? s.slice(s.length - this.width) : s; }
    reset() {}
  }

  // ------------------------------------------------------------------ Cassette deck on 88-ACR
  class CassetteDeck {
    constructor() {
      this.id = 'cassette'; this.kind = 'cassette'; this.port = null;
      this.tape = { name: 'C-60', data: [] }; this.pos = 0; this.state = 'STOP';
      this.baud = 300; this.dirty = true; this.events = [];
      this.loaded = true;
    }
    rxAvailable() { return this.loaded && this.state === 'PLAY' && this.pos < this.tape.data.length; }
    rxTake() { const v = this.tape.data[this.pos++]; this.events.push({ t: 'read', v }); if (this.pos >= this.tape.data.length) this.state = 'STOP'; this.dirty = true; return v; }
    rxCycles(port) { return port.m.turbo ? 0 : Math.round(port.m.clockHz * 11 / this.baud); }
    txPut(v) {
      if (!this.loaded || this.state !== 'REC') return;
      if (this.pos < this.tape.data.length) this.tape.data[this.pos] = v; else this.tape.data.push(v);
      this.pos++; this.events.push({ t: 'write', v }); this.dirty = true;
    }
    press(btn) {
      if (!this.loaded && btn !== 'EJECT') return;
      if (btn === 'STOP') this.state = 'STOP';
      else if (btn === 'PLAY') this.state = 'PLAY';
      else if (btn === 'REC') this.state = 'REC';
      else if (btn === 'REW') this.state = 'REW';
      else if (btn === 'FF') this.state = 'FF';
      else if (btn === 'EJECT') { this.state = 'STOP'; }
      this.dirty = true;
    }
    tick(ms) {
      if (this.state === 'REW') { this.pos = Math.max(0, this.pos - Math.ceil(ms * 3)); if (this.pos === 0) this.state = 'STOP'; this.dirty = true; }
      if (this.state === 'FF') { this.pos = Math.min(this.tape.data.length, this.pos + Math.ceil(ms * 3)); if (this.pos >= this.tape.data.length) this.state = 'STOP'; this.dirty = true; }
    }
    insert(tape) { this.tape = tape; this.pos = 0; this.state = 'STOP'; this.loaded = true; this.dirty = true; }
    reset() {}
    save() { return { name: this.tape.name, data: this.tape.data, pos: this.pos }; }
    load(s) { this.tape = { name: s.name, data: s.data || [] }; this.pos = s.pos || 0; this.state = 'STOP'; }
  }

  // ------------------------------------------------------------------ Line printer (Altair 110 / 88-LP)
  class LinePrinter {
    constructor() {
      this.id = 'printer'; this.cols = 80; this.linesPerPage = 66; this.cps = 110;
      this.lines = ['']; this.col = 0; this.online = true; this.dirty = true; this.version = 0;
      this.printouts = []; this.events = [];
    }
    put(c) {
      this.dirty = true; this.version++;
      if (c === 0x0d) { this.col = 0; this.events.push({ t: 'cr' }); return; }
      if (c === 0x0a) { this.newLine(); return; }
      if (c === 0x0c) { this.formFeed(); return; }
      if (c === 0x09) { const n = 8 - (this.col % 8); for (let i = 0; i < n; i++) this.put(32); return; }
      if (c < 32 || c === 0x7f) return;
      let line = this.lines[this.lines.length - 1];
      if (this.col >= this.cols) return;
      if (line.length < this.col) line = line.padEnd(this.col);
      this.lines[this.lines.length - 1] = line.slice(0, this.col) + String.fromCharCode(c) + line.slice(this.col + 1);
      this.col++;
      this.events.push({ t: 'ch', v: c });
    }
    newLine() { this.lines.push(''); this.events.push({ t: 'lf' }); this.dirty = true; this.version++; }
    formFeed() { const r = this.lines.length % this.linesPerPage; const n = r === 1 && this.lines[this.lines.length - 1] === '' ? 0 : (this.linesPerPage - r + 1) % this.linesPerPage; for (let i = 0; i < n; i++) this.lines.push(''); this.col = 0; this.events.push({ t: 'ff' }); this.dirty = true; this.version++; }
    tearOff() {
      // keep complete text; the printer continues on a fresh sheet
      let lines = this.lines.slice();
      while (lines.length && lines[lines.length - 1] === '') lines.pop();
      if (!lines.length) return null;
      const p = { lines, time: new Date() };
      this.printouts.push(p);
      this.lines = ['']; this.col = 0; this.dirty = true; this.version++;
      return p;
    }
    reset() {}
    save() { return { lines: this.lines.slice(-660), col: this.col }; }
    load(s) { this.lines = s.lines || ['']; this.col = s.col || 0; this.dirty = true; }
  }

  A8.KeyQueue = KeyQueue;
  A8.ADM3A = ADM3A;
  A8.Teletype = Teletype;
  A8.PaperTape = PaperTape;
  A8.ComterII = ComterII;
  A8.CassetteDeck = CassetteDeck;
  A8.LinePrinter = LinePrinter;
})(globalThis.A8 = globalThis.A8 || {});
