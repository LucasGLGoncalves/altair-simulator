/* Minimal PDF writer: one JPEG image per page (used for printer output). */
(function (A8) {
  'use strict';
  function dataUrlToBytes(url) {
    const b = atob(url.split(',')[1]); const u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  }
  // pages: [{canvas, wPt, hPt}]
  function makePdf(pages, title = 'Altair 8800') {
    const enc = new TextEncoder();
    const chunks = []; let len = 0; const offsets = [];
    const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); len += b.length; };
    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const objs = [];
    const nPages = pages.length;
    // object numbers: 1 catalog, 2 pages, 3 info, then per page: page, content, image
    const pageIds = pages.map((_, i) => 4 + i * 3);
    const addObj = (num, body) => { objs.push({ num, body }); };
    addObj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    addObj(2, `<< /Type /Pages /Kids [${pageIds.map(i => i + ' 0 R').join(' ')}] /Count ${nPages} >>`);
    addObj(3, `<< /Title (${title.replace(/[()\\]/g, '')}) /Producer (Altair 8800 Simulator) >>`);
    pages.forEach((p, i) => {
      const pid = pageIds[i], cid = pid + 1, iid = pid + 2;
      const jpg = dataUrlToBytes(p.canvas.toDataURL('image/jpeg', 0.88));
      const content = `q ${p.wPt} 0 0 ${p.hPt} 0 0 cm /Im0 Do Q`;
      addObj(pid, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.wPt} ${p.hPt}] /Resources << /XObject << /Im0 ${iid} 0 R >> >> /Contents ${cid} 0 R >>`);
      addObj(cid, { stream: enc.encode(content), dict: '' });
      addObj(iid, { stream: jpg, dict: `/Type /XObject /Subtype /Image /Width ${p.canvas.width} /Height ${p.canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode` });
    });
    objs.sort((a, b) => a.num - b.num);
    for (const o of objs) {
      offsets[o.num] = len;
      if (typeof o.body === 'string') push(`${o.num} 0 obj\n${o.body}\nendobj\n`);
      else { push(`${o.num} 0 obj\n<< ${o.body.dict} /Length ${o.body.stream.length} >>\nstream\n`); push(o.body.stream); push('\nendstream\nendobj\n'); }
    }
    const xref = len, n = objs.length + 1;
    let x = `xref\n0 ${n}\n0000000000 65535 f \n`;
    for (let i = 1; i < n; i++) x += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    push(x);
    push(`trailer\n<< /Size ${n} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(chunks, { type: 'application/pdf' });
  }
  A8.makePdf = makePdf;
})(globalThis.A8 = globalThis.A8 || {});
