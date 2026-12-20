#!/usr/bin/env node
/*
 * Build: produces
 *   dist/index.html                    app (single file, opens manual.html)
 *   dist/manual.html                   manual (4 languages)
 *   dist/altair8800-standalone.html    app + manual in one single HTML file
 *   dist/manual-*.pdf                  (made by tools/make_pdfs.py)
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
  'src/js/font5x7.js', 'src/js/i18n.js', 'src/js/cpu8080.js', 'src/js/asm8080.js', 'src/js/machine.js',
  'src/js/devices/boards.js', 'src/js/devices/peripherals.js', 'src/js/software_src.js', 'src/js/tapes.js',
  'src/js/ui/pixel.js', 'src/js/ui/sound.js', 'src/js/ui/pdf.js', 'src/js/ui/panel.js', 'src/js/ui/views.js', 'src/js/ui/app.js'
];
const js = JS.map(f => `/* ---- ${f} ---- */\n` + r(f)).join('\n').replace(/<\/script/gi, '<\\/script');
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
// standalone: manual embedded, opened from a blob URL
const embed = manual ? `A8.MANUAL_HTML=${JSON.stringify(manual).replace(/<\//g, '<\\/').replace(/<!--/g, '<\\!--')};` : '';
const standalone = tpl.replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js + '\n' + embed);
fs.writeFileSync(path.join(dist, 'altair8800-standalone.html'), standalone);
for (const f of ['index.html', 'manual.html', 'altair8800-standalone.html']) {
  const p = path.join(dist, f); if (fs.existsSync(p)) console.log(f.padEnd(28), (fs.statSync(p).size / 1024).toFixed(0) + ' KB');
}
