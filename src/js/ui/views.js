/* Device views (pixel art canvases) for the peripherals, plus debugger and assembler tools. */
(function (A8) {
  'use strict';
  const { Px } = A8; const P = Px.PAL;

  // ------------------------------------------------------------ helpers
  function keyToAscii(e, o = {}) {
    if (e.metaKey) return -1;
    if (e.ctrlKey && !e.altKey && e.key && e.key.length === 1) {
      const c = e.key.toUpperCase().charCodeAt(0);
      if (c >= 64 && c <= 95) return c - 64;
      if (e.key === ' ') return 0;
      return -1;
    }
    switch (e.key) {
      case 'Enter': return 13; case 'Backspace': return o.rubout ? 127 : 8; case 'Delete': return 127;
      case 'Escape': return 27; case 'Tab': return 9;
      case 'ArrowLeft': return o.arrows ? 8 : -1; case 'ArrowRight': return o.arrows ? 12 : -1;
      case 'ArrowUp': return o.arrows ? 11 : -1; case 'ArrowDown': return o.arrows ? 10 : -1;
      case 'Home': return o.arrows ? 30 : -1;
    }
    if (e.key && e.key.length === 1) {
      let c = e.key.charCodeAt(0);
      if (c < 128) { if (o.upper && c >= 97 && c <= 122) c -= 32; return c; }
      // accented letters -> plain ASCII
      const plain = e.key.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (plain.length === 1 && plain.charCodeAt(0) < 128) { c = plain.charCodeAt(0); if (o.upper && c >= 97 && c <= 122) c -= 32; return c; }
    }
    return -1;
  }

  class CanvasView {
    constructor(app, id, W, H) {
      this.app = app; this.m = app.m; this.id = id; this.W = W; this.H = H; this.regions = []; this.dirty = true;
    }
    mount(body) {
      this.body = body;
      const wrap = document.createElement('div'); wrap.className = 'view-wrap'; wrap.tabIndex = 0;
      const cv = document.createElement('canvas'); cv.width = this.W; cv.height = this.H; cv.className = 'px';
      this.ctx = cv.getContext('2d'); this.ctx.imageSmoothingEnabled = false;
      wrap.append(cv); body.append(wrap);
      this.cv = cv; this.wrap = wrap;
      cv.addEventListener('pointerdown', e => { const p = this.toBase(e); const r = this.regionAt(p); if (r) { e.preventDefault(); r.fn(p, e); this.dirty = true; } this.wrap.focus({ preventScroll: true }); });
      cv.addEventListener('mousemove', e => { const r = this.regionAt(this.toBase(e)); cv.style.cursor = r ? 'pointer' : ''; cv.title = r && r.tip ? r.tip : ''; });
      wrap.addEventListener('keydown', e => this.onKey && this.onKey(e));
      wrap.addEventListener('paste', e => { if (this.onPaste) { e.preventDefault(); this.onPaste(e.clipboardData.getData('text')); } });
      wrap.addEventListener('focus', () => { this.focused = true; this.dirty = true; });
      wrap.addEventListener('blur', () => { this.focused = false; this.dirty = true; });
      this.resize();
    }
    unmount() { this.wrap && this.wrap.remove(); }
    resize() { if (!this.body) return; this.scale = Px.fit(this.cv, this.W, this.H, this.body.clientWidth - 8, this.body.clientHeight - 8); this.dirty = true; }
    toBase(e) { const r = this.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * this.W / r.width, y: (e.clientY - r.top) * this.H / r.height }; }
    region(x, y, w, h, fn, tip) { this.regions.push({ x, y, w, h, fn, tip }); }
    regionAt(p) { for (let i = this.regions.length - 1; i >= 0; i--) { const r = this.regions[i]; if (p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h) return r; } return null; }
    focus() { this.wrap && this.wrap.focus({ preventScroll: true }); }
    btn(c, x, y, w, h, label, on, color) {
      Px.rect(c, x, y, w, h, P.chrome4); Px.rect(c, x + 1, y + 1, w - 2, h - 2, on ? (color || P.yellow) : '#55535a');
      Px.hline(c, x + 1, x + w - 2, y + 1, on ? '#f0e0a0' : '#77757c');
      Px.text3c(c, label, x + w / 2, y + Math.floor((h - 5) / 2), on ? '#201d18' : P.label);
    }
  }

  // shared phosphor text renderer
  function phosphorColor(name) { return { white: '#e8f0ff', green: '#5dff7a', amber: '#ffb534' }[name] || '#e8f0ff'; }

  // ============================================================ ADM-3A
  class ADM3AView extends CanvasView {
    constructor(app) {
      super(app, 'adm3a', 600, 392); this.term = app.dev.adm3a;
      const [tc, tx] = Px.canvas(480, 240); this.tc = tc; this.tx = tx;
      this.blink = 0;
    }
    title() { return 'LEAR SIEGLER ADM-3A'; }
    tools() {
      const t = this.app.t;
      return [
        { label: t('v.clear'), fn: () => { this.term.clear(); } },
        { label: t('v.paste'), fn: async () => { try { const s = await navigator.clipboard.readText(); this.onPaste(s); } catch (e) { this.app.toast(t('v.pasteHint')); } } },
        { label: t('v.typeFile'), fn: async () => { const f = await A8.util.pickFile('.bas,.txt,.asm'); if (f) this.onPaste(new TextDecoder().decode(f.data)); } }
      ];
    }
    onKey(e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'v' || e.key === 'V')) return;
      const c = keyToAscii(e, { arrows: true, upper: this.app.settings.capsLock });
      if (c >= 0) { e.preventDefault(); this.term.type([c]); A8.Sound.play('key'); }
    }
    onPaste(s) { this.app.typeInto(this.term, s); }
    draw(now) {
      const t = this.term;
      const blinkOn = Math.floor(now / 530) % 2 === 0;
      if (!t.dirty && !this.dirty && blinkOn === this._bl) return;
      this._bl = blinkOn; t.dirty = false; this.dirty = false;
      const c = this.ctx, W = this.W, H = this.H;
      // housing
      Px.rect(c, 0, 0, W, H, P.desk1);
      Px.rect(c, 12, 6, W - 24, H - 12, '#cfc8b0');
      Px.bevel(c, 12, 6, W - 24, H - 12, '#e8e2cc', '#8f8872');
      Px.dither(c, 14, 8, W - 28, H - 16, '#c3bca3', 4);
      // screen bezel
      Px.rect(c, 40, 24, 520, 300, '#3a3733'); Px.bevel(c, 40, 24, 520, 300, '#24221f', '#77716a');
      Px.rect(c, 50, 34, 500, 280, '#0a0c0b');
      Px.rect(c, 50, 34, 500, 1, '#1a1d1b');
      const on = this.m && this.app.devicePowered('adm3a');
      const col = phosphorColor(this.app.settings.phosphor);
      const tx = this.tx;
      tx.clearRect(0, 0, 480, 240);
      if (on) {
        for (let r = 0; r < 24; r++) for (let k = 0; k < 80; k++) {
          const ch = t.buf[r * 80 + k];
          if (ch !== 32) Px.glyph(tx, ch, k * 6, r * 10 + 1, col);
        }
        if (blinkOn || !this.focused) { tx.fillStyle = col; tx.globalAlpha = this.focused ? 0.9 : 0.5; tx.fillRect(t.cx * 6, t.cy * 10, 6, 10); tx.globalAlpha = 1; if (t.cx < 80) { const ch = t.buf[t.cy * 80 + t.cx]; if (ch !== 32) Px.glyph(tx, ch, t.cx * 6, t.cy * 10 + 1, '#0a0c0b'); } }
        c.save(); c.globalAlpha = 0.35; c.filter = 'blur(2px)'; c.drawImage(this.tc, 60, 54); c.restore();
        c.drawImage(this.tc, 60, 54);
      }
      // glass highlight
      c.fillStyle = 'rgba(255,255,255,0.035)'; c.fillRect(54, 38, 200, 6);
      // badge + lamps
      Px.text(c, 'ADM-3A', 52, 338, '#5d574a');
      Px.disc(c, 530, 342, 3, on ? '#ff5038' : '#5a2a22');
      Px.text3(c, 'ON', 522, 350, '#5d574a');
      Px.disc(c, 500, 342, 3, this.focused ? P.green2 : '#3d4a33');
      Px.text3(c, 'KBD', 490, 350, '#5d574a');
      if (!on) Px.text(c, this.app.t('v.offline'), 250, 170, '#4a4a48');
      if (!this.focused && on) Px.text(c, this.app.t('v.clickToType'), 200, 366, '#6d6656');
    }
  }

  // ============================================================ Teletype ASR-33 / KSR-33
  const TTY_ROWS = [
    '1234567890:-', 'QWERTYUIOP', 'ASDFGHJKL;', 'ZXCVBNM,./'
  ];
  class TeletypeView extends CanvasView {
    constructor(app, model) {
      super(app, model === 'ASR33' ? 'asr33' : 'ksr33', 600, 460);
      this.tty = model === 'ASR33' ? app.dev.asr33 : app.dev.ksr33;
      this.scrollY = 0; this.headX = 0;
    }
    title() { return this.tty.model === 'ASR33' ? 'TELETYPE ASR-33' : 'TELETYPE KSR-33'; }
    tools() {
      const t = this.app.t, list = [
        { label: t('v.tearPaper'), fn: () => this.app.showTeletypePaper(this.tty) },
        { label: t('v.paste'), fn: async () => { try { this.onPaste(await navigator.clipboard.readText()); } catch (e) { this.app.toast(t('v.pasteHint')); } } }
      ];
      if (this.tty.hasTape) list.push({ label: t('v.tapeUnit'), fn: () => this.app.openTapeMenu(this.tty) });
      return list;
    }
    onKey(e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'v' || e.key === 'V')) return;
      const c = keyToAscii(e, { upper: true, rubout: true });
      if (c >= 0) { e.preventDefault(); this.tty.type([c]); A8.Sound.play('key'); }
    }
    onPaste(s) { this.app.typeInto(this.tty, s.toUpperCase()); }
    draw(now) {
      const t = this.tty;
      if (t.events.length) {
        for (const ev of t.events) {
          if (ev.t === 'ch' || ev.t === 'cr' || ev.t === 'lf') A8.Sound.play('tty');
          if (ev.t === 'punch') A8.Sound.play('punch');
        }
        t.events.length = 0; this.dirty = true;
      }
      this.headX += ((t.col * 6) - this.headX) * 0.5;
      if (!this.dirty && Math.abs(t.col * 6 - this.headX) < 0.5 && !t.dirty) return;
      t.dirty = false; this.dirty = false;
      const c = this.ctx, W = this.W, H = this.H;
      this.regions = [];
      Px.rect(c, 0, 0, W, H, P.desk1);
      const asr = t.hasTape;
      const px = asr ? 130 : 84, pw = 456;
      // paper
      Px.rect(c, px - 6, 0, pw + 12, 250, '#d7d0b4');
      Px.rect(c, px, 0, pw, 252, '#ece6cf');
      Px.dither(c, px, 0, pw, 252, '#e6dfc5', 6);
      const lines = t.lines, visible = 23;
      const start = Math.max(0, lines.length - visible);
      for (let i = start; i < lines.length; i++) {
        const y = 236 - (lines.length - 1 - i) * 10;
        Px.text(c, lines[i].slice(0, 72), px + 12, y - 8, '#2c2a38');
      }
      // platen and typing unit
      Px.rect(c, px - 14, 236, pw + 28, 16, '#2a2829'); Px.hline(c, px - 14, px + pw + 13, 237, '#4a4749');
      Px.rect(c, px - 22, 238, 10, 12, '#5a5755'); Px.rect(c, px + pw + 12, 238, 10, 12, '#5a5755');
      const hx = Math.round(px + 12 + this.headX);
      Px.rect(c, hx - 3, 224, 11, 12, '#3b3a3d'); Px.rect(c, hx - 2, 225, 9, 3, '#77757a'); Px.rect(c, hx, 234, 5, 2, '#c33');
      // body
      Px.rect(c, 20, 250, W - 40, H - 260, '#bfb9a2'); Px.bevel(c, 20, 250, W - 40, H - 260, '#dcd6bf', '#7f7a66');
      Px.dither(c, 22, 252, W - 44, H - 264, '#b4ae96', 4);
      // keyboard
      const kx0 = asr ? 150 : 110;
      let ky = 290;
      TTY_ROWS.forEach((row, ri) => {
        for (let i = 0; i < row.length; i++) {
          const x = kx0 + ri * 10 + i * 28;
          Px.disc(c, x, ky, 10, '#1f1e22'); Px.disc(c, x, ky - 1, 9, '#3a393e'); Px.disc(c, x - 1, ky - 3, 5, '#4b4a50');
          Px.glyph(c, row.charCodeAt(i), x - 2, ky - 5, '#eae6da');
          const ch = row[i];
          this.region(x - 10, ky - 10, 20, 20, () => { this.tty.type(ch); A8.Sound.play('key'); }, ch);
        }
        ky += 30;
      });
      // special keys
      const sp = (x, y, w, label, code) => {
        Px.rect(c, x, y, w, 18, '#1f1e22'); Px.rect(c, x + 1, y + 1, w - 2, 15, '#3a393e');
        Px.text3c(c, label, x + w / 2, y + 6, '#eae6da');
        this.region(x, y, w, 18, () => { this.tty.type([code]); A8.Sound.play('key'); }, label);
      };
      sp(kx0 + 290, 280, 38, 'RET', 13); sp(kx0 + 290, 304, 38, 'LF', 10); sp(kx0 + 300, 334, 38, 'RUB', 127);
      sp(kx0 - 40, 340, 36, 'ESC', 27); sp(kx0 + 60, 405, 190, ' ', 32);
      // LINE / OFF / LOCAL knob
      const kx = W - 70, kyy = 300;
      Px.disc(c, kx, kyy, 14, '#2a292d'); Px.disc(c, kx, kyy, 11, '#55535a');
      const ang = t.mode === 'LINE' ? -2.2 : -0.9;
      for (let r = 0; r < 10; r++) Px.rect(c, Math.round(kx + Math.cos(ang) * r), Math.round(kyy + Math.sin(ang) * r), 2, 2, '#e9e4d4');
      Px.text3(c, 'LINE', kx - 30, kyy - 22, t.mode === 'LINE' ? P.yellow : '#3d3a30');
      Px.text3(c, 'LOCAL', kx + 2, kyy - 22, t.mode === 'LOCAL' ? P.yellow : '#3d3a30');
      this.region(kx - 16, kyy - 26, 34, 44, () => { t.mode = t.mode === 'LINE' ? 'LOCAL' : 'LINE'; A8.Sound.play('click'); t.dirty = true; }, 'LINE / LOCAL');
      // tape unit (ASR-33)
      if (asr) this.drawTapeUnit(c, now);
      if (!this.app.devicePowered(this.id)) Px.text(c, this.app.t('v.offline'), 260, 120, '#8a8270');
      if (!this.focused) Px.text(c, this.app.t('v.clickToType'), 200, 440, '#6f695a');
    }
    drawTapeUnit(c) {
      const t = this.tty;
      Px.rect(c, 6, 120, 112, 330, '#b2ac94'); Px.bevel(c, 6, 120, 112, 330, '#d4ceb6', '#7a7461');
      // punch
      Px.text3(c, 'PUNCH', 14, 128, '#3d3a30');
      const pb = [['ON', () => { t.punch.on = true; }, t.punch.on], ['OFF', () => { t.punch.on = false; }, !t.punch.on], ['REL.', () => this.app.openTapeMenu(t, 'punch'), false], ['B.SP.', () => t.punchBackspace(), false]];
      pb.forEach(([lab, fn, on], i) => { const x = 12 + i * 25, y = 138; this.btn(c, x, y, 23, 12, lab, on, P.red2); this.region(x, y, 23, 12, () => { fn(); A8.Sound.play('click'); t.dirty = true; }, 'PUNCH ' + lab); });
      // punched tape strip coming out (vertical)
      const pd = t.punch.tape.data;
      for (let i = 0; i < 18; i++) {
        const v = pd[pd.length - 1 - i];
        const y = 158 + i * 6;
        Px.rect(c, 40, y, 44, 6, v === undefined ? '#cfc8a8' : '#ecd88a');
        if (v !== undefined) for (let b = 0; b < 8; b++) if ((v >> b) & 1) Px.rect(c, 43 + (b < 3 ? b : b + 1) * 4 + 1, y + 2, 2, 2, '#2b2a2d');
        Px.rect(c, 43 + 3 * 4 + 1, y + 2, 1, 1, '#2b2a2d');
      }
      // reader
      Px.text3(c, 'READER', 14, 280, '#3d3a30');
      const states = ['START', 'STOP', 'FREE'];
      states.forEach((s, i) => {
        const x = 12 + i * 34, y = 290;
        this.btn(c, x, y, 32, 12, s, t.reader.state === s, s === 'START' ? P.green2 : P.yellow);
        this.region(x, y, 32, 12, () => { t.reader.state = s; A8.Sound.play('click'); t.dirty = true; }, 'READER ' + s);
      });
      const rd = t.reader.tape ? t.reader.tape.data : null;
      for (let i = -6; i < 12; i++) {
        const idx = t.reader.pos + i;
        const y = 330 + i * 6;
        if (y < 306) continue;
        const v = rd ? rd[idx] : undefined;
        Px.rect(c, 40, y, 44, 6, v === undefined ? (rd && idx < 0 ? '#ecd88a' : '#3a3833') : '#ecd88a');
        if (v !== undefined) { for (let b = 0; b < 8; b++) if ((v >> b) & 1) Px.rect(c, 43 + (b < 3 ? b : b + 1) * 4 + 1, y + 2, 2, 2, '#2b2a2d'); Px.rect(c, 43 + 3 * 4 + 1, y + 2, 1, 1, '#2b2a2d'); }
      }
      Px.rect(c, 34, 328, 56, 9, 'rgba(40,40,40,0.35)'); Px.frame(c, 34, 328, 56, 9, '#3a3833');
      const name = t.reader.tape ? t.reader.tape.name.slice(0, 16) : '—';
      Px.text3(c, name.toUpperCase().replace(/[^A-Z0-9 .\-/]/g, ''), 12, 426, '#3d3a30');
      if (t.reader.tape) Px.text3(c, t.reader.pos + '/' + t.reader.tape.data.length, 12, 434, '#5b5546');
    }
  }

  // ============================================================ Paper tape reader / punch (close-up)
  function drawTapeStrip(c, x0, y0, w, data, offset, frameW, opts = {}) {
    // offset: fractional frame index at x0 (left edge)
    const th = 48;
    const first = Math.floor(offset), frac = offset - first;
    const n = Math.ceil(w / frameW) + 2;
    for (let i = -1; i < n; i++) {
      const idx = first + i;
      const x = Math.round(x0 + (i - frac) * frameW);
      if (x + frameW < x0 || x > x0 + w) continue;
      const v = data ? data[idx] : undefined;
      if (v === undefined && !(opts.blank && idx >= 0)) continue;
      Px.rect(c, x, y0, frameW, th, opts.color || '#ecd88a');
      Px.hline(c, x, x + frameW - 1, y0, '#cdb86a'); Px.hline(c, x, x + frameW - 1, y0 + th - 1, '#b9a45a');
      if (v === undefined) continue;
      const tracks = [0, 1, 2, -1, 3, 4, 5, 6, 7];
      tracks.forEach((b, ti) => {
        const yy = y0 + 4 + ti * 5;
        if (b < 0) { Px.rect(c, x + Math.floor(frameW / 2) - 1, yy + 1, 2, 2, '#16151a'); return; }
        if ((v >> b) & 1) Px.disc(c, x + Math.floor(frameW / 2), yy + 2, 2, '#16151a');
      });
      if (opts.marks && opts.marks[idx]) Px.rect(c, x + 1, y0 + th + 2, frameW - 2, 2, opts.marks[idx]);
    }
  }

  class TapeView extends CanvasView {
    constructor(app) { super(app, 'tape', 640, 330); this.tty = app.dev.asr33; this.rOff = 0; this.pOff = 0; this.chad = []; }
    title() { return 'PAPER TAPE READER / PUNCH'; }
    tools() {
      const t = this.app.t, tty = this.tty;
      return [
        { label: t('v.loadTape'), fn: () => this.app.openTapeMenu(tty, 'reader') },
        { label: t('v.viewRead'), fn: () => tty.reader.tape ? this.app.showTape(tty.reader.tape, tty.reader.pos) : this.app.toast(t('v.noTape')) },
        { label: t('v.viewPunched'), fn: () => this.app.showTape(tty.punch.tape, tty.punch.tape.data.length) },
        { label: t('v.punchToReader'), fn: () => { const tp = tty.tearPunch(); tp.name = tp.name === 'PUNCH' ? t('v.punchedTape') : tp.name; tty.loadReader(tp); this.app.toast(t('v.moved')); } },
        { label: t('v.savePunched'), fn: () => this.app.downloadTape(tty.punch.tape) }
      ];
    }
    draw(now) {
      const tty = this.tty, c = this.ctx, W = this.W;
      for (const ev of tty.events) if (ev.t === 'punch') this.chad.push({ x: 330 + Math.random() * 10, y: 268, vy: 0.5, n: (ev.v & 0xff).toString(2).split('1').length - 1 });
      const rTarget = tty.reader.pos, pTarget = tty.punch.tape.data.length;
      this.rOff += (rTarget - this.rOff) * 0.35; if (Math.abs(rTarget - this.rOff) < 0.01) this.rOff = rTarget;
      this.pOff += (pTarget - this.pOff) * 0.35; if (Math.abs(pTarget - this.pOff) < 0.01) this.pOff = pTarget;
      this.regions = [];
      Px.rect(c, 0, 0, W, this.H, P.desk2);
      Px.dither(c, 0, 0, W, this.H, P.desk1, 3);
      const fw = 8;
      // ---- reader
      Px.text(c, this.app.t('v.reader'), 16, 10, P.text);
      Px.rect(c, 0, 34, W, 64, '#2c2a30');
      const rd = tty.reader.tape ? tty.reader.tape.data : null;
      // head at x=320: frame being read (pos-1) sits under the head
      drawTapeStrip(c, 0, 40, W, rd, this.rOff - 320 / fw, fw, {});
      Px.rect(c, 312, 30, 24, 72, 'rgba(25,24,28,0.55)'); Px.frame(c, 312, 30, 24, 72, '#8a8678');
      Px.rect(c, 316, 26, 16, 6, '#77746c'); Px.rect(c, 316, 98, 16, 6, '#77746c');
      const cur = rd && tty.reader.pos > 0 ? rd[tty.reader.pos - 1] : null;
      if (cur !== null && cur !== undefined) {
        const A = A8.Asm;
        Px.text(c, `${A.hex2(cur)}h  ${A.oct3(cur)}  ${cur.toString(2).padStart(8, '0')}  ${cur >= 32 && cur < 127 ? "'" + String.fromCharCode(cur) + "'" : ''}`, 360, 110, P.yellow);
      }
      Px.text(c, (tty.reader.tape ? tty.reader.tape.name : this.app.t('v.noTape')).slice(0, 28), 16, 110, P.dim);
      if (rd) Px.text(c, `${tty.reader.pos}/${rd.length}`, 220, 110, P.dim);
      ['START', 'STOP', 'FREE'].forEach((s, i) => {
        const x = 16 + i * 44, y = 124;
        this.btn(c, x, y, 40, 14, s, tty.reader.state === s, s === 'START' ? P.green2 : P.yellow);
        this.region(x, y, 40, 14, () => { tty.reader.state = s; tty.dirty = true; A8.Sound.play('click'); }, 'READER ' + s);
      });
      // ---- punch
      const py = 176;
      Px.text(c, this.app.t('v.punch'), 16, py - 22, P.text);
      Px.rect(c, 0, py - 6, W, 64, '#2c2a30');
      const pd = tty.punch.tape.data;
      drawTapeStrip(c, 0, py, W, pd, this.pOff - 320 / fw, fw, { blank: true, color: '#ecd88a' });
      // blank tape to the right of the punch
      for (let x = 336; x < W; x += fw) { Px.rect(c, x, py, fw, 48, '#efe6b8'); Px.hline(c, x, x + fw - 1, py, '#d9cc8f'); Px.rect(c, x + 3, py + 4 + 3 * 5 + 1, 2, 2, '#16151a'); }
      Px.rect(c, 312, py - 10, 24, 68, '#4b4950'); Px.frame(c, 312, py - 10, 24, 68, '#8a8678');
      for (let b = 0; b < 9; b++) Px.rect(c, 318, py - 2 + b * 5 + 3, 12, 2, '#2a292e');
      // chad box
      Px.rect(c, 300, 262, 48, 40, '#3a3842'); Px.frame(c, 300, 262, 48, 40, '#6d6a74');
      this.chad = this.chad.filter(ch => { ch.y += ch.vy; ch.vy += 0.4; if (ch.y < 298) { Px.rect(c, Math.round(ch.x), Math.round(ch.y), 2, 2, '#ecd88a'); return true; } return false; });
      Px.text3(c, 'CHAD', 314, 292, '#8a8678');
      const pb = [['ON', () => { tty.punch.on = true; }, tty.punch.on], ['OFF', () => { tty.punch.on = false; }, !tty.punch.on], ['REL.', () => this.app.openTapeMenu(tty, 'punch'), false], ['B.SP.', () => tty.punchBackspace(), false], ['FEED', () => tty.punchFeed(10), false]];
      pb.forEach(([lab, fn, on], i) => { const x = 16 + i * 44, y = py + 66; this.btn(c, x, y, 40, 14, lab, on, P.red2); this.region(x, y, 40, 14, () => { fn(); tty.dirty = true; A8.Sound.play('click'); }, 'PUNCH ' + lab); });
      Px.text(c, `${pd.length} ${this.app.t('v.frames')}`, 400, py + 70, P.dim);
      if (tty.port === null) Px.text(c, this.app.t('v.ttyNotConnected'), 360, 300, P.red2);
      tty.events.length && (tty.dirty = true);
    }
  }

  // ============================================================ Line printer (Altair 110 / 88-LP)
  class PrinterView extends CanvasView {
    constructor(app) { super(app, 'printer', 600, 470); this.pr = app.dev.printer; this.headX = 0; this.scroll = 0; }
    title() { return 'MITS ALTAIR 110 / 88-LP'; }
    tools() {
      const t = this.app.t;
      return [
        { label: t('v.tearOff'), fn: () => { const p = this.pr.tearOff(); if (p) this.app.showPrintout(p); else this.app.toast(t('v.nothingPrinted')); } },
        { label: t('v.viewPrint'), fn: () => this.app.showPrintout({ lines: this.pr.lines.slice(), time: new Date(), live: true }) },
        { label: t('v.printouts'), fn: () => this.app.showPrintoutList() },
        { label: 'FF', fn: () => this.pr.formFeed() }
      ];
    }
    draw() {
      const pr = this.pr;
      if (pr.events.length) { for (const e of pr.events) if (e.t === 'ch') A8.Sound.play('prn'); pr.events.length = 0; this.dirty = true; }
      this.headX += (pr.col * 6 - this.headX) * 0.4;
      const target = pr.lines.length;
      this.scroll += (target - this.scroll) * 0.3; if (Math.abs(target - this.scroll) < 0.02) this.scroll = target;
      if (!this.dirty && !pr.dirty && Math.abs(pr.col * 6 - this.headX) < 0.3 && this.scroll === target) return;
      pr.dirty = false; this.dirty = false; this.regions = [];
      const c = this.ctx, W = this.W, H = this.H;
      Px.rect(c, 0, 0, W, H, P.desk1);
      const px = 36, pw = 528, top = 0, baseY = 318;
      // paper with tractor holes, green bars, perforations
      Px.rect(c, px, top, pw, baseY - top, '#eef0e4');
      const off = this.scroll - Math.floor(this.scroll);
      const nVis = 33;
      const lastIdx = Math.floor(this.scroll) - 1;
      for (let k = -1; k < nVis; k++) {
        const li = lastIdx - k; if (li < 0) continue;
        const y = Math.round(baseY - 14 - k * 10 + off * 10);
        if (y < -10) continue;
        if (Math.floor(li / 3) % 2 === 0) Px.rect(c, px + 24, y - 1, pw - 48, 10, '#d7e6cc');
        if (li % 66 === 0) for (let x = px; x < px + pw; x += 4) Px.rect(c, x, y - 2, 2, 1, '#b9b8a8');
        const s = pr.lines[li] || '';
        if (s) Px.text(c, s.slice(0, 80), px + 24, y, '#26252f');
      }
      for (let y = (Math.round(off * 10) % 10) - 10; y < baseY; y += 10) { Px.disc(c, px + 10, y + 5, 2, P.desk1); Px.disc(c, px + pw - 11, y + 5, 2, P.desk1); }
      Px.vline(c, px + 20, 0, baseY, '#d5d6c8'); Px.vline(c, px + pw - 21, 0, baseY, '#d5d6c8');
      // printer body
      Px.rect(c, 10, baseY, W - 20, H - baseY - 6, '#c9c3ad'); Px.bevel(c, 10, baseY, W - 20, H - baseY - 6, '#e4dfcb', '#837d69');
      Px.dither(c, 12, baseY + 2, W - 24, H - baseY - 10, '#bdb7a0', 4);
      Px.rect(c, 26, baseY + 4, W - 52, 40, '#2d2b31'); Px.frame(c, 26, baseY + 4, W - 52, 40, '#59565e');
      Px.rect(c, 30, baseY + 20, W - 60, 6, '#4a3f6a');
      const hx = Math.round(px + 24 + this.headX);
      Px.rect(c, hx - 4, baseY + 10, 14, 26, '#8c8a90'); Px.rect(c, hx - 2, baseY + 12, 10, 6, '#bdbbc2'); Px.rect(c, hx, baseY + 30, 5, 4, '#26252a');
      Px.hline(c, 30, W - 31, baseY + 38, '#6c6970');
      Px.text(c, 'ALTAIR 110', 40, baseY + 60, '#5a5446');
      Px.text3(c, '88-LP  80 COL  110 CPS', 40, baseY + 72, '#6a6455');
      const b = [['ON LINE', () => { pr.online = !pr.online; }, pr.online], ['LF', () => pr.newLine(), false], ['FF', () => pr.formFeed(), false]];
      b.forEach(([l, fn, on], i) => { const x = 380 + i * 64, y = baseY + 56; this.btn(c, x, y, 58, 16, l, on, P.green2); this.region(x, y, 58, 16, () => { fn(); A8.Sound.play('click'); }, l); });
      Px.disc(c, 368, baseY + 64, 3, this.app.devicePowered('printer') ? '#ff5038' : '#5a2a22');
      Px.text(c, `${this.app.t('v.page')} ${Math.floor(Math.max(0, pr.lines.length - 1) / 66) + 1}  ${this.app.t('v.line')} ${((pr.lines.length - 1) % 66) + 1}`, 40, baseY + 92, '#5a5446');
      if (!this.app.boardOn('lpc')) Px.text(c, this.app.t('v.boardMissing') + ' 88-LPC', 300, baseY + 92, P.red);
    }
  }

  // ============================================================ Cassette deck (88-ACR)
  class CassetteView extends CanvasView {
    constructor(app) { super(app, 'cassette', 460, 290); this.deck = app.dev.cassette; this.ang = 0; }
    title() { return 'MITS 88-ACR + CASSETTE'; }
    tools() {
      const t = this.app.t, d = this.deck;
      return [
        { label: t('v.loadCass'), fn: () => this.app.openCassetteMenu() },
        { label: t('v.newCass'), fn: () => { d.insert({ name: 'C-60', data: [] }); } },
        { label: t('v.saveCass'), fn: () => A8.util.download((d.tape.name || 'cassette') + '.cas', new Uint8Array(d.tape.data)) },
        { label: t('v.viewCass'), fn: () => this.app.showTape({ name: d.tape.name, data: d.tape.data, color: 'brown' }, d.pos) }
      ];
    }
    draw(now) {
      const d = this.deck;
      const moving = d.state === 'PLAY' || d.state === 'REC' || d.state === 'REW' || d.state === 'FF';
      if (!moving && !d.dirty && !this.dirty) return;
      d.dirty = false; this.dirty = false; this.regions = [];
      if (moving) this.ang += (d.state === 'REW' ? -0.35 : d.state === 'FF' ? 0.35 : 0.08);
      d.events.length = 0;
      const c = this.ctx, W = this.W, H = this.H;
      Px.rect(c, 0, 0, W, H, P.desk1);
      Px.rect(c, 20, 20, W - 40, H - 40, '#3c3a40'); Px.bevel(c, 20, 20, W - 40, H - 40, '#5d5a63', '#1f1e22');
      Px.rect(c, 26, 26, W - 52, 18, '#bdb9ae'); Px.text(c, 'CASSETTE RECORDER', 36, 31, '#2a2830');
      // speaker grille
      for (let y = 56; y < 200; y += 5) for (let x = 330; x < 420; x += 5) Px.rect(c, x, y, 2, 2, '#232227');
      // cassette window
      Px.rect(c, 40, 56, 270, 140, '#1c1b1f'); Px.frame(c, 40, 56, 270, 140, '#6a6772');
      const tapeLen = Math.max(1, d.tape.data.length), frac = Math.min(1, d.pos / Math.max(tapeLen, 2000));
      Px.rect(c, 56, 70, 238, 112, '#d8d2bb'); Px.rect(c, 70, 76, 210, 18, '#ece6d0');
      Px.text(c, (d.tape.name || 'C-60').toUpperCase().slice(0, 30), 76, 81, '#3b3530');
      Px.rect(c, 96, 104, 160, 56, '#2b2a2e');
      const reel = (cx, amount, a) => {
        const r = 10 + Math.round(amount * 14);
        Px.disc(c, cx, 132, r, '#4a3524'); Px.disc(c, cx, 132, 9, '#e4e0d4'); Px.disc(c, cx, 132, 4, '#2b2a2e');
        for (let k = 0; k < 6; k++) { const an = a + k * Math.PI / 3; Px.rect(c, Math.round(cx + Math.cos(an) * 6), Math.round(132 + Math.sin(an) * 6), 2, 2, '#2b2a2e'); }
      };
      reel(136, 1 - frac, this.ang); reel(216, frac, this.ang);
      Px.rect(c, 112, 164, 128, 10, '#bdb7a2');
      // counter
      Px.rect(c, 330, 206, 64, 18, '#121114'); const cnt = String(Math.floor(d.pos / 10) % 1000).padStart(3, '0');
      Px.text(c, cnt, 344, 211, '#f2efe6');
      Px.text3(c, 'COUNTER', 336, 228, '#a19da8');
      // buttons
      const btns = [['REC', 'REC', '#c0392b'], ['PLAY', 'PLAY', P.green2], ['REW', 'REW', P.yellow], ['FF', 'FF', P.yellow], ['STOP', 'STOP/EJ', '#9a9aa0']];
      btns.forEach(([id, lab, col], i) => {
        const x = 40 + i * 56, y = 212, w = 50, h = 34;
        const on = d.state === id;
        Px.rect(c, x, y + (on ? 3 : 0), w, h - (on ? 3 : 0), '#18171b'); Px.rect(c, x + 1, y + 1 + (on ? 3 : 0), w - 2, h - 5 - (on ? 3 : 0), on ? '#8a8790' : '#b8b5bd');
        Px.text3c(c, lab, x + w / 2, y + 12 + (on ? 3 : 0), '#232227');
        if (id === 'REC') Px.disc(c, x + 8, y + 8 + (on ? 3 : 0), 3, col);
        this.region(x, y, w, h, () => { if (id === 'REC') { d.press('REC'); } else d.press(id); A8.Sound.play('click'); d.dirty = true; }, lab);
      });
      Px.text(c, `${d.pos}/${d.tape.data.length} B`, 40, 258, '#a19da8');
      Px.text(c, d.state, 230, 258, d.state === 'REC' ? '#ff6b5b' : '#a19da8');
      if (!this.app.boardOn('acr')) Px.text(c, this.app.t('v.boardMissing') + ' 88-ACR', 230, 30, P.red);
    }
  }

  // ============================================================ Disk drives (88-DCDD / 88-MDS)
  class DiskView extends CanvasView {
    constructor(app) { super(app, 'disk', 600, 330); }
    title() { const k = this.app.disk && this.app.disk.kind === 'MDS' ? 'MITS 88-MDS MINIDISK' : 'MITS 88-DCDD FLOPPY DISK'; return k; }
    tools() {
      const t = this.app.t;
      return [{ label: t('v.diskMenu') + ' 0', fn: () => this.app.openDiskMenu(0) }, { label: t('v.diskMenu') + ' 1', fn: () => this.app.openDiskMenu(1) }];
    }
    draw(now) {
      const dc = this.app.disk;
      const c = this.ctx, W = this.W, H = this.H;
      const sig = dc ? dc.drives.map(d => [!!d.image, d.track, now - d.activity < 120, d.name].join()).join('|') + dc.cur : 'none';
      if (sig === this._sig && !this.dirty) return;
      this._sig = sig; this.dirty = false; this.regions = [];
      Px.rect(c, 0, 0, W, H, P.desk1);
      Px.rect(c, 20, 14, W - 40, H - 28, '#cdc7b0'); Px.bevel(c, 20, 14, W - 40, H - 28, '#e6e0ca', '#8a846f');
      Px.dither(c, 22, 16, W - 44, H - 32, '#c2bca4', 4);
      if (!dc) { Px.text(c, this.app.t('v.boardMissing') + ' 88-DCDD', 180, 150, P.red); return; }
      const mini = dc.kind === 'MDS';
      for (let n = 0; n < 2; n++) {
        const d = dc.drives[n];
        const x = 40, y = 30 + n * 140, w = W - 80, h = 124;
        Px.rect(c, x, y, w, h, '#2f2d33'); Px.bevel(c, x, y, w, h, '#4d4a52', '#18171b');
        const sx = x + 60, sw = mini ? 260 : 400, sy = y + 50;
        Px.rect(c, sx, sy, sw, 14, '#0e0d10'); Px.frame(c, sx - 2, sy - 2, sw + 4, 18, '#55525a');
        if (d.image) {
          Px.rect(c, sx + 20, sy + 2, sw - 40, 9, '#1b1a1e');
          Px.rect(c, sx + sw / 2 - 60, sy - 20, 120, 18, '#e8e3d0'); Px.text(c, (d.name || 'DISK').toUpperCase().slice(0, 18), sx + sw / 2 - 56, sy - 15, '#2b2a30');
        }
        // door lever
        Px.rect(c, sx + sw + 16, sy - 10, 26, 34, d.image ? '#8a878f' : '#5b5960'); Px.frame(c, sx + sw + 16, sy - 10, 26, 34, '#18171b');
        // activity LED
        const act = now - d.activity < 120 && dc.cur === n;
        Px.disc(c, x + 22, y + 24, 4, act ? '#ff5038' : '#4a1f1a');
        Px.text3(c, 'DRIVE ' + n, x + 12, y + 34, '#a9a5ad');
        Px.text3(c, (mini ? 'TRK ' : 'TRACK ') + String(d.track).padStart(2, '0'), x + 12, y + 98, '#a9a5ad');
        Px.text3(c, d.image ? (d.writeProtect ? 'WRITE PROT' : 'READY') : 'EMPTY', x + 12, y + 108, d.image ? '#7ec27e' : '#8a8690');
        this.region(x, y, w, h, () => this.app.openDiskMenu(n), this.app.t('v.diskMenu') + ' ' + n);
      }
    }
  }

  // ============================================================ VDM-1 video
  class VDMView extends CanvasView {
    constructor(app) { super(app, 'vdm1', 600, 300); const [tc, tx] = Px.canvas(512, 192); this.tc = tc; this.tx = tx; }
    title() { return 'PROCESSOR TECHNOLOGY VDM-1'; }
    tools() { return []; }
    draw(now) {
      const m = this.m, vdm = this.app.vdm;
      if (!m.vdmDirty && !this.dirty) return;
      m.vdmDirty = false; this.dirty = false;
      const c = this.ctx, W = this.W, H = this.H;
      Px.rect(c, 0, 0, W, H, P.desk1);
      Px.rect(c, 20, 8, W - 40, H - 16, '#5b5853'); Px.bevel(c, 20, 8, W - 40, H - 16, '#7d7a74', '#2f2d2a');
      Px.rect(c, 34, 22, W - 68, H - 60, '#0b0c0d');
      const tx = this.tx; tx.clearRect(0, 0, 512, 192);
      const col = phosphorColor(this.app.settings.phosphor);
      if (vdm && m.power) {
        const start = vdm.startRow, blank = vdm.blankRows;
        for (let r = 0; r < 16; r++) {
          if (r < blank) continue;
          const mr = (start + r) & 15;
          for (let k = 0; k < 64; k++) {
            const v = m.mem[vdm.base + mr * 64 + k];
            const ch = v & 0x7f, inv = v & 0x80;
            if (inv) { tx.fillStyle = col; tx.fillRect(k * 8, r * 12, 8, 12); }
            if (ch >= 32 && ch < 127) Px.glyph(tx, ch, k * 8 + 1, r * 12 + 2, inv ? '#0b0c0d' : col);
          }
        }
        c.save(); c.globalAlpha = 0.3; c.filter = 'blur(2px)'; c.drawImage(this.tc, 44, 34); c.restore();
        c.drawImage(this.tc, 44, 34);
      }
      Px.text(c, 'VDM-1  64 X 16', 36, H - 30, '#2b2926');
      if (!vdm) Px.text(c, this.app.t('v.boardMissing') + ' VDM-1', 200, 130, P.red);
    }
  }

  // ============================================================ MITS Comter II
  class ComterView extends CanvasView {
    constructor(app) { super(app, 'comter2', 560, 250); this.ct = app.dev.comter2; }
    title() { return 'MITS COMTER II'; }
    tools() { return []; }
    onKey(e) { const c = keyToAscii(e, { upper: true }); if (c >= 0) { e.preventDefault(); this.ct.type([c]); A8.Sound.play('key'); } }
    onPaste(s) { this.app.typeInto(this.ct, s.toUpperCase()); }
    draw(now) {
      const ct = this.ct;
      const bl = Math.floor(now / 500) % 2;
      if (!ct.dirty && !this.dirty && bl === this._bl) return;
      this._bl = bl; ct.dirty = false; this.dirty = false; this.regions = [];
      const c = this.ctx, W = this.W, H = this.H;
      Px.rect(c, 0, 0, W, H, P.desk1);
      Px.rect(c, 16, 10, W - 32, H - 20, '#4c6a8e'); Px.bevel(c, 16, 10, W - 32, H - 20, '#6e8db3', '#2c4361');
      Px.rect(c, 40, 24, W - 80, 40, '#140806'); Px.frame(c, 38, 22, W - 76, 44, '#2a3a50');
      const s = ct.view().padEnd(32);
      for (let i = 0; i < 32; i++) {
        const code = s.charCodeAt(i);
        const cols = A8.Px.F5[(code >= 32 && code < 127 ? code : 32) - 32];
        for (let x = 0; x < 5; x++) for (let y = 0; y < 7; y++) {
          const on = (cols[x] >> y) & 1;
          Px.rect(c, 52 + i * 14 + x * 2, 30 + y * 4, 1, 3, on ? '#ff7a2a' : '#2a120a');
        }
      }
      if (bl) Px.rect(c, 52 + Math.min(31, ct.col) * 14, 58, 10, 2, '#ff7a2a');
      const rows = ['1234567890-=', 'QWERTYUIOP', 'ASDFGHJKL;', 'ZXCVBNM,./'];
      rows.forEach((row, r) => {
        for (let i = 0; i < row.length; i++) {
          const x = 70 + r * 8 + i * 30, y = 82 + r * 34;
          Px.rect(c, x, y, 26, 28, '#1d2330'); Px.rect(c, x + 1, y + 1, 24, 24, '#e6e1d3');
          Px.glyph(c, row.charCodeAt(i), x + 10, y + 8, '#2a2a30');
          this.region(x, y, 26, 28, () => { this.ct.type(row[i]); A8.Sound.play('key'); }, row[i]);
        }
      });
      const sp = (x, y, w, l, code) => { Px.rect(c, x, y, w, 28, '#1d2330'); Px.rect(c, x + 1, y + 1, w - 2, 24, '#c9c3b2'); Px.text3c(c, l, x + w / 2, y + 10, '#2a2a30'); this.region(x, y, w, 28, () => { this.ct.type([code]); A8.Sound.play('key'); }, l); };
      sp(440, 116, 60, 'RETURN', 13); sp(440, 150, 60, 'RUB', 127);
      Px.text(c, 'COMTER II', W - 110, H - 26, '#e8eef6');
    }
  }

  // ============================================================ Debugger (study tool)
  class DebugView {
    constructor(app) { this.app = app; this.m = app.m; this.id = 'debug'; this.memAddr = 0; }
    title() { return this.app.t('dev.debug'); }
    tools() {
      const t = this.app.t;
      return [
        { label: t('dbg.step'), fn: () => { if (!this.m.running && this.m.power) { this.m.cpu.step(); this.m.showFetch(); } } },
        { label: t('dbg.runto'), fn: () => { const a = prompt(t('dbg.addrPrompt'), A8.Asm.hex4(this.m.cpu.pc)); if (a) { this.m.breakpoints.add(parseInt(a, 16) & 0xffff); this.m.run(); } } },
        { label: t('dbg.clearbp'), fn: () => this.m.breakpoints.clear() }
      ];
    }
    mount(body) {
      this.body = body;
      const el = document.createElement('div'); el.className = 'doc dbg';
      el.innerHTML = `<div class="dbg-cols"><div><h4>CPU 8080</h4><pre class="regs"></pre><h4>${this.app.t('dbg.code')}</h4><pre class="dis"></pre></div>
        <div><h4>${this.app.t('dbg.mem')} <input class="addr" size="5" value="0000"></h4><pre class="mem"></pre><p class="note">${this.app.t('dbg.note')}</p></div></div>`;
      body.append(el); this.el = el;
      el.querySelector('.addr').addEventListener('change', e => { this.memAddr = parseInt(e.target.value, 16) & 0xffff || 0; });
      el.querySelector('.dis').addEventListener('click', e => { const a = e.target.dataset && e.target.dataset.a; if (a) { const v = parseInt(a, 16); this.m.breakpoints.has(v) ? this.m.breakpoints.delete(v) : this.m.breakpoints.add(v); } });
    }
    unmount() { this.el && this.el.remove(); }
    resize() {}
    draw(now) {
      if (this._t && now - this._t < 150) return; this._t = now;
      const m = this.m, c = m.cpu, A = A8.Asm, h2 = A.hex2, h4 = A.hex4;
      const f = c.fl;
      const flags = `S=${(f >> 7) & 1} Z=${(f >> 6) & 1} AC=${(f >> 4) & 1} P=${(f >> 2) & 1} CY=${f & 1}`;
      const regs = `A =${h2(c.a)}  ${A.oct3(c.a)}   ${flags}\nBC=${h4(c.bc)}  DE=${h4(c.de)}  HL=${h4(c.hl)}\nSP=${h4(c.sp)}  PC=${h4(c.pc)}  INTE=${c.inte}${c.halted ? '  HALT' : ''}\n${m.running ? 'RUN' : 'WAIT'}  ${(m.cpu.cycles / 1e6).toFixed(3)} M ${this.app.t('dbg.cycles')}`;
      this.el.querySelector('.regs').textContent = regs;
      if (!m.running || !this._dis || now - this._disT > 400) {
        this._disT = now;
        let a = c.pc, html = '';
        for (let i = 0; i < 12; i++) {
          const d = A.disasm(x => m.peek(x), a, 'hex');
          const bp = m.breakpoints.has(a) ? '●' : ' ';
          html += `<span data-a="${h4(a)}" class="${a === c.pc ? 'pc' : ''}">${bp}${h4(a)}  ${d.bytes.map(h2).join(' ').padEnd(9)} ${d.text}</span>\n`;
          a = (a + d.len) & 0xffff;
        }
        this.el.querySelector('.dis').innerHTML = html;
        let mem = '';
        for (let r = 0; r < 12; r++) {
          const base = (this.memAddr + r * 8) & 0xffff;
          let hx = '', as = '';
          for (let k = 0; k < 8; k++) { const v = m.peek(base + k); hx += h2(v) + ' '; as += v >= 32 && v < 127 ? String.fromCharCode(v) : '.'; }
          mem += `${h4(base)}  ${hx} ${as}\n`;
        }
        this.el.querySelector('.mem').textContent = mem;
      }
    }
  }

  // ============================================================ Assembler (study tool)
  class AsmView {
    constructor(app) { this.app = app; this.m = app.m; this.id = 'asm'; this.result = null; }
    title() { return this.app.t('dev.asm'); }
    tools() {
      const t = this.app.t;
      return [
        { label: t('asm.assemble'), fn: () => this.assemble() },
        { label: t('asm.deposit'), fn: () => this.deposit() },
        { label: t('asm.punch'), fn: () => this.punch() },
        { label: t('asm.radix'), fn: () => { this.app.settings.asmRadix = this.app.settings.asmRadix === 'oct' ? 'hex' : 'oct'; this.show(); this.app.saveSoon(); } },
        { label: t('asm.example'), fn: () => this.app.pickExample(src => { this.ta.value = src; this.assemble(); }) }
      ];
    }
    mount(body) {
      const el = document.createElement('div'); el.className = 'doc asmv';
      el.innerHTML = `<textarea spellcheck="false" class="src"></textarea><pre class="out"></pre>`;
      body.append(el); this.el = el; this.ta = el.querySelector('.src'); this.out = el.querySelector('.out');
      this.ta.value = this.app.settings.asmSource || A8.SOFTWARE.add2.source;
      this.ta.addEventListener('input', () => { this.app.settings.asmSource = this.ta.value; this.app.saveSoon(); });
      this.ta.addEventListener('keydown', e => { if (e.key === 'Tab') { e.preventDefault(); const s = this.ta.selectionStart; this.ta.setRangeText('\t', s, this.ta.selectionEnd, 'end'); } });
      this.assemble(true);
    }
    unmount() { this.el && this.el.remove(); }
    resize() {}
    draw() {}
    assemble(quiet) {
      this.result = A8.Asm.assemble(this.ta.value);
      this.show();
      if (!quiet) this.app.toast(this.result.errors.length ? this.app.t('asm.errors', this.result.errors.length) : this.app.t('asm.ok', this.result.segments.reduce((n, s) => n + s.data.length, 0)));
    }
    show() {
      const r = this.result; if (!r) return;
      const mode = this.app.settings.asmRadix === 'oct' ? 'oct' : 'hex';
      let txt = r.errors.map(e => `!! ${this.app.t('asm.line')} ${e.line}: ${e.msg}`).join('\n');
      if (txt) txt += '\n\n';
      txt += A8.Asm.formatListing(r, mode);
      this.out.textContent = txt;
    }
    deposit() {
      if (!this.result || this.result.errors.length) return this.app.toast(this.app.t('asm.fixFirst'));
      if (!this.m.power) return this.app.toast(this.app.t('msg.powerOff'));
      for (const s of this.result.segments) this.m.loadBytes(s.addr, s.data);
      if (!this.m.running) { this.m.cpu.pc = this.result.start; this.m.showFetch(); }
      this.app.toast(this.app.t('asm.deposited', A8.Asm.hex4(this.result.start)));
    }
    punch() {
      if (!this.result || this.result.errors.length) return this.app.toast(this.app.t('asm.fixFirst'));
      if (this.result.segments.some(s => s.addr < 0x100)) return this.app.toast(this.app.t('asm.org100'));
      const tape = A8.Software.binaryTape(this.result.segments, this.result.start, 'ASM ' + A8.Asm.hex4(this.result.start));
      this.app.dev.asr33.loadReader(tape);
      this.app.toast(this.app.t('asm.punched'));
    }
  }

  A8.Views = { CanvasView, ADM3AView, TeletypeView, TapeView, PrinterView, CassetteView, DiskView, VDMView, ComterView, DebugView, AsmView, drawTapeStrip, keyToAscii };
})(globalThis.A8 = globalThis.A8 || {});
