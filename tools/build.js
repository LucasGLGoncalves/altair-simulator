#!/usr/bin/env node
/*
 * Build: produces
 *   dist/index.html                    app (single file, opens manual.html)
 *   dist/manual.html                   manual (4 languages)
 *   dist/altair8800-standalone.html    app + manual + workbooks in one single HTML file
 *   standalone/altair-simulator.html   the same file, kept in the repository for offline use
 *   dist/og-image.png, robots.txt, sitemap.xml   for https://altairsimulator.com
 *   dist/workbooks.html                five workbooks of exercises (4 languages)
 *   dist/manual-*.pdf, workbook-*.pdf  (made by tools/make_pdfs.py)
 */
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const r = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const dist = path.join(ROOT, 'dist');
fs.mkdirSync(dist, { recursive: true });

execSync('node ' + path.join(__dirname, 'gen_software.js'), { stdio: 'inherit' });
const fontPath = path.join(ROOT, 'src/fonts/Pixel8800.ttf');
if (!fs.existsSync(fontPath)) {
  execSync('python3 ' + path.join(__dirname, 'make_font.py'), { stdio: 'inherit' });
  fs.mkdirSync(path.dirname(fontPath), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'build/Pixel8800.ttf'), fontPath);
}
const fontB64 = fs.readFileSync(fontPath).toString('base64');

const JS = [
  'src/js/font5x7.js', 'src/js/i18n.js', 'src/js/i18n_extra.js', 'src/js/cpu8080.js', 'src/js/asm8080.js', 'src/js/machine.js',
  'src/js/devices/boards.js', 'src/js/devices/peripherals.js', 'src/js/software_src.js', 'src/js/tapes.js',
  'src/js/ui/pixel.js', 'src/js/ui/sound.js', 'src/js/ui/pdf.js', 'src/js/ui/qr.js', 'src/js/ui/panel.js', 'src/js/ui/views.js', 'src/js/ui/app.js'
];
// donation links: support.config.json, overridable by environment variables (CI secrets)
let support = {};
try { support = JSON.parse(r('support.config.json')); } catch (e) { }
support.pix = support.pix || {};
const env = process.env;
if (env.SUPPORT_KOFI) support.kofi = env.SUPPORT_KOFI;
if (env.SUPPORT_PAYPAL) support.paypal = env.SUPPORT_PAYPAL;
if (env.SUPPORT_PIX_CODE) support.pix.code = env.SUPPORT_PIX_CODE;
if (env.SUPPORT_PIX_LINK) support.pix.link = env.SUPPORT_PIX_LINK;
if (env.SUPPORT_PIX_KEY) support.pix.key = env.SUPPORT_PIX_KEY;
// a Pix "copia e cola" code must carry a valid CRC16, or banks refuse it
if (support.pix.code) {
  const c = support.pix.code.trim(); let crc = 0xFFFF;
  for (const ch of c.slice(0, -4)) { crc ^= ch.charCodeAt(0) << 8; for (let i = 0; i < 8; i++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF; }
  if (!/6304[0-9A-F]{4}$/i.test(c) || crc.toString(16).toUpperCase().padStart(4, '0') !== c.slice(-4).toUpperCase()) throw new Error('support.config.json: the Pix code has a wrong CRC');
  support.pix.code = c;
}
for (const k of Object.keys(support)) if (k.startsWith('_')) delete support[k];
const supportJs = `/* ---- support.config.json ---- */\nA8.SUPPORT=${JSON.stringify(support)};`;
const js = (JS.map(f => `/* ---- ${f} ---- */\n` + r(f)).join('\n') + '\n' + supportJs).replace(/<\/script/gi, '<\\/script');
const css = r('src/css/style.css').replace('__FONT__', fontB64);
const tpl = r('src/index.html');
const app = tpl.replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js);
fs.writeFileSync(path.join(dist, 'index.html'), app);

// manual
let manual = null;
if (fs.existsSync(path.join(ROOT, 'manual/build_manual.js'))) {
  manual = require(path.join(ROOT, 'manual/build_manual.js'))({ fontB64 });
  fs.writeFileSync(path.join(dist, 'manual.html'), manual);
}
// workbooks
let workbooks = null;
if (fs.existsSync(path.join(ROOT, 'workbooks/build_workbooks.js'))) {
  workbooks = require(path.join(ROOT, 'workbooks/build_workbooks.js'))({ fontB64 });
  fs.writeFileSync(path.join(dist, 'workbooks.html'), workbooks);
}
// standalone: manual and workbooks embedded, opened from blob URLs
const str = s => JSON.stringify(s).replace(/<\//g, '<\\/').replace(/<!--/g, '<\\!--');
const embed = (manual ? `A8.MANUAL_HTML=${str(manual)};` : '') + (workbooks ? `A8.WORKBOOKS_HTML=${str(workbooks)};` : '');
const standalone = tpl.replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js + '\n' + embed);
fs.writeFileSync(path.join(dist, 'altair8800-standalone.html'), standalone);
fs.mkdirSync(path.join(ROOT, 'standalone'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'standalone', 'altair-simulator.html'), standalone);

// files for the public site
const SITE = 'https://altairsimulator.com/';
fs.copyFileSync(path.join(ROOT, 'docs', 'panel.png'), path.join(dist, 'og-image.png'));
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
fs.writeFileSync(path.join(dist, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + ['', 'manual.html', 'workbooks.html'].map(u => `  <url><loc>${SITE}${u}</loc></url>`).join('\n') + '\n</urlset>\n');
for (const f of ['index.html', 'manual.html', 'workbooks.html', 'altair8800-standalone.html']) {
  const p = path.join(dist, f); if (fs.existsSync(p)) console.log(f.padEnd(28), (fs.statSync(p).size / 1024).toFixed(0) + ' KB');
}
