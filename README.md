# Altair Simulator

**A MITS Altair 8800 you can actually operate, in your browser.**

A cycle-level Intel 8080, a working front panel with every light and switch of the 1975 original, the peripherals people plugged into it, games of the era, and a four-language manual and set of workbooks that teach the front panel, punched tape, machine language, 8080 assembly and BASIC. It runs offline, and the whole thing also fits in a single HTML file.

[![Build, test and deploy](https://github.com/LucasGLGoncalves/altair-simulator/actions/workflows/deploy.yml/badge.svg)](https://github.com/LucasGLGoncalves/altair-simulator/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Languages: pt-BR · en · de · fr](https://img.shields.io/badge/UI-pt--BR%20%C2%B7%20en%20%C2%B7%20de%20%C2%B7%20fr-informational)

Created by **Lucas Gonçalves** · [github.com/LucasGLGoncalves](https://github.com/LucasGLGoncalves/)

![The Altair 8800 front panel](docs/panel.png)

## Contents

- [Highlights](#highlights)
- [Screenshots](#screenshots)
- [Getting started](#getting-started)
- [A first session](#a-first-session)
- [Features in detail](#features-in-detail)
- [Manual and workbooks](#manual-and-workbooks)
- [Tests](#tests)
- [Deployment](#deployment)
- [Donation links](#donation-links)
- [How it works](#how-it-works)
- [Project structure](#project-structure)
- [Contributing](#contributing)
- [Credits and license](#credits-and-license)

## Highlights

- **A real 8080.** The CPU core passes TST8080, CPUTEST, 8080PRE and the full 8080EXM exerciser (23.8 billion cycles, every CRC correct).
- **A faithful front panel.** Every light is driven by the simulated bus, with persistence, so programs that “draw” on the lights, such as *Kill the Bit*, look the way they did on the real machine. Switches are operated by press, hold and drag, so nothing flips by accident. A **SAFE SWITCH** toggle on the top bar makes them change with a single click when you want speed.
- **Period peripherals.** ADM-3A terminal, ASR-33 and KSR-33 teletypes with paper tape reader and punch, an Altair 110 line printer on tractor-feed paper (with PDF export), cassette recorder, 8" and 5¼" floppy drives, VDM-1 video board and Comter II terminal.
- **Software to run.** An original integer BASIC (TINY BASIC 8800), a machine-code monitor, tape loaders, a boot PROM and demo programs.
- **Games of the era.** Panel Pong, Light Memory and Reaction Timer on the lights, TREK 8800, LUNAR, WUMPUS, HAMURABI, BAGELS and 23 MATCHES in BASIC, and Conway’s Game of Life on the VDM-1.
- **Learning material.** A full manual and five workbooks with 84 exercises, all in Brazilian Portuguese, English, German and French, with PDF downloads. Every worked answer is checked on the simulated machine by the test suite.
- **No install.** Static files only: host it anywhere, or open `altair8800-standalone.html` straight from disk.

## Screenshots

| | |
|---|---|
| ![TREK 8800 on the ADM-3A terminal](docs/trek.png) | ![Conway's Life on the VDM-1](docs/life.png) |
| *TREK 8800 in TINY BASIC on the ADM-3A* | *Conway’s Life on the VDM-1 video board* |
| ![Four-pane workstation](docs/workstation.png) | ![A workbook page](docs/workbooks.png) |
| *Four panes: panel, terminal, tape, printer* | *A workbook exercise with its answer* |

## Getting started

You need [Node.js](https://nodejs.org/) 18 or later. Nothing is installed from npm.

```bash
git clone https://github.com/LucasGLGoncalves/altair-simulator.git
cd altair-simulator
npm run build      # builds everything into dist/
npm run serve      # serves dist/ at http://localhost:8080
```

The build writes:

| File | What it is |
|---|---|
| `dist/index.html` | the simulator |
| `dist/manual.html` | the manual, four languages |
| `dist/workbooks.html` | the five workbooks, four languages |
| `dist/altair8800-standalone.html` | simulator, manual and workbooks in one file that works offline |

To also render the manual and workbook PDFs (`dist/manual-*.pdf`, `dist/workbook-*-*.pdf`):

```bash
pip install playwright && python -m playwright install chromium
npm run pdf
```

Regenerating the pixel font (`tools/make_font.py`) needs `fonttools`. The generated font is already committed in `src/fonts/`.

## A first session

1. Hold the **OFF/ON** switch at the bottom left of the panel and drag it to **ON**. The lights come alive with random memory, as on the real machine.
2. Open the menu (☰), pick a two-pane layout under **Screen layout** and choose the **ADM-3A terminal** for the second pane.
3. In the menu, go to **Program library → TINY BASIC 8800 → Load into memory**, then press **RUN** on the panel.
4. The terminal prints `OK`. Click it and type:

   ```basic
   10 FOR I=1 TO 10
   20 PRINT I, I*I
   30 NEXT I
   RUN
   ```

5. For a game, open the library and press **Play** next to any title. Before playing on the lights, turn **SAFE SWITCH** off on the top bar so the switches react to a single click.
6. Press **?** on the top bar for the manual, or pick a workbook from the side menu.

## Features in detail

### Machine

- Intel 8080 with the documented and undocumented opcodes, exact cycle counts, interrupts (RST 7 on a floating bus) and the EI delay.
- Front panel with every status light (INTE, PROT, MEMR, INP, M1, OUT, HLTA, STACK, WO, INT), WAIT, HLDA, A15–A0 and D7–D0.
- All switches and functions: OFF/ON, STOP/RUN, SINGLE STEP (by machine cycle, as the hardware did, or by instruction), EXAMINE/EXAMINE NEXT, DEPOSIT/DEPOSIT NEXT, RESET/CLR, PROTECT/UNPROTECT (1 KB blocks), AUX, and sense switches on port 377 octal (FFh).
- Configurable RAM (1–64 KB) and clock (the original 2 MHz, 4 MHz, 10 MHz or as fast as possible), random RAM at power-on, and saving and restoring the whole machine state.

### S-100 boards and peripherals

- 88-2SIO (6850 ACIA) and 88-SIO serial boards, with the device on each port and its baud rate chosen in the menu.
- Lear Siegler **ADM-3A** video terminal with cursor addressing and white, green or amber phosphor.
- Teletype **ASR-33** and **KSR-33** (LINE/LOCAL, upper case, 10 characters per second) with paper tape reader and punch.
- A close-up **paper tape** view with moving tape and falling chad, and a full-tape viewer with horizontal scroll, zoom and byte-by-byte decoding.
- **Altair 110 / 88-LP line printer** on the 88-LPC: continuous-form paper with tractor holes and green bars; tear off the printout, view it, or save it as PDF or text.
- **88-ACR** cassette interface and recorder (REC, PLAY, REW, FF, counter and spinning reels).
- **88-DCDD** 8" and **88-MDS** 5¼" floppy controllers using the MITS 137-byte sector format; mount, eject and download `.dsk` images.
- Processor Technology **VDM-1** video board (64 × 16 characters, memory-mapped at CC00h, scroll port C8h).
- MITS **Comter II** terminal.
- **88-PMC** boot PROM at FF00h that picks the boot device with sense switches A9–A8.

### Software (original, written for this project)

- **TINY BASIC 8800**, an integer BASIC written in 8080 assembly: string variables A$–Z$, arrays, FOR/NEXT, GOSUB, ON GOTO/GOSUB, READ/DATA, INPUT, LPRINT/LLIST, CSAVE/CLOAD, PEEK/POKE/INP/OUT/WAIT/USR, INKEY$ and the usual string functions.
- **MONITOR 8800**: dump, edit, fill, go, and port input and output.
- A two-stage tape loader (30 bytes to toggle in), the boot PROM, and demos: Kill the Bit (Dean McDaniel, 1975), add two numbers, binary counter, terminal echo, hello world, memory test, VDM-1 demo, printer test page and six BASIC example programs.

### Games of the era

All original code, in the spirit of the programs early owners passed around. **Play** in the library switches the machine on, loads the game, shows the right device and starts it.

| Where | Game | What you do |
|---|---|---|
| Front-panel lights | Kill the Bit | Flip the switch under the running light to kill it |
| | Panel Pong | Hit the ball back with switch A15 when it reaches the end |
| | Light Memory | Repeat a growing sequence of lights with the switches |
| | Reaction Timer | Flip a switch as soon as the lights come on |
| Terminal, in BASIC | TREK 8800 | 1971-style space war across 8 × 8 quadrants |
| | LUNAR | Land the module on the Moon, one burn per second |
| | WUMPUS | Hunt the beast in a cave of 20 rooms |
| | HAMURABI | Rule a city of Sumer for ten years |
| | BAGELS | Guess a three-digit number from clues |
| | 23 MATCHES | Don’t take the last match |
| VDM-1 | LIFE | Conway’s Game of Life on a 64 × 16 screen |

### Study tools

Modern aids, kept apart from the period equipment: a readout strip under the panel (address and data in split octal and hex, status names, disassembly), a debugger with breakpoints, a two-pass assembler with macros, octal and hex listings, “deposit into memory” and “make tape”.

### Interface

One to four panes in six layouts, a side menu for the library, media, machine and bus settings, the whole interface in Brazilian Portuguese, English, German and French, synthesized sounds, and a look inspired by pixel-art games.

## Manual and workbooks

The **manual** (the **?** button) teaches the Altair from the ground up: operating the front panel, binary and octal, the first programs, reading and punching paper tape, loading software, a chapter for each peripheral, and complete courses in machine language, 8080 assembly and BASIC, with an opcode table, ASCII table and glossary.

The **workbooks** (side menu) follow the style of 1970s programming books. Each one explains a topic, then gives exercises with the task and, behind a *Show the answer* button, the full solution:

| Workbook | Exercises | Answers show |
|---|---|---|
| Front panel | 17 | switch-by-switch sequences with lever drawings |
| Machine language | 16 | hand-assembled octal listings |
| 8080 assembly | 14 | complete source with hex listing |
| BASIC | 21 | complete programs and sample runs |
| Punched tape | 16 | decoded tapes and tape drawings |

Both open in a new tab in the language you chose and can be downloaded as PDF.

## Tests

```bash
npm test          # fast suite
npm run test:cpu  # also downloads and runs the 8080 CPU exercisers
```

The suite covers the assembler, TINY BASIC, the tape loaders, the boot PROM, the cassette, the front-panel logic and every code example in the manual. It also plays every game headlessly with scripted players, and runs every workbook answer on the simulated machine, checking memory, registers, flags, lights, terminal and printer output.

## Deployment

The output is static HTML, so any web host works: upload the contents of `dist/`.

The included GitHub Actions workflow (`.github/workflows/deploy.yml`) runs the tests, builds, renders the PDFs on every push to `main`, and then publishes:

1. **To the `site` branch.** Any host that deploys from Git can use it. On **Hostinger**, open your website in hPanel, go to **Advanced → GIT**, connect this repository, choose the `site` branch and the `public_html` directory, and enable auto-deployment.
2. **Over FTP or FTPS** (optional). Set the repository secrets `FTP_SERVER`, `FTP_USERNAME` and `FTP_PASSWORD`. You can also set `FTP_SERVER_DIR` (default `public_html/`) and `FTP_PROTOCOL` (default `ftps`; use `ftp` if your plan has no TLS). This step only runs when `FTP_SERVER` is set.

## Donation links

The **Support the creator** button shows the options configured in `support.config.json`:

```json
{
  "paypal": "https://paypal.me/your-name",
  "payoneer": "your Payoneer payment link",
  "pix": { "key": "your Pix key", "name": "Your Name", "city": "YOUR CITY" },
  "github": "https://github.com/LucasGLGoncalves/"
}
```

Empty fields are hidden. For Pix (Brazil) the dialog builds a static BR Code (“Pix copia e cola”, with the CRC16 specified by the Banco Central do Brasil) and draws its QR code locally. Because the key is shown on a public page, prefer an e-mail or random key over a CPF. To keep the values out of the repository, set the secrets `SUPPORT_PAYPAL`, `SUPPORT_PAYONEER`, `SUPPORT_PIX_KEY`, `SUPPORT_PIX_NAME` and `SUPPORT_PIX_CITY` instead; the workflow passes them to the build.

## How it works

- **CPU and bus.** `cpu8080.js` executes instructions and reports every machine cycle (address, data and status word) to `machine.js`, which handles memory, write protection, I/O ports, interrupts and the front-panel functions.
- **Lights.** Each frame, the machine keeps a histogram of how often every address, data and status bit was high during that frame’s cycles. The panel draws each LED with that brightness, which is how the eye saw the real panel.
- **Devices.** Boards (`devices/boards.js`) are timed in CPU cycles from their baud rates; peripherals (`devices/peripherals.js`) model the terminals, teletypes, tape, printer and cassette, and the views in `ui/` draw them as pixel art on canvases.
- **Software.** The 8080 sources in `src/software/` are assembled at build time by the project’s own assembler (`asm8080.js`), which also powers the in-app assembler and the listings in the manual and workbooks.
- **Build.** `tools/build.js` concatenates the sources into self-contained HTML files, embeds the pixel font, and builds the manual and workbooks from their content files. There are no runtime dependencies.

## Project structure

```
src/js/cpu8080.js        Intel 8080 core
src/js/asm8080.js        assembler and disassembler
src/js/machine.js        bus, memory, protection, front-panel logic, light persistence
src/js/devices/          S-100 boards and peripheral models
src/js/ui/               panel, views, app shell, PDF writer, QR encoder, sounds
src/js/i18n*.js          interface text in four languages
src/software/            8080 sources (BASIC, monitor, loaders, boot PROM, games) and BASIC programs
manual/                  manual builder, shared code examples, content in four languages
workbooks/               workbook builder and the five workbooks
tools/                   build, PDF rendering, font generator, software bundler
tests/                   headless harness and test suites
docs/                    screenshots for this README
```

## Contributing

Issues and pull requests are welcome. Please run `npm test` before sending a change. If you add a workbook exercise or a manual example, give it a check so the suite can verify it on the simulated machine, and provide the text in all four languages.

## Credits and license

Created by **Lucas Gonçalves**. Released under the [MIT License](LICENSE).

The 5×7 font derives from Adafruit-GFX (BSD license). *Kill the Bit* is by Dean McDaniel (1975). The other games are original code inspired by classic game ideas; TREK 8800 is not affiliated with the owners of the Star Trek trademarks. Microsoft’s Altair BASIC is proprietary and not included. Altair, MITS and the other manufacturer names identify the historical equipment only, and no logos are reproduced. See [NOTICE.md](NOTICE.md) for details.

If this project helped you learn or gave you some fun, you can support it with the **Support the creator** button in the simulator.
