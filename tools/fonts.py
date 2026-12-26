"""產生 src/assets/fonts/ 的三個字型。只有要加字或換字型時才需要執行：

  pip install fonttools brotli
  python tools/fonts.py NotoSerifTC.ttf PlayfairDisplay.ttf

原始檔在 https://github.com/google/fonts 的 ofl/notoseriftc 和 ofl/playfairdisplay。

heading.woff2  標題、名稱和主要按鈕的中文襯線字。只有常用字，字表是 heading-characters.txt 加上 src/ 裡用到的字；
               不在裡面的字由瀏覽器用裝置上的字型顯示。
figures.woff2  一般大小的重量和時間，以及標題裡的英文和數字。
readout.woff2  主面板的大字，筆畫細一點。
"""
import sys
from pathlib import Path

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / 'src/assets/fonts'
ASCII = {chr(code) for code in range(0x20, 0x7F)}
PUNCTUATION = set('°–—−‘’“”…、。「」！（），：；？＋')


def is_han(character):
    return '\u3400' <= character <= '\u9fff'


def heading_characters():
    texts = [ROOT / 'tools/heading-characters.txt']
    texts += [path for path in (ROOT / 'src').rglob('*') if path.suffix in ('.vue', '.js') and '.test.' not in path.name]
    return {character for path in texts for character in path.read_text('utf-8') if is_han(character)}


def save(font, characters, name):
    subsetter = Subsetter(Options(layout_features=[], hinting=False))
    subsetter.populate(text=''.join(sorted(characters)))
    subsetter.subset(font)
    font.flavor = 'woff2'
    font.save(OUTPUT / name)
    missing = characters - {chr(code) for code in font.getBestCmap()}
    print(name, f'{(OUTPUT / name).stat().st_size // 1024} KB，{len(characters)} 字，字型裡沒有：{"".join(sorted(missing)) or "無"}')


def even_digits(font):
    """換成和大寫字母一樣高的數字（原本的高低不齊），每個都一樣寬並置中，倒數時才不會左右跳動。"""
    glyphs, metrics, names = font['glyf'], font['hmtx'], font.getBestCmap()
    lining = {ord(digit): f'{names[ord(digit)]}.lf' for digit in '0123456789'}
    for table in font['cmap'].tables:
        table.cmap.update({code: name for code, name in lining.items() if code in table.cmap})
    zero = glyphs[lining[ord('0')]]  # 特別寬，收窄一成，其他數字之間才不會空太多
    zero.coordinates.scale((0.9, 1))
    zero.recalcBounds(glyphs)
    width = max(glyphs[name].xMax - glyphs[name].xMin for name in lining.values()) + 50
    for name in lining.values():
        glyph = glyphs[name]
        glyph.coordinates.translate(((width - (glyph.xMax - glyph.xMin)) // 2 - glyph.xMin, 0))
        glyph.recalcBounds(glyphs)
        metrics[name] = (width, glyph.xMin)


def at_weight(path, weight):
    return instancer.instantiateVariableFont(TTFont(path), {'wght': weight})


OUTPUT.mkdir(parents=True, exist_ok=True)
serif, latin = sys.argv[1:]
save(at_weight(serif, 400), heading_characters() | ASCII | PUNCTUATION, 'heading.woff2')
for weight, name in ((500, 'figures.woff2'), (400, 'readout.woff2')):
    figures = at_weight(latin, weight)
    even_digits(figures)
    save(figures, ASCII | set('–—−'), name)
