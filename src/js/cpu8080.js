/*
 * Intel 8080 CPU core.
 * Every memory/IO access goes through the bus with its machine-cycle type, so the
 * Altair front panel can show real bus activity (address, data and status lines).
 *
 * Bus interface expected:
 *   fetch(a)      opcode fetch (M1)          rd(a)       memory read
 *   wr(a,v)       memory write               srd(a)      stack read
 *   swr(a,v)      stack write                inp(p)      input cycle
 *   outp(p,v)     output cycle               haltAck(a)  halt acknowledge
 *   intAck()      interrupt acknowledge -> returns the opcode placed on the bus (RST n)
 */
(function (A8) {
  'use strict';

  const SZP = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    let p = 0;
    for (let b = 0; b < 8; b++) p ^= (i >> b) & 1;
    SZP[i] = (i & 0x80) | (i === 0 ? 0x40 : 0) | (p ? 0 : 0x04);
  }

  const CYC = new Uint8Array([
    4, 10, 7, 5, 5, 5, 7, 4, 4, 10, 7, 5, 5, 5, 7, 4,
    4, 10, 7, 5, 5, 5, 7, 4, 4, 10, 7, 5, 5, 5, 7, 4,
    4, 10, 16, 5, 5, 5, 7, 4, 4, 10, 16, 5, 5, 5, 7, 4,
    4, 10, 13, 5, 10, 10, 10, 4, 4, 10, 13, 5, 5, 5, 7, 4,
    5, 5, 5, 5, 5, 5, 7, 5, 5, 5, 5, 5, 5, 5, 7, 5,
    5, 5, 5, 5, 5, 5, 7, 5, 5, 5, 5, 5, 5, 5, 7, 5,
    5, 5, 5, 5, 5, 5, 7, 5, 5, 5, 5, 5, 5, 5, 7, 5,
    7, 7, 7, 7, 7, 7, 7, 7, 5, 5, 5, 5, 5, 5, 7, 5,
    4, 4, 4, 4, 4, 4, 7, 4, 4, 4, 4, 4, 4, 4, 7, 4,
    4, 4, 4, 4, 4, 4, 7, 4, 4, 4, 4, 4, 4, 4, 7, 4,
    4, 4, 4, 4, 4, 4, 7, 4, 4, 4, 4, 4, 4, 4, 7, 4,
    4, 4, 4, 4, 4, 4, 7, 4, 4, 4, 4, 4, 4, 4, 7, 4,
    5, 10, 10, 10, 11, 11, 7, 11, 5, 10, 10, 10, 11, 17, 7, 11,
    5, 10, 10, 10, 11, 11, 7, 11, 5, 10, 10, 10, 11, 17, 7, 11,
    5, 10, 10, 18, 11, 11, 7, 11, 5, 5, 10, 4, 11, 17, 7, 11,
    5, 10, 10, 4, 11, 11, 7, 11, 5, 5, 10, 4, 11, 17, 7, 11
  ]);

  // Flag bits: S Z 0 AC 0 P 1 CY
  const FS = 0x80, FZ = 0x40, FA = 0x10, FP = 0x04, FC = 0x01;

  class CPU8080 {
    constructor(bus) {
      this.bus = bus;
      this.a = 0; this.b = 0; this.c = 0; this.d = 0; this.e = 0; this.h = 0; this.l = 0;
      this.fl = 0x02; this.sp = 0; this.pc = 0;
      this.inte = 0; this.eiPending = false; this.halted = false;
      this.intReq = false;          // interrupt line (level)
      this.cycles = 0;              // total T-states
      this.instructions = 0;
    }

    reset() { this.pc = 0; this.inte = 0; this.eiPending = false; this.halted = false; }

    randomize() {
      const r = () => (Math.random() * 256) | 0;
      this.a = r(); this.b = r(); this.c = r(); this.d = r(); this.e = r(); this.h = r(); this.l = r();
      this.fl = (r() & 0xD5) | 2; this.sp = (r() << 8) | r();
    }

    get bc() { return (this.b << 8) | this.c; }
    get de() { return (this.d << 8) | this.e; }
    get hl() { return (this.h << 8) | this.l; }
    set bc(v) { this.b = (v >> 8) & 0xff; this.c = v & 0xff; }
    set de(v) { this.d = (v >> 8) & 0xff; this.e = v & 0xff; }
    set hl(v) { this.h = (v >> 8) & 0xff; this.l = v & 0xff; }
    get psw() { return (this.a << 8) | this.fl; }

    getR(i) {
      switch (i) {
        case 0: return this.b; case 1: return this.c; case 2: return this.d; case 3: return this.e;
        case 4: return this.h; case 5: return this.l; case 6: return this.bus.rd((this.h << 8) | this.l);
        default: return this.a;
      }
    }
    setR(i, v) {
      switch (i) {
        case 0: this.b = v; break; case 1: this.c = v; break; case 2: this.d = v; break; case 3: this.e = v; break;
        case 4: this.h = v; break; case 5: this.l = v; break; case 6: this.bus.wr((this.h << 8) | this.l, v); break;
        default: this.a = v;
      }
    }

    imm8() { const v = this.bus.rd(this.pc); this.pc = (this.pc + 1) & 0xffff; return v; }
    imm16() { const lo = this.bus.rd(this.pc); const hi = this.bus.rd((this.pc + 1) & 0xffff); this.pc = (this.pc + 2) & 0xffff; return (hi << 8) | lo; }
    push(v) {
      this.sp = (this.sp - 1) & 0xffff; this.bus.swr(this.sp, (v >> 8) & 0xff);
      this.sp = (this.sp - 1) & 0xffff; this.bus.swr(this.sp, v & 0xff);
    }
    pop() {
      const lo = this.bus.srd(this.sp); this.sp = (this.sp + 1) & 0xffff;
      const hi = this.bus.srd(this.sp); this.sp = (this.sp + 1) & 0xffff;
      return (hi << 8) | lo;
    }

    add(v, cin) {
      const a = this.a, r = a + v + cin;
      this.fl = SZP[r & 0xff] | ((a ^ v ^ r) & FA) | (r >> 8) | 2;
      this.a = r & 0xff;
    }
    sub(v, bin, store) {
      const a = this.a, nv = (~v) & 0xff, r = a + nv + (bin ? 0 : 1);
      this.fl = SZP[r & 0xff] | ((a ^ nv ^ r) & FA) | ((r >> 8) ^ 1) | 2;
      if (store) this.a = r & 0xff;
    }
    alu(op, v) {
      switch (op) {
        case 0: this.add(v, 0); break;
        case 1: this.add(v, this.fl & FC); break;
        case 2: this.sub(v, 0, true); break;
        case 3: this.sub(v, this.fl & FC, true); break;
        case 4: { const r = this.a & v; this.fl = SZP[r] | (((this.a | v) & 0x08) << 1) | 2; this.a = r; break; }
        case 5: { const r = this.a ^ v; this.fl = SZP[r] | 2; this.a = r; break; }
        case 6: { const r = this.a | v; this.fl = SZP[r] | 2; this.a = r; break; }
        default: this.sub(v, 0, false);
      }
    }
    inr(v) { const r = (v + 1) & 0xff; this.fl = (this.fl & FC) | SZP[r] | ((r & 0x0f) === 0 ? FA : 0) | 2; return r; }
    dcr(v) { const r = (v - 1) & 0xff; this.fl = (this.fl & FC) | SZP[r] | ((r & 0x0f) !== 0x0f ? FA : 0) | 2; return r; }
    dad(v) { const r = this.hl + v; this.fl = (this.fl & ~FC) | (r > 0xffff ? 1 : 0); this.hl = r & 0xffff; }

    cond(n) {
      const f = this.fl;
      switch (n) {
        case 0: return !(f & FZ); case 1: return !!(f & FZ);
        case 2: return !(f & FC); case 3: return !!(f & FC);
        case 4: return !(f & FP); case 5: return !!(f & FP);
        case 6: return !(f & FS); default: return !!(f & FS);
      }
    }

    // Executes one instruction (or interrupt acknowledge). Returns T-states used.
    step() {
      if (this.intReq && this.inte) {
        if (this.eiPending) this.eiPending = false;
        else {
          this.inte = 0;
          this.halted = false;
          const op = this.bus.intAck(this.pc) & 0xff;
          const t = this.exec(op);
          this.cycles += t; this.instructions++;
          return t;
        }
      } else this.eiPending = false;
      if (this.halted) {
        this.bus.haltAck(this.pc);
        this.cycles += 4;
        return 4;
      }
      const op = this.bus.fetch(this.pc);
      this.pc = (this.pc + 1) & 0xffff;
      const t = this.exec(op);
      this.cycles += t; this.instructions++;
      return t;
    }

    exec(op) {
      let t = CYC[op];
      if (op >= 0x40 && op < 0x80) {
        if (op === 0x76) { this.halted = true; this.bus.haltAck(this.pc); }
        else this.setR((op >> 3) & 7, this.getR(op & 7));
        return t;
      }
      if (op >= 0x80 && op < 0xC0) { this.alu((op >> 3) & 7, this.getR(op & 7)); return t; }
      switch (op) {
        case 0x00: case 0x08: case 0x10: case 0x18: case 0x20: case 0x28: case 0x30: case 0x38: break;
        case 0x01: this.bc = this.imm16(); break;
        case 0x11: this.de = this.imm16(); break;
        case 0x21: this.hl = this.imm16(); break;
        case 0x31: this.sp = this.imm16(); break;
        case 0x02: this.bus.wr(this.bc, this.a); break;
        case 0x12: this.bus.wr(this.de, this.a); break;
        case 0x0A: this.a = this.bus.rd(this.bc); break;
        case 0x1A: this.a = this.bus.rd(this.de); break;
        case 0x22: { const ad = this.imm16(); this.bus.wr(ad, this.l); this.bus.wr((ad + 1) & 0xffff, this.h); break; }
        case 0x2A: { const ad = this.imm16(); this.l = this.bus.rd(ad); this.h = this.bus.rd((ad + 1) & 0xffff); break; }
        case 0x32: this.bus.wr(this.imm16(), this.a); break;
        case 0x3A: this.a = this.bus.rd(this.imm16()); break;
        case 0x03: this.bc = (this.bc + 1) & 0xffff; break;
        case 0x13: this.de = (this.de + 1) & 0xffff; break;
        case 0x23: this.hl = (this.hl + 1) & 0xffff; break;
        case 0x33: this.sp = (this.sp + 1) & 0xffff; break;
        case 0x0B: this.bc = (this.bc - 1) & 0xffff; break;
        case 0x1B: this.de = (this.de - 1) & 0xffff; break;
        case 0x2B: this.hl = (this.hl - 1) & 0xffff; break;
        case 0x3B: this.sp = (this.sp - 1) & 0xffff; break;
        case 0x09: this.dad(this.bc); break;
        case 0x19: this.dad(this.de); break;
        case 0x29: this.dad(this.hl); break;
        case 0x39: this.dad(this.sp); break;
        case 0x04: case 0x0C: case 0x14: case 0x1C: case 0x24: case 0x2C: case 0x34: case 0x3C: {
          const r = (op >> 3) & 7; this.setR(r, this.inr(this.getR(r))); break;
        }
        case 0x05: case 0x0D: case 0x15: case 0x1D: case 0x25: case 0x2D: case 0x35: case 0x3D: {
          const r = (op >> 3) & 7; this.setR(r, this.dcr(this.getR(r))); break;
        }
        case 0x06: case 0x0E: case 0x16: case 0x1E: case 0x26: case 0x2E: case 0x36: case 0x3E:
          this.setR((op >> 3) & 7, this.imm8()); break;
        case 0x07: { const cy = this.a >> 7; this.a = ((this.a << 1) | cy) & 0xff; this.fl = (this.fl & ~FC) | cy; break; }
        case 0x0F: { const cy = this.a & 1; this.a = (this.a >> 1) | (cy << 7); this.fl = (this.fl & ~FC) | cy; break; }
        case 0x17: { const cy = this.a >> 7; this.a = ((this.a << 1) | (this.fl & FC)) & 0xff; this.fl = (this.fl & ~FC) | cy; break; }
        case 0x1F: { const cy = this.a & 1; this.a = (this.a >> 1) | ((this.fl & FC) << 7); this.fl = (this.fl & ~FC) | cy; break; }
        case 0x27: {
          let cy = this.fl & FC, corr = 0;
          const lsb = this.a & 0x0f, msb = this.a >> 4;
          if ((this.fl & FA) || lsb > 9) corr += 0x06;
          if (cy || msb > 9 || (msb >= 9 && lsb > 9)) { corr += 0x60; cy = 1; }
          this.add(corr, 0); this.fl = (this.fl & ~FC) | cy; break;
        }
        case 0x2F: this.a = (~this.a) & 0xff; break;
        case 0x37: this.fl |= FC; break;
        case 0x3F: this.fl ^= FC; break;
        // ALU immediate
        case 0xC6: case 0xCE: case 0xD6: case 0xDE: case 0xE6: case 0xEE: case 0xF6: case 0xFE:
          this.alu((op >> 3) & 7, this.imm8()); break;
        // Jumps
        case 0xC3: case 0xCB: this.pc = this.imm16(); break;
        case 0xC2: case 0xCA: case 0xD2: case 0xDA: case 0xE2: case 0xEA: case 0xF2: case 0xFA: {
          const ad = this.imm16(); if (this.cond((op >> 3) & 7)) this.pc = ad; break;
        }
        // Calls
        case 0xCD: case 0xDD: case 0xED: case 0xFD: { const ad = this.imm16(); this.push(this.pc); this.pc = ad; break; }
        case 0xC4: case 0xCC: case 0xD4: case 0xDC: case 0xE4: case 0xEC: case 0xF4: case 0xFC: {
          const ad = this.imm16();
          if (this.cond((op >> 3) & 7)) { this.push(this.pc); this.pc = ad; t += 6; }
          break;
        }
        // Returns
        case 0xC9: case 0xD9: this.pc = this.pop(); break;
        case 0xC0: case 0xC8: case 0xD0: case 0xD8: case 0xE0: case 0xE8: case 0xF0: case 0xF8:
          if (this.cond((op >> 3) & 7)) { this.pc = this.pop(); t += 6; }
          break;
        // RST
        case 0xC7: case 0xCF: case 0xD7: case 0xDF: case 0xE7: case 0xEF: case 0xF7: case 0xFF:
          this.push(this.pc); this.pc = op & 0x38; break;
        // Stack
        case 0xC1: this.bc = this.pop(); break;
        case 0xD1: this.de = this.pop(); break;
        case 0xE1: this.hl = this.pop(); break;
        case 0xF1: { const v = this.pop(); this.a = v >> 8; this.fl = (v & 0xD5) | 2; break; }
        case 0xC5: this.push(this.bc); break;
        case 0xD5: this.push(this.de); break;
        case 0xE5: this.push(this.hl); break;
        case 0xF5: this.push((this.a << 8) | (this.fl & 0xD5) | 2); break;
        case 0xE3: {
          const lo = this.bus.srd(this.sp), hi = this.bus.srd((this.sp + 1) & 0xffff);
          this.bus.swr((this.sp + 1) & 0xffff, this.h); this.bus.swr(this.sp, this.l);
          this.h = hi; this.l = lo; break;
        }
        case 0xE9: this.pc = this.hl; break;
        case 0xF9: this.sp = this.hl; break;
        case 0xEB: { const t1 = this.d, t2 = this.e; this.d = this.h; this.e = this.l; this.h = t1; this.l = t2; break; }
        // I/O and control
        case 0xD3: { const p = this.imm8(); this.bus.outp(p, this.a); break; }
        case 0xDB: { const p = this.imm8(); this.a = this.bus.inp(p) & 0xff; break; }
        case 0xF3: this.inte = 0; break;
        case 0xFB: this.inte = 1; this.eiPending = true; break;
      }
      return t;
    }
  }

  CPU8080.CYC = CYC;
  CPU8080.SZP = SZP;
  A8.CPU8080 = CPU8080;
})(globalThis.A8 = globalThis.A8 || {});
