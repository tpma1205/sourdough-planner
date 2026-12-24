"""產生 src/assets/fonts/ 的三個字型。只有要加字或換字型時才需要執行：

  pip install fonttools brotli
  python tools/fonts.py NotoSerifTC.ttf LibreCaslonText.ttf LibreCaslonDisplay.ttf

原始檔在 https://github.com/google/fonts 的 ofl/notoseriftc、ofl/librecaslontext 和 ofl/librecaslondisplay。

heading.woff2  標題、名稱和主要按鈕的中文襯線字。只有常用字，字表是 heading-characters.txt 加上 src/ 裡用到的字；
               不在裡面的字由瀏覽器用裝置上的字型顯示。
figures.woff2  一般大小的重量和時間。
readout.woff2  主面板的大字。原本的數字寬度不同，倒數時會左右跳動，所以每個數字都改成一樣寬並置中。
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


def use_tabular_digits(font):
    """直接換成字型內建的等寬數字。用 CSS 開啟的話，冒號也會變寬，時刻會散開。"""
    features = font['GSUB'].table.FeatureList.FeatureRecord
    lookups = {index for record in features if record.FeatureTag == 'tnum' for index in record.Feature.LookupListIndex}
    tabular = {}
    for index in lookups:
        for subtable in font['GSUB'].table.LookupList.Lookup[index].SubTable:
            tabular.update(getattr(subtable, 'ExtSubTable', subtable).mapping)
    for table in font['cmap'].tables:
        for digit in map(ord, '0123456789'):
            if digit in table.cmap:
                table.cmap[digit] = tabular.get(table.cmap[digit], table.cmap[digit])


def even_digits(font, width):
    glyphs, metrics = font['glyf'], font['hmtx']
    for digit in '0123456789':
        name = font.getBestCmap()[ord(digit)]
        glyph = glyphs[name]
        if digit == '0':  # 特別寬，收窄一成，其他數字之間才不會空太多
            glyph.coordinates.scale((0.9, 1))
            glyph.recalcBounds(glyphs)
        glyph.coordinates.translate(((width - (glyph.xMax - glyph.xMin)) // 2 - glyph.xMin, 0))
        glyph.recalcBounds(glyphs)
        metrics[name] = (width, glyph.xMin)


def at_weight(path, weight):
    return instancer.instantiateVariableFont(TTFont(path), {'wght': weight})


OUTPUT.mkdir(parents=True, exist_ok=True)
serif, text, display = sys.argv[1:]
save(at_weight(serif, 500), heading_characters() | ASCII | PUNCTUATION, 'heading.woff2')
figures = at_weight(text, 400)
use_tabular_digits(figures)
save(figures, ASCII | set('–—−'), 'figures.woff2')
readout = TTFont(display)
even_digits(readout, 508)
save(readout, ASCII | set('–—−'), 'readout.woff2')
