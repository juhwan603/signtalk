"""Optional artwork rebuild: pip install 'fonttools[woff]' then python scripts/outline-signs.py.
Convert SVG text to portable paths so Korean signage renders on any host OS.
The text and image alt remain in the app for accessibility; SVG paths are the artwork.
"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
import re,json
root=Path(__file__).resolve().parent.parent
font=instantiateVariableFont(TTFont(root/'public/fonts/noto-sans-kr.woff2'),{'wght':800})
glyphs=font.getGlyphSet(); cmap=font.getBestCmap();units=font['head'].unitsPerEm
for s in json.loads((root/'src/data/signs.json').read_text()):
 p=root/'public'/s['image'].lstrip('/');svg=p.read_text()
 match=re.search(r'<text[^>]*font-size="(\d+)"[^>]*fill="([^"]+)"[^>]*>.*?</text>',svg)
 if not match:continue
 size=int(match[1]);scale=size/units;spacing=7/scale
 names=[cmap.get(ord(c),'space') for c in s['text']]
 advance=sum(glyphs[n].width for n in names)+spacing*(len(names)-1)
 parts=[];x=0
 for name in names:
  pen=SVGPathPen(glyphs);glyphs[name].draw(pen)
  parts.append(f'<path transform="translate({x:.3f},0)" d="{pen.getCommands()}"/>');x+=glyphs[name].width+spacing
 group=f'<g aria-label="{s["text"]}" fill="{match[2]}" transform="translate({360-advance*scale/2:.3f},177) scale({scale:.5f},-{scale:.5f})">'+''.join(parts)+'</g>'
 p.write_text(svg[:match.start()]+group+svg[match.end():])
