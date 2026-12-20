/*
 * Builds workbooks.html: five workbooks (front panel, machine language, 8080 assembly, BASIC,
 * punched tape) in four languages, one document. The page shows one workbook in one language,
 * chosen by the hash: #pt-panel, #en-basic ...
 *
 * Content: workbooks/content/<book>.js exports
 *   { title:{pt,en,de,fr}, sub:{..}, chapters:[ { id, title:{..}, teach:{..html}, exercises:[ ex ] } ] }
 * An exercise: { id, t:{..} title, q:{..} statement html, a:{..} answer html,
 *   asm | basic | steps | tape  (the solution, rendered in the answer), view:'oct'|'hex',
 *   show: {..} optional data drawn under the statement (tape bytes, a listing to decode),
 *   check: {...} used by tests/workbook_test.js }
 * Placeholders in html: {{TAPE:text}} draws the ASCII text as tape; {{TAPEB:hex bytes}} draws bytes.
 */
const fs = require('fs'), path = require('path');
const BOOKS = ['panel', 'machine', 'asm', 'basic', 'tape'];
const LANGS = ['pt', 'en', 'de', 'fr'];

function load() {
  const books = {};
  for (const b of BOOKS) { const f = path.join(__dirname, 'content', b + '.js'); if (fs.existsSync(f)) { delete require.cache[require.resolve(f)]; books[b] = require(f); } }
  return books;
}

