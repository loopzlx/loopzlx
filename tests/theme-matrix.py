import asyncio, os, io, tempfile
PORT = os.environ.get("PORT", "8770")
OUT_DIR = os.environ.get("OUT_DIR", tempfile.gettempdir())
from playwright.async_api import async_playwright
from PIL import Image, ImageChops

# 主题矩阵：5 个主题 × 3 个跟随主题的场景（主页 / 工具覆盖层 / 博客）+ wiki 独立性
THEMES = ["theme-cyber", "theme-sweet-pink", "theme-sunset", "theme-ocean", "theme-paper"]
fails = []
def check(name, ok, info=""):
    print(("PASS " if ok else "FAIL ") + name, info if not ok else "")
    if not ok: fails.append(name)

def img_of(buf): return Image.open(io.BytesIO(buf)).convert("RGB")
def diff(a, b): return sum(ImageChops.difference(a, b).convert("L").getdata()) / (a.width * a.height)

async def shot(ctx, theme, path, wait=2600, extra=None):
    pg = await ctx.new_page()
    await pg.add_init_script(f"localStorage.setItem('theme','{theme}');localStorage.setItem('lzx.lang','en')")
    await pg.goto(f"http://localhost:{PORT}/{path}")
    await pg.wait_for_timeout(wait)
    try:
        await pg.evaluate("document.querySelectorAll('#preloader,#lzx-boot').forEach(e=>e.remove())")
    except Exception:
        pass
    if extra:
        await extra(pg)
        await pg.wait_for_timeout(1200)
    cls = await pg.evaluate("document.documentElement.className")
    buf = await pg.screenshot()
    await pg.close()
    return cls, img_of(buf)

async def open_suite(pg):
    await pg.evaluate("window.ToolsWarp && window.ToolsWarp.openTool('suite')")
    await pg.wait_for_timeout(1500)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None),
                                    args=["--no-sandbox", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 1280, "height": 800})

        scenarios = [
            ("home", "load.html", 8000, None, 1.5),
            ("tools", "load.html", 8000, open_suite, 0.8),   # 工具覆盖层由父页面注入主题
            ("blog", "blog/index.html", 2600, None, 0.8),
        ]
        for label, path, wait, extra, need in scenarios:
            base = None
            for t in THEMES:
                cls, img = await shot(ctx, t, path, wait, extra)
                check(f"{label}: 主题类生效 {t}", t in cls, cls)
                if t == "theme-cyber":
                    base = img
                    continue
                d = diff(base, img)
                check(f"{label}: {t} 与 cyber 有可见差异", d > need, f"diff={d:.2f} < {need}")

        # wiki 是独立皮肤：换站内主题不该改变 wiki 画面
        shots = {}
        for t in ("theme-cyber", "theme-sunset"):
            _, shots[t] = await shot(ctx, t, "html/wiki/wiki.html?t=dark&lang=en", 2200)
        d = diff(shots["theme-cyber"], shots["theme-sunset"])
        check("wiki: 不跟随站内主题（独立皮肤）", d < 0.6, f"diff={d:.2f}")

        await b.close()
    print(("FAILED: " + ", ".join(fails)) if fails else "ALL PASS")
    raise SystemExit(1 if fails else 0)

asyncio.run(main())