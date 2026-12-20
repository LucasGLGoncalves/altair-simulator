/*
 * Two-pass Intel 8080 assembler (Intel mnemonics) + disassembler.
 * Supports: labels, EQU/SET, ORG, DB/DW/DS, END, IF/ELSE/ENDIF, MACRO/ENDM (with LOCAL),
 * expressions with + - * / MOD SHL SHR AND OR XOR NOT HIGH LOW and C-style operators,
 * numbers in decimal, hex (0FFH, 0xFF, $FF), octal (377O / 377Q) and binary (1010B), 'c' chars, $ = PC.
 */
(function (A8) {
  'use strict';

  const REG = { B: 0, C: 1, D: 2, E: 3, H: 4, L: 5, M: 6, A: 7 };
  const RP = { B: 0, D: 1, H: 2, SP: 3 };
  const RPPUSH = { B: 0, D: 1, H: 2, PSW: 3 };
  const NOARG = { NOP: 0x00, RLC: 0x07, RRC: 0x0F, RAL: 0x17, RAR: 0x1F, DAA: 0x27, CMA: 0x2F, STC: 0x37, CMC: 0x3F,
    HLT: 0x76, RET: 0xC9, XCHG: 0xEB, XTHL: 0xE3, PCHL: 0xE9, SPHL: 0xF9, DI: 0xF3, EI: 0xFB,
    RNZ: 0xC0, RZ: 0xC8, RNC: 0xD0, RC: 0xD8, RPO: 0xE0, RPE: 0xE8, RP: 0xF0, RM: 0xF8 };
  const ALUR = { ADD: 0x80, ADC: 0x88, SUB: 0x90, SBB: 0x98, ANA: 0xA0, XRA: 0xA8, ORA: 0xB0, CMP: 0xB8 };
  const ALUI = { ADI: 0xC6, ACI: 0xCE, SUI: 0xD6, SBI: 0xDE, ANI: 0xE6, XRI: 0xEE, ORI: 0xF6, CPI: 0xFE };
  const ADDR16 = { LDA: 0x3A, STA: 0x32, LHLD: 0x2A, SHLD: 0x22, JMP: 0xC3, JNZ: 0xC2, JZ: 0xCA, JNC: 0xD2, JC: 0xDA,
    JPO: 0xE2, JPE: 0xEA, JP: 0xF2, JM: 0xFA, CALL: 0xCD, CNZ: 0xC4, CZ: 0xCC, CNC: 0xD4, CC: 0xDC, CPO: 0xE4,
    CPE: 0xEC, CP: 0xF4, CM: 0xFC };
  const OTHER = ['MOV', 'MVI', 'INR', 'DCR', 'LXI', 'DAD', 'INX', 'DCX', 'PUSH', 'POP', 'STAX', 'LDAX', 'RST', 'IN', 'OUT'];
  const DIRECTIVES = ['ORG', 'EQU', 'SET', 'DB', 'DW', 'DS', 'DEFB', 'DEFW', 'DEFS', 'END', 'IF', 'ELSE', 'ENDIF', 'MACRO',
    'ENDM', 'REPT', 'DEFL', 'LOCAL', '.8080', '.Z80', 'TITLE', 'PAGE', 'NAME', 'EJECT', 'SPACE', 'ASEG', 'CSEG', 'DSEG', 'PUBLIC', 'EXTRN'];
  const MNEMONICS = new Set([...Object.keys(NOARG), ...Object.keys(ALUR), ...Object.keys(ALUI), ...Object.keys(ADDR16), ...OTHER]);

  class AsmError extends Error {}

  // ---------- Expression tokenizer / evaluator ----------
  function tokenizeExpr(s) {
    const out = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === ' ' || ch === '\t') { i++; continue; }
      if (ch === "'" || ch === '"') {
        let j = i + 1, str = '';
        while (j < s.length) {
          if (s[j] === ch) { if (s[j + 1] === ch) { str += ch; j += 2; continue; } break; }
          str += s[j++];
        }
        if (j >= s.length) throw new AsmError('unterminated string');
        out.push({ t: 'str', v: str }); i = j + 1; continue;
      }
      if (/[0-9]/.test(ch) || (ch === '$' && /[0-9A-Fa-f]/.test(s[i + 1] || ''))) {
        let j = i; if (ch === '$') j++;
        while (j < s.length && /[0-9A-Za-z]/.test(s[j])) j++;
        out.push({ t: 'num', v: parseNumber(s.slice(i, j)) }); i = j; continue;
      }
      if (/[A-Za-z_?@.]/.test(ch)) {
        let j = i;
        while (j < s.length && /[A-Za-z0-9_?@.$]/.test(s[j])) j++;
        out.push({ t: 'id', v: s.slice(i, j).toUpperCase() }); i = j; continue;
      }
      const two = s.substr(i, 2);
      if (['<<', '>>', '<=', '>=', '==', '!=', '<>'].includes(two)) { out.push({ t: 'op', v: two }); i += 2; continue; }
      if ('+-*/()&|^~<>=%$,'.includes(ch)) { out.push({ t: 'op', v: ch }); i++; continue; }
      throw new AsmError('bad character in expression: ' + ch);
    }
    return out;
  }

  function parseNumber(tok) {
    let s = tok.toUpperCase();
    if (s.startsWith('$')) return parseInt(s.slice(1), 16);
    if (s.startsWith('0X')) return parseInt(s.slice(2), 16);
    let v;
    const last = s[s.length - 1];
    if (last === 'H') v = parseInt(s.slice(0, -1), 16);
    else if (last === 'O' || last === 'Q') v = parseInt(s.slice(0, -1), 8);
    else if (last === 'B' && /^[01]+B$/.test(s)) v = parseInt(s.slice(0, -1), 2);
    else if (last === 'D' && /^[0-9]+D$/.test(s)) v = parseInt(s.slice(0, -1), 10);
    else if (/^[0-9]+$/.test(s)) v = parseInt(s, 10);
    else throw new AsmError('bad number: ' + tok);
    if (isNaN(v)) throw new AsmError('bad number: ' + tok);
    return v;
  }

  function evalExpr(str, ctx) {
    const toks = tokenizeExpr(str);
    let p = 0;
    const peek = () => toks[p];
    const isOp = (v) => toks[p] && ((toks[p].t === 'op' && toks[p].v === v) || (toks[p].t === 'id' && toks[p].v === v));
    function primary() {
      const tk = toks[p];
      if (!tk) throw new AsmError('missing operand');
      if (tk.t === 'num') { p++; return tk.v; }
      if (tk.t === 'str') {
        p++;
        if (tk.v.length === 1) return tk.v.charCodeAt(0);
        if (tk.v.length === 2) return (tk.v.charCodeAt(0) << 8) | tk.v.charCodeAt(1);
        throw new AsmError('string too long in expression');
      }
      if (tk.t === 'op' && tk.v === '(') { p++; const v = orx(); if (!isOp(')')) throw new AsmError('missing )'); p++; return v; }
      if (tk.t === 'op' && tk.v === '$') { p++; return ctx.pc; }
      if (tk.t === 'id') {
        p++;
        if (ctx.symbols.has(tk.v)) return ctx.symbols.get(tk.v);
        if (ctx.pass === 1) { ctx.undefinedRef = true; return 0; }
        throw new AsmError('undefined symbol: ' + tk.v);
      }
      throw new AsmError('unexpected ' + tk.v);
    }
    function unary() {
      if (isOp('-')) { p++; return -unary(); }
      if (isOp('+')) { p++; return unary(); }
      if (isOp('NOT') || isOp('~')) { p++; return ~unary(); }
      if (isOp('HIGH')) { p++; return (unary() >> 8) & 0xff; }
      if (isOp('LOW')) { p++; return unary() & 0xff; }
      return primary();
    }
    function mul() {
      let v = unary();
      for (;;) {
        if (isOp('*')) { p++; v = v * unary(); }
        else if (isOp('/')) { p++; const d = unary(); if (!d) throw new AsmError('division by zero'); v = Math.trunc(v / d); }
        else if (isOp('MOD') || isOp('%')) { p++; const d = unary(); if (!d) throw new AsmError('division by zero'); v = v % d; }
        else if (isOp('SHL') || isOp('<<')) { p++; v = v << unary(); }
        else if (isOp('SHR') || isOp('>>')) { p++; v = (v & 0xffff) >>> unary(); }
        else return v;
      }
    }
    function add() {
      let v = mul();
      for (;;) {
        if (isOp('+')) { p++; v += mul(); } else if (isOp('-')) { p++; v -= mul(); } else return v;
      }
    }
    function rel() {
      let v = add();
      const ops = { EQ: (a, b) => a === b, '=': (a, b) => a === b, '==': (a, b) => a === b, NE: (a, b) => a !== b, '!=': (a, b) => a !== b,
        '<>': (a, b) => a !== b, LT: (a, b) => a < b, '<': (a, b) => a < b, LE: (a, b) => a <= b, '<=': (a, b) => a <= b,
        GT: (a, b) => a > b, '>': (a, b) => a > b, GE: (a, b) => a >= b, '>=': (a, b) => a >= b };
      for (;;) {
        const tk = peek();
        if (tk && ops[tk.v] && (tk.t === 'op' || tk.t === 'id')) { p++; const b = add(); v = ops[tk.v](v & 0xffff, b & 0xffff) ? 0xffff : 0; }
        else return v;
      }
    }
    function andx() { let v = rel(); while (isOp('AND') || isOp('&')) { p++; v = v & rel(); } return v; }
    function orx() {
      let v = andx();
      for (;;) {
        if (isOp('OR') || isOp('|')) { p++; v = v | andx(); }
        else if (isOp('XOR') || isOp('^')) { p++; v = v ^ andx(); }
        else return v;
      }
    }
    const v = orx();
    if (p < toks.length) throw new AsmError('unexpected ' + toks[p].v);
    return v;
  }

  // Splits operands on commas that are outside quotes/parentheses.
  function splitOperands(s) {
    const out = []; let cur = '', q = null, depth = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (q) { cur += ch; if (ch === q) { if (s[i + 1] === q) { cur += s[++i]; } else q = null; } continue; }
      if (ch === "'" || ch === '"') { q = ch; cur += ch; continue; }
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    if (cur.trim() !== '' || out.length) out.push(cur.trim());
    return out;
  }

  // Macro arguments: like splitOperands, but <...> groups an argument (M80 style)
  function splitMacroArgs(s) {
    const out = []; let cur = '', q = null, depth = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (q) { cur += ch; if (ch === q) q = null; continue; }
      if ((ch === "'" || ch === '"') && depth === 0) { q = ch; cur += ch; continue; }
      if (ch === '<') { if (depth++ === 0) continue; }
      if (ch === '>') { if (--depth === 0) continue; }
      if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    if (cur.trim() !== '' || out.length) out.push(cur.trim());
    return out;
  }

  function stripComment(line) {
    let q = null;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) { if (ch === q) q = null; continue; }
      if (ch === "'" || ch === '"') { q = ch; continue; }
      if (ch === ';') return line.slice(0, i);
    }
    return line;
  }

  // Parses a source line into {label, op, args}
  function parseLine(raw) {
    const line = stripComment(raw).replace(/\s+$/, '');
    if (!line.trim()) return null;
    if (/^\s*\*/.test(raw) && /^\*/.test(raw.trim())) return null; // '*' comment lines
    let rest = line, label = null;
    const m = /^\s*([A-Za-z_?@.][A-Za-z0-9_?@.$]*)\s*:{1,2}/.exec(rest);
    if (m) { label = m[1].toUpperCase(); rest = rest.slice(m[0].length); }
    let t = rest.trim();
    let op = null, args = '';
    const m2 = /^([A-Za-z_?@.][A-Za-z0-9_?@.$]*)(.*)$/.exec(t);
    if (m2) { op = m2[1].toUpperCase(); args = m2[2].trim(); }
    else if (t) throw new AsmError('syntax error');
    // label without colon in column 1 (e.g. "NAME EQU 5" or "LOOP MOV A,B")
    if (!label && op && !/^\s/.test(line)) {
      const m3 = /^([A-Za-z_?@.][A-Za-z0-9_?@.$]*)(.*)$/.exec(args);
      const nextWord = m3 ? m3[1].toUpperCase() : null;
      if (nextWord && (nextWord === 'EQU' || nextWord === 'SET' || nextWord === 'DEFL' || nextWord === 'MACRO' || ((MNEMONICS.has(nextWord) || DIRECTIVES.includes(nextWord)) && !MNEMONICS.has(op) && !DIRECTIVES.includes(op)))) {
        label = op; op = nextWord; args = m3[2].trim();
      } else if (!MNEMONICS.has(op) && !DIRECTIVES.includes(op) && !nextWord) {
        label = op; op = null; args = '';
      }
    }
    return { label, op, args };
  }

  function assemble(source, opts = {}) {
    const srcLines = source.replace(/\r/g, '').split('\n');
    const symbols = new Map();
    if (opts.symbols) for (const k in opts.symbols) symbols.set(k.toUpperCase(), opts.symbols[k]);
    const macros = new Map();
    let errors = [], listing = [], image = new Uint8Array(65536), used = new Uint8Array(65536), start = null;

    for (let pass = 1; pass <= 2; pass++) {
      errors = []; listing = []; image.fill(0); used.fill(0);
      let pc = opts.org || 0, ended = false, macroCounter = 0;
      const condStack = [];
      // expand macros into a flat list of {text, lineNo}
      const queue = srcLines.map((t, i) => ({ text: t, lineNo: i + 1 }));
      let defining = null;
      const ctx = { symbols, pass, pc: 0, undefinedRef: false };
      const emit = (bytes, entry) => {
        for (const b of bytes) {
          if (pass === 2) { image[pc] = b & 0xff; used[pc] = 1; }
          pc = (pc + 1) & 0xffff;
        }
        if (entry) entry.bytes = entry.bytes.concat(bytes.map(b => b & 0xff));
      };
      for (let qi = 0; qi < queue.length && !ended; qi++) {
        const { text, lineNo, macroLine } = queue[qi];
        const entry = { lineNo, addr: pc, bytes: [], text, macroLine: !!macroLine };
        try {
          let pl = parseLine(text);
          if (defining) {
            if (pl && pl.op === 'ENDM') { macros.set(defining.name, defining); defining = null; }
            else defining.body.push(text);
            if (!macroLine) listing.push(entry);
            continue;
          }
          const active = condStack.every(c => c);
          if (pl && (pl.op === 'IF' || pl.op === 'ELSE' || pl.op === 'ENDIF')) {
            if (pl.op === 'IF') { ctx.pc = pc; condStack.push(active ? !!(evalExpr(pl.args, ctx) & 0xffff) : false); }
            else if (pl.op === 'ELSE') { if (!condStack.length) throw new AsmError('ELSE without IF'); condStack[condStack.length - 1] = !condStack[condStack.length - 1]; }
            else { if (!condStack.length) throw new AsmError('ENDIF without IF'); condStack.pop(); }
            entry.noaddr = true; if (!macroLine) listing.push(entry);
            continue;
          }
          if (!active || !pl) { entry.noaddr = true; if (!macroLine || pl) listing.push(entry); continue; }
          ctx.pc = pc; ctx.undefinedRef = false;
          const { label, op, args } = pl;
          if (op === 'REPT') {
            if (label) symbols.set(label, pc);
            const n = evalExpr(args, ctx);
            const body = []; let depth = 1, k = qi + 1;
            for (; k < queue.length; k++) {
              const pb = parseLine(queue[k].text);
              if (pb && (pb.op === 'REPT' || pb.op === 'MACRO')) depth++;
              if (pb && pb.op === 'ENDM' && --depth === 0) break;
              body.push(queue[k]);
            }
            const exp = [];
            for (let r = 0; r < n; r++) for (const b of body) exp.push({ text: b.text, lineNo: b.lineNo, macroLine: true });
            queue.splice(qi + 1, k - qi, ...exp);
            entry.noaddr = true; listing.push(entry); continue;
          }
          if (op === 'MACRO') {
            if (!label) throw new AsmError('MACRO needs a name');
            defining = { name: label, params: args ? splitOperands(args).map(s => s.toUpperCase()) : [], body: [] };
            entry.noaddr = true; listing.push(entry); continue;
          }
          if (op === 'DEFL') pl.op = 'SET';
          if (op === 'EQU' || op === 'SET' || op === 'DEFL') {
            if (!label) throw new AsmError(op + ' needs a name');
            const v = evalExpr(args, ctx) & 0xffff;
            if (op === 'EQU' && pass === 1 && symbols.has(label) && !ctx.undefinedRef && symbols.get(label) !== v && !opts.symbols?.[label]) throw new AsmError('duplicate symbol: ' + label);
            symbols.set(label, v); entry.value = v; entry.noaddr = true; listing.push(entry); continue;
          }
          if (label) {
            if (pass === 1 && symbols.has(label) && symbols.get(label) !== pc) throw new AsmError('duplicate label: ' + label);
            symbols.set(label, pc);
          }
          if (!op) { listing.push(entry); continue; }
          if (macros.has(op)) {
            const mac = macros.get(op);
            const actual = args ? splitMacroArgs(args) : [];
            macroCounter++;
            const locals = {};
            const lines = [];
            for (const bl of mac.body) {
              const pb = parseLine(bl);
              if (pb && pb.op === 'LOCAL') { for (const n of splitOperands(pb.args)) locals[n.toUpperCase()] = '??' + n.toUpperCase() + macroCounter; continue; }
              lines.push(bl);
            }
            const expanded = lines.map(bl => {
              let s = bl;
              mac.params.forEach((pn, i) => { s = s.replace(new RegExp('\\b' + pn.replace(/[?@.$]/g, '\\$&') + '\\b', 'gi'), actual[i] !== undefined ? actual[i] : ''); });
              for (const ln in locals) s = s.replace(new RegExp('\\b' + ln.replace(/[?@.$]/g, '\\$&') + '\\b', 'gi'), locals[ln]);
              s = s.replace(/&/g, '');
              return { text: s, lineNo, macroLine: true };
            });
            queue.splice(qi + 1, 0, ...expanded);
            entry.noaddr = true; listing.push(entry); continue;
          }
          const ops = args ? splitOperands(args) : [];
          const ev = (s) => evalExpr(s, ctx);
          const reg = (s) => { const u = s.toUpperCase(); if (u in REG) return REG[u]; const v = ev(s); if (v < 0 || v > 7) throw new AsmError('bad register'); return v; };
          const need = (n) => { if (ops.length !== n) throw new AsmError(op + ' expects ' + n + ' operand(s)'); };
          const b8 = (v) => { if (pass === 2 && (v > 255 || v < -256)) throw new AsmError('value out of 8-bit range: ' + v); return v & 0xff; };
          if (op in NOARG) { need(0); emit([NOARG[op]], entry); }
          else if (op in ALUR) { need(1); emit([ALUR[op] | reg(ops[0])], entry); }
          else if (op in ALUI) { need(1); emit([ALUI[op], b8(ev(ops[0]))], entry); }
          else if (op in ADDR16) { need(1); const v = ev(ops[0]) & 0xffff; emit([ADDR16[op], v & 0xff, v >> 8], entry); }
          else switch (op) {
            case 'MOV': { need(2); const d = reg(ops[0]), s = reg(ops[1]); if (d === 6 && s === 6) throw new AsmError('MOV M,M is HLT'); emit([0x40 | (d << 3) | s], entry); break; }
            case 'MVI': need(2); emit([0x06 | (reg(ops[0]) << 3), b8(ev(ops[1]))], entry); break;
            case 'INR': need(1); emit([0x04 | (reg(ops[0]) << 3)], entry); break;
            case 'DCR': need(1); emit([0x05 | (reg(ops[0]) << 3)], entry); break;
            case 'LXI': case 'DAD': case 'INX': case 'DCX': {
              const r = ops[0] ? ops[0].toUpperCase() : '';
              if (!(r in RP)) throw new AsmError('bad register pair');
              const base = { LXI: 0x01, DAD: 0x09, INX: 0x03, DCX: 0x0B }[op] | (RP[r] << 4);
              if (op === 'LXI') { need(2); const v = ev(ops[1]) & 0xffff; emit([base, v & 0xff, v >> 8], entry); }
              else { need(1); emit([base], entry); }
              break;
            }
            case 'PUSH': case 'POP': {
              need(1); const r = ops[0].toUpperCase();
              if (!(r in RPPUSH)) throw new AsmError('bad register pair');
              emit([(op === 'PUSH' ? 0xC5 : 0xC1) | (RPPUSH[r] << 4)], entry); break;
            }
            case 'STAX': case 'LDAX': {
              need(1); const r = ops[0].toUpperCase();
              if (r !== 'B' && r !== 'D') throw new AsmError('STAX/LDAX need B or D');
              emit([(op === 'STAX' ? 0x02 : 0x0A) | (r === 'D' ? 0x10 : 0)], entry); break;
            }
            case 'RST': { need(1); const n = ev(ops[0]); if (n < 0 || n > 7) throw new AsmError('RST 0-7'); emit([0xC7 | (n << 3)], entry); break; }
            case 'IN': need(1); emit([0xDB, b8(ev(ops[0]))], entry); break;
            case 'OUT': need(1); emit([0xD3, b8(ev(ops[0]))], entry); break;
            case 'ORG': need(1); pc = ev(ops[0]) & 0xffff; entry.addr = pc; break;
            case 'DB': case 'DEFB': {
              const bytes = [];
              for (const o of ops) {
                const tk = /^(['"])(.*)\1$/s.exec(o);
                if (tk && tk[2].replace(/''|""/g, 'x').length !== 1) { for (const ch of tk[2].replace(tk[1] + tk[1], tk[1])) bytes.push(ch.charCodeAt(0)); }
                else bytes.push(b8(ev(o)));
              }
              emit(bytes, entry); break;
            }
            case 'DW': case 'DEFW': { const bytes = []; for (const o of ops) { const v = ev(o) & 0xffff; bytes.push(v & 0xff, v >> 8); } emit(bytes, entry); break; }
            case 'DS': case 'DEFS': {
              const n = ev(ops[0]); if (ctx.undefinedRef) throw new AsmError('DS size must be defined before use');
              if (ops.length > 1) { const f = b8(ev(ops[1])); emit(new Array(n).fill(f), entry); }
              else { pc = (pc + n) & 0xffff; entry.ds = n; }
              break;
            }
            case 'END': if (ops.length) start = ev(ops[0]) & 0xffff; ended = true; break;
            case 'LOCAL': case 'ENDM': throw new AsmError(op + ' outside macro');
            case 'TITLE': case 'PAGE': case 'NAME': case 'EJECT': case 'SPACE': case 'ASEG': case 'CSEG': case 'DSEG': case 'PUBLIC': case 'EXTRN': case '.8080': case '.Z80': break;
            default: throw new AsmError('unknown instruction: ' + op);
          }
          listing.push(entry);
        } catch (e) {
          if (!(e instanceof AsmError)) throw e;
          if (pass === 2 || e.message.startsWith('duplicate')) errors.push({ line: lineNo, msg: e.message, text });
          entry.error = e.message; listing.push(entry);
        }
      }
      if (defining) errors.push({ line: srcLines.length, msg: 'MACRO without ENDM', text: '' });
      if (condStack.length) errors.push({ line: srcLines.length, msg: 'IF without ENDIF', text: '' });
      if (pass === 1 && errors.length) break;
    }
    // segments
    const segments = [];
    let s = -1;
    for (let a = 0; a <= 65536; a++) {
      if (a < 65536 && used[a]) { if (s < 0) s = a; }
      else if (s >= 0) { segments.push({ addr: s, data: image.slice(s, a) }); s = -1; }
    }
    return { errors, listing, segments, symbols, start: start === null ? (segments[0] ? segments[0].addr : 0) : start, image, used };
  }

  // ---------- Formatting helpers ----------
  const hex2 = v => (v & 0xff).toString(16).toUpperCase().padStart(2, '0');
  const hex4 = v => (v & 0xffff).toString(16).toUpperCase().padStart(4, '0');
  const oct3 = v => (v & 0xff).toString(8).padStart(3, '0');
  const splitOct = v => oct3(v >> 8) + ' ' + oct3(v);

  function formatListing(res, mode = 'hex') {
    const lines = [];
    for (const e of res.listing) {
      if (e.macroLine && !e.bytes.length) continue;
      if (e.noaddr && e.value === undefined && !e.bytes.length && /^\s*;/.test(e.text)) { lines.push(e.text); continue; }
      let left;
      const addr = e.noaddr ? (e.value !== undefined ? (mode === 'oct' ? '=' + splitOct(e.value) : '=' + hex4(e.value)) : '') : (mode === 'oct' ? splitOct(e.addr) : hex4(e.addr));
      const bytes = e.bytes.slice(0, mode === 'oct' ? 3 : 4).map(mode === 'oct' ? oct3 : hex2).join(' ');
      left = (addr.padEnd(mode === 'oct' ? 8 : 5) + ' ' + bytes).padEnd(mode === 'oct' ? 21 : 18);
      lines.push((e.error ? '!! ' : '') + left + ' ' + (e.macroLine ? '+' : ' ') + e.text);
      if (e.error) lines.push('   ^ ' + e.error);
      for (let i = (mode === 'oct' ? 3 : 4); i < e.bytes.length; i += (mode === 'oct' ? 3 : 4)) {
        const a = (e.addr + i) & 0xffff;
        lines.push(((mode === 'oct' ? splitOct(a) : hex4(a)).padEnd(mode === 'oct' ? 8 : 5) + ' ' + e.bytes.slice(i, i + (mode === 'oct' ? 3 : 4)).map(mode === 'oct' ? oct3 : hex2).join(' ')));
      }
    }
    return lines.join('\n');
  }

  // ---------- Disassembler ----------
  const RN = ['B', 'C', 'D', 'E', 'H', 'L', 'M', 'A'];
  const RPN = ['B', 'D', 'H', 'SP'];
  const RPQ = ['B', 'D', 'H', 'PSW'];
  const ALUN = ['ADD', 'ADC', 'SUB', 'SBB', 'ANA', 'XRA', 'ORA', 'CMP'];
  const ALUIN = ['ADI', 'ACI', 'SUI', 'SBI', 'ANI', 'XRI', 'ORI', 'CPI'];
  const CC = ['NZ', 'Z', 'NC', 'C', 'PO', 'PE', 'P', 'M'];
  const DIS = new Array(256);
  (function build() {
    for (let op = 0; op < 256; op++) {
      let m = '?', len = 1;
      const hi = op >> 6, r1 = (op >> 3) & 7, r2 = op & 7, rp = (op >> 4) & 3;
      if (hi === 1) m = op === 0x76 ? 'HLT' : `MOV ${RN[r1]},${RN[r2]}`;
      else if (hi === 2) m = `${ALUN[r1]} ${RN[r2]}`;
      else if (hi === 0) {
        switch (r2) {
          case 0: m = op === 0 ? 'NOP' : '*NOP'; break;
          case 1: if (op & 8) m = `DAD ${RPN[rp]}`; else { m = `LXI ${RPN[rp]},#w`; len = 3; } break;
          case 2: { const t = [['STAX B', 1], ['LDAX B', 1], ['STAX D', 1], ['LDAX D', 1], ['SHLD #w', 3], ['LHLD #w', 3], ['STA #w', 3], ['LDA #w', 3]][r1]; m = t[0]; len = t[1]; break; }
          case 3: m = (op & 8 ? 'DCX ' : 'INX ') + RPN[rp]; break;
          case 4: m = `INR ${RN[r1]}`; break;
          case 5: m = `DCR ${RN[r1]}`; break;
          case 6: m = `MVI ${RN[r1]},#b`; len = 2; break;
          case 7: m = ['RLC', 'RRC', 'RAL', 'RAR', 'DAA', 'CMA', 'STC', 'CMC'][r1]; break;
        }
      } else {
        switch (r2) {
          case 0: m = 'R' + CC[r1]; break;
          case 1: m = (op & 8) ? ['RET', '*RET', 'PCHL', 'SPHL'][rp] : `POP ${RPQ[rp]}`; break;
          case 2: m = `J${CC[r1]} #w`; len = 3; break;
          case 3: { const t = [['JMP #w', 3], ['*JMP #w', 3], ['OUT #b', 2], ['IN #b', 2], ['XTHL', 1], ['XCHG', 1], ['DI', 1], ['EI', 1]][r1]; m = t[0]; len = t[1]; break; }
          case 4: m = `C${CC[r1]} #w`; len = 3; break;
          case 5: if (op & 8) { m = op === 0xCD ? 'CALL #w' : '*CALL #w'; len = 3; } else m = `PUSH ${RPQ[rp]}`; break;
          case 6: m = `${ALUIN[r1]} #b`; len = 2; break;
          case 7: m = `RST ${r1}`; break;
        }
      }
      DIS[op] = { m, len };
    }
  })();

  function disasm(read, addr, mode = 'hex') {
    const op = read(addr);
    const d = DIS[op];
    const b1 = read((addr + 1) & 0xffff), b2 = read((addr + 2) & 0xffff);
    const fb = mode === 'oct' ? (v => oct3(v)) : (v => hex2(v) + 'H');
    const fw = mode === 'oct' ? (v => splitOct(v)) : (v => hex4(v) + 'H');
    let text = d.m.replace('#b', fb(b1)).replace('#w', fw((b2 << 8) | b1));
    text = text.replace(/\b([A-F][0-9A-F]*H)\b/g, '0$1');
    const bytes = [op, b1, b2].slice(0, d.len);
    return { text, len: d.len, bytes };
  }

  A8.Asm = { assemble, formatListing, disasm, evalExpr, parseNumber, hex2, hex4, oct3, splitOct, DIS };
})(globalThis.A8 = globalThis.A8 || {});
