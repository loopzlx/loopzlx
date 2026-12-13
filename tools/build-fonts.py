#!/usr/bin/env python3
"""按站点实际用到的字符子集化 assets/fonts/*.woff2（需 fonttools + brotli）。

思路：把 html/css/js/json 里出现过的可打印字符 + 一份基础 ASCII/标点白名单，
      交给 pyftsubset 裁掉字形表。拉丁字体本来就没有中文字形，中文仍旧走系统字体。

用法：
    python3 tools/build-fonts.py            # 覆盖写回 assets/fonts/
    python3 tools/build-fonts.py --dry-run  # 只打印体积，不写文件

新增文案后偶尔跑一次即可；build 里不挂它，避免每次构建都要 fonttools。
"""
import glob
import os
import shutil
import subprocess
import sys
import tempfile

from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT_DIR = os.path.join(ROOT, "assets/fonts")
BASE = (
    set(range(0x20, 0x7F))
    | {
        0xA0, 0xB7, 0xA9, 0xAE, 0xD7, 0x20AC, 0x2013, 0x2014, 0x2018, 0x2019,
        0x201C, 0x201D, 0x2026, 0x2190, 0x2192, 0x2197, 0x2304, 0x2318,
        0x25B8, 0x2605, 0x2713,
    }
)


def collect_chars():
    chars = set()
    patterns = ("**/*.html", "**/*.css", "**/*.js", "**/*.json")
    for pat in patterns:
        for f in glob.glob(os.path.join(ROOT, pat), recursive=True):
            rel = os.path.relpath(f, ROOT)
            if rel.startswith(("node_modules", ".git", "assets/fonts")):
                continue
            try:
                chars |= set(open(f, encoding="utf-8").read())
            except (UnicodeDecodeError, OSError):
                continue
    return {c for c in chars if c.isprintable() and not c.isspace()}


def main():
    dry = "--dry-run" in sys.argv
    chars = collect_chars()
    before = after = 0
    for path in sorted(glob.glob(os.path.join(FONT_DIR, "*.woff2"))):
        font = TTFont(path)
        cmap = set(font.getBestCmap())
        font.close()
        keep = sorted(({ord(c) for c in chars} | BASE) & cmap)
        raw = open(path, "rb").read()
        with tempfile.NamedTemporaryFile(suffix=".woff2", delete=False) as tmp:
            tmp_path = tmp.name
        subprocess.run(
            [
                "pyftsubset", path,
                "--output-file=" + tmp_path,
                "--flavor=woff2",
                "--layout-features=*",
                "--unicodes=" + ",".join("U+%04X" % c for c in keep),
                "--no-hinting",
            ],
            check=True,
            stdout=subprocess.DEVNULL,
        )
        new = open(tmp_path, "rb").read()
        before += len(raw)
        after += len(new)
        print("%-26s %6d → %6d B  (%d%%)" % (os.path.basename(path), len(raw), len(new), round(len(new) * 100 / len(raw))))
        if not dry:
            shutil.copyfile(tmp_path, path)
        os.unlink(tmp_path)
    print("合计 %d → %d B（省 %d B / %d%%）" % (before, after, before - after, round((before - after) * 100 / before)))


if __name__ == "__main__":
    main()