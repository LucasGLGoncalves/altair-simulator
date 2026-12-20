/*
 * MITS Altair 8800 machine: S-100 bus, memory boards (with 1K protect blocks),
 * front-panel logic (STOP/RUN, SINGLE STEP by machine cycle, EXAMINE, DEPOSIT,
 * RESET/CLR, PROTECT/UNPROTECT, sense switches) and LED persistence.
 */
(function (A8) {
  'use strict';

  // 8080 status word bits as wired to the front panel
  const S_INTA = 0x01, S_WO = 0x02, S_STACK = 0x04, S_HLTA = 0x08, S_OUT = 0x10, S_M1 = 0x20, S_INP = 0x40, S_MEMR = 0x80;
  const ST = {
    FETCH: S_MEMR | S_M1 | S_WO, MREAD: S_MEMR | S_WO, MWRITE: 0, SREAD: S_MEMR | S_STACK | S_WO, SWRITE: S_STACK,
    INPUT: S_INP | S_WO, OUTPUT: S_OUT, INTACK: S_INTA | S_M1 | S_WO, HALTACK: S_HLTA | S_MEMR | S_WO
  };

  class Altair {
    constructor() {
      this.mem = new Uint8Array(65536);
      this.pageR = new Uint8Array(256);
      this.pageW = new Uint8Array(256);
      this.prot = new Uint8Array(64);
      this.rom = null;                    // {base, data}
      this.cpu = new A8.CPU8080(this);
      this.inH = new Array(256).fill(null);
      this.outH = new Array(256).fill(null);
      this.devices = [];
      this.irqSources = [];
      this.intVector = 0xFF;              // no vector board: data bus floats high -> RST 7

      this.power = false;
      this.running = false;
      this.switches = 0;                  // A15..A0 toggle switches (A15..A8 = sense switches)
      this.clockHz = 2000000;
      this.turbo = false;
      this.stepMode = 'cycle';            // 'cycle' (real hardware) or 'instruction'
      this.ramKB = 64;
      this.randomRamOnPower = true;
      this.runOnPower = false;

      this.busA = 0; this.busD = 0; this.busS = ST.FETCH;
      this.hHi = new Uint32Array(256); this.hLo = new Uint32Array(256);
      this.hD = new Uint32Array(256); this.hS = new Uint32Array(256);
      this.accN = 0;
      this.trace = null;
      this.stepTrace = []; this.stepPos = 0;
      this.vdmBase = -1; this.vdmDirty = true;
      this.breakpoints = new Set();
      this.onBreak = null;
      this.listeners = {};
      this.lastFrameCycles = 0;
      this.effectiveHz = 0;
      this.configureMemory();
    }

    on(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
    emit(ev, ...a) { (this.listeners[ev] || []).forEach(f => f(...a)); }

    // ---------------- memory map ----------------
    configureMemory() {
      const pages = Math.min(256, this.ramKB * 4);
      for (let p = 0; p < 256; p++) { this.pageR[p] = p < pages ? 1 : 0; this.pageW[p] = p < pages ? 1 : 0; }
      if (this.vdmBase >= 0) for (let p = this.vdmBase >> 8; p < (this.vdmBase >> 8) + 4; p++) { this.pageR[p] = 1; this.pageW[p] = 1; }
      if (this.rom) {
        const n = (this.rom.data.length + 255) >> 8;
        for (let i = 0; i < n; i++) { const p = (this.rom.base >> 8) + i; this.pageR[p] = 1; this.pageW[p] = 0; }
        this.mem.set(this.rom.data, this.rom.base);
      }
    }
    setRom(base, data) { this.rom = data ? { base, data: Uint8Array.from(data) } : null; this.configureMemory(); }
    setVdm(base) { this.vdmBase = base; this.configureMemory(); }

    // raw access (no bus cycle) for tools and loaders
    peek(a) { a &= 0xffff; return this.pageR[a >> 8] ? this.mem[a] : 0xFF; }
    poke(a, v) { a &= 0xffff; if (this.pageW[a >> 8]) { this.mem[a] = v & 0xff; if (this.vdmBase >= 0 && (a & 0xFC00) === this.vdmBase) this.vdmDirty = true; } }
    loadBytes(addr, bytes) { for (let i = 0; i < bytes.length; i++) this.poke(addr + i, bytes[i]); }

    // ---------------- bus cycles (called by CPU) ----------------
    cyc(a, d, st) {
      this.busA = a; this.busD = d; this.busS = st;
      this.hHi[a >> 8]++; this.hLo[a & 255]++; this.hD[d]++; this.hS[st]++; this.accN++;
      if (this.trace) this.trace.push(a, d, st);
    }
    fetch(a) { const v = this.pageR[a >> 8] ? this.mem[a] : 0xFF; this.cyc(a, v, ST.FETCH); return v; }
    rd(a) { const v = this.pageR[a >> 8] ? this.mem[a] : 0xFF; this.cyc(a, v, ST.MREAD); return v; }
    srd(a) { const v = this.pageR[a >> 8] ? this.mem[a] : 0xFF; this.cyc(a, v, ST.SREAD); return v; }
    wr(a, v) { this.write(a, v); this.cyc(a, v, ST.MWRITE); }
    swr(a, v) { this.write(a, v); this.cyc(a, v, ST.SWRITE); }
    write(a, v) {
      if (this.pageW[a >> 8] && !this.prot[a >> 10]) {
        this.mem[a] = v;
        if ((a & 0xFC00) === this.vdmBase) this.vdmDirty = true;
      }
    }
    inp(p) {
      const h = this.inH[p];
      const v = h ? (h(p) & 0xff) : (p === 0xFF ? (this.switches >> 8) & 0xff : 0xFF);
      this.cyc((p << 8) | p, v, ST.INPUT);
      if (this.irqSources.length) this.updateIrq();
      return v;
    }
    outp(p, v) { const h = this.outH[p]; if (h) h(p, v); this.cyc((p << 8) | p, v, ST.OUTPUT); if (this.irqSources.length) this.updateIrq(); }
    haltAck(a) { this.cyc(a, 0xFF, ST.HALTACK); }
    intAck(a) { const v = this.intVector; this.cyc(a, v, ST.INTACK | (this.cpu.halted ? S_HLTA : 0)); return v; }

    mapIn(port, fn) { this.inH[port & 0xff] = fn; }
    mapOut(port, fn) { this.outH[port & 0xff] = fn; }
    unmap(port) { this.inH[port & 0xff] = null; this.outH[port & 0xff] = null; }
    addDevice(d) { this.devices.push(d); if (d.irq) this.irqSources.push(d); return d; }
    get now() { return this.cpu.cycles; }

    updateIrq() {
      let any = false;
      for (const d of this.irqSources) if (d.irq()) { any = true; break; }
      this.cpu.intReq = any;
    }

    // ---------------- execution ----------------
    runFrame(ms) {
      if (!this.power) return;
      for (const d of this.devices) if (d.tick) d.tick(ms);
      if (!this.running) return;
      const cpu = this.cpu;
      const budget = this.turbo ? 60000000 * ms / 1000 : this.clockHz * ms / 1000;
      const end = cpu.cycles + budget;
      const t0 = performance.now();
      const start = cpu.cycles;
      const bps = this.breakpoints;
      let n = 0;
      while (cpu.cycles < end) {
        cpu.step();
        if ((++n & 63) === 0) {
          if (this.irqSources.length) this.updateIrq();
          if (this.turbo && (n & 4095) === 0 && performance.now() - t0 > ms * 0.8) break;
          if (!this.running) break;
        }
        if (bps.size && bps.has(cpu.pc) && !cpu.halted) { this.stop(); if (this.onBreak) this.onBreak(cpu.pc); break; }
      }
      if (this.irqSources.length) this.updateIrq();
      this.effectiveHz = (cpu.cycles - start) / (ms / 1000);
    }

    // LED brightness 0..1
    readLeds() {
      const L = { addr: new Float32Array(16), data: new Float32Array(8), stat: {}, wait: 0, hlda: 0 };
      if (!this.power) return L;
      const s = {};
      if (!this.running || this.accN === 0) {
        for (let b = 0; b < 16; b++) L.addr[b] = (this.busA >> b) & 1;
        for (let b = 0; b < 8; b++) L.data[b] = (this.busD >> b) & 1;
        const st = this.busS;
        s.MEMR = !!(st & S_MEMR); s.INP = !!(st & S_INP); s.M1 = !!(st & S_M1); s.OUT = !!(st & S_OUT);
        s.HLTA = !!(st & S_HLTA); s.STACK = !!(st & S_STACK); s.WO = !!(st & S_WO); s.INT = !!(st & S_INTA);
        for (const k in s) s[k] = s[k] ? 1 : 0;
        s.PROT = this.prot[this.busA >> 10] ? 1 : 0;
      } else {
        const N = this.accN;
        const bits = (h, nb, out, off) => {
          for (let v = 0; v < 256; v++) { const c = h[v]; if (!c) continue; for (let b = 0; b < 8; b++) if ((v >> b) & 1) out[b + off] += c; }
        };
        const tmp = new Float32Array(16);
        bits(this.hLo, 8, tmp, 0); bits(this.hHi, 8, tmp, 8);
        for (let b = 0; b < 16; b++) L.addr[b] = tmp[b] / N;
        const td = new Float32Array(8); bits(this.hD, 8, td, 0);
        for (let b = 0; b < 8; b++) L.data[b] = td[b] / N;
        const ts = new Float32Array(8); bits(this.hS, 8, ts, 0);
        s.INT = ts[0] / N; s.WO = ts[1] / N; s.STACK = ts[2] / N; s.HLTA = ts[3] / N;
        s.OUT = ts[4] / N; s.M1 = ts[5] / N; s.INP = ts[6] / N; s.MEMR = ts[7] / N;
        s.PROT = this.prot[this.busA >> 10] ? 1 : 0;
      }
      s.INTE = this.cpu.inte ? 1 : 0;
      L.stat = s;
      L.wait = this.running ? 0 : 1;
      L.hlda = 0;
      this.hHi.fill(0); this.hLo.fill(0); this.hD.fill(0); this.hS.fill(0); this.accN = 0;
      return L;
    }

    // ---------------- front panel ----------------
    showFetch() {
      this.busA = this.cpu.pc; this.busD = this.peek(this.cpu.pc);
      this.busS = this.cpu.halted ? ST.HALTACK : ST.FETCH;
      this.stepTrace = []; this.stepPos = 0;
      this.emit('panel');
    }

    powerOn() {
      if (this.power) return;
      this.power = true;
      if (this.randomRamOnPower) {
        for (let i = 0; i < 65536; i++) this.mem[i] = (Math.random() * 256) | 0;
        this.prot.fill(0);
      }
      this.configureMemory();
      this.cpu.randomize();
      this.cpu.reset();
      this.vdmDirty = true;
      for (const d of this.devices) if (d.reset) d.reset(true);
      this.running = this.runOnPower;
      this.showFetch();
      this.emit('power', true);
    }
    powerOff() {
      if (!this.power) return;
      this.power = false; this.running = false;
      this.emit('power', false);
    }

    stop() { if (!this.power) return; if (this.running) { this.running = false; this.showFetch(); this.emit('run', false); } }
    run() { if (!this.power) return; if (!this.running) { this.stepTrace = []; this.stepPos = 0; this.running = true; this.emit('run', true); } }

    singleStep() {
      if (!this.power || this.running) return;
      if (this.stepMode === 'instruction') {
        this.updateIrq();
        this.cpu.step();
        this.showFetch();
        this.emit('step');
        return;
      }
      if (this.stepPos < this.stepTrace.length / 3 - 1) this.stepPos++;
      else {
        // the displayed cycle is the pending M1 fetch: execute that instruction, keep its remaining cycles
        this.updateIrq();
        this.trace = [];
        this.cpu.step();
        const tr = this.trace; this.trace = null;
        let entries = (tr.length >= 3 && tr[2] === ST.FETCH) ? tr.slice(3) : tr;
        if (!this.cpu.halted) entries.push(this.cpu.pc, this.peek(this.cpu.pc), ST.FETCH);
        if (!entries.length) entries = [this.busA, this.busD, this.busS];
        this.stepTrace = entries; this.stepPos = 0;
      }
      const i = this.stepPos * 3;
      this.busA = this.stepTrace[i]; this.busD = this.stepTrace[i + 1]; this.busS = this.stepTrace[i + 2];
      this.emit('step');
      this.emit('panel');
    }

    examine() { if (!this.power || this.running) return; this.cpu.pc = this.switches & 0xffff; this.cpu.halted = false; this.showFetch(); }
    examineNext() { if (!this.power || this.running) return; this.cpu.pc = (this.cpu.pc + 1) & 0xffff; this.cpu.halted = false; this.showFetch(); }
    deposit() {
      if (!this.power || this.running) return;
      const a = this.cpu.pc;
      if (this.pageW[a >> 8] && !this.prot[a >> 10]) this.poke(a, this.switches & 0xff);
      this.showFetch(); this.emit('mem', a);
    }
    depositNext() { if (!this.power || this.running) return; this.cpu.pc = (this.cpu.pc + 1) & 0xffff; this.cpu.halted = false; this.deposit(); }
    resetCpu() {
      if (!this.power) return;
      this.cpu.reset();
      if (!this.running) this.showFetch(); else { this.stepTrace = []; this.stepPos = 0; }
      this.emit('reset');
    }
    clr() { if (!this.power) return; for (const d of this.devices) if (d.reset) d.reset(false); this.emit('clr'); }
    protect() { if (!this.power || this.running) return; this.prot[this.cpu.pc >> 10] = 1; this.emit('panel'); }
    unprotect() { if (!this.power || this.running) return; this.prot[this.cpu.pc >> 10] = 0; this.emit('panel'); }

    // ---------------- state ----------------
    saveState() {
      const c = this.cpu;
      return {
        mem: A8.util.b64(this.mem), prot: Array.from(this.prot),
        cpu: { a: c.a, b: c.b, c: c.c, d: c.d, e: c.e, h: c.h, l: c.l, fl: c.fl, sp: c.sp, pc: c.pc, inte: c.inte, halted: c.halted },
        power: this.power, running: this.running, switches: this.switches,
        devices: Object.fromEntries(this.devices.filter(d => d.id && d.save).map(d => [d.id, d.save()]))
      };
    }
    loadState(s) {
      this.mem.set(A8.util.unb64(s.mem));
      this.prot.set(s.prot || []);
      Object.assign(this.cpu, s.cpu);
      this.power = s.power; this.running = s.running; this.switches = s.switches || 0;
      for (const d of this.devices) if (d.id && d.load && s.devices && s.devices[d.id]) d.load(s.devices[d.id]);
      this.configureMemory();
      this.vdmDirty = true;
      if (!this.running) this.showFetch();
      this.emit('power', this.power);
    }
  }

  Altair.ST = ST;
  A8.Altair = Altair;

  // ---------------- small utilities ----------------
  A8.util = {
    b64(u8) {
      let s = ''; const CH = 0x8000;
      for (let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
      return typeof btoa !== 'undefined' ? btoa(s) : Buffer.from(s, 'binary').toString('base64');
    },
    unb64(b) {
      const s = typeof atob !== 'undefined' ? atob(b) : Buffer.from(b, 'base64').toString('binary');
      const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u;
    },
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    download(name, data, mime = 'application/octet-stream') {
      const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    },
    pickFile(accept) {
      return new Promise(res => {
        const i = document.createElement('input'); i.type = 'file'; if (accept) i.accept = accept;
        i.onchange = () => { const f = i.files[0]; if (!f) return res(null); const r = new FileReader(); r.onload = () => res({ name: f.name, data: new Uint8Array(r.result) }); r.readAsArrayBuffer(f); };
        i.click();
      });
    }
  };
})(globalThis.A8 = globalThis.A8 || {});
