"""Builds the 'Pixel8800' TrueType font from the 5x7 bitmap font (+ accented
Latin-1/Latin-Extended glyphs for pt-BR, de, fr). Output: base64 TTF in build/font.b64
Grid: 6 x 11 pixels per glyph, 1 px = 100 units, UPM = 1100.
Rows: 0-1 accents for capitals, 2-8 cap height, 9 descender, 10 gap.  Baseline = bottom of row 8."""
import re, base64, sys, os
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
js = open(os.path.join(ROOT, 'src/js/font5x7.js')).read()
hexs = re.search(r"FONT5X7_HEX='([0-9a-f]+)'", js).group(1)
G = {}
for i in range(95):
    cols = [int(hexs[(i * 5 + k) * 2:(i * 5 + k) * 2 + 2], 16) for k in range(5)]
    rows = [[(cols[x] >> r) & 1 for x in range(5)] for r in range(8)]
    G[chr(32 + i)] = rows  # 8 rows, glyph rows 0..7 (row 7 = descender)

def bm(*lines):
    return [[1 if c == '#' else 0 for c in l.ljust(5, '.')[:5]] for l in lines]

ACC = {
    'acute': bm('...#.', '..#..'), 'grave': bm('.#...', '..#..'), 'circ': bm('..#..', '.#.#.'),
    'tilde': bm('.##.#', '#.##.'), 'diaer': bm('.....', '.#.#.'), 'ring': bm('..#..', '.#.#.'),
}
def empty(): return [[0] * 5 for _ in range(8)]
def with_accent(base, acc, upper):
    """returns 10-row glyph (rows -2..7 relative), as dict of rows -> list"""
    g = {r: list(G[base][r]) for r in range(8)}
    a = ACC[acc]
    if upper:
        g[-2] = a[0]; g[-1] = a[1]
    else:
        g2 = {r: list(G[base][r]) for r in range(8)}
        # lowercase: clear rows 0-1 (dot of i / j) then put accent there
        if base in 'ij':
            g2[0] = [0] * 5; g2[1] = [0] * 5
        g2[0] = [max(p, q) for p, q in zip(g2[0], a[0])] if base not in 'ij' else a[0]
        g2[1] = [max(p, q) for p, q in zip(g2[1], a[1])] if base not in 'ij' else a[1]
        return g2
    return g

COMP = {}
for base, items in {
    'a': 'àgrave áacute âcirc ãtilde äidiaer åring', 'e': 'ègrave éacute êcirc ëdiaer', 'i': 'ìgrave íacute îcirc ïdiaer',
    'o': 'ògrave óacute ôcirc õtilde ödiaer', 'u': 'ùgrave úacute ûcirc üdiaer', 'n': 'ñtilde', 'y': 'ýacute ÿdiaer',
    'A': 'Àgrave Áacute Âcirc Ãtilde Ädiaer Åring', 'E': 'Ègrave Éacute Êcirc Ëdiaer', 'I': 'Ìgrave Íacute Îcirc Ïdiaer',
    'O': 'Ògrave Óacute Ôcirc Õtilde Ödiaer', 'U': 'Ùgrave Úacute Ûcirc Üdiaer', 'N': 'Ñtilde', 'Y': 'Ýacute'}.items():
    for it in items.split():
        ch, acc = it[0], it[1:]
        acc = 'diaer' if acc == 'idiaer' else acc
        COMP[ch] = with_accent(base, acc, base.isupper())

def rows8(*lines):
    r = bm(*lines)
    while len(r) < 8: r.append([0] * 5)
    return {i: r[i] for i in range(8)}

