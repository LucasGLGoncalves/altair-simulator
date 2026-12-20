/*
 * Builds manual.html: four languages in one document, a table of contents, a language switch
 * and PDF / print buttons. Placeholders inside the content files:
 *   {{LISTING:id[:hex]}}  assembled listing of a program in src/software (octal by default)
 *   {{CODE:name}}         shared code block from manual/code.js
 *   {{OPCODES}}           full 8080 opcode table        {{ASCII}}  ASCII table
 *   {{LOADER:variant}}    stage-1 loader bytes (octal / binary switch settings)
 */
const fs = require('fs'), path = require('path');
module.exports = function ({ fontB64 }) {
  const ROOT = path.join(__dirname, '..');
  global.A8 = global.A8 || {};
  for (const f of ['src/js/asm8080.js', 'src/js/software_src.js']) require(path.join(ROOT, f));
  global.A8.PaperTape = function (n, d) { this.name = n; this.data = d; };
  require(path.join(ROOT, 'src/js/tapes.js'));
  const A = A8.Asm;
  const CODE = require('./code.js');
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  function listing(id, mode) {
    let src = CODE[id] ? CODE[id] : A8.SOFTWARE[id].source;
    const r = A.assemble(src);
    if (r.errors.length) throw new Error('manual listing ' + id + ': ' + JSON.stringify(r.errors));
    return `<pre class="code listing">${esc(A.formatListing(r, mode || 'oct'))}</pre>`;
  }
  function opcodes() {
    let rows = '';
    for (let hi = 0; hi < 16; hi++) {
      rows += '<tr><th>' + hi.toString(16).toUpperCase() + 'x</th>';
      for (let lo = 0; lo < 16; lo++) {
        const op = hi * 16 + lo, d = A.DIS[op];
        const m = d.m.replace('#w', 'a16').replace('#b', 'd8');
        rows += `<td title="${A.oct3(op)}"><b>${A.hex2(op)}</b><br>${esc(m)}</td>`;
      }
      rows += '</tr>';
    }
    let head = '<tr><th></th>' + Array.from({ length: 16 }, (_, i) => '<th>x' + i.toString(16).toUpperCase() + '</th>').join('') + '</tr>';
    // octal table (the 8080 is organised in octal: 2-3-3 bit fields)
    let orows = '';
    for (let a = 0; a < 4; a++) for (let b = 0; b < 8; b++) {
      orows += `<tr><th>${a}${b}x</th>`;
      for (let c = 0; c < 8; c++) { const op = a * 64 + b * 8 + c, d = A.DIS[op]; orows += `<td><b>${A.oct3(op)}</b><br>${esc(d.m.replace('#w', 'a16').replace('#b', 'd8'))}</td>`; }
      orows += '</tr>';
    }
    const ohead = '<tr><th></th>' + Array.from({ length: 8 }, (_, i) => '<th>..' + i + '</th>').join('') + '</tr>';
    return `<div class="tblwrap"><table class="ops">${head}${rows}</table></div><div class="tblwrap"><table class="ops oct">${ohead}${orows}</table></div>`;
  }
  function ascii() {
    let t = '<div class="tblwrap"><table class="ascii"><tr><th>Dec</th><th>Oct</th><th>Hex</th><th>Chr</th><th>Dec</th><th>Oct</th><th>Hex</th><th>Chr</th><th>Dec</th><th>Oct</th><th>Hex</th><th>Chr</th><th>Dec</th><th>Oct</th><th>Hex</th><th>Chr</th></tr>';
    const ctl = ['NUL', 'SOH', 'STX', 'ETX', 'EOT', 'ENQ', 'ACK', 'BEL', 'BS', 'HT', 'LF', 'VT', 'FF', 'CR', 'SO', 'SI', 'DLE', 'DC1', 'DC2', 'DC3', 'DC4', 'NAK', 'SYN', 'ETB', 'CAN', 'EM', 'SUB', 'ESC', 'FS', 'GS', 'RS', 'US'];
    for (let r = 0; r < 32; r++) {
      t += '<tr>';
      for (let c = 0; c < 4; c++) { const v = c * 32 + r; const ch = v < 32 ? ctl[v] : v === 32 ? 'SP' : v === 127 ? 'DEL' : esc(String.fromCharCode(v)); t += `<td>${v}</td><td>${A.oct3(v)}</td><td>${A.hex2(v)}</td><td><b>${ch}</b></td>`; }
      t += '</tr>';
    }
    return t + '</table></div>';
  }
  function loader(v) {
    const b = A8.Software.stage1(v);
    let rows = b.map((x, i) => `<tr><td>${A.splitOct(i)}</td><td><b>${A.oct3(x)}</b></td><td class="sw">${x.toString(2).padStart(8, '0').replace(/(..)(...)(...)/, '$1 $2 $3').replace(/1/g, '▲').replace(/0/g, '▽')}</td><td>${A.hex2(x)}</td></tr>`).join('');
    return `<div class="tblwrap"><table class="loader"><tr><th>A</th><th>OCT</th><th>A7 … A0</th><th>HEX</th></tr>${rows}</table></div>`;
  }
  function expand(html) {
    return html.replace(/\{\{LISTING:([a-z0-9_]+)(?::(hex|oct))?\}\}/g, (_, id, m) => listing(id, m))
      .replace(/\{\{CODE:([a-z0-9_]+)\}\}/g, (_, id) => `<pre class="code">${esc(CODE[id].trim())}</pre>`)
      .replace(/\{\{OPCODES\}\}/g, opcodes).replace(/\{\{ASCII\}\}/g, ascii)
      .replace(/\{\{LOADER:([a-zA-Z0-9]+)\}\}/g, (_, v) => loader(v));
  }

  const langs = ['pt', 'en', 'de', 'fr'];
  const names = { pt: 'Português (BR)', en: 'English', de: 'Deutsch', fr: 'Français' };
  const ui = {
    pt: { toc: 'Sumário', pdf: 'Baixar PDF', print: 'Imprimir', title: 'Manual do Altair 8800', sub: 'Operação, periféricos, fita perfurada, linguagem de máquina, assembly 8080 e BASIC' },
    en: { toc: 'Contents', pdf: 'Download PDF', print: 'Print', title: 'Altair 8800 Manual', sub: 'Operation, peripherals, paper tape, machine language, 8080 assembly and BASIC' },
    de: { toc: 'Inhalt', pdf: 'PDF herunterladen', print: 'Drucken', title: 'Altair-8800-Handbuch', sub: 'Bedienung, Peripherie, Lochstreifen, Maschinensprache, 8080-Assembler und BASIC' },
    fr: { toc: 'Sommaire', pdf: 'Télécharger le PDF', print: 'Imprimer', title: 'Manuel de l’Altair 8800', sub: 'Utilisation, périphériques, ruban perforé, langage machine, assembleur 8080 et BASIC' }
  };
  const sections = {};
  for (const l of langs) {
    const f = path.join(__dirname, 'content', l + '.html');
    let html = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '<h1 id="x">…</h1>';
    html = expand(html);
    // ids per language
    html = html.replace(/<h([12]) id="([^"]+)"/g, (_, n, id) => `<h${n} id="${l}-${id}"`);
    const toc = [];
    html.replace(/<h([12]) id="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g, (_, n, id, t) => { toc.push({ n, id, t: t.replace(/<[^>]+>/g, '') }); });
    sections[l] = { html, toc };
  }
  const tocHtml = l => sections[l].toc.map(x => `<li class="l${x.n}"><a href="#${x.id}">${x.t}</a></li>`).join('');
  const css = fs.readFileSync(path.join(__dirname, 'manual.css'), 'utf8').replace('__FONT__', fontB64);
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Altair 8800 — Manual</title>
<style>${css}</style>
</head>
<body>
<header class="bar">
  <span class="brand">ALTAIR 8800 · MANUAL</span>
  <nav class="langsel" aria-label="Language">${langs.map(l => `<button data-l="${l}">${names[l]}</button>`).join('')}</nav>
  <span class="sp"></span>
  ${langs.map(l => `<span class="lang-only" data-l="${l}"><a class="btn" data-pdf href="manual-${l}.pdf" download>${ui[l].pdf}</a> <button class="btn" onclick="window.print()">${ui[l].print}</button></span>`).join('')}
</header>
${langs.map(l => `<div class="book lang-only" data-l="${l}" lang="${{ pt: 'pt-BR', en: 'en', de: 'de', fr: 'fr' }[l]}">
  <aside class="toc"><div class="stamp">${ui[l].toc}</div><ol>${tocHtml(l)}</ol></aside>
  <main class="page">
    <div class="cover"><div class="stamp big">ALTAIR 8800</div><h1 class="ctitle">${ui[l].title}</h1><p class="csub">${ui[l].sub}</p></div>
    ${sections[l].html}
  </main>
</div>`).join('\n')}
<script>
(function(){
  var langs=['pt','en','de','fr'];
  function pick(){ var h=(location.hash||'').replace('#',''); var l=h.slice(0,2); if(langs.indexOf(l)<0){ l=(navigator.language||'en').slice(0,2); if(langs.indexOf(l)<0) l='en'; } return {l:l, anchor: h.length>2? h : null}; }
  function show(l){ document.documentElement.lang={pt:'pt-BR',en:'en',de:'de',fr:'fr'}[l]; document.body.setAttribute('data-lang',l);
    var bs=document.querySelectorAll('.langsel button'); for(var i=0;i<bs.length;i++) bs[i].classList.toggle('on', bs[i].getAttribute('data-l')===l);
    var t=document.querySelector('.book[data-l="'+l+'"] .ctitle'); if(t) document.title=t.textContent; }
  var p=pick(); show(p.l);
  if(location.protocol==='blob:'||location.protocol==='file:'){ var as=document.querySelectorAll('[data-pdf]'); for(var j=0;j<as.length;j++){ (function(a){ a.removeAttribute('download'); a.addEventListener('click',function(e){ if(location.protocol==='blob:'){ e.preventDefault(); window.print(); } }); })(as[j]); } }
  document.querySelector('.langsel').addEventListener('click',function(e){ var l=e.target.getAttribute('data-l'); if(l){ history.replaceState(null,'','#'+l); show(l); window.scrollTo(0,0);} });
  window.addEventListener('hashchange',function(){ var q=pick(); show(q.l); });
})();
</script>
</body>
</html>`;
};
