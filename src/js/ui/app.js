/* Application shell: top bar, side menu, layouts/panes, configuration, media, viewers, main loop. */
(function (A8) {
  'use strict';
  const { Px } = A8; const P = Px.PAL;
  const $ = (sel, el = document) => el.querySelector(sel);
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const k in attrs) {
      if (k === 'class') e.className = attrs[k];
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]);
      else if (k === 'html') e.innerHTML = attrs[k];
      else if (attrs[k] !== undefined && attrs[k] !== null && attrs[k] !== false) e.setAttribute(k, attrs[k]);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(kid));
    return e;
  };

  const LAYOUTS = {
    '1': { areas: '"a"', cols: '1fr', rows: '1fr', n: 1 },
    '2h': { areas: '"a" "b"', cols: '1fr', rows: '1fr 1fr', n: 2 },
    '2v': { areas: '"a b"', cols: '1fr 1fr', rows: '1fr', n: 2 },
    '3l': { areas: '"a b" "a c"', cols: '1fr 1fr', rows: '1fr 1fr', n: 3 },
    '3t': { areas: '"a b" "c c"', cols: '1fr 1fr', rows: '1fr 1fr', n: 3 },
    '4': { areas: '"a b" "c d"', cols: '1fr 1fr', rows: '1fr 1fr', n: 4 }
  };
  const LAYOUT_ORDER = ['1', '2h', '2v', '3l', '3t', '4'];
  const DEFAULT_PANES = { '1': ['panel'], '2h': ['panel', 'adm3a'], '2v': ['panel', 'adm3a'], '3l': ['panel', 'adm3a', 'tape'], '3t': ['panel', 'adm3a', 'printer'], '4': ['panel', 'adm3a', 'tape', 'printer'] };
  const GITHUB = 'https://github.com/LucasGLGoncalves/';
  const WORKBOOKS = ['panel', 'machine', 'asm', 'basic', 'tape'];
  const WB_ICON = { panel: '\u25CF', machine: '01', asm: 'MOV', basic: '10', tape: '\u2237' };
  const DEVICES = ['panel', 'adm3a', 'asr33', 'ksr33', 'tape', 'printer', 'cassette', 'disk', 'vdm1', 'comter2', 'debug', 'asm'];

  const DEFAULTS = {
    lang: null, layout: '1', panes: {}, ramKB: 64, clockMHz: 2, stepMode: 'cycle', powerOnRun: false, randomRam: true,
    switchMode: 'hold', holdMs: 260, readout: true, radix: 'oct', sound: true, phosphor: 'white', capsLock: true,
    boards: { sio: true, '2sio': true, acr: true, lpc: true, dcdd: true, vdm1: true, pmc: true },
    diskKind: 'DCDD', ports: { '2sioA': 'adm3a', '2sioB': 'asr33', sio: 'none' }, bauds: { '2sioA': 9600, '2sioB': 110, sio: 110 },
    readerCps: 300, cassetteBaud: 300, persist: false, asmRadix: 'hex', asmSource: null, menuSection: null
  };

  function store(key, val) { try { if (val === undefined) return JSON.parse(localStorage.getItem(key) || 'null'); localStorage.setItem(key, JSON.stringify(val)); } catch (e) { return null; } }

  class App {
    constructor() {
      const saved = store('altair8800.settings') || {};
      this.settings = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), saved);
      this.settings.boards = Object.assign({}, DEFAULTS.boards, saved.boards || {});
      this.settings.ports = Object.assign({}, DEFAULTS.ports, saved.ports || {});
      this.settings.bauds = Object.assign({}, DEFAULTS.bauds, saved.bauds || {});
      // English by default; another language only once the visitor picks it in the menu
      if (!this.settings.langChosen || !['pt', 'en', 'de', 'fr'].includes(this.settings.lang)) this.settings.lang = 'en';
      this.t = (k, ...a) => A8.I18N.t(this.settings.lang, k, a);
      A8.Sound.enabled = this.settings.sound;

      const m = this.m = new A8.Altair();
      this.dev = {
        adm3a: new A8.ADM3A(), asr33: new A8.Teletype('ASR33'), ksr33: new A8.Teletype('KSR33'),
        comter2: new A8.ComterII(), cassette: new A8.CassetteDeck(), printer: new A8.LinePrinter()
      };
      this.dev.adm3a.onBell = () => A8.Sound.play('bell');
      this.dev.asr33.onBell = () => A8.Sound.play('bell');
      this.dev.ksr33.onBell = () => A8.Sound.play('bell');
      this.boards = {};
      this.views = [];
      this.applyConfig();
      m.on('power', () => this.updateTop());
      m.onBreak = (pc) => this.toast(this.t('msg.break', A8.Asm.hex4(pc)));
      this.buildDom();
      this.restoreState();
      this.setLayout(this.settings.layout, true);
      this.last = performance.now();
      requestAnimationFrame(t => this.frame(t));
      window.addEventListener('resize', () => this.resizeAll());
      window.addEventListener('beforeunload', () => this.persistNow());
      setInterval(() => this.persistNow(), 8000);
      document.addEventListener('keydown', e => { if (e.key === 'Escape') { this.closeMenu(); this.closeModal(); } });
      document.addEventListener('pointerdown', () => A8.Sound.resume(), { once: false });
    }

    // ------------------------------------------------------------ configuration
    applyConfig() {
      const s = this.settings, m = this.m;
      m.ramKB = s.ramKB;
      m.turbo = s.clockMHz === 0; m.clockHz = (s.clockMHz || 2) * 1e6;
      m.stepMode = s.stepMode; m.randomRamOnPower = s.randomRam; m.runOnPower = s.powerOnRun;
      for (const k in this.boards) { const b = this.boards[k]; if (b && b.remove) b.remove(); }
      for (const d of Object.values(this.dev)) d.port = null;
      m.devices = []; m.irqSources = [];
      const B = this.boards = {};
      if (s.boards.sio) B.sio = m.addDevice(new A8.SIOBoard(m, 'sio', 0x00, '88-SIO', s.bauds.sio));
      if (s.boards['2sio']) {
        B['2sioA'] = m.addDevice(new A8.ACIA(m, '2sioA', 0x10, '88-2SIO A', s.bauds['2sioA']));
        B['2sioB'] = m.addDevice(new A8.ACIA(m, '2sioB', 0x12, '88-2SIO B', s.bauds['2sioB']));
      }
      if (s.boards.acr) { B.acr = m.addDevice(new A8.SIOBoard(m, 'acr', 0x06, '88-ACR', s.cassetteBaud)); B.acr.port.attach(this.dev.cassette); }
      this.dev.cassette.baud = s.cassetteBaud;
      if (s.boards.lpc) B.lpc = m.addDevice(new A8.LPC(m, this.dev.printer));
      if (s.boards.dcdd) {
        const old = this.disk || this.diskStash;
        this.disk = new A8.DiskController(m, s.diskKind);
        if (old && old.kind === s.diskKind) this.disk.drives = old.drives;
        B.dcdd = m.addDevice(this.disk);
      } else this.disk = this.disk || null;
      if (!s.boards.dcdd && this.disk) { this.diskStash = this.disk; this.disk = null; }
      if (s.boards.vdm1) { B.vdm1 = this.vdm = m.addDevice(new A8.VDM1(m)); } else { this.vdm = null; m.setVdm(-1); }
      if (s.boards.pmc) m.setRom(0xFF00, A8.Software.build('bootprom').segments[0].data); else m.setRom(0, null);
      m.configureMemory();
      for (const pk of ['sio', '2sioA', '2sioB']) {
        const devId = s.ports[pk], board = B[pk];
        if (board && devId && devId !== 'none' && this.dev[devId]) board.port.attach(this.dev[devId]);
      }
      this.dev.asr33.reader.cps = s.readerCps;
      this.updateTop && this.updateTop();
    }
    boardOn(id) { return !!this.settings.boards[id]; }
    devicePowered(id) { const d = this.dev[id]; if (!d) return true; if ('port' in d && d.kind !== 'cassette') return !!d.port; return true; }
    saveSoon() { clearTimeout(this._saveT); this._saveT = setTimeout(() => store('altair8800.settings', this.settings), 300); }

    persistNow() {
      store('altair8800.settings', this.settings);
      if (this.settings.persist) { try { localStorage.setItem('altair8800.state', JSON.stringify(this.fullState())); } catch (e) { } }
    }
    fullState() {
      return { v: 1, machine: this.m.saveState(), adm3a: this.dev.adm3a.save(), asr33: this.dev.asr33.save(), ksr33: this.dev.ksr33.save(), printer: this.dev.printer.save(), cassette: this.dev.cassette.save(), disk: this.disk ? this.disk.save() : null };
    }
    loadFullState(s) {
      this.m.loadState(s.machine);
      for (const k of ['adm3a', 'asr33', 'ksr33', 'printer', 'cassette']) if (s[k]) this.dev[k].load(s[k]);
      if (s.disk && this.disk) this.disk.load(s.disk);
      this.redrawAll();
    }
    restoreState() {
      if (!this.settings.persist) return;
      const s = store('altair8800.state');
      if (s && s.machine) { try { this.loadFullState(s); } catch (e) { console.warn(e); } }
    }

    // ------------------------------------------------------------ DOM
    buildDom() {
      document.body.innerHTML = '';
      this.top = h('header', { id: 'topbar' },
        h('button', { id: 'menuBtn', class: 'tb-btn', 'aria-label': 'menu', onclick: () => this.toggleMenu() }, h('span', { class: 'burger' }, h('i'), h('i'), h('i'))),
        h('span', { id: 'equip' }, 'ALTAIR 8800'),
        h('span', { id: 'equipSub' }),
        h('span', { class: 'spacer' }),
        h('button', { id: 'safeBtn', class: 'tb-btn safe', onclick: () => this.toggleSafe() },
          h('span', { class: 'safe-lbl' }, 'SAFE', h('span', { class: 'safe-lbl2' }, ' SWITCH')), h('span', { class: 'safe-sw' }, h('i')), h('span', { class: 'safe-st' })),
        h('button', { id: 'supBtn', class: 'tb-btn support', onclick: () => this.showSupport() }, h('span', { class: 'heart' }, '\u2665'), h('span', { class: 'sup-lbl' })),
        h('button', { id: 'helpBtn', class: 'tb-btn help', 'aria-label': '?', onclick: () => this.openManual() }, '?'));
      this.ws = h('main', { id: 'workspace' });
      this.menu = h('aside', { id: 'sidemenu', 'aria-hidden': 'true' });
      this.scrim = h('div', { id: 'scrim', onclick: () => { this.closeMenu(); } });
      this.modalEl = h('div', { id: 'modal', class: 'hidden' });
      this.toastEl = h('div', { id: 'toast' });
      document.body.append(this.top, this.ws, this.scrim, this.menu, this.modalEl, this.toastEl);
      document.documentElement.lang = { pt: 'pt-BR', en: 'en', de: 'de', fr: 'fr' }[this.settings.lang];
      this.updateTop();
      this.renderMenu();
    }
    updateTop() {
      if (!this.top) return;
      const s = this.settings, m = this.m;
      $('#equipSub').textContent = `${m.power ? '' : this.t('top.off') + ' · '}${s.ramKB} KB · ${s.clockMHz ? s.clockMHz + ' MHz' : 'MAX'}`;
      $('#helpBtn').title = this.t('top.manual');
      const safe = s.switchMode !== 'click', sb = $('#safeBtn');
      sb.classList.toggle('on', safe); sb.setAttribute('aria-pressed', String(safe));
      sb.dataset.tip = this.t('safe.tip'); sb.setAttribute('aria-label', 'Safe switch: ' + (safe ? this.t('top.on') : this.t('top.off2')));
      sb.querySelector('.safe-st').textContent = safe ? this.t('top.on') : this.t('top.off2');
      $('#supBtn .sup-lbl').textContent = this.t('top.support'); $('#supBtn').setAttribute('aria-label', this.t('top.support'));
      $('#menuBtn').title = this.t('top.menu');
    }
    toggleSafe() {
      const safe = this.settings.switchMode !== 'click';
      this.settings.switchMode = safe ? 'click' : 'hold'; this.saveSoon(); this.updateTop();
      if (document.body.classList.contains('menu-open')) this.renderMenu();
      A8.Sound.play('click'); this.toast(this.t(safe ? 'safe.off' : 'safe.on'));
    }
    toggleMenu() { document.body.classList.contains('menu-open') ? this.closeMenu() : this.openMenu(); }
    openMenu() { this.renderMenu(); document.body.classList.add('menu-open'); this.menu.setAttribute('aria-hidden', 'false'); }
    closeMenu() { document.body.classList.remove('menu-open'); this.menu.setAttribute('aria-hidden', 'true'); }

    toast(msg, ms = 2600) {
      const el = h('div', { class: 'toast-msg' }, msg); this.toastEl.append(el);
      setTimeout(() => el.classList.add('out'), ms); setTimeout(() => el.remove(), ms + 400);
    }

    // ------------------------------------------------------------ layout & panes
    setLayout(id, initial) {
      const L = LAYOUTS[id] || LAYOUTS['1'];
      this.settings.layout = id;
      const panes = this.settings.panes[id] || DEFAULT_PANES[id];
      this.settings.panes[id] = panes.slice(0, L.n);
      for (const v of this.views) v && v.unmount && v.unmount();
      this.views = [];
      this.ws.innerHTML = '';
      this.ws.style.gridTemplateAreas = L.areas; this.ws.style.gridTemplateColumns = L.cols; this.ws.style.gridTemplateRows = L.rows;
      for (let i = 0; i < L.n; i++) this.ws.append(this.buildPane(i, this.settings.panes[id][i] || 'panel'));
      this.saveSoon();
      requestAnimationFrame(() => this.resizeAll());
      if (!initial) this.renderMenu();
    }
    makeView(dev) {
      const V = A8.Views;
      switch (dev) {
        case 'panel': return new A8.PanelView(this);
        case 'adm3a': return new V.ADM3AView(this);
        case 'asr33': return new V.TeletypeView(this, 'ASR33');
        case 'ksr33': return new V.TeletypeView(this, 'KSR33');
        case 'tape': return new V.TapeView(this);
        case 'printer': return new V.PrinterView(this);
        case 'cassette': return new V.CassetteView(this);
        case 'disk': return new V.DiskView(this);
        case 'vdm1': return new V.VDMView(this);
        case 'comter2': return new V.ComterView(this);
        case 'debug': return new V.DebugView(this);
        case 'asm': return new V.AsmView(this);
      }
      return new A8.PanelView(this);
    }
    buildPane(i, dev) {
      const pane = h('section', { class: 'pane', style: `grid-area:${'abcd'[i]}` });
      const sel = h('select', { class: 'pane-dev', 'aria-label': this.t('menu.paneDevice') });
      for (const d of DEVICES) sel.append(h('option', { value: d, selected: d === dev ? 'selected' : null }, this.t('dev.' + d)));
      sel.addEventListener('change', () => { this.settings.panes[this.settings.layout][i] = sel.value; this.replacePane(i, sel.value); this.saveSoon(); });
      const tools = h('div', { class: 'pane-tools' });
      const head = h('div', { class: 'pane-head' }, sel, tools);
      const body = h('div', { class: 'pane-body' });
      pane.append(head, body);
      const view = this.makeView(dev);
      this.views[i] = view;
      view.mount(body);
      this.fillTools(tools, view);
      pane._i = i;
      return pane;
    }
    fillTools(tools, view) {
      tools.innerHTML = '';
      for (const tl of (view.tools ? view.tools() : [])) tools.append(h('button', { class: 'pbtn', onclick: tl.fn }, tl.label));
    }
    replacePane(i, dev) {
      const pane = this.ws.children[i];
      const old = this.views[i]; old && old.unmount && old.unmount();
      pane.replaceWith(this.buildPane(i, dev));
      requestAnimationFrame(() => this.resizeAll());
    }
    resizeAll() { for (const v of this.views) v && v.resize && v.resize(); }
    redrawAll() { for (const v of this.views) if (v) v.dirty = true; }
    rerender() {
      document.documentElement.lang = { pt: 'pt-BR', en: 'en', de: 'de', fr: 'fr' }[this.settings.lang];
      this.updateTop(); this.setLayout(this.settings.layout); this.renderMenu();
    }

    // ------------------------------------------------------------ side menu
    renderMenu() {
      const t = this.t, s = this.settings;
      const sec = (id, title, ...content) => {
        const open = s.menuSection === id;
        const d = h('details', { class: 'msec', open: open ? 'open' : null }, h('summary', {}, title), ...content);
        d.addEventListener('toggle', () => {
          if (!d.isConnected) return;
          if (d.open) { s.menuSection = id; this.saveSoon(); for (const o of d.parentNode.querySelectorAll(':scope > details')) if (o !== d) o.open = false; }
          else if (s.menuSection === id) { s.menuSection = null; this.saveSoon(); }
        });
        return d;
      };
      const row = (label, ctrl) => h('label', { class: 'mrow' }, h('span', {}, label), ctrl);
      const select = (val, opts, onch) => { const e = h('select', {}); for (const [v, l] of opts) e.append(h('option', { value: v, selected: String(v) === String(val) ? 'selected' : null }, l)); e.addEventListener('change', () => onch(e.value)); return e; };
      const check = (val, onch) => { const e = h('input', { type: 'checkbox', checked: val ? 'checked' : null }); e.addEventListener('change', () => onch(e.checked)); return e; };
      const btn = (label, fn, cls = '') => h('button', { class: 'mbtn ' + cls, onclick: fn }, label);
      const set = (k, v, reconfig) => { s[k] = v; this.saveSoon(); if (reconfig) this.applyConfig(); this.updateTop(); this.resizeAll(); };

      const layoutIcons = h('div', { class: 'layouts' });
      for (const id of LAYOUT_ORDER) {
        const b = h('button', { class: 'lay' + (s.layout === id ? ' on' : ''), title: t('lay.' + id), onclick: () => { this.setLayout(id); } });
        b.append(this.layoutIcon(id)); layoutIcons.append(b);
      }
      const panesBox = h('div', { class: 'panes-cfg' });
      const n = LAYOUTS[s.layout].n;
      if (!s.panes[s.layout]) s.panes[s.layout] = DEFAULT_PANES[s.layout].slice();
      for (let i = 0; i < n; i++) {
        panesBox.append(row(t('menu.pane') + ' ' + (i + 1), select(s.panes[s.layout][i], DEVICES.map(d => [d, t('dev.' + d)]), v => { s.panes[s.layout][i] = v; this.replacePane(i, v); this.saveSoon(); })));
      }

      // machine
      const machine = [
        row(t('cfg.ram'), select(s.ramKB, [1, 4, 8, 16, 32, 48, 64].map(k => [k, k + ' KB']), v => set('ramKB', +v, true))),
        row(t('cfg.clock'), select(s.clockMHz, [[2, '2 MHz (' + t('cfg.original') + ')'], [4, '4 MHz'], [10, '10 MHz'], [0, t('cfg.max')]], v => set('clockMHz', +v, true))),
        row(t('cfg.step'), select(s.stepMode, [['cycle', t('cfg.stepCycle')], ['instruction', t('cfg.stepInstr')]], v => set('stepMode', v, true))),
        row(t('cfg.randomRam'), check(s.randomRam, v => set('randomRam', v, true))),
        row(t('cfg.powerRun'), check(s.powerOnRun, v => set('powerOnRun', v, true))),
        row(t('cfg.switchMode'), select(s.switchMode, [['hold', t('cfg.hold')], ['click', t('cfg.click')]], v => set('switchMode', v))),
        row(t('cfg.readout'), check(s.readout, v => set('readout', v))),
        row(t('cfg.radix'), select(s.radix, [['oct', t('cfg.octal')], ['hex', t('cfg.hex')]], v => set('radix', v))),
        row(t('cfg.persist'), check(s.persist, v => { set('persist', v); if (!v) try { localStorage.removeItem('altair8800.state'); } catch (e) { } })),
        h('div', { class: 'mbtns' },
          btn(t('cfg.saveState'), () => A8.util.download('altair8800-state.json', JSON.stringify(this.fullState()), 'application/json')),
          btn(t('cfg.loadState'), async () => { const f = await A8.util.pickFile('.json'); if (f) { try { this.loadFullState(JSON.parse(new TextDecoder().decode(f.data))); this.toast(t('msg.stateLoaded')); } catch (e) { this.toast(t('msg.badFile')); } } }))
      ];

      // bus / boards
      const boards = h('div', { class: 'boards' });
      const bdefs = [['sio', '88-SIO', 'b.sio'], ['2sio', '88-2SIO', 'b.2sio'], ['acr', '88-ACR', 'b.acr'], ['lpc', '88-LPC', 'b.lpc'], ['dcdd', s.diskKind === 'MDS' ? '88-MDS' : '88-DCDD', 'b.dcdd'], ['vdm1', 'VDM-1', 'b.vdm1'], ['pmc', '88-PMC', 'b.pmc']];
      for (const [id, name, desc] of bdefs) {
        boards.append(h('label', { class: 'board' + (s.boards[id] ? ' on' : '') }, check(s.boards[id], v => { s.boards[id] = v; this.saveSoon(); this.applyConfig(); this.renderMenu(); this.redrawAll(); }), h('b', {}, name), h('small', {}, t(desc))));
      }
      boards.append(h('div', { class: 'board fixed' }, h('b', {}, '8080 CPU'), h('small', {}, t('b.cpu'))), h('div', { class: 'board fixed' }, h('b', {}, t('b.ramName')), h('small', {}, s.ramKB + ' KB')));
      const termOpts = [['none', t('cfg.none')], ['adm3a', 'ADM-3A'], ['asr33', 'ASR-33'], ['ksr33', 'KSR-33'], ['comter2', 'Comter II']];
      const baudOpts = [110, 300, 1200, 2400, 9600, 19200, 0].map(b => [b, b ? b + ' baud' : t('cfg.unlimited')]);
      const portRow = (pk, label) => h('div', { class: 'portrow' }, h('span', {}, label),
        select(s.ports[pk], termOpts, v => { for (const k in s.ports) if (k !== pk && s.ports[k] === v && v !== 'none') s.ports[k] = 'none'; s.ports[pk] = v; this.saveSoon(); this.applyConfig(); this.renderMenu(); this.redrawAll(); }),
        select(s.bauds[pk], baudOpts, v => { s.bauds[pk] = +v; this.saveSoon(); this.applyConfig(); }));
      const bus = [
        h('p', { class: 'hint' }, t('bus.hint')), boards,
        h('h5', {}, t('bus.serial')),
        s.boards['2sio'] ? portRow('2sioA', '2SIO A 10h') : null,
        s.boards['2sio'] ? portRow('2sioB', '2SIO B 12h') : null,
        s.boards.sio ? portRow('sio', 'SIO 00h') : null,
        row(t('cfg.reader'), select(s.readerCps, [[10, '10 cps (ASR-33)'], [300, '300 cps'], [0, t('cfg.instant')]], v => set('readerCps', +v, true))),
        row(t('cfg.cassBaud'), select(s.cassetteBaud, [[300, '300 baud (88-ACR)'], [1200, '1200 baud'], [0, t('cfg.instant')]], v => set('cassetteBaud', +v, true))),
        row(t('cfg.diskKind'), select(s.diskKind, [['DCDD', '88-DCDD 8"'], ['MDS', '88-MDS 5¼"']], v => set('diskKind', v, true)))
      ];

      // software library
      const lib = h('div', { class: 'lib' });
      const progs = ['killbit', 'add2', 'counter', 'echo', 'hello', 'memtest', 'vdmdemo', 'prndemo'];
      const games = A8.GAMES || [];
      lib.append(h('h5', { class: 'games-h' }, t('lib.games')));
      for (const [where, key] of [['panel', 'lib.gPanel'], ['basic', 'lib.gTerm'], ['vdm', 'lib.gVdm']]) {
        lib.append(h('h6', {}, t(key)));
        for (const g of games.filter(x => x.where === where)) {
          const name = where === 'basic' ? g.id + '.BAS' : A8.SOFTWARE[g.id].name;
          const extra = where === 'basic' ? btn(t('lib.view'), () => this.showText(g.id + '.BAS', A8.BASIC_PROGRAMS[g.id])) : btn(t('lib.listing'), () => this.showListing(g.id));
          lib.append(h('div', { class: 'litem game' }, h('b', {}, name), h('small', {}, t('game.' + g.id)), h('div', { class: 'lbtns' }, btn(t('lib.play'), () => this.playGame(g), 'play'), extra)));
        }
      }
      lib.append(h('h5', {}, t('lib.system')));
      lib.append(this.libItem('basic', true));
      lib.append(this.libItem('monitor', true));
      lib.append(h('h5', {}, t('lib.panel')));
      for (const id of progs) lib.append(this.libItem(id, false));
      lib.append(h('h5', {}, t('lib.loaders')));
      for (const v of ['2sioB', '2sioA', 'sio', 'acr']) lib.append(h('div', { class: 'litem' }, h('b', {}, t('lib.loader') + ' · ' + t('lib.ld.' + v)),
        h('div', { class: 'lbtns' }, btn(t('lib.octal'), () => this.showLoader(v)), btn(t('lib.depositIt'), () => this.depositLoader(v)))));
      lib.append(h('h5', {}, t('lib.basicProgs')));
      const gameIds = new Set(games.map(g => g.id));
      for (const name of Object.keys(A8.BASIC_PROGRAMS).filter(n => !gameIds.has(n))) lib.append(h('div', { class: 'litem' }, h('b', {}, name + '.BAS'), h('small', {}, t('basprog.' + name)),
        h('div', { class: 'lbtns' }, btn(t('lib.type'), () => this.typeBasic(name)), btn(t('lib.textTape'), () => { this.dev.asr33.loadReader(A8.Software.textTape(A8.BASIC_PROGRAMS[name], name + '.BAS')); this.toast(t('msg.tapeMounted')); }), btn(t('lib.view'), () => this.showText(name + '.BAS', A8.BASIC_PROGRAMS[name])))));

      // media
      const media = [
        h('h5', {}, t('media.tape')),
        h('div', { class: 'mbtns' }, btn(t('v.loadTape'), () => this.openTapeMenu(this.dev.asr33, 'reader')), btn(t('v.viewPunched'), () => this.showTape(this.dev.asr33.punch.tape, this.dev.asr33.punch.tape.data.length)), btn(t('v.savePunched'), () => this.downloadTape(this.dev.asr33.punch.tape))),
        h('h5', {}, t('media.cass')),
        h('div', { class: 'mbtns' }, btn(t('v.loadCass'), () => this.openCassetteMenu()), btn(t('v.saveCass'), () => A8.util.download((this.dev.cassette.tape.name || 'cassette') + '.cas', new Uint8Array(this.dev.cassette.tape.data)))),
        h('h5', {}, t('media.disk')),
        h('div', { class: 'mbtns' }, btn(t('v.diskMenu') + ' 0', () => this.openDiskMenu(0)), btn(t('v.diskMenu') + ' 1', () => this.openDiskMenu(1))),
        h('h5', {}, t('media.print')),
        h('div', { class: 'mbtns' }, btn(t('v.printouts'), () => this.showPrintoutList()), btn(t('v.tearPaper'), () => this.showTeletypePaper(this.dev.asr33)))
      ];

      const prefs = [
        row(t('cfg.sound'), check(s.sound, v => { set('sound', v); A8.Sound.enabled = v; })),
        row(t('cfg.phosphor'), select(s.phosphor, [['white', t('cfg.white')], ['green', t('cfg.green')], ['amber', t('cfg.amber')]], v => { set('phosphor', v); this.redrawAll(); })),
        row(t('cfg.caps'), check(s.capsLock, v => set('capsLock', v))),
        h('div', { class: 'mbtns' }, btn(t('cfg.reset'), () => { if (confirm(t('cfg.resetConfirm'))) { try { localStorage.removeItem('altair8800.settings'); localStorage.removeItem('altair8800.state'); } catch (e) { } location.reload(); } }, 'danger'))
      ];

      const wbs = h('div', { class: 'wbs' });
      for (const id of WORKBOOKS) wbs.append(h('button', { class: 'mbtn wb', onclick: () => this.openWorkbook(id) }, h('span', { class: 'wbi' }, WB_ICON[id]), t('wb.' + id)));
      const langs = h('div', { class: 'langs' });
      for (const [code, name] of [['pt', 'Português (BR)'], ['en', 'English'], ['de', 'Deutsch'], ['fr', 'Français']]) {
        langs.append(h('button', { class: 'langb' + (s.lang === code ? ' on' : ''), onclick: () => { s.lang = code; s.langChosen = true; this.saveSoon(); this.rerender(); } }, name));
      }

      this.menu.innerHTML = '';
      this.menu.append(
        h('div', { class: 'mhead' }, h('span', {}, t('menu.title')), h('button', { class: 'tb-btn close', onclick: () => this.closeMenu(), 'aria-label': 'close' }, '×')),
        h('div', { class: 'mstamp' }, t('menu.layout')), layoutIcons, panesBox,
        sec('lib', t('menu.library'), lib),
        sec('media', t('menu.media'), ...media),
        sec('machine', t('menu.machine'), ...machine),
        sec('bus', t('menu.bus'), ...bus),
        sec('prefs', t('menu.prefs'), ...prefs),
        h('div', { class: 'mstamp' }, t('menu.workbooks')), wbs, h('p', { class: 'mhint' }, t('menu.workbooksHint')),
        h('div', { class: 'mstamp' }, t('menu.language')), langs,
        h('div', { class: 'mfoot' }, h('button', { class: 'mbtn', onclick: () => this.openManual() }, t('top.manual')), h('button', { class: 'mbtn', onclick: () => this.showAbout() }, t('menu.about'))),
        h('div', { class: 'mcredit' }, h('span', {}, t('menu.credit')), h('a', { href: GITHUB, target: '_blank', rel: 'noopener' }, t('menu.github')))
      );
    }
    layoutIcon(id) {
      const [c, x] = Px.canvas(18, 14); c.className = 'px';
      Px.frame(x, 0, 0, 18, 14, P.cream);
      const L = P.cream;
      if (id === '2h') Px.hline(x, 0, 17, 7, L);
      if (id === '2v') Px.vline(x, 9, 0, 13, L);
      if (id === '3l') { Px.vline(x, 9, 0, 13, L); Px.hline(x, 9, 17, 7, L); }
      if (id === '3t') { Px.hline(x, 0, 17, 7, L); Px.vline(x, 9, 0, 7, L); }
      if (id === '4') { Px.hline(x, 0, 17, 7, L); Px.vline(x, 9, 0, 13, L); }
      return c;
    }

    libItem(id) {
      const t = this.t, sw = A8.SOFTWARE[id];
      const r = A8.Software.build(id);
      const size = r.segments.reduce((n, s) => n + s.data.length, 0);
      const org = A8.Asm.hex4(r.start);
      const btn = (label, fn) => h('button', { class: 'mbtn', onclick: fn }, label);
      const btns = [btn(t('lib.load'), () => this.loadProgram(id)), btn(t('lib.listing'), () => this.showListing(id))];
      if (r.segments.every(s => s.addr >= 0x100)) {
        btns.push(btn(t('lib.tape'), () => { this.dev.asr33.loadReader(A8.Software.binaryTape(r.segments, r.start, sw.name)); this.toast(t('msg.tapeMounted')); }));
        btns.push(btn(t('lib.cass'), () => { const tp = A8.Software.binaryTape(r.segments, r.start, sw.name); this.dev.cassette.insert({ name: sw.name, data: tp.data }); this.toast(t('msg.cassMounted')); }));
      }
      return h('div', { class: 'litem' }, h('b', {}, sw.name), h('small', {}, `${t('prog.' + id)} · ${size} B @ ${org}h`), h('div', { class: 'lbtns' }, ...btns));
    }
    loadProgram(id, quiet) {
      const t = this.t, m = this.m;
      if (!m.power) { this.toast(t('msg.powerOff')); return; }
      const r = A8.Software.build(id);
      for (const s of r.segments) m.loadBytes(s.addr, s.data);
      m.stop(); m.cpu.pc = r.start; m.cpu.halted = false; m.showFetch();
      if (!quiet) this.toast(t('msg.loaded', A8.SOFTWARE[id].name, A8.Asm.hex4(r.start)));
      this.closeMenu();
    }
    depositLoader(v) {
      const m = this.m; if (!m.power) { this.toast(this.t('msg.powerOff')); return; }
      m.stop(); m.loadBytes(0, A8.Software.stage1(v)); m.cpu.pc = 0; m.showFetch();
      this.toast(this.t('msg.loaderDeposited')); this.closeMenu();
    }
    typeBasic(name) {
      const port = Object.entries(this.settings.ports).find(([k, v]) => k === '2sioA')[1];
      const dev = this.dev[port];
      if (!dev) { this.toast(this.t('msg.noConsole')); return; }
      this.typeInto(dev, 'NEW\r' + A8.BASIC_PROGRAMS[name]);
      this.toast(this.t('msg.typing', name)); this.closeMenu();
    }
    typeInto(dev, text) {
      const s = text.replace(/\r\n/g, '\r').replace(/\n/g, '\r');
      const codes = []; for (const ch of s) { let c = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').charCodeAt(0); if (c < 128) codes.push(c); }
      dev.type(codes);
    }

    // ------------------------------------------------------------ modals
    openModal(title, content, opts = {}) {
      this.modalEl.innerHTML = '';
      const box = h('div', { class: 'mbox doc ' + (opts.cls || '') },
        h('div', { class: 'mtitle' }, h('span', {}, title), h('button', { class: 'tb-btn close', onclick: () => this.closeModal() }, '×')),
        h('div', { class: 'mcontent' }, content),
        opts.actions ? h('div', { class: 'mactions' }, ...opts.actions.map(a => h('button', { class: 'mbtn ' + (a.cls || ''), onclick: a.fn }, a.label))) : null);
      this.modalEl.append(box);
      this.modalEl.classList.remove('hidden');
      this.modalEl.onclick = e => { if (e.target === this.modalEl) this.closeModal(); };
      this._modalClose = opts.onClose;
      return box;
    }
    closeModal() { if (this.modalEl.classList.contains('hidden')) return; this.modalEl.classList.add('hidden'); this.modalEl.innerHTML = ''; if (this._modalClose) this._modalClose(); this._modalClose = null; }
    showText(title, text) { this.openModal(title, h('pre', { class: 'listing' }, text), { actions: [{ label: this.t('btn.copy'), fn: () => navigator.clipboard && navigator.clipboard.writeText(text) }, { label: this.t('btn.download'), fn: () => A8.util.download(title.replace(/[^A-Za-z0-9.]/g, '_') + '.txt', text, 'text/plain') }] }); }
    showListing(id) {
      const r = A8.Software.build(id);
      const mode = this.settings.radix === 'hex' ? 'hex' : 'oct';
      this.showText(A8.SOFTWARE[id].name + (mode === 'oct' ? ' (octal)' : ' (hex)'), A8.Asm.formatListing(r, mode));
    }
    showLoader(v) {
      const bytes = A8.Software.stage1(v);
      const A = A8.Asm;
      let txt = this.t('lib.loaderHowto') + '\n\n' + this.t('lib.addrCol') + '\n';
      bytes.forEach((b, i) => { txt += `${A.splitOct(i)}   ${A.oct3(b)}   ${b.toString(2).padStart(8, '0').replace(/(..)(...)(...)/, '$1 $2 $3')}   ${A.hex2(b)}h\n`; });
      const r = A8.Asm.assemble(A8.Software.stage1Source(v));
      txt += '\n' + A8.Asm.formatListing(r, 'oct');
      this.showText(this.t('lib.loader') + ' · ' + this.t('lib.ld.' + v), txt);
    }
    showAbout() {
      this.openModal(this.t('menu.about'), h('div', { class: 'about', html: this.t('about.html') }));
    }
    pickExample(cb) {
      const list = h('div', { class: 'lib' });
      for (const id of ['add2', 'killbit', 'counter', 'echo', 'hello', 'memtest', 'vdmdemo', 'prndemo', 'monitor']) list.append(h('button', { class: 'mbtn wide', onclick: () => { cb(A8.SOFTWARE[id].source); this.closeModal(); } }, A8.SOFTWARE[id].name));
      this.openModal(this.t('asm.example'), list);
    }

    // ---- tapes
    libraryTapes() {
      const t = this.t, out = [];
      for (const id of ['basic', 'monitor']) { const r = A8.Software.build(id); out.push({ label: A8.SOFTWARE[id].name + ' (' + t('lib.binary') + ')', make: () => A8.Software.binaryTape(r.segments, r.start, A8.SOFTWARE[id].name) }); }
      for (const name of Object.keys(A8.BASIC_PROGRAMS)) out.push({ label: name + '.BAS (' + t('lib.text') + ')', make: () => A8.Software.textTape(A8.BASIC_PROGRAMS[name], name + '.BAS') });
      return out;
    }
    openTapeMenu(tty, which = 'reader') {
      const t = this.t, box = h('div', { class: 'tape-menu' });
      const btn = (label, fn) => h('button', { class: 'mbtn wide', onclick: () => { fn(); this.closeModal(); this.redrawAll(); } }, label);
      box.append(h('h5', {}, t('tm.reader')),
        h('p', {}, tty.reader.tape ? `${tty.reader.tape.name} — ${tty.reader.pos}/${tty.reader.tape.data.length}` : t('v.noTape')),
        btn(t('tm.fromFile'), async () => { const f = await A8.util.pickFile('.bin,.tap,.ptp,.bas,.txt,.hex,*'); if (f) { let d = Array.from(f.data); if (/\.(bas|txt)$/i.test(f.name)) { tty.loadReader(A8.Software.textTape(new TextDecoder().decode(f.data), f.name)); } else tty.loadReader(new A8.PaperTape(f.name, d)); this.toast(t('msg.tapeMounted')); } }),
        ...this.libraryTapes().map(x => btn(t('tm.mount') + ' ' + x.label, () => { tty.loadReader(x.make()); this.toast(t('msg.tapeMounted')); })),
        btn(t('tm.rewind'), () => { tty.reader.pos = 0; tty.reader.state = 'STOP'; }),
        btn(t('tm.unload'), () => tty.loadReader(null)),
        h('h5', {}, t('tm.punch')),
        h('p', {}, `${tty.punch.tape.data.length} ${t('v.frames')} · ${tty.punch.on ? 'ON' : 'OFF'}`),
        btn(t('tm.tear'), () => { const tp = tty.tearPunch(); if (tp.data.length) this.downloadTape(tp); }),
        btn(t('v.punchToReader'), () => { const tp = tty.tearPunch(); tty.loadReader(tp); }),
        btn(t('tm.leader'), () => tty.punchFeed(40)));
      this.openModal(t('tm.title'), box);
    }
    downloadTape(tape) { if (!tape.data.length) { this.toast(this.t('v.noTape')); return; } A8.util.download((tape.name || 'tape').replace(/[^A-Za-z0-9.\-]/g, '_') + '.bin', new Uint8Array(tape.data)); }
    openCassetteMenu() {
      const t = this.t, d = this.dev.cassette, box = h('div', { class: 'tape-menu' });
      const btn = (label, fn) => h('button', { class: 'mbtn wide', onclick: () => { fn(); this.closeModal(); d.dirty = true; } }, label);
      box.append(h('p', {}, `${d.tape.name} — ${d.pos}/${d.tape.data.length} B`),
        btn(t('tm.fromFile'), async () => { const f = await A8.util.pickFile('.cas,.bin,.tap,*'); if (f) { d.insert({ name: f.name, data: Array.from(f.data) }); this.toast(t('msg.cassMounted')); } }),
        ...['basic', 'monitor'].map(id => btn(t('tm.mount') + ' ' + A8.SOFTWARE[id].name, () => { const r = A8.Software.build(id); d.insert({ name: A8.SOFTWARE[id].name, data: A8.Software.binaryTape(r.segments, r.start, '').data }); })),
        btn(t('v.newCass'), () => d.insert({ name: 'C-60', data: [] })),
        btn(t('tm.rewind'), () => { d.pos = 0; d.state = 'STOP'; }));
      this.openModal(t('v.loadCass'), box);
    }
    openDiskMenu(n) {
      const t = this.t, dc = this.disk;
      if (!dc) { this.toast(t('v.boardMissing') + ' 88-DCDD'); return; }
      const d = dc.drives[n], box = h('div', { class: 'tape-menu' });
      const btn = (label, fn) => h('button', { class: 'mbtn wide', onclick: () => { fn(); this.closeModal(); this.redrawAll(); } }, label);
      box.append(h('p', {}, d.image ? `${d.name} · ${d.image.length} B` : t('v.empty')),
        h('p', { class: 'hint' }, t('disk.hint', dc.kind === 'MDS' ? '35 × 16 × 137' : '77 × 32 × 137')),
        btn(t('disk.insertFile'), async () => { const f = await A8.util.pickFile('.dsk,.img,*'); if (f) { dc.mount(n, f.data, f.name); this.toast(t('msg.diskMounted', n)); } }),
        btn(t('disk.blank'), () => { dc.mount(n, null, 'BLANK'); }),
        d.image ? btn(t('disk.download'), () => { dc.flush(d); A8.util.download((d.name || 'disk').replace(/[^A-Za-z0-9.\-]/g, '_').replace(/(\.dsk)?$/i, '.dsk'), d.image); }) : null,
        d.image ? btn(d.writeProtect ? t('disk.unprotect') : t('disk.protect'), () => { d.writeProtect = !d.writeProtect; }) : null,
        d.image ? btn(t('disk.eject'), () => dc.eject(n)) : null);
      this.openModal(t('v.diskMenu') + ' ' + n, box);
    }

    // tape viewer: horizontal scroll + zoom over the whole tape
    showTape(tape, mark = -1) {
      const t = this.t, data = tape.data || [];
      const wrap = h('div', { class: 'tapeview' });
      const ctrl = h('div', { class: 'tv-ctrl' });
      const zoom = h('input', { type: 'range', min: 6, max: 40, value: 14 });
      const info = h('span', { class: 'tv-info' });
      const showDec = h('input', { type: 'checkbox', checked: 'checked' });
      ctrl.append(h('label', {}, t('tv.zoom') + ' ', zoom), h('label', {}, showDec, ' ' + t('tv.decode')),
        h('button', { class: 'mbtn', onclick: () => { sc.scrollLeft = 0; } }, t('tv.start')),
        mark >= 0 ? h('button', { class: 'mbtn', onclick: () => { sc.scrollLeft = mark * fw() - sc.clientWidth / 2; } }, t('tv.mark')) : null,
        h('button', { class: 'mbtn', onclick: () => { sc.scrollLeft = sc.scrollWidth; } }, t('tv.end')), info);
      const sc = h('div', { class: 'tv-scroll' });
      const inner = h('div', { class: 'tv-inner' });
      const cv = h('canvas', { class: 'tv-canvas' });
      sc.append(inner); wrap.append(ctrl, sc, cv);
      const labels = A8.Software.annotate(data);
      const colors = { leader: null, len: '#c9a227', loader: '#7d9c52', sync: '#d55c4c', count: '#d55c4c', addr: '#5f8ac9', data: '#8d8878', check: '#c9a227', end: '#d55c4c', start: '#5f8ac9' };
      const fw = () => +zoom.value;
      const render = () => {
        const W = sc.clientWidth, Hh = 200, f = fw();
        cv.width = W; cv.height = Hh;
        inner.style.width = Math.max(W, data.length * f + 80) + 'px';
        const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
        c.fillStyle = '#211f27'; c.fillRect(0, 0, W, Hh);
        const first = Math.max(0, Math.floor((sc.scrollLeft - 40) / f)), last = Math.min(data.length, first + Math.ceil(W / f) + 2);
        const ty = 30, th = Math.round(f * 1.0) * 9 / 1.6 + 16;
        const tapeH = Math.max(60, Math.min(130, f * 6));
        for (let i = first; i < last; i++) {
          const x = 40 + i * f - sc.scrollLeft;
          c.fillStyle = tape.color === 'pink' ? '#efc5c1' : tape.color === 'brown' ? '#7a5a3a' : '#ecd88a'; c.fillRect(x, ty, f, tapeH);
          if (i === mark) { c.fillStyle = 'rgba(213,92,76,.35)'; c.fillRect(x, ty - 6, f, tapeH + 12); }
          const v = data[i];
          const tracks = [0, 1, 2, -1, 3, 4, 5, 6, 7];
          const pitch = tapeH / 10;
          tracks.forEach((b, k) => {
            const yy = ty + pitch * (k + 1);
            c.fillStyle = '#16151a';
            if (b < 0) { c.beginPath(); c.arc(x + f / 2, yy, Math.max(1, pitch * 0.18), 0, 7); c.fill(); }
            else if ((v >> b) & 1) { c.beginPath(); c.arc(x + f / 2, yy, Math.max(1.2, pitch * 0.36), 0, 7); c.fill(); }
          });
          const col = colors[labels[i]];
          if (col) { c.fillStyle = col; c.fillRect(x + 1, ty + tapeH + 4, f - 2, 3); }
          if (showDec.checked && f >= 14) {
            c.save(); c.translate(x + f / 2 + 3, ty + tapeH + 12); c.rotate(Math.PI / 2);
            c.fillStyle = '#d8d3c0'; c.font = `${Math.min(13, f - 2)}px Pixel8800, monospace`;
            c.fillText(A8.Asm.hex2(v) + ' ' + (v >= 32 && v < 127 ? String.fromCharCode(v) : ''), 0, 0); c.restore();
          }
          if (i % 10 === 0) { c.fillStyle = '#8d8878'; c.font = '11px Pixel8800, monospace'; c.fillText(String(i), x, ty - 8); }
        }
        info.textContent = `${data.length} ${t('v.frames')} · ${tape.name || ''}`;
      };
      sc.addEventListener('scroll', render);
      zoom.addEventListener('input', () => { const center = (sc.scrollLeft + sc.clientWidth / 2) / (sc.scrollWidth || 1); render(); sc.scrollLeft = center * sc.scrollWidth - sc.clientWidth / 2; render(); });
      showDec.addEventListener('change', render);
      sc.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); zoom.value = Math.max(6, Math.min(40, +zoom.value + (e.deltaY < 0 ? 2 : -2))); zoom.dispatchEvent(new Event('input')); } else if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { sc.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
      this.openModal(t('tv.title') + ' — ' + (tape.name || ''), wrap, { cls: 'wide', actions: [{ label: t('btn.download'), fn: () => this.downloadTape(tape) }] });
      requestAnimationFrame(() => { if (mark >= 0) sc.scrollLeft = mark * fw() - sc.clientWidth / 2; render(); });
    }

    // printouts (continuous form with tractor holes, dot-matrix text)
    renderPrintPage(lines, page, k, opts = {}) {
      const cols = opts.cols || 80, perPage = 66;
      const Wd = 570, Hd = 660;
      const cv = document.createElement('canvas'); cv.width = Math.round(Wd * k); cv.height = Math.round(Hd * k);
      const c = cv.getContext('2d');
      c.fillStyle = opts.roll ? '#f3efdc' : '#f5f6ee'; c.fillRect(0, 0, cv.width, cv.height);
      if (!opts.roll) {
        for (let l = 0; l < perPage; l += 6) { c.fillStyle = '#dbe9d0'; c.fillRect(30 * k, l * 10 * k, 510 * k, 30 * k); }
        c.fillStyle = '#c9cabb';
        for (let y = 0; y < Hd; y += 4) { c.fillRect(30 * k, y * k, 0.6 * k, 2 * k); c.fillRect(540 * k, y * k, 0.6 * k, 2 * k); }
        for (let y = 15; y < Hd; y += 30) for (const x of [15, 555]) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x * k, y * k, 4.7 * k, 0, 7); c.fill(); c.strokeStyle = '#b8b9ab'; c.lineWidth = 0.6 * k; c.stroke(); }
        c.fillStyle = '#aaa99a'; for (let x = 0; x < Wd; x += 6) c.fillRect(x * k, (Hd - 0.5) * k, 3 * k, 0.8 * k);
      }
      const ink = opts.roll ? 'rgba(40,38,58,0.92)' : 'rgba(34,32,44,0.9)';
      const x0 = opts.roll ? 30 : 45;
      let seed = page * 977 + 1;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (let l = 0; l < perPage; l++) {
        const s = lines[page * perPage + l]; if (!s) continue;
        for (let i = 0; i < Math.min(cols, s.length); i++) {
          const code = s.charCodeAt(i); if (code <= 32 || code > 126) continue;
          const g = A8.Px.F5[code - 32];
          for (let gx = 0; gx < 5; gx++) for (let gy = 0; gy < 8; gy++) if ((g[gx] >> gy) & 1) {
            const cx = (x0 + i * 6 + gx + 0.5) * k, cy = (l * 10 + 1 + gy + 0.5) * k;
            c.fillStyle = ink; c.globalAlpha = 0.75 + rnd() * 0.25;
            if (opts.roll) c.fillRect(cx - 0.55 * k, cy - 0.55 * k, 1.1 * k, 1.1 * k);
            else { c.beginPath(); c.arc(cx, cy, 0.46 * k, 0, 7); c.fill(); }
          }
        }
      }
      c.globalAlpha = 1;
      return cv;
    }
    showPrintout(p, opts = {}) {
      const t = this.t, lines = p.lines;
      const pages = Math.max(1, Math.ceil(lines.length / 66));
      const wrap = h('div', { class: 'printview' });
      const zoom = h('input', { type: 'range', min: 30, max: 200, value: 70 });
      const ctrl = h('div', { class: 'tv-ctrl' }, h('label', {}, t('tv.zoom') + ' ', zoom), h('span', { class: 'tv-info' }, `${pages} ${t('pv.pages')} · ${lines.length} ${t('v.line')}s`));
      const sc = h('div', { class: 'pv-scroll' });
      for (let pg = 0; pg < pages; pg++) { const cv = this.renderPrintPage(lines, pg, 2, opts); cv.className = 'pv-page'; sc.append(cv); }
      const setZ = () => { for (const cv of sc.children) cv.style.width = Math.round(570 * 2 * zoom.value / 100) + 'px'; };
      zoom.addEventListener('input', setZ); setZ();
      wrap.append(ctrl, sc);
      const name = (opts.roll ? 'teletype' : 'printout') + '-' + new Date(p.time || Date.now()).toISOString().slice(0, 19).replace(/[:T]/g, '-');
      this.openModal(opts.roll ? t('pv.ttyTitle') : t('pv.title'), wrap, {
        cls: 'wide', actions: [
          { label: t('pv.pdf'), fn: () => { const pgs = []; for (let pg = 0; pg < pages; pg++) pgs.push({ canvas: this.renderPrintPage(lines, pg, 2.5, opts), wPt: 684, hPt: 792 }); A8.util.download(name + '.pdf', A8.makePdf(pgs, name)); } },
          { label: t('pv.txt'), fn: () => A8.util.download(name + '.txt', lines.join('\r\n'), 'text/plain') }
        ]
      });
    }
    showPrintoutList() {
      const t = this.t, list = h('div', { class: 'lib' });
      const pr = this.dev.printer;
      if (!pr.printouts.length) list.append(h('p', {}, t('pv.none')));
      pr.printouts.forEach((p, i) => list.append(h('div', { class: 'litem' }, h('b', {}, `#${i + 1} · ${new Date(p.time).toLocaleTimeString()}`), h('small', {}, `${p.lines.length} ${t('v.line')}s · ${(p.lines.find(l => l.trim()) || '').slice(0, 40)}`), h('div', { class: 'lbtns' }, h('button', { class: 'mbtn', onclick: () => this.showPrintout(p) }, t('lib.view'))))));
      this.openModal(t('v.printouts'), list);
    }
    showTeletypePaper(tty) { this.showPrintout({ lines: tty.lines.slice(), time: new Date() }, { roll: true, cols: 72 }); }

    // ------------------------------------------------------------ games
    showDevice(dev) {
      const s = this.settings, panes = s.panes[s.layout] || DEFAULT_PANES[s.layout];
      if (panes.includes(dev)) return;
      if (s.layout === '1') { s.panes['2v'] = ['panel', dev]; this.setLayout('2v'); }
      else { const i = panes.length - 1; panes[i] = dev; this.replacePane(i, dev); }
      this.saveSoon(); this.renderMenu();
    }
    async playGame(g) {
      const t = this.t, m = this.m;
      if (g.where === 'vdm' && !this.settings.boards.vdm1) { this.toast(t('msg.vdmOff')); return; }
      if (!m.power) { m.powerOn(); this.onPower(); }
      const name = g.where === 'basic' ? g.id + '.BAS' : A8.SOFTWARE[g.id].name;
      this.toast(t('msg.playing', name)); this.closeMenu();
      if (g.where === 'basic') {
        const dev = this.dev[this.settings.ports['2sioA']];
        if (!dev) { this.toast(t('msg.noConsole')); return; }
        this.showDevice(this.settings.ports['2sioA']);
        this.loadProgram('basic', true); m.run();
        await new Promise(r => setTimeout(r, 350));
        this.typeInto(dev, 'NEW\r' + A8.BASIC_PROGRAMS[g.id] + '\rRUN\r');
      } else {
        this.showDevice(g.where === 'vdm' ? 'vdm1' : 'panel');
        this.loadProgram(g.id, true); m.run();
      }
      this.updateTop(); this.redrawAll();
    }

    // ------------------------------------------------------------ support the creator
    showSupport() {
      const t = this.t, cfg = A8.SUPPORT || {}, pix = cfg.pix || {}, box = h('div', { class: 'support' });
      const code = pix.code || (pix.key ? A8.QR.pixPayload(pix) : '');
      const link = (url, label, cls) => h('a', { class: 'mbtn pay ' + cls, href: url, target: '_blank', rel: 'noopener' }, label);
      const foot = () => h('p', { class: 'sup-foot' }, h('b', {}, t('sup.thanks')), ' ', h('a', { href: cfg.github || GITHUB, target: '_blank', rel: 'noopener' }, t('sup.github')));
      const mainView = () => {
        box.replaceChildren(h('p', {}, t('sup.intro')));
        const row = h('div', { class: 'pay-row' });
        if (cfg.kofi) row.append(link(cfg.kofi, t('sup.kofi'), 'kofi'));
        if (cfg.paypal) row.append(link(cfg.paypal, t('sup.paypal'), 'paypal'));
        if (cfg.payoneer) row.append(link(cfg.payoneer, t('sup.payoneer'), 'payoneer'));
        if (code) row.append(h('button', { class: 'mbtn pay pixbtn', onclick: pixView }, t('sup.pixBtn')));
        box.append(row.children.length ? row : h('p', { class: 'note' }, t('sup.none')), foot());
      };
      // the Pix screen: QR code, copy-and-paste code, payment link, key
      const pixView = () => {
        const tlv = str => { const o = {}; for (let i = 0; i + 4 <= str.length;) { const n = +str.substr(i + 2, 2); o[str.substr(i, 2)] = str.substr(i + 4, n); i += 4 + n; } return o; };
        const key = pix.key || tlv(tlv(code)['26'] || '')['01'] || '';
        const qr = A8.QR.toCanvas(A8.QR.encode(code, 'M'), 4); qr.className = 'pix-qr'; qr.setAttribute('role', 'img'); qr.setAttribute('aria-label', 'QR code Pix');
        const ta = h('textarea', { class: 'pix-code', readonly: 'readonly', rows: '4' }); ta.value = code;
        const copy = h('button', { class: 'mbtn', onclick: async () => {
          try { await navigator.clipboard.writeText(code); this.toast(t('sup.copied')); } catch (e) { ta.select(); try { document.execCommand('copy'); this.toast(t('sup.copied')); } catch (e2) { this.toast(t('sup.copyFail')); } }
        } }, t('sup.copy'));
        const side = h('div', { class: 'pix-side' }, h('p', {}, t('sup.pixHelp')), ta, copy);
        if (pix.link) side.append(link(pix.link, t('sup.pixLink'), 'pixlink'));
        if (key) side.append(h('small', {}, t('sup.key') + ': ' + key));
        box.replaceChildren(
          h('button', { class: 'mbtn sup-back', onclick: mainView }, '\u2190 ' + t('sup.back')),
          h('div', { class: 'pix' }, h('h5', {}, t('sup.pix')), h('div', { class: 'pix-row' }, qr, side)), foot());
      };
      mainView();
      this.openModal(t('sup.title'), box);
    }

    // ------------------------------------------------------------ workbooks
    openWorkbook(id) {
      const lang = this.settings.lang;
      let url;
      if (A8.WORKBOOKS_HTML) url = URL.createObjectURL(new Blob([A8.WORKBOOKS_HTML], { type: 'text/html' })) + '#' + lang + '-' + id;
      else url = 'workbooks.html#' + lang + '-' + id;
      const w = window.open(url, '_blank');
      if (!w) this.toast(this.t('msg.popup'));
    }

    // ------------------------------------------------------------ manual
    openManual() {
      const lang = this.settings.lang;
      let url;
      if (A8.MANUAL_HTML) { url = URL.createObjectURL(new Blob([A8.MANUAL_HTML], { type: 'text/html' })) + '#' + lang; }
      else url = 'manual.html#' + lang;
      const w = window.open(url, '_blank');
      if (!w) this.toast(this.t('msg.popup'));
    }

    // ------------------------------------------------------------ events from panel
    onPower() { this.updateTop(); this.redrawAll(); }
    onPanelAction() { }

    // ------------------------------------------------------------ main loop
    frame(now) {
      const dt = Math.min(50, Math.max(0, now - this.last)); this.last = now;
      try {
        this.m.runFrame(dt);
        this.dev.cassette.tick(dt);
        this.leds = this.m.readLeds();
        for (const v of this.views) if (v && v.draw) v.draw(now);
        if (this.m.running !== this._wasRunning) { this._wasRunning = this.m.running; this.updateTop(); }
      } catch (e) { console.error(e); }
      requestAnimationFrame(t => this.frame(t));
    }
  }

  A8.App = App;
  A8.h = h;
})(globalThis.A8 = globalThis.A8 || {});