module.exports = function ({ fontB64 }) {
  const ROOT = path.join(__dirname, '..');
  global.A8 = global.A8 || {};
  for (const f of ['src/js/asm8080.js']) require(path.join(ROOT, f));
  const A = A8.Asm;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const books = load();

  const UI = {
    pt: { ex: 'Exercício', show: 'Ver a resposta', answer: 'Resposta', all: 'Mostrar todas as respostas', none: 'Esconder as respostas', toc: 'Sumário', pdf: 'Baixar PDF', print: 'Imprimir', book: 'Caderno', step: 'Passo', action: 'Ação', sw: 'Chaves A15 … A0', oct: 'Octal', note: 'O que acontece', tapeCap: 'Fita (o primeiro quadro à esquerda)', frames: 'quadros', series: 'CADERNO DE EXERCÍCIOS', manual: 'Manual' },
    en: { ex: 'Exercise', show: 'Show the answer', answer: 'Answer', all: 'Show all answers', none: 'Hide the answers', toc: 'Contents', pdf: 'Download PDF', print: 'Print', book: 'Workbook', step: 'Step', action: 'Action', sw: 'Switches A15 … A0', oct: 'Octal', note: 'What happens', tapeCap: 'Tape (first frame on the left)', frames: 'frames', series: 'WORKBOOK', manual: 'Manual' },
    de: { ex: 'Übung', show: 'Lösung zeigen', answer: 'Lösung', all: 'Alle Lösungen zeigen', none: 'Lösungen verbergen', toc: 'Inhalt', pdf: 'PDF herunterladen', print: 'Drucken', book: 'Übungsheft', step: 'Schritt', action: 'Aktion', sw: 'Schalter A15 … A0', oct: 'Oktal', note: 'Was passiert', tapeCap: 'Streifen (erstes Feld links)', frames: 'Felder', series: 'ÜBUNGSHEFT', manual: 'Handbuch' },
    fr: { ex: 'Exercice', show: 'Voir la réponse', answer: 'Réponse', all: 'Afficher toutes les réponses', none: 'Masquer les réponses', toc: 'Sommaire', pdf: 'Télécharger le PDF', print: 'Imprimer', book: 'Cahier', step: 'Étape', action: 'Action', sw: 'Interrupteurs A15 … A0', oct: 'Octal', note: 'Ce qui se passe', tapeCap: 'Ruban (première trame à gauche)', frames: 'trames', series: 'CAHIER D’EXERCICES', manual: 'Manuel' }
  };
  const NAMES = { pt: 'Português (BR)', en: 'English', de: 'Deutsch', fr: 'Français' };

  // ---------- drawings
  function tapeSvg(bytes, opts = {}) {
    const fw = 14, h = 66, pad = 10, n = bytes.length, w = n * fw + pad * 2;
    let s = `<svg class="tapesvg" viewBox="0 0 ${w} ${h + 16}" width="${Math.round(Math.min(w * 1.7, 3000))}" role="img" aria-label="tape">`;
    s += `<rect x="0" y="4" width="${w}" height="${h}" rx="2" fill="#ecd88a" stroke="#b9a45a"/>`;
    const rows = [0, 1, 2, -1, 3, 4, 5, 6, 7];
    bytes.forEach((v, i) => {
      const cx = pad + i * fw + fw / 2;
      rows.forEach((b, r) => {
        const cy = 4 + 7 + r * 6.5;
        if (b < 0) s += `<circle cx="${cx}" cy="${cy}" r="1.3" fill="#2a241c"/>`;
        else if ((v >> b) & 1) s += `<circle cx="${cx}" cy="${cy}" r="2.6" fill="#2a241c"/>`;
      });
      if (opts.labels) s += `<text x="${cx}" y="${h + 14}" font-size="6.5" text-anchor="middle" fill="#6b5a3a">${i + 1}</text>`;
    });
    return s + '</svg>';
  }
  const tapeFig = (bytes, lang) => `<figure class="tapefig"><div class="tapescroll">${tapeSvg(bytes, { labels: true })}</div><figcaption>${UI[lang].tapeCap} · ${bytes.length} ${UI[lang].frames} · ${'canal 1 = bit 0'.replace('canal', { pt: 'canal', en: 'channel', de: 'Spur', fr: 'canal' }[lang])}</figcaption></figure>`;
  const swRow = (v, bits = 16) => {
    let s = '<span class="swr">';
    for (let b = bits - 1; b >= 0; b--) { s += `<i class="${(v >> b) & 1 ? 'u' : 'd'}"></i>`; if (b && b % 3 === 0) s += '<b></b>'; }
    return s + '</span>';
  };
  const oct16 = v => A.splitOct(v), oct8 = v => A.oct3(v);
  // front-panel steps: [action, value?, note?]
  const ACT = { ADDR: 'A15–A0', EXAM: 'EXAMINE', EXN: 'EXAMINE NEXT', DEP: 'DEPOSIT', DEPN: 'DEPOSIT NEXT', RUN: 'RUN', STOP: 'STOP', STEP: 'SINGLE STEP', RESET: 'RESET', CLR: 'CLR', PROT: 'PROTECT', UNPROT: 'UNPROTECT', SENSE: 'A15–A8 (SENSE)', ON: 'POWER ON', OFF: 'POWER OFF', DATA: 'A7–A0', LOOK: '👁' };
  function stepsTable(steps, lang) {
    const u = UI[lang];
    let rows = '', n = 0;
    for (const st of steps) {
      const [act, val, note] = st;
      const notes = note && typeof note === 'object' ? (note[lang] || note.en || '') : (note || '');
      let sw = '', oc = '';
      if (act === 'ADDR') { sw = swRow(val, 16); oc = oct16(val); }
      else if (act === 'DEP' || act === 'DEPN' || act === 'DATA') { if (val !== undefined) { sw = swRow(val, 8); oc = oct8(val); } }
      else if (act === 'SENSE') { sw = swRow(val, 8); oc = oct8(val); }
      const label = act === 'LOOK' ? ({ pt: 'Observe', en: 'Look', de: 'Beobachten', fr: 'Observez' })[lang] : (act === 'DEP' || act === 'DEPN') && val !== undefined ? 'A7–A0 + ' + ACT[act] : ACT[act];
      rows += `<tr><td>${++n}</td><td><b>${label}</b></td><td>${sw}</td><td class="oc">${oc}</td><td>${notes}</td></tr>`;
    }
    return `<div class="tblwrap"><table class="steps"><tr><th>${u.step}</th><th>${u.action}</th><th>${u.sw}</th><th>${u.oct}</th><th>${u.note}</th></tr>${rows}</table></div>`;
  }
  function listing(src, mode) {
    const r = A.assemble(src);
    if (r.errors.length) throw new Error('workbook listing: ' + JSON.stringify(r.errors) + '\n' + src);
    return `<pre class="code listing">${esc(A.formatListing(r, mode || 'oct'))}</pre>`;
  }
  const L = (o, l) => (o && typeof o === 'object') ? (o[l] !== undefined ? o[l] : o.en) : (o || '');
  const parseOct = t => { const p = t.trim().split(/\s+/); return p.length > 1 ? { v: (parseInt(p[0], 8) << 8) | parseInt(p[1], 8), bits: 16 } : { v: parseInt(p[0], 8), bits: 8 }; };
  const ledRow = (v, bits) => { let s = '<span class="ledr">'; for (let b = bits - 1; b >= 0; b--) { s += `<i class="${(v >> b) & 1 ? 'on' : ''}"></i>`; if (b && b % 3 === 0 && !(bits === 16 && b === 8 ? false : false)) s += '<b></b>'; } return s + '</span>'; };
  const tx = (html, l) => String(html)
    .replace(/\{\{LEDS:([0-7 ]+)\}\}/g, (_, t) => { const o = parseOct(t); return ledRow(o.v, o.bits); })
    .replace(/\{\{SWS:([0-7 ]+)\}\}/g, (_, t) => { const o = parseOct(t); return swRow(o.v, o.bits); })
    .replace(/\{\{TAPE:([^}]*)\}\}/g, (_, t) => tapeFig(Array.from(t.replace(/\\r/g, '\r').replace(/\\n/g, '\n')).map(c => c.charCodeAt(0)), l))
    .replace(/\{\{TAPEB:([^}]*)\}\}/g, (_, t) => tapeFig(t.trim().split(/\s+/).map(x => parseInt(x, 16)), l));

  function exercise(ex, l, num) {
    const u = UI[l];
    let show = '';
    if (ex.show) {
      if (ex.show.tape) show += tapeFig(ex.show.tape, l);
      if (ex.show.listing) show += listing(ex.show.listing, ex.show.mode);
      if (ex.show.bytes) show += `<pre class="code">${esc(ex.show.bytes)}</pre>`;
      if (ex.show.code) show += `<pre class="code">${esc(ex.show.code.trim())}</pre>`;
    }
    let sol = '';
    if (ex.steps) sol += stepsTable(ex.steps, l);
    if (ex.asm) sol += ex.view === 'src' ? `<pre class="code">${esc(ex.asm.trim())}</pre>` : listing(ex.asm, ex.view || 'oct');
    if (ex.basic) sol += `<pre class="code">${esc(ex.basic.trim())}</pre>`;
    if (ex.run) sol += `<pre class="code run">${esc(L(ex.run, l).trim())}</pre>`;
    if (ex.tapeAns) sol += tapeFig(ex.tapeAns, l);
    return `<section class="ex" id="${l}-${ex.id}">
<h3><span class="exn">${u.ex} ${num}</span> ${L(ex.t, l)}</h3>
<div class="q">${tx(L(ex.q, l), l)}</div>${show}
<details class="ans"><summary>${u.show}</summary><div class="a"><div class="stamp small">${u.answer}</div>${tx(L(ex.a, l), l)}${sol}${ex.after ? tx(L(ex.after, l), l) : ''}</div></details>
</section>`;
  }

  const out = {};
  for (const b of BOOKS) {
    const B = books[b]; if (!B) continue;
    out[b] = {};
    for (const l of LANGS) {
      const toc = [];
      let html = `<div class="cover"><div class="stamp big">${UI[l].series}</div><h1 class="ctitle">${L(B.title, l)}</h1><p class="csub">${L(B.sub, l)}</p></div>`;
      if (B.intro) html += `<div class="intro">${tx(L(B.intro, l), l)}</div>`;
      B.chapters.forEach((c, ci) => {
        const id = `${l}-${b}-${c.id}`;
        toc.push(`<li class="l2"><a href="#${id}">${ci + 1}. ${L(c.title, l)}</a></li>`);
        html += `<h2 id="${id}">${ci + 1}. ${L(c.title, l)}</h2>${tx(L(c.teach, l), l)}`;
        c.exercises.forEach((ex, ei) => { html += exercise(ex, l, `${ci + 1}.${ei + 1}`); });
      });
      out[b][l] = { html, toc: toc.join('') };
    }
  }
  const css = fs.readFileSync(path.join(ROOT, 'manual/manual.css'), 'utf8').replace('__FONT__', fontB64) + '\n' + fs.readFileSync(path.join(__dirname, 'workbook.css'), 'utf8');
  const present = BOOKS.filter(b => out[b]);
  const titles = {}; for (const b of present) titles[b] = {}; for (const b of present) for (const l of LANGS) titles[b][l] = L(books[b].title, l);
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Altair 8800 — Workbooks</title>
<style>${css}</style>
</head>
<body class="wb">
<header class="bar">
  <span class="brand">ALTAIR 8800 · <span class="wbname"></span></span>
  <nav class="booksel" aria-label="Workbook">${present.map(b => LANGS.map(l => `<button class="lang-only" data-l="${l}" data-b="${b}">${titles[b][l]}</button>`).join('')).join('')}</nav>
  <span class="sp"></span>
  <nav class="langsel" aria-label="Language">${LANGS.map(l => `<button data-l="${l}">${l.toUpperCase()}</button>`).join('')}</nav>
  ${LANGS.map(l => `<span class="lang-only" data-l="${l}"><button class="btn" data-all>${UI[l].all}</button> <a class="btn" data-pdf href="#" download>${UI[l].pdf}</a> <button class="btn" onclick="window.print()">${UI[l].print}</button></span>`).join('')}