EXTRA = {
    'ç': rows8('.....', '.....', '.####', '#....', '#....', '.####', '..#..', '.##..'),
    'Ç': rows8('.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.', '..##.'),
    'ß': rows8('.##..', '#..#.', '#..#.', '#.##.', '#...#', '#...#', '#.##.', '#....'),
    'œ': rows8('.....', '.....', '.#.#.', '#.#.#', '#.###', '#.#..', '.#.##', '.....'),
    'Œ': rows8('.####', '#.#..', '#.#..', '#.###', '#.#..', '#.#..', '.####', '.....'),
    'æ': rows8('.....', '.....', '##.#.', '..#.#', '#####', '#.#..', '##.##', '.....'),
    'Æ': rows8('.####', '#.#..', '#.#..', '#####', '#.#..', '#.#..', '#.###', '.....'),
    '«': rows8('.....', '..#.#', '.#.#.', '#.#..', '.#.#.', '..#.#', '.....', '.....'),
    '»': rows8('.....', '#.#..', '.#.#.', '..#.#', '.#.#.', '#.#..', '.....', '.....'),
    '°': rows8('.##..', '#..#.', '.##..', '.....', '.....', '.....', '.....', '.....'),
    '·': rows8('.....', '.....', '.....', '..#..', '.....', '.....', '.....', '.....'),
    '•': rows8('.....', '.....', '.###.', '.###.', '.###.', '.....', '.....', '.....'),
    '–': rows8('.....', '.....', '.....', '####.', '.....', '.....', '.....', '.....'),
    '—': rows8('.....', '.....', '.....', '#####', '.....', '.....', '.....', '.....'),
    '…': rows8('.....', '.....', '.....', '.....', '.....', '.....', '#.#.#', '.....'),
    '“': rows8('.#.#.', '#.#..', '.....', '.....', '.....', '.....', '.....', '.....'),
    '”': rows8('.#.#.', '#.#..', '.....', '.....', '.....', '.....', '.....', '.....'),
    '„': rows8('.....', '.....', '.....', '.....', '.....', '.#.#.', '#.#..', '.....'),
    '‘': rows8('..#..', '.#...', '.....', '.....', '.....', '.....', '.....', '.....'),
    '’': rows8('..#..', '.#...', '.....', '.....', '.....', '.....', '.....', '.....'),
    '€': rows8('..###', '.#...', '####.', '.#...', '####.', '.#...', '..###', '.....'),
    '²': rows8('.##..', '...#.', '..#..', '.###.', '.....', '.....', '.....', '.....'),
    '³': rows8('.##..', '..##.', '...#.', '.##..', '.....', '.....', '.....', '.....'),
    'ª': rows8('.##..', '.###.', '.....', '.###.', '.....', '.....', '.....', '.....'),
    'º': rows8('.##..', '#..#.', '.##..', '####.', '.....', '.....', '.....', '.....'),
    '¿': rows8('..#..', '.....', '..#..', '...#.', '#...#', '#...#', '.###.', '.....'),
    '¡': rows8('..#..', '.....', '..#..', '..#..', '..#..', '..#..', '..#..', '.....'),
    '←': rows8('.....', '..#..', '.#...', '#####', '.#...', '..#..', '.....', '.....'),
    '→': rows8('.....', '..#..', '...#.', '#####', '...#.', '..#..', '.....', '.....'),
    '↑': rows8('..#..', '.###.', '#.#.#', '..#..', '..#..', '..#..', '.....', '.....'),
    '↓': rows8('..#..', '..#..', '..#..', '#.#.#', '.###.', '..#..', '.....', '.....'),
    '▶': rows8('.#...', '.##..', '.###.', '.####', '.###.', '.##..', '.#...', '.....'),
    '◀': rows8('...#.', '..##.', '.###.', '####.', '.###.', '..##.', '...#.', '.....'),
    '■': rows8('.....', '#####', '#####', '#####', '#####', '#####', '.....', '.....'),
    '□': rows8('.....', '#####', '#...#', '#...#', '#...#', '#####', '.....', '.....'),
    '✓': rows8('.....', '....#', '...#.', '#.#..', '.#...', '.....', '.....', '.....'),
    '×': rows8('.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '.....'),
    '÷': rows8('.....', '..#..', '.....', '#####', '.....', '..#..', '.....', '.....'),
    '±': rows8('..#..', '..#..', '#####', '..#..', '..#..', '.....', '#####', '.....'),
    '½': rows8('#....', '#....', '#..#.', '..#..', '.#.##', '#...#', '...#.', '..###'),
}

UPM = 1100
P = 100
ASC = 900   # rows 0..8 above baseline when glyph row index g maps to y = (8 - (g+2)) ... computed below
fb = FontBuilder(UPM, isTTF=True)
names = ['.notdef', 'space']
cmap = {32: 'space'}
glyphs = {}

def draw(rows):
    pen = TTGlyphPen(None)
    for gr, row in rows.items():
        em_row = gr + 2           # glyph row 0 = em row 2
        y_top = (9 - em_row) * P   # baseline at em row 9 top (= bottom of row 8)
        x = 0
        while x < 5:
            if row[x]:
                x0 = x
                while x < 5 and row[x]: x += 1
                pen.moveTo((x0 * P, y_top - P)); pen.lineTo((x0 * P, y_top)); pen.lineTo((x * P, y_top)); pen.lineTo((x * P, y_top - P)); pen.closePath()
            else:
                x += 1
    return pen.glyph()

def empty_glyph():
    pen = TTGlyphPen(None); return pen.glyph()

glyphs['.notdef'] = draw(rows8('#####', '#...#', '#...#', '#...#', '#...#', '#...#', '#####', '.....'))
glyphs['space'] = empty_glyph()
allg = {}
for ch, rows in G.items():
    if ch == ' ': continue
    allg[ch] = {i: rows[i] for i in range(8)}
for ch, rows in COMP.items(): allg[ch] = rows
for ch, rows in EXTRA.items(): allg[ch] = rows
allg['\u00a0'] = {}
for ch, rows in allg.items():
    gname = 'uni%04X' % ord(ch)
    names.append(gname); cmap[ord(ch)] = gname
    glyphs[gname] = draw(rows) if rows else empty_glyph()

fb.setupGlyphOrder(names)
fb.setupCharacterMap(cmap)
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics({n: (600, 0) for n in names})
fb.setupHorizontalHeader(ascent=1100 - 200, descent=-200)
fb.setupNameTable({'familyName': 'Pixel8800', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=900, sTypoDescender=-200, sTypoLineGap=0, usWinAscent=900, usWinDescent=200, fsType=0)
fb.setupPost()
os.makedirs(os.path.join(ROOT, 'build'), exist_ok=True)
out = os.path.join(ROOT, 'build/Pixel8800.ttf')
fb.save(out)
open(os.path.join(ROOT, 'build/font.b64'), 'w').write(base64.b64encode(open(out, 'rb').read()).decode())
print('glyphs:', len(names), 'bytes:', os.path.getsize(out))
