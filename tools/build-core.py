"""Builds dist/glassui-core.js: Tile, Pill, Popup, the entity cards (Clima, Aspiradora, Multimedia)
(+ nav, split, action, light, group) without the classic climate / vacuum / chips / selector / divider cards
(the media section stays: GlassUI Multimedia uses its big player), so it fits a ~128 KB inline HA resource.
Usage: python3 tools/build-core.py   (then minify with terser)"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'dist' / 'glassui-cards.js').read_text()
lines = src.split('\n')
def idx(pat):
    for i, l in enumerate(lines):
        if pat in l: return i
    raise SystemExit('missing ' + pat)
langof = next(l for l in lines if l.startswith('  const langOf ='))
cuts = [
    (idx('  class GlassMediaCard extends GlassBase'), idx('  class GlassMediaExpanded extends HTMLElement')),
    (idx('   * Type F — Climate') - 1, idx('   * Popups') - 1),
    (idx('   * Selector — pick one state') - 1, idx('   * Base cards (v0.7)') - 1),
]
out = []
skip_until = None
for i, l in enumerate(lines):
    c = next((c for c in cuts if c[0] == i), None)
    if c: skip_until = c[1]
    if skip_until is not None:
        if i < skip_until: continue
        skip_until = None
    out.append(l)
s = '\n'.join(out)
s = s.replace("  /* ======================================================================\n   * Popups", langof + "\n\n  /* ======================================================================\n   * Popups", 1)
for tag in ['media', 'climate', 'vacuum', 'chips', 'selector', 'divider']:
    s = re.sub(r"\n    \['glassui-%s-card'[^\n]*" % tag, '', s)
for el in ['vacuum-detail', 'climate-detail']:
    s = re.sub(r"\n  if \(!customElements.get\('glassui-%s'\)\)[^\n]*" % el, '', s)
s = s.replace("console.info(`%c GLASSUI-CARDS %c v${VERSION} `", "console.info(`%c GLASSUI-CORE %c v${VERSION} `")
(root / 'dist' / 'glassui-core.js').write_text(s)
print(len(s))
