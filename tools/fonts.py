# The two typefaces of the site, for pond.mjs: IBM Plex Mono cut down to ASCII (woff2), the name as a drawn path.
# uv run --with fonttools --with brotli tools/fonts.py IBMPlexMono-Regular.ttf InstrumentSerif-Italic.ttf fonts.json   (both OFL)
import base64, io, json, sys
from fontTools import subset
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

mono, serif, out = sys.argv[1:]
f = TTFont(mono)
o = subset.Options(); o.layout_features = []; o.hinting = False
s = subset.Subsetter(o); s.populate(unicodes=[*range(32, 127), 0xB7]); s.subset(f)
f.flavor = "woff2"; b = io.BytesIO(); f.save(b)

f = TTFont(serif); g = f.getGlyphSet(); cmap = f.getBestCmap(); pen = SVGPathPen(g, lambda v: str(round(v))); x = 0
for c in "0effort":
    g[cmap[ord(c)]].draw(TransformPen(pen, (1, 0, 0, 1, x, 0))); x += g[cmap[ord(c)]].width
json.dump({"mono": base64.b64encode(b.getvalue()).decode(), "title": pen.getCommands(), "upm": f["head"].unitsPerEm}, open(out, "w"))
