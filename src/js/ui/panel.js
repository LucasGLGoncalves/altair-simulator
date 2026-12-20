/*
 * Altair 8800 front panel view (pixel art, 640x272 base).
 * Switches are operated by press-and-hold: after a short hold a large switch gauge
 * appears and the lever is dragged between its positions (prevents accidental flips).
 */
(function (A8) {
  'use strict';
  const { Px } = A8; const P = Px.PAL;
  const W = 640, H = 272;
  const LY_ST = 57, LY_A = 100, SY = 147, CY = 190;
  const STATUS = [['INTE', 94], ['PROT', 116], ['MEMR', 138], ['INP', 160], ['M1', 182], ['OUT', 204], ['HLTA', 226], ['STACK', 248], ['WO', 270], ['INT', 292]];
  const DX = [546, 524, 502, 468, 446, 424, 390, 368];                     // D0..D7
  const AX = [546, 524, 502, 468, 446, 424, 390, 368, 346, 314, 292, 270, 236, 214, 192, 159]; // A0..A15
  const CTRL = [
    { id: 'stop', x: 157, up: 'STOP', down: 'RUN', kind: 'mom3' },
    { id: 'step', x: 202, up: 'SINGLE STEP', down: '', kind: 'momUp' },
    { id: 'exam', x: 246, up: 'EXAMINE', down: 'EXAMINE NEXT', kind: 'mom3' },
    { id: 'dep', x: 291, up: 'DEPOSIT', down: 'DEPOSIT NEXT', kind: 'mom3' },
    { id: 'reset', x: 335, up: 'RESET', down: 'CLR', kind: 'mom3' },
    { id: 'prot', x: 380, up: 'PROTECT', down: 'UNPROTECT', kind: 'mom3' },
    { id: 'aux1', x: 424, up: 'AUX', down: 'AUX', kind: 'mom3' },
    { id: 'aux2', x: 469, up: 'AUX', down: 'AUX', kind: 'mom3' }
  ];

  function ledSprites() {
    const mk = (body, rim, hi, hot) => {
      const [c, x] = Px.canvas(9, 9);
      Px.disc(x, 4, 4, 3, rim); Px.disc(x, 4, 4, 2, body);
      x.fillStyle = hi; x.fillRect(3, 2, 2, 1); x.fillRect(2, 3, 1, 1);
      if (hot) { x.fillStyle = hot; x.fillRect(3, 3, 2, 2); }
      return c;
    };
    const off = mk(P.ledOff, P.ledRim, '#7a3a32');
    const on = mk(P.ledOn, '#b8281a', '#ffb090', P.ledHot);
    const [g, gx] = Px.canvas(17, 17);
    for (let r = 8; r >= 3; r--) { gx.globalAlpha = 0.07 + (8 - r) * 0.035; Px.disc(gx, 8, 8, r, '#ff3a24'); }
    return { off, on, glow: g };
  }

  function drawSwitch(ctx, cx, cy, pos, scale = 1, dim = false) {
    // pos: 'up' | 'down' | 'center'
    const s = scale;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(cx + x * s, cy + y * s, w * s, h * s); };
    // hex nut / bushing
    R(-3, -3, 7, 7, P.chrome4); R(-4, -2, 9, 5, P.chrome4);
    R(-3, -2, 7, 5, '#45444b'); R(-2, -3, 5, 1, '#5d5c63'); R(-3, -2, 1, 2, '#6d6c73'); R(-2, 3, 5, 1, '#2a292e');
    if (pos === 'center') { R(-1, -1, 3, 3, P.chrome2); R(-1, -1, 2, 2, P.chrome0); R(0, 0, 1, 1, P.chrome1); return; }
    const d = pos === 'up' ? -1 : 1;
    for (let i = 1; i <= 9; i++) {
      const y = d * i - (d < 0 ? 0 : 0);
      R(-1, y, 1, 1, P.chrome2); R(0, y, 1, 1, i < 3 ? P.chrome1 : P.chrome0); R(1, y, 1, 1, P.chrome3);
      R(2, y, 1, 1, 'rgba(0,0,0,0.35)');
    }
    // rounded tip
    const t1 = d * 10, t2 = d * 11;
    R(-2, t1, 5, 1, P.chrome1); R(-1, t1, 2, 1, P.chrome0); R(2, t1, 1, 1, P.chrome3);
    R(-1, t2, 3, 1, P.chrome2); R(-1, t2, 1, 1, P.chrome1);
    if (dim) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(cx - 4 * s, cy - 12 * s, 9 * s, 25 * s); }
  }

  class PanelView {
    constructor(app) {
      this.app = app; this.m = app.m; this.id = 'panel';
      this.lv = { addr: new Float32Array(16), data: new Float32Array(8), stat: {}, wait: 0, hlda: 0 };
      this.mom = {};            // momentary switch positions while held
      this.hold = null;         // {sw, t0, x, y}
      this.sprites = ledSprites();
      this.bg = this.buildBackground();
      this.switches = this.buildSwitchList();
    }
    static get size() { return { W, H }; }

    buildSwitchList() {
      const list = [{ id: 'power', x: 49, y: CY, kind: 'power', up: 'OFF', down: 'ON' }];
      for (let b = 15; b >= 0; b--) list.push({ id: 'a' + b, bit: b, x: AX[b], y: SY, kind: 'toggle', up: '1', down: '0' });
      for (const c of CTRL) list.push({ ...c, y: CY });
      return list;
    }

    buildBackground() {
      const [c, x] = Px.canvas(W, H);
      // case frame
      Px.rect(x, 0, 0, W, H, P.frame);
      Px.dither(x, 2, 2, W - 4, H - 4, '#46679b', 4);
      Px.rect(x, 0, 0, W, 2, P.frameHi); Px.rect(x, 0, 0, 2, H, P.frameHi);
      Px.rect(x, 0, H - 2, W, 2, P.frameLo); Px.rect(x, W - 2, 0, 2, H, P.frameLo);
      Px.frame(x, 0, 0, W, H, P.frameDk);
      // face plate
      Px.rect(x, 10, 10, 620, 218, P.face);
      Px.noise(x, 10, 10, 620, 218, '#28272e', 0.12, 7);
      Px.noise(x, 10, 10, 620, 218, '#1c1b20', 0.08, 11);
      Px.bevel(x, 9, 9, 622, 220, P.frameDk, '#5677aa');
      Px.bevel(x, 10, 10, 620, 218, P.faceLo, P.faceHi);
      const L = P.label;
      // status
      for (const [n, lx] of STATUS) Px.text3c(x, n, lx, 45, L);
      Px.hline(x, 132, 298, 64, L);
      Px.text3c(x, 'STATUS', 215, 67, L);
      for (let i = 0; i < 8; i++) {
        Px.text3c(x, 'D' + i, DX[i], 45, L);
        for (let y = 64; y < 84; y += 4) Px.vline(x, DX[i], y, y + 1, L);
      }
      Px.text3c(x, 'WAIT', 93, 88, L); Px.text3c(x, 'HLDA', 115, 88, L);
      for (let b = 0; b < 16; b++) {
        Px.text3c(x, 'A' + b, AX[b], 88, L);
        for (let y = 107; y < 129; y += 4) Px.vline(x, AX[b], y, y + 1, L);
        Px.text3c(x, String(b), AX[b], 132, L);
      }
      // sense switch line
      Px.text3(x, 'SENSE SW.', 94, 132, L);
      let prevEnd = 94 + Px.width3('SENSE SW.') + 2;
      for (let b = 15; b >= 8; b--) {
        const w = Px.width3(String(b));
        const s = Math.round(AX[b] - w / 2) - 2;
        if (s > prevEnd) Px.hline(x, prevEnd, s, 134, L);
        prevEnd = Math.round(AX[b] + w / 2) + 2;
      }
      // octal grouping lines
      const groupsA = [[15, 15], [14, 12], [11, 9], [8, 6], [5, 3], [2, 0]];
      for (const [a, b] of groupsA) Px.hline(x, AX[a] - 8, AX[b] + 8, 157, L);
      Px.hline(x, AX[0] + 8, 596, 157, L);
      const groupsD = [[7, 6], [5, 3], [2, 0]];
      for (const [a, b] of groupsD) Px.hline(x, AX[a] - 8, AX[b] + 8, 154, L);
      Px.hline(x, AX[0] + 8, 596, 154, L);
      Px.text3(x, 'DATA', 580, 148, L);
      Px.text3(x, 'ADDRESS', 568, 160, L);
      // control labels
      Px.text3c(x, 'OFF', 49, 171, L); Px.text3c(x, 'ON', 49, 204, L);
      for (const s of CTRL) {
        const up = s.up.split(' '), dn = s.down ? s.down.split(' ') : [];
        if (up.length === 2 && s.id === 'step') { Px.text3c(x, up[0], s.x, 170, L); Px.text3c(x, up[1], s.x, 176, L); }
        else Px.text3c(x, s.up, s.x, 176, L);
        if (dn.length === 2) { Px.text3c(x, dn[0], s.x, 199, L); Px.text3c(x, dn[1], s.x, 205, L); }
        else if (dn.length) Px.text3c(x, s.down, s.x, 199, L);
      }
      // name plate (own lettering, no manufacturer logo)
      const sy = 231, sh = 26;
      Px.rect(x, 12, sy, 616, sh, P.metal1);
      for (let yy = 0; yy < sh; yy += 2) Px.hline(x, 12, 627, sy + yy, yy % 4 ? P.metal2 : P.metal0);
      Px.noise(x, 12, sy, 616, sh, P.metal0, 0.05, 3);
      Px.hline(x, 12, 627, sy, '#ecebe4'); Px.hline(x, 12, 627, sy + sh - 1, P.metal3);
      Px.vline(x, 12, sy, sy + sh - 1, '#ecebe4'); Px.vline(x, 627, sy, sy + sh - 1, P.metal3);
      for (const sx of [22, 617]) { Px.disc(x, sx, sy + 13, 3, P.metal3); Px.disc(x, sx, sy + 13, 2, P.metal0); Px.hline(x, sx - 2, sx + 2, sy + 13, P.metal3); }
      const ink = '#141317';
      const big = 'ALTAIR 8800';
      for (let i = 0; i < big.length; i++) {
        Px.glyph(x, big.charCodeAt(i), 92 + i * 13, sy + 6, ink, 2, 2);
        Px.glyph(x, big.charCodeAt(i), 93 + i * 13, sy + 6, ink, 2, 2);
      }
      const sm = 'COMPUTER';
      for (let i = 0; i < sm.length; i++) {
        Px.glyph(x, sm.charCodeAt(i), 246 + i * 8, sy + 10, ink, 1, 1);
        Px.glyph(x, sm.charCodeAt(i), 247 + i * 8, sy + 10, ink, 1, 1);
      }
      return c;
    }

    title() { return 'ALTAIR 8800'; }

    mount(body) {
      this.body = body;
      const wrap = document.createElement('div'); wrap.className = 'panel-wrap';
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'px panel-canvas';
      cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Altair 8800 front panel');
      this.ctx = cv.getContext('2d'); this.ctx.imageSmoothingEnabled = false;
      const ro = document.createElement('div'); ro.className = 'readout';
      wrap.append(cv, ro);
      body.append(wrap);
      this.cv = cv; this.ro = ro; this.wrap = wrap;
      cv.addEventListener('pointerdown', e => this.onDown(e));
      cv.addEventListener('pointermove', e => this.onMove(e));
      cv.addEventListener('pointerup', e => this.onUp(e));
      cv.addEventListener('pointercancel', e => this.onUp(e, true));
      cv.addEventListener('mousemove', e => this.onHover(e));
      cv.addEventListener('mouseleave', () => { cv.title = ''; cv.style.cursor = ''; });
      cv.addEventListener('contextmenu', e => e.preventDefault());
      this.resize();
    }
    unmount() { this.hidePopup(); this.wrap && this.wrap.remove(); }
    resize() {
      if (!this.body) return;
      const showRO = this.app.settings.readout;
      this.ro.style.display = showRO ? '' : 'none';
      const bh = this.body.clientHeight - (showRO ? 46 : 8), bw = this.body.clientWidth - 8;
      this.scale = Px.fit(this.cv, W, H, bw, bh);
      this.ro.style.width = this.cv.style.width;
    }

    toBase(e) {
      const r = this.cv.getBoundingClientRect();
      return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
    }
    hit(p) {
      for (const s of this.switches) if (Math.abs(p.x - s.x) <= 9 && Math.abs(p.y - s.y) <= 13) return s;
      return null;
    }
    switchPos(s) {
      if (s.kind === 'power') return this.m.power ? 'down' : 'up';
      if (s.kind === 'toggle') return (this.m.switches >> s.bit) & 1 ? 'up' : 'down';
      return this.mom[s.id] || 'center';
    }
    switchName(s) {
      const t = this.app.t;
      if (s.kind === 'power') return t('sw.power');
      if (s.kind === 'toggle') return (s.bit >= 8 ? t('sw.sense') + ' ' : '') + t('sw.addr') + ' A' + s.bit;
      return s.down ? s.up + ' / ' + s.down : s.up;
    }
    onHover(e) {
      if (this.hold) return;
      const s = this.hit(this.toBase(e));
      const instant = this.app.settings.switchMode === 'click';
      this.cv.style.cursor = s ? (instant && s.kind !== 'power' ? 'pointer' : 'grab') : '';
      this.cv.title = s ? this.switchName(s) + ' — ' + this.app.t(s.kind === 'power' && instant ? 'sw.powerHold' : instant ? 'sw.instant' : 'sw.holdHint') : '';
    }
    onDown(e) {
      if (e.button && e.button !== 0) return;
      const p = this.toBase(e), s = this.hit(p);
      if (!s) return;
      e.preventDefault();
      this.cv.setPointerCapture(e.pointerId);
      // safe switch off: instant switches (the power switch always needs click and hold)
      if (this.app.settings.switchMode === 'click' && s.kind !== 'power') { this.quickPress(s, p); return; }
      this.hold = { sw: s, t0: performance.now(), cx: e.clientX, cy: e.clientY, open: false, pid: e.pointerId };
      this.holdTimer = setTimeout(() => this.openPopup(), this.app.settings.holdMs || 260);
      A8.Sound.play('touch');
    }
    quickPress(s, p) {
      if (s.kind === 'toggle') { this.setPos(s, this.switchPos(s) === 'up' ? 'down' : 'up'); return; }
      const pos = p.y < s.y || s.kind === 'momUp' ? 'up' : 'down';
      this.setPos(s, pos); this.quick = s;          // a momentary switch springs back when released
    }
    quickFlip(s, p) {
      if (s.kind === 'toggle' || s.kind === 'power') this.setPos(s, this.switchPos(s) === 'up' ? 'down' : 'up');
      else { const pos = p.y < s.y ? 'up' : (s.kind === 'momUp' ? 'up' : 'down'); this.setPos(s, pos); setTimeout(() => this.setPos(s, 'center'), 140); }
    }
    onMove(e) {
      if (!this.hold) return;
      if (!this.hold.open) {
        if (Math.hypot(e.clientX - this.hold.cx, e.clientY - this.hold.cy) > 14) { clearTimeout(this.holdTimer); this.hold = null; }
        return;
      }
      this.dragTo(e.clientY);
    }
    onUp(e, cancel) {
      clearTimeout(this.holdTimer);
      if (this.quick) { this.setPos(this.quick, 'center'); this.quick = null; return; }
      if (!this.hold) return;
      const s = this.hold.sw;
      if (this.hold.open && (s.kind === 'mom3' || s.kind === 'momUp') && this.mom[s.id] && this.mom[s.id] !== 'center') { this.setPos(s, 'center'); }
      this.hold = null;
      this.hidePopup();
    }

    positionsFor(s) {
      if (s.kind === 'toggle' || s.kind === 'power') return ['up', 'down'];
      if (s.kind === 'momUp') return ['up', 'center'];
      return ['up', 'center', 'down'];
    }
    labelsFor(s) {
      const t = this.app.t;
      if (s.kind === 'power') return { up: 'OFF', down: 'ON', center: '' };
      if (s.kind === 'toggle') return { up: '1  ' + t('sw.upOne'), down: '0  ' + t('sw.downZero'), center: '' };
      return { up: s.up, center: '·', down: s.down || '—' };
    }

    openPopup() {
      if (!this.hold) return;
      const s = this.hold.sw;
      this.hold.open = true;
      const pos = this.positionsFor(s), labels = this.labelsFor(s);
      const pop = document.createElement('div'); pop.className = 'sw-popup';
      const STEP = 56, scale = 4;
      const [cv, cx] = Px.canvas(28, 20 + (pos.length - 1) * (STEP / scale));
      cv.className = 'px';
      cv.style.width = (28 * scale) + 'px'; cv.style.height = (cv.height * scale) + 'px';
      const title = document.createElement('div'); title.className = 'sw-title'; title.textContent = this.switchName(s);
      const body = document.createElement('div'); body.className = 'sw-body';
      const lab = document.createElement('div'); lab.className = 'sw-labels';
      pos.forEach((p, i) => { const d = document.createElement('div'); d.textContent = labels[p]; d.style.top = (10 * scale + i * STEP - 9) + 'px'; d.dataset.p = p; lab.append(d); });
      body.append(cv, lab);
      const hint = document.createElement('div'); hint.className = 'sw-hint'; hint.textContent = this.app.t('sw.dragHint');
      pop.append(title, body, hint);
      document.body.append(pop);
      this.pop = { el: pop, cv, cx, pos, STEP, scale, s, lab };
      // place so that the current position slot sits under the pointer
      const cur = this.switchPos(s);
      const idx = Math.max(0, pos.indexOf(cur));
      const r = cv.getBoundingClientRect(), pr = pop.getBoundingClientRect();
      const slotY = r.top - pr.top + 10 * scale + idx * STEP;
      const slotX = r.left - pr.left + 14 * scale;
      let left = this.hold.cx - slotX, top = this.hold.cy - slotY;
      left = Math.max(4, Math.min(window.innerWidth - pr.width - 4, left));
      top = Math.max(4, Math.min(window.innerHeight - pr.height - 4, top));
      pop.style.left = left + 'px'; pop.style.top = top + 'px';
      this.drawPopup(cur);
      A8.Sound.play('open');
    }
    dragTo(clientY) {
      const p = this.pop; if (!p) return;
      const r = p.cv.getBoundingClientRect();
      const rel = clientY - (r.top + 10 * p.scale);
      let idx = Math.round(rel / p.STEP);
      idx = Math.max(0, Math.min(p.pos.length - 1, idx));
      const np = p.pos[idx];
      if (np !== this.switchPos(p.s)) this.setPos(p.s, np);
      this.drawPopup(np, rel);
    }
    drawPopup(cur) {
      const p = this.pop; if (!p) return;
      const c = p.cx, w = c.canvas.width, h = c.canvas.height;
      c.clearRect(0, 0, w, h);
      Px.rect(c, 0, 0, w, h, P.face);
      Px.frame(c, 0, 0, w, h, P.frameDk);
      const tx = 20, step = p.STEP / p.scale;
      Px.vline(c, tx, 10, 10 + (p.pos.length - 1) * step, P.label);
      p.pos.forEach((ps, i) => {
        const y = 10 + i * step;
        const active = ps === cur;
        if (ps === 'center') { Px.rect(c, tx - 2, y - 3, 5, 7, P.label); Px.rect(c, tx - 1, y - 2, 3, 5, active ? P.label : P.face); }
        else { Px.disc(c, tx, y, 3, P.label); Px.disc(c, tx, y, 2, active ? P.label : P.face); if (active) Px.disc(c, tx, y, 1, P.yellow); }
      });
      // lever drawing
      const ci = p.pos.indexOf('center');
      const pivotY = ci >= 0 ? 10 + ci * step : 10 + step / 2;
      drawSwitch(c, 8, Math.round(pivotY), cur, 1);
      for (const d of p.lab.children) d.classList.toggle('on', d.dataset.p === cur);
    }
    hidePopup() { if (this.pop) { this.pop.el.remove(); this.pop = null; } }

    setPos(s, pos) {
      const m = this.m, before = this.switchPos(s);
      if (before === pos) return;
      A8.Sound.play(pos === 'center' ? 'clickSoft' : 'click');
      if (s.kind === 'power') { pos === 'down' ? m.powerOn() : m.powerOff(); this.app.onPower(); return; }
      if (s.kind === 'toggle') { if (pos === 'up') m.switches |= (1 << s.bit); else m.switches &= ~(1 << s.bit); this.app.saveSoon(); return; }
      this.mom[s.id] = pos;
      if (pos === 'center') return;
      const act = {
        stop: { up: () => m.stop(), down: () => m.run() },
        step: { up: () => m.singleStep() },
        exam: { up: () => m.examine(), down: () => m.examineNext() },
        dep: { up: () => m.deposit(), down: () => m.depositNext() },
        reset: { up: () => m.resetCpu(), down: () => m.clr() },
        prot: { up: () => m.protect(), down: () => m.unprotect() }
      }[s.id];
      if (act && act[pos]) act[pos]();
      this.app.onPanelAction(s.id, pos);
    }

    draw() {
      const c = this.ctx; if (!c) return;
      const m = this.m, L = this.app.leds || m.readLeds(), lv = this.lv;
      const k = m.running && !m.turbo ? 0.45 : (m.running ? 0.6 : 1);
      for (let i = 0; i < 16; i++) lv.addr[i] += (L.addr[i] - lv.addr[i]) * k;
      for (let i = 0; i < 8; i++) lv.data[i] += (L.data[i] - lv.data[i]) * k;
      for (const [n] of STATUS) lv.stat[n] = (lv.stat[n] || 0) + ((L.stat[n] || 0) - (lv.stat[n] || 0)) * k;
      lv.wait += (L.wait - lv.wait) * (m.power ? 1 : k); lv.hlda = L.hlda;
      c.drawImage(this.bg, 0, 0);
      const led = (x, y, b) => {
        c.drawImage(this.sprites.off, x - 4, y - 4);
        if (b > 0.004) {
          const a = Math.min(1, Math.pow(b, 0.55));
          c.globalAlpha = a; c.drawImage(this.sprites.on, x - 4, y - 4);
          c.globalAlpha = Math.min(1, b * 0.9); c.drawImage(this.sprites.glow, x - 8, y - 8);
          c.globalAlpha = 1;
        }
      };
      for (const [n, x] of STATUS) led(x, LY_ST, m.power ? lv.stat[n] : 0);
      for (let i = 0; i < 8; i++) led(DX[i], LY_ST, m.power ? lv.data[i] : 0);
      for (let i = 0; i < 16; i++) led(AX[i], LY_A, m.power ? lv.addr[i] : 0);
      led(93, LY_A, m.power ? lv.wait : 0); led(115, LY_A, m.power ? lv.hlda : 0);
      for (const s of this.switches) drawSwitch(c, s.x, s.y, this.switchPos(s));
      if (this.hold && !this.hold.open) {
        const p = Math.min(1, (performance.now() - this.hold.t0) / (this.app.settings.holdMs || 260));
        const s = this.hold.sw;
        c.fillStyle = P.yellow;
        for (let a = 0; a < 360 * p; a += 15) { const r = a * Math.PI / 180 - Math.PI / 2; c.fillRect(Math.round(s.x + Math.cos(r) * 11), Math.round(s.y + Math.sin(r) * 11), 1, 1); }
      }
      if (this.app.settings.readout) this.drawReadout();
    }

    drawReadout() {
      const m = this.m, t = this.app.t, A = A8.Asm;
      const now = performance.now();
      if (this._roT && now - this._roT < 120) return;
      this._roT = now;
      const sw = m.switches;
      let html;
      if (!m.power) html = `<span class="dim">${t('ro.off')}</span><span>${t('ro.sw')} <b>${A.splitOct(sw)}</b> · ${A.hex4(sw)}h</span>`;
      else if (m.running) {
        const mhz = (m.effectiveHz / 1e6).toFixed(2);
        html = `<span class="run">${m.cpu.halted ? 'HLT' : 'RUN'}</span><span>${mhz} MHz</span><span>${t('ro.sw')} <b>${A.splitOct(sw)}</b> · ${A.hex4(sw)}h</span>`;
      } else {
        const st = m.busS;
        const names = []; const ST = { 0x80: 'MEMR', 0x40: 'INP', 0x20: 'M1', 0x10: 'OUT', 0x08: 'HLTA', 0x04: 'STACK', 0x02: 'WO', 0x01: 'INT' };
        for (const b in ST) if (st & b) names.push(ST[b]);
        let dis = '';
        if (st === A8.Altair.ST.FETCH) dis = A.disasm(a => m.peek(a), m.busA, this.app.settings.radix === 'hex' ? 'hex' : 'oct').text;
        html = `<span class="wait">WAIT</span><span>A <b>${A.splitOct(m.busA)}</b> · ${A.hex4(m.busA)}h</span><span>D <b>${A.oct3(m.busD)}</b> · ${A.hex2(m.busD)}h</span><span class="dim">${names.join(' ')}</span>${dis ? `<span class="dis">${dis}</span>` : ''}<span>${t('ro.sw')} <b>${A.splitOct(sw)}</b></span>`;
      }
      if (html !== this._roHtml) { this.ro.innerHTML = html; this._roHtml = html; }
    }
  }

  PanelView.drawSwitch = drawSwitch;
  A8.PanelView = PanelView;
})(globalThis.A8 = globalThis.A8 || {});