</header>
${present.map(b => LANGS.map(l => `<div class="book wbook" data-l="${l}" data-b="${b}" lang="${{ pt: 'pt-BR', en: 'en', de: 'de', fr: 'fr' }[l]}">
  <aside class="toc"><div class="stamp">${UI[l].toc}</div><ol>${out[b][l].toc}</ol></aside>
  <main class="page">${out[b][l].html}</main>
</div>`).join('\n')).join('\n')}
<script>
(function(){
  var langs=${JSON.stringify(LANGS)}, books=${JSON.stringify(present)}, titles=${JSON.stringify(titles)};
  var UI=${JSON.stringify(Object.fromEntries(LANGS.map(l => [l, { all: UI[l].all, none: UI[l].none }])))};
  var cur={l:'pt',b:books[0]};
  function parse(){ var h=(location.hash||'').replace('#',''); var p=h.split('-'); var l=p[0], b=p[1];
    if(langs.indexOf(l)<0){ l=(navigator.language||'en').slice(0,2); if(langs.indexOf(l)<0) l='en'; }
    if(books.indexOf(b)<0) b=cur.b||books[0]; return {l:l,b:b,anchor:p.length>2?h:null}; }
  function show(l,b){ cur={l:l,b:b}; document.documentElement.lang={pt:'pt-BR',en:'en',de:'de',fr:'fr'}[l];
    document.body.setAttribute('data-lang',l); document.body.setAttribute('data-book',b);
    var bs=document.querySelectorAll('.langsel button'); for(var i=0;i<bs.length;i++) bs[i].classList.toggle('on', bs[i].getAttribute('data-l')===l);
    var ks=document.querySelectorAll('.booksel button'); for(var j=0;j<ks.length;j++) ks[j].classList.toggle('on', ks[j].getAttribute('data-b')===b);
    var ws=document.querySelectorAll('.wbook'); for(var w=0;w<ws.length;w++) ws[w].classList.toggle('cur', ws[w].getAttribute('data-l')===l && ws[w].getAttribute('data-b')===b);
    document.querySelector('.wbname').textContent=titles[b][l]; document.title='Altair 8800 — '+titles[b][l];
    var p=document.querySelectorAll('[data-pdf]'); for(var k=0;k<p.length;k++) p[k].setAttribute('href','workbook-'+b+'-'+l+'.pdf'); }
  var q=parse(); show(q.l,q.b); if(q.anchor){ var el=document.getElementById(q.anchor); if(el) el.scrollIntoView(); }
  function go(l,b){ history.replaceState(null,'','#'+l+'-'+b); show(l,b); window.scrollTo(0,0); }
  document.querySelector('.langsel').addEventListener('click',function(e){ var l=e.target.getAttribute('data-l'); if(l) go(l,cur.b); });
  document.querySelector('.booksel').addEventListener('click',function(e){ var b=e.target.getAttribute('data-b'); if(b) go(cur.l,b); });
  window.addEventListener('hashchange',function(){ var r=parse(); show(r.l,r.b); });
  var open=false; var alls=document.querySelectorAll('[data-all]');
  for(var a=0;a<alls.length;a++) alls[a].addEventListener('click',function(){ open=!open;
    var ds=document.querySelectorAll('.wbook[data-l="'+cur.l+'"][data-b="'+cur.b+'"] details.ans'); for(var i=0;i<ds.length;i++) ds[i].open=open;
    for(var k=0;k<alls.length;k++) alls[k].textContent=open?UI[cur.l].none:UI[cur.l].all; });
  window.addEventListener('beforeprint',function(){ var ds=document.querySelectorAll('details.ans'); for(var i=0;i<ds.length;i++) ds[i].open=true; });
  if(location.protocol==='blob:'||location.protocol==='file:'){ var ps=document.querySelectorAll('[data-pdf]'); for(var m=0;m<ps.length;m++){ (function(x){ x.removeAttribute('download'); x.addEventListener('click',function(e){ if(location.protocol==='blob:'){ e.preventDefault(); window.print(); } }); })(ps[m]); } }
})();
</script>
</body>
</html>`;
};
module.exports.BOOKS = BOOKS;
module.exports.load = load;
