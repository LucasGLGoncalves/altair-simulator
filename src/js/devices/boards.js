/*
 * S-100 I/O boards: 88-SIO, 88-2SIO (6850 ACIA), 88-ACR, 88-LPC, 88-DCDD / 88-MDS, VDM-1.
 * A serial "endpoint" (terminal, teletype, cassette deck) implements:
 *   rxAvailable(now) -> bool      byte ready for the computer
 *   rxTake(now)      -> byte
 *   txPut(byte, now)              byte sent by the computer
 *   rxCycles(port)   -> optional cycles until next byte (default: port baud rate)
 */
(function (A8) {
  'use strict';

  class SerialPort {
    constructor(m, id, label, baud) {
      this.m = m; this.id = id; this.label = label; this.baud = baud;
      this.dev = null; this.rx = -1; this.lastRx = 0; this.rxNext = 0; this.txBusyUntil = 0;
    }
    charCycles() { return this.baud > 0 && !this.m.turbo ? Math.round(this.m.clockHz * 11 / this.baud) : 0; }
    attach(dev) {
      if (this.dev && this.dev.port === this) this.dev.port = null;
      this.dev = dev; if (dev) { if (dev.port && dev.port !== this) dev.port.dev = null; dev.port = this; }
    }
    pollRx() {
      if (this.rx < 0 && this.dev && this.m.now >= this.rxNext && this.dev.rxAvailable(this.m.now)) {
        this.rx = this.dev.rxTake(this.m.now) & 0xff;
        const c = this.dev.rxCycles ? this.dev.rxCycles(this) : this.charCycles();
        this.rxNext = this.m.now + c;
      }
      return this.rx >= 0;
    }
    readData() { this.pollRx(); if (this.rx >= 0) { this.lastRx = this.rx; this.rx = -1; } return this.lastRx; }
    txReady() { return this.m.now >= this.txBusyUntil; }
    writeData(v) { if (this.dev) this.dev.txPut(v & 0xff, this.m.now); this.txBusyUntil = this.m.now + this.charCycles(); }
    reset() { this.rx = -1; this.txBusyUntil = 0; this.rxNext = 0; }
  }

  // MITS 88-SIO (and 88-ACR, which is the same design): status bits are active LOW.
  // bit0 = 0: input data available; bit7 = 0: output device ready.
  class SIOBoard {
    constructor(m, id, base, label, baud) {
      this.m = m; this.id = id; this.base = base;
      this.port = new SerialPort(m, id, label, baud);
      this.ctrl = 0;
      m.mapIn(base, () => (this.port.pollRx() ? 0 : 0x01) | (this.port.txReady() ? 0 : 0x80));
      m.mapOut(base, (p, v) => { this.ctrl = v; });
      m.mapIn(base + 1, () => this.port.readData());
      m.mapOut(base + 1, (p, v) => this.port.writeData(v));
    }
    irq() { return ((this.ctrl & 1) && this.port.pollRx()) || ((this.ctrl & 2) && this.port.txReady()); }
    reset() { this.ctrl = 0; this.port.reset(); }
    remove() { this.m.unmap(this.base); this.m.unmap(this.base + 1); }
  }

  // MITS 88-2SIO: two Motorola 6850 ACIAs. Status: bit0 RDRF, bit1 TDRE, bit2 /DCD, bit3 /CTS, bit7 IRQ.
  class ACIA {
    constructor(m, id, base, label, baud) {
      this.m = m; this.id = id; this.base = base; this.cr = 0x15; this.configured = false;
      this.port = new SerialPort(m, id, label, baud);
      m.mapIn(base, () => this.status());
      m.mapOut(base, (p, v) => {
        if ((v & 3) === 3) { this.port.reset(); this.cr = 0x03; }
        else { this.cr = v; this.configured = true; }
      });
      m.mapIn(base + 1, () => this.port.readData());
      m.mapOut(base + 1, (p, v) => this.port.writeData(v));
    }
    status() {
      const rd = this.port.pollRx(), td = this.port.txReady();
      return (rd ? 1 : 0) | (td ? 2 : 0) | (this.irq() ? 0x80 : 0);
    }
    irq() { return ((this.cr & 0x80) && this.port.pollRx()) || (((this.cr & 0x60) === 0x20) && this.port.txReady()); }
    reset() { this.port.reset(); }
    remove() { this.m.unmap(this.base); this.m.unmap(this.base + 1); }
  }

  // 88-LPC line printer controller. Port 02h status (bit0 = 1: ready), 03h data.
  class LPC {
    constructor(m, printer) {
      this.m = m; this.id = 'lpc'; this.printer = printer; this.busyUntil = 0;
      m.mapIn(0x02, () => (this.m.now >= this.busyUntil && printer.online ? 0x01 : 0x00));
      m.mapOut(0x02, () => {});
      m.mapIn(0x03, () => 0x00);
      m.mapOut(0x03, (p, v) => {
        printer.put(v & 0x7f);
        this.busyUntil = this.m.turbo ? 0 : this.m.now + Math.round(this.m.clockHz / printer.cps);
      });
    }
    reset() { this.busyUntil = 0; }
    remove() { this.m.unmap(2); this.m.unmap(3); }
  }

  // Processor Technology VDM-1: 1 KB display memory (default CC00h), control port C8h.
  class VDM1 {
    constructor(m, base = 0xCC00, port = 0xC8) {
      this.m = m; this.id = 'vdm1'; this.base = base; this.port = port; this.ctrl = 0;
      m.setVdm(base);
      m.mapOut(port, (p, v) => { this.ctrl = v; m.vdmDirty = true; });
      m.mapIn(port, () => 0xFF);
    }
    get startRow() { return this.ctrl & 0x0F; }      // memory row shown at top (scroll)
    get blankRows() { return (this.ctrl >> 4) & 0x0F; } // rows blanked from the top of the screen
    reset(cold) { if (cold) this.ctrl = 0; this.m.vdmDirty = true; }
    save() { return { ctrl: this.ctrl }; }
    load(s) { this.ctrl = s.ctrl || 0; }
    remove() { this.m.setVdm(-1); this.m.unmap(this.port); }
  }

  // MITS 88-DCDD (8" floppy, 77 tracks x 32 sectors x 137 bytes) and 88-MDS (5.25", 35 x 16 x 137).
  // Ports: 08h select/status, 09h control/sector position, 0Ah data.
  class DiskController {
    constructor(m, kind = 'DCDD') {
      this.m = m; this.id = 'dcdd'; this.kind = kind;
      this.setKind(kind);
      this.drives = [0, 1, 2, 3].map(n => ({ n, image: null, name: '', track: 0, sector: 0, byte: 0xff, flags: 0, buf: new Uint8Array(137), dirty: false, writeProtect: false, activity: 0, headLoaded: false }));
      this.cur = -1;
      m.mapIn(0x08, () => this.status());
      m.mapOut(0x08, (p, v) => this.select(v));
      m.mapIn(0x09, () => this.sectorPos());
      m.mapOut(0x09, (p, v) => this.control(v));
      m.mapIn(0x0A, () => this.readByte());
      m.mapOut(0x0A, (p, v) => this.writeByte(v));
    }
    setKind(kind) {
      this.kind = kind;
      if (kind === 'MDS') { this.tracks = 35; this.sectors = 16; } else { this.tracks = 77; this.sectors = 32; }
      this.secLen = 137;
      this.imageSize = this.tracks * this.sectors * this.secLen;
    }
    get drive() { return this.cur >= 0 ? this.drives[this.cur] : null; }
    mount(n, data, name) {
      const d = this.drives[n];
      const img = new Uint8Array(this.imageSize);
      if (data) img.set(data.subarray(0, this.imageSize)); else img.fill(0xE5);
      d.image = img; d.name = name || 'DISK'; d.track = 0; d.byte = 0xff; d.dirty = false;
      this.m.emit('disk', n);
    }
    eject(n) { this.flush(this.drives[n]); this.drives[n].image = null; this.drives[n].name = ''; if (this.cur === n) this.cur = -1; this.m.emit('disk', n); }
    select(v) {
      if (this.drive) this.flush(this.drive);
      if (v & 0x80) { this.cur = -1; return; }
      const n = v & 0x0f;
      if (n > 3 || !this.drives[n].image) { this.cur = -1; return; }
      this.cur = n;
      const d = this.drive;
      d.flags = 0x1A | (d.track === 0 ? 0x40 : 0) | (d.headLoaded ? 0x84 : 0);
      if (this.kind === 'MDS') { d.headLoaded = true; d.flags |= 0x84; }
    }
    status() { const d = this.drive; if (!d) return 0xFF; return (~d.flags) & 0xFF; }
    control(v) {
      const d = this.drive; if (!d) return;
      if (v & 0x01) { if (d.track < this.tracks - 1) d.track++; d.flags &= ~0x40; this.flush(d); d.byte = 0xff; }
      if (v & 0x02) { if (d.track > 0) d.track--; if (d.track === 0) d.flags |= 0x40; this.flush(d); d.byte = 0xff; }
      if (v & 0x04) { d.headLoaded = true; d.flags |= 0x84; }
      if (v & 0x08) { if (this.kind !== 'MDS') { d.headLoaded = false; d.flags &= ~0x84; d.byte = 0xff; } }
      if (v & 0x80) { d.byte = 0; d.writing = true; d.flags |= 0x01; }
      d.activity = performance.now ? performance.now() : 0;
    }
    sectorPos() {
      const d = this.drive; if (!d || !d.headLoaded) return 0xFF;
      this.flush(d);
      d.sector = (d.sector + 1) % this.sectors;
      d.byte = 0xff; d.writing = false; d.flags &= ~0x01;
      return ((d.sector << 1) & 0x3E) | 0xC0;
    }
    offset(d) { return (d.track * this.sectors + d.sector) * this.secLen; }
    readByte() {
      const d = this.drive; if (!d) return 0xFF;
      if (d.byte >= this.secLen) { d.buf.set(d.image.subarray(this.offset(d), this.offset(d) + this.secLen)); d.byte = 0; }
      d.activity = performance.now ? performance.now() : 0;
      return d.buf[d.byte++];
    }
    writeByte(v) {
      const d = this.drive; if (!d || !d.writing) return;
      if (d.byte < this.secLen) { d.buf[d.byte++] = v; d.dirty = true; }
      if (d.byte >= this.secLen) { this.flush(d); d.flags &= ~0x01; d.writing = false; }
      d.activity = performance.now ? performance.now() : 0;
    }
    flush(d) {
      if (d && d.dirty && d.image && !d.writeProtect) {
        if (d.byte > 0) d.image.set(d.buf.subarray(0, this.secLen), this.offset(d));
        d.dirty = false; this.m.emit('diskwrite', d.n);
      }
      if (d) d.dirty = false;
    }
    reset() { this.cur = -1; for (const d of this.drives) { d.byte = 0xff; d.writing = false; } }
    save() { return { kind: this.kind, drives: this.drives.map(d => d.image ? { name: d.name, image: A8.util.b64(d.image), track: d.track } : null) }; }
    load(s) {
      this.setKind(s.kind || 'DCDD');
      (s.drives || []).forEach((x, i) => { if (x) { this.drives[i].image = A8.util.unb64(x.image); this.drives[i].name = x.name; this.drives[i].track = x.track || 0; } else this.drives[i].image = null; });
    }
    remove() { for (const p of [8, 9, 10]) this.m.unmap(p); }
  }

  A8.SerialPort = SerialPort;
  A8.SIOBoard = SIOBoard;
  A8.ACIA = ACIA;
  A8.LPC = LPC;
  A8.VDM1 = VDM1;
  A8.DiskController = DiskController;
})(globalThis.A8 = globalThis.A8 || {});
