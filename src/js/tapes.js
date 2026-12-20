/*
 * Software library + tape builders.
 * A8.SOFTWARE (generated at build time) holds the assembly sources; they are
 * assembled in the browser with the built-in assembler.
 */
(function (A8) {
  'use strict';

  const cache = {};
  function build(id) {
    if (cache[id]) return cache[id];
    const sw = A8.SOFTWARE[id];
    if (!sw) throw new Error('no software ' + id);
    let src = sw.source;
    if (sw.symbols) src = Object.entries(sw.symbols).map(([k, v]) => `${k} EQU ${v}`).join('\n') + '\n' + src;
    const r = A8.Asm.assemble(src);
    if (r.errors.length) throw new Error(id + ': ' + r.errors.map(e => e.line + ' ' + e.msg).join('; '));
    cache[id] = r;
    return r;
  }

  const STAGE1 = {
    '2sioB': { stat: 0x12, data: 0x13, op: 0xD2 },
    '2sioA': { stat: 0x10, data: 0x11, op: 0xD2 },
    'sio': { stat: 0x00, data: 0x01, op: 0xDA },
    'acr': { stat: 0x06, data: 0x07, op: 0xDA }
  };
  function stage1(variant) {
    const v = STAGE1[variant];
    return [0x21, 0x1E, 0x00, 0xDB, v.stat, 0x0F, v.op, 0x03, 0x00, 0xDB, v.data, 0xB7, 0xCA, 0x03, 0x00, 0x47,
      0xDB, v.stat, 0x0F, v.op, 0x10, 0x00, 0xDB, v.data, 0x77, 0x23, 0x05, 0xC2, 0x10, 0x00];
  }
  function stage1Source(variant) {
    const v = STAGE1[variant];
    return A8.SOFTWARE.stage1.source.replace(/STAT/g, v.stat.toString(16).toUpperCase().padStart(2, '0') + 'H')
      .replace(/\bDATA\b/g, v.data.toString(16).toUpperCase().padStart(2, '0') + 'H')
      .replace(/WAITOP/g, v.op === 0xD2 ? '0D2H  ; JNC' : '0DAH  ; JC');
  }

  // Binary tape in the simulator loader format
  function binaryTape(segments, start, name) {
    const st2 = build('stage2').segments[0].data;
    const out = new Array(40).fill(0);
    out.push(st2.length);
    for (const b of st2) out.push(b);
    out.push(0, 0, 0, 0);
    for (const seg of segments) {
      for (let i = 0; i < seg.data.length; i += 64) {
        const chunk = seg.data.slice(i, i + 64);
        const addr = (seg.addr + i) & 0xffff;
        let ck = (addr & 0xff) + (addr >> 8);
        out.push(0x3C, chunk.length & 0xff, addr & 0xff, addr >> 8);
        for (const b of chunk) { out.push(b); ck += b; }
        out.push(ck & 0xff);
      }
    }
    out.push(0x78, start & 0xff, (start >> 8) & 0xff);
    for (let i = 0; i < 40; i++) out.push(0);
    return new A8.PaperTape(name, out, 'yellow');
  }

  // ASCII text tape (BASIC listing): leader, CR LF line ends, trailer
  function textTape(text, name) {
    const out = new Array(30).fill(0);
    for (const line of text.replace(/\r/g, '').split('\n')) {
      if (!line.length) continue;
      for (const ch of line) out.push(ch.charCodeAt(0) & 0x7f);
      out.push(0x0D, 0x0A, 0x00);
    }
    for (let i = 0; i < 30; i++) out.push(0);
    return new A8.PaperTape(name, out, 'pink');
  }

  // Cassette image of a BASIC program in the CSAVE format (built by tokenizing in a scratch machine is overkill;
  // instead cassette programs are produced by CSAVE inside the simulator). Binary cassettes use the loader format.
  function cassetteFromTape(tape) { return { name: tape.name, data: tape.data.slice() }; }

  // decode a binary tape for the viewer: returns array of labels per frame
  function annotate(data) {
    const lab = new Array(data.length).fill('');
    let i = 0;
    while (i < data.length && data[i] === 0) lab[i++] = 'leader';
    if (i < data.length && data[i] > 0 && data[i] < 0x80) {
      const n = data[i]; lab[i++] = 'len';
      for (let k = 0; k < n && i < data.length; k++) lab[i++] = 'loader';
      while (i < data.length) {
        if (data[i] === 0x3C && i + 3 < data.length) {
          const n2 = data[i + 1] || 256; lab[i] = 'sync'; lab[i + 1] = 'count'; lab[i + 2] = 'addr'; lab[i + 3] = 'addr';
          for (let k = 0; k < n2 && i + 4 + k < data.length; k++) lab[i + 4 + k] = 'data';
          if (i + 4 + n2 < data.length) lab[i + 4 + n2] = 'check';
          i += 5 + n2;
        } else if (data[i] === 0x78 && i + 2 < data.length) { lab[i] = 'end'; lab[i + 1] = 'start'; lab[i + 2] = 'start'; i += 3; }
        else { lab[i] = data[i] === 0 ? 'leader' : ''; i++; }
      }
    }
    return lab;
  }

  A8.Software = { build, stage1, stage1Source, binaryTape, textTape, cassetteFromTape, annotate, STAGE1 };
})(globalThis.A8 = globalThis.A8 || {});
