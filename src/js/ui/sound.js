/* Tiny synthesized sound effects (WebAudio): switch clicks, teletype, printer, bell, cassette. */
(function (A8) {
  'use strict';
  let ctx = null, master = null;
  const S = {
    enabled: true, volume: 0.5,
    init() {
      if (ctx || typeof AudioContext === 'undefined') return;
      try { ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = this.volume; master.connect(ctx.destination); } catch (e) { ctx = null; }
    },
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); },
    noise(dur, freq, q, gain, type = 'bandpass') {
      const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = gain;
      src.connect(f); f.connect(g); g.connect(master); src.start();
    },
    tone(freq, dur, gain, type = 'square') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(gain, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      o.connect(g); g.connect(master); o.start(); o.stop(ctx.currentTime + dur + 0.02);
    },
    play(kind) {
      if (!this.enabled) return;
      this.init(); if (!ctx) return; this.resume();
      const now = performance.now();
      if (kind === 'tty' && this._ttyT && now - this._ttyT < 35) return;
      if (kind === 'prn' && this._prnT && now - this._prnT < 25) return;
      switch (kind) {
        case 'click': this.noise(0.03, 3200, 2.5, 0.9); this.noise(0.05, 900, 3, 0.5); break;
        case 'clickSoft': this.noise(0.025, 2600, 2, 0.4); break;
        case 'touch': this.noise(0.012, 5000, 3, 0.12); break;
        case 'open': this.noise(0.02, 1500, 4, 0.12); break;
        case 'tty': this._ttyT = now; this.noise(0.035, 1800, 1.4, 0.55); this.noise(0.02, 400, 2, 0.4, 'lowpass'); break;
        case 'prn': this._prnT = now; this.noise(0.02, 4200, 6, 0.35); break;
        case 'punch': this.noise(0.03, 2400, 2, 0.4); break;
        case 'bell': this.tone(1760, 0.5, 0.25, 'triangle'); this.tone(2637, 0.35, 0.08, 'sine'); break;
        case 'key': this.noise(0.018, 3800, 2, 0.25); break;
        case 'beep': this.tone(880, 0.12, 0.12); break;
        case 'disk': this.noise(0.04, 300, 4, 0.5); break;
      }
    }
  };
  A8.Sound = S;
})(globalThis.A8 = globalThis.A8 || {});
