"""Rebuild fonts/ with exactly the characters the game uses. Run it after changing Chinese text.

    pip install fonttools brotli
    python3 tools/make-fonts.py <folder with NotoSansTC.ttf and Inter.ttf>
    python3 tools/make-fonts.py --check        only tells which characters are missing

Sources (SIL Open Font License): github.com/google/fonts, ofl/notosanstc and ofl/inter
"""
import io
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
LATIN = {chr(c) for c in range(0x20, 0x7F)} | set('·×•…–—‘’“”→←↑↓')


def used_characters():
    files = [ROOT / 'index.html', *sorted((ROOT / 'js').glob('*.js'))]
    text = set(''.join(f.read_text(encoding='utf-8') for f in files))
    # Chinese characters and full-width punctuation; emoji come from the system
    return {c for c in text if 0x3000 <= ord(c) <= 0x9FFF or 0xFF00 <= ord(c) <= 0xFFEF}


def main():
    from fontTools import subset
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer

    wanted = used_characters()
    if sys.argv[1:] == ['--check']:
        missing = wanted - {chr(c) for c in TTFont(ROOT / 'fonts/noto-sans-tc.woff2').getBestCmap()}
        print('missing:', ''.join(sorted(missing)) or 'none')
        sys.exit(1 if missing else 0)

    source = pathlib.Path(sys.argv[1])
    jobs = [
        ('NotoSansTC.ttf', 'noto-sans-tc.woff2', wanted | LATIN, {'wght': (500, 900)}),
        ('Inter.ttf', 'inter.woff2', LATIN, {'wght': (500, 900), 'opsz': 14}),
    ]
    for name, out, characters, axes in jobs:
        font = TTFont(source / name)
        options = subset.Options(layout_features=['kern', 'liga', 'calt', 'tnum', 'palt'], glyph_names=False)
        tool = subset.Subsetter(options)
        tool.populate(unicodes=[ord(c) for c in characters])
        tool.subset(font)
        small = io.BytesIO()
        font.save(small)
        small.seek(0)
        font = instancer.instantiateVariableFont(TTFont(small), axes)
        font.flavor = 'woff2'
        font.save(ROOT / 'fonts' / out)
        print(out, len(characters), 'characters,', (ROOT / 'fonts' / out).stat().st_size // 1024, 'KB')


main()
