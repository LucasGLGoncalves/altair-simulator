/* Pixel-art helpers: palette, bitmap fonts (5x7 and 3x5), sprites and primitives. */
(function (A8) {
  'use strict';

  const PAL = {
    ink: '#3d3530', paper: '#d6d3b5', paper2: '#c9c5a3', paperDark: '#a9a483',
    desk0: '#17161b', desk1: '#211f27', desk2: '#2b2933', desk3: '#3a3743', line: '#4d4958',
    cream: '#e9e4d4', text: '#d8d3c0', dim: '#8d8878',
    red: '#b6463a', red2: '#d55c4c', green: '#5c7a3e', green2: '#7d9c52', yellow: '#c9a227', blue: '#3e5f92',
    frame: '#3d5d90', frameHi: '#6385bb', frameLo: '#243a5e', frameDk: '#16253f',
    face: '#222127', faceHi: '#33323a', faceLo: '#111015', label: '#ebe6d5',
    ledOff: '#55201b', ledRim: '#260c0a', ledOn: '#ff5a3e', ledHot: '#ffd7b8',
    chrome0: '#f1eee6', chrome1: '#cfccc3', chrome2: '#9e9b94', chrome3: '#5f5d59', chrome4: '#2b2a2d',
    metal0: '#d9d6cb', metal1: '#bdbaaf', metal2: '#a9a69b', metal3: '#7b786f'
  };

  // ---- 5x7 font (ASCII 32..126), stored column-wise, LSB = top row
  const F5 = [];
  (function () {
    const h = A8.FONT5X7_HEX;
    for (let i = 0; i < 95; i++) {
      const cols = [];
      for (let k = 0; k < 5; k++) cols.push(parseInt(h.substr((i * 5 + k) * 2, 2), 16));
      F5.push(cols);
    }
  })();

  // ---- 3x5 font for panel labels
  const F3 = {'A': '.#.#.#####.##.#', 'B': '##.#.###.#.###.', 'C': '.###..#..#...##', 'D': '##.#.##.##.###.', 'E': '####..##.#..###', 'F': '####..##.#..#..', 'G': '.###..#.##.#.##', 'H': '#.##.#####.##.#', 'I': '###.#..#..#.###', 'J': '..#..#..##.#.#.', 'K': '#.##.###.#.##.#', 'L': '#..#..#..#..###', 'M': '#.########.##.#', 'N': '##.#.##.##.##.#', 'O': '.#.#.##.##.#.#.', 'P': '##.#.###.#..#..', 'Q': '.#.#.##.###..##', 'R': '##.#.###.#.##.#', 'S': '.###...#...###.', 'T': '###.#..#..#..#.', 'U': '#.##.##.##.####', 'V': '#.##.##.##.#.#.', 'W': '#.##.########.#', 'X': '#.##.#.#.#.##.#', 'Y': '#.##.#.#..#..#.', 'Z': '###..#.#.#..###', '0': '####.##.##.####', '1': '.#.##..#..#.###', '2': '##...#.#.#..###', '3': '##...#.#...###.', '4': '#.##.####..#..#', '5': '####..##...###.', '6': '.###..####.####', '7': '###..#.#..#..#.', '8': '####.#####.####', '9': '####.####..###.', '.': '.............#.', '-': '......###......', '/': '..#..#.#.#..#..', ' ': '...............', ':': '....#.....#....'};

  const atlasCache = new Map();
  function atlas5(color) {
    let a = atlasCache.get(color);
    if (a) return a;
    a = document.createElement('canvas'); a.width = 95 * 6; a.height = 8;
    const c = a.getContext('2d'); c.fillStyle = color;
    for (let i = 0; i < 95; i++) for (let x = 0; x < 5; x++) for (let y = 0; y < 8; y++) if ((F5[i][x] >> y) & 1) c.fillRect(i * 6 + x, y, 1, 1);
    atlasCache.set(color, a);
    return a;
  }

  const Px = {
    PAL, F5, F3,
    // 5x7 text; cell w=6
    text(ctx, s, x, y, color, cell = 6) {
      const a = atlas5(color);
      for (let i = 0; i < s.length; i++) {
        let c = s.charCodeAt(i);
        if (c < 32 || c > 126) c = 63;
        ctx.drawImage(a, (c - 32) * 6, 0, 5, 8, x + i * cell, y, 5, 8);
      }
    },
    glyph(ctx, code, x, y, color, sx = 1, sy = 1) {
      const a = atlas5(color);
      if (code < 32 || code > 126) code = 32;
      ctx.drawImage(a, (code - 32) * 6, 0, 5, 8, x, y, 5 * sx, 8 * sy);
    },
    text3(ctx, s, x, y, color) {
      ctx.fillStyle = color;
      for (let i = 0; i < s.length; i++) {
        const g = F3[s[i].toUpperCase()] || F3[' '];
        for (let p = 0; p < 15; p++) if (g[p] === '#') ctx.fillRect(x + i * 4 + (p % 3), y + ((p / 3) | 0), 1, 1);
      }
    },
    width3(s) { return s.length * 4 - 1; },
    text3c(ctx, s, cx, y, color) { this.text3(ctx, s, Math.round(cx - this.width3(s) / 2), y, color); },
    rect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); },
    hline(ctx, x0, x1, y, c) { ctx.fillStyle = c; ctx.fillRect(Math.min(x0, x1), y, Math.abs(x1 - x0) + 1, 1); },
    vline(ctx, x, y0, y1, c) { ctx.fillStyle = c; ctx.fillRect(x, Math.min(y0, y1), 1, Math.abs(y1 - y0) + 1); },
    frame(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h); },
    bevel(ctx, x, y, w, h, hi, lo) { ctx.fillStyle = hi; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillStyle = lo; ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x + w - 1, y, 1, h); },
    disc(ctx, cx, cy, r, c) {
      ctx.fillStyle = c;
      for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y + r * 0.8)); ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
    },
    ring(ctx, cx, cy, r, c) {
      ctx.fillStyle = c;
      for (let a = 0; a < 360; a += 4) { const x = Math.round(cx + Math.cos(a * Math.PI / 180) * r), y = Math.round(cy + Math.sin(a * Math.PI / 180) * r); ctx.fillRect(x, y, 1, 1); }
    },
    dither(ctx, x, y, w, h, c, step = 2) { ctx.fillStyle = c; for (let j = 0; j < h; j++) for (let i = (j % 2); i < w; i += step) ctx.fillRect(x + i, y + j, 1, 1); },
    noise(ctx, x, y, w, h, c, density, seed = 1) {
      ctx.fillStyle = c; let s = seed;
      const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (rnd() < density) ctx.fillRect(x + i, y + j, 1, 1);
    },
    canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; },
    // fit a fixed-size canvas into a box, integer scale when large enough
    fit(canvas, W, H, bw, bh) {
      let s = Math.min(bw / W, bh / H);
      if (s >= 2) s = Math.floor(s); else if (s >= 1) s = Math.floor(s * 4) / 4;
      s = Math.max(0.25, s);
      canvas.style.width = Math.round(W * s) + 'px'; canvas.style.height = Math.round(H * s) + 'px';
      return s;
    }
  };
  A8.Px = Px;
})(globalThis.A8 = globalThis.A8 || {});
