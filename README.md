# Altair 8800 Simulator

A MITS Altair 8800 you can actually operate: a cycle-level Intel 8080, a working front panel with every light and switch of the original, period peripherals, and a four-language manual that teaches the panel, paper tape, machine language, 8080 assembly and BASIC. Pixel-art look inspired by bureaucratic pixel-art games; runs entirely in the browser, offline, from a single HTML file.

![Front panel](docs/panel.png)

## Features

**Machine**
- Intel 8080 core validated against TST8080, CPUTEST, 8080PRE and the full 8080EXM exerciser (23.8 billion cycles, all CRCs pass).
- Every front-panel light driven by the real bus: status word (INTE, PROT, MEMR, INP, M1, OUT, HLTA, STACK, WO, INT), WAIT, HLDA, A15–A0, D7–D0, with persistence so *Kill the Bit* works as on the real machine.
- All switches and functions: OFF/ON, STOP/RUN, SINGLE STEP (by machine cycle, as the hardware does, or by instruction), EXAMINE/NEXT, DEPOSIT/NEXT, RESET/CLR, PROTECT/UNPROTECT (1 KB blocks), AUX, sense switches on port FFh.
- Press-and-hold switches: holding a switch opens a large gauge and you drag the lever between positions, so nothing flips by accident (a quick single-click mode is available).
- Configurable RAM (1–64 KB), clock (2 MHz original, 4, 10 MHz or maximum), random RAM at power-on, interrupts (RST 7 without a vector board).

**S-100 boards and peripherals**
- 88-2SIO (6850) and 88-SIO serial boards, with selectable cable and baud rate per port.
- Lear Siegler ADM-3A video terminal (cursor addressing, white/green/amber phosphor).
- Teletype ASR-33 and KSR-33 (LINE/LOCAL, upper case, 10 cps) with paper tape reader and punch.
- Paper tape close-up view with moving tape and falling chad, plus a full-tape viewer with horizontal scroll, zoom and byte decoding.
- Altair 110 / 88-LP line printer on the 88-LPC: continuous-form paper with tractor holes and green bars; tear off, view, save as PDF or text.
- 88-ACR cassette interface and recorder (REC/PLAY/REW/FF, counter, spinning reels).
- 88-DCDD 8" and 88-MDS 5¼" floppy controllers (MITS 137-byte sector format), mount/eject/download `.dsk` images.
- Processor Technology VDM-1 video board (memory-mapped 64×16 at CC00h, scroll port C8h).
- MITS Comter II terminal.
- 88-PMC boot PROM at FF00h that selects the boot device with sense switches A9–A8.

**Software (original, written for this project)**
- **TINY BASIC 8800** — an integer BASIC in 8080 assembly: strings A$–Z$, arrays, FOR/NEXT, GOSUB, ON GOTO/GOSUB, READ/DATA, INPUT, LPRINT/LLIST, CSAVE/CLOAD, PEEK/POKE/INP/OUT/WAIT/USR, INKEY$ and the usual string functions.
- **MONITOR 8800** — dump, edit, fill, go, port in/out.
- Two-stage tape loader (30 bytes to toggle in), boot PROM, and demos: Kill the Bit (Dean McDaniel, 1975), add two numbers, binary counter, terminal echo, hello world, memory test, VDM-1 demo, printer test page, and six BASIC example programs.

**Study tools** (clearly marked as modern aids): readout strip under the panel (address/data in split octal and hex, status names, disassembly), a debugger with breakpoints and a two-pass assembler with macros, octal/hex listings, “deposit into memory” and “make tape”.

**Interface**: one to four panes in six layouts, a side menu for the library, media, machine and bus configuration, full UI in Português (BR), English, Deutsch and Français, state save/load, and a `?` button that opens the manual in a new tab (with PDF download).

![Workstation layout](docs/workstation.png)

## Quick start

```bash
npm run build          # writes dist/index.html, dist/manual.html, dist/altair8800-standalone.html
npm run pdf            # optional: dist/manual-{pt,en,de,fr}.pdf (needs Python + Playwright)
npm run serve          # http://localhost:8080
```

`dist/altair8800-standalone.html` is the whole simulator **and** the manual in one file: open it from disk, no server needed.

Requirements: Node 18+. The PDF step needs `pip install playwright && python -m playwright install chromium`. Regenerating the pixel font (`tools/make_font.py`) needs `fonttools`; the built font is already in `src/fonts/`.

## Tests

```bash
npm test               # assembler, BASIC, loaders, boot PROM, cassette, front panel, every manual example
npm run test:cpu       # also downloads and runs the 8080 CPU exercisers
```

## Deploying to Hostinger

The workflow in `.github/workflows/deploy.yml` tests, builds and renders the PDFs on every push to `main`, then deploys in one of two ways:

1. **Git deployment (no FTP password in GitHub).** The workflow publishes the built site to the `site` branch. In hPanel open your website, then *Advanced → GIT*, click *Connect with GitHub*, pick this repository, set **Branch** to `site`, keep the source directory at the repository root and the deploy directory at `public_html`, and click *Deploy*. Auto-deployment then pulls every update (no build runs on Hostinger, which is why the branch holds the already-built files).
2. **FTP(S).** Add the repository secrets `FTP_SERVER`, `FTP_USERNAME` and `FTP_PASSWORD` (hPanel → *Files → FTP Accounts*). Optional: `FTP_SERVER_DIR` (default `public_html/`) and `FTP_PROTOCOL` (default `ftps`; use `ftp` if TLS is not available on your plan). The FTP step runs only when `FTP_SERVER` is set.

Manual alternative: upload the contents of `dist/` to `public_html` with the hPanel File Manager.

## Project layout

```
src/js/cpu8080.js           Intel 8080 core
src/js/asm8080.js           assembler + disassembler
src/js/machine.js           bus, memory, protection, front-panel logic, LED persistence
src/js/devices/             S-100 boards and peripheral models
src/js/ui/                  pixel-art views, panel, app shell, PDF writer, sounds
src/software/               8080 sources: BASIC, monitor, loaders, boot PROM, demos, BASIC programs
manual/                     manual template, shared code examples, content in 4 languages
tools/                      build, PDF rendering, font generator, software bundler
tests/                      headless harness and test suite
```

## Credits and notices

See [NOTICE.md](NOTICE.md). The 5×7 font derives from Adafruit-GFX (BSD). Microsoft’s Altair BASIC is proprietary and not included. Manufacturer names identify the simulated equipment only; no logos are reproduced.

---

## Em português

Simulador do MITS Altair 8800 para estudo e hobby: CPU 8080 emulada ciclo a ciclo, painel frontal completo (chaves acionadas segurando e arrastando), periféricos da época (ADM-3A, ASR-33/KSR-33 com leitora e perfuradora de fita, impressora Altair 110 com formulário contínuo e PDF, cassete 88-ACR, disquetes 88-DCDD/88-MDS, VDM-1, Comter II) e um manual em português, inglês, alemão e francês com curso de linguagem de máquina, assembly 8080 e BASIC.

- `npm run build` gera o site em `dist/`; `dist/altair8800-standalone.html` é tudo num único arquivo.
- `npm test` roda a bateria de testes.
- Para publicar na Hostinger, veja a seção *Deploying to Hostinger* acima (ramo `site` com o Git do hPanel, ou FTP pelos *secrets* do repositório).

Licença MIT.
