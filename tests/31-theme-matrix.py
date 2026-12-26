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
    """wait 不再是死等：先等真正的就绪信号（body.js-ready / 启动层移除 / 字体加载完），
    再只留一小段 settle 让首屏动画落定。原来 home/tools 死等 8s，实际 1.5s 就画完了。"""
    pg = await ctx.new_page()
    await pg.add_init_script(f"localStorage.setItem('theme','{theme}');localStorage.setItem('lzx.lang','en')")
    await pg.goto(f"http://localhost:{PORT}/{path}")
    if not (path.startswith("blog/") or path.startswith("html/wiki/")):
        try:
            await pg.wait_for_function("() => document.body.classList.contains('js-ready')", timeout=3000)
        except Exception:
            pass
    try:
        await pg.evaluate("document.querySelectorAll('#preloader,#lzx-boot').forEach(e=>e.remove())")
    except Exception:
        pass
    try:
        await pg.wait_for_function("() => document.fonts.status === 'loaded'", timeout=1500)
    except Exception:
        pass
    await pg.wait_for_timeout(wait)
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

async def scenario(b, label, path, settle, extra, need, themes):
    ctx = await b.new_context(viewport={"width": 1280, "height": 800})
    try:
        base = None
        for t in themes:
            cls, img = await shot(ctx, t, path, settle, extra)
            check(f"{label}: 主题类生效 {t}", t in cls, cls)
            if t == "theme-cyber":
                base = img
                continue
            d = diff(base, img)
            check(f"{label}: {t} 与 cyber 有可见差异", d > need, f"diff={d:.2f} < {need}")
    finally:
        await ctx.close()

async def wiki_scenario(b):
    ctx = await b.new_context(viewport={"width": 1280, "height": 800})
    try:
        shots = {}
        for t in ("theme-cyber", "theme-sunset"):
            _, shots[t] = await shot(ctx, t, "html/wiki/wiki.html?t=dark&lang=en", 900)
        d = diff(shots["theme-cyber"], shots["theme-sunset"])
        check("wiki: 不跟随站内主题（独立皮肤）", d < 0.6, f"diff={d:.2f}")
    finally:
        await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None),
                                    args=["--no-sandbox", "--enable-unsafe-swiftshader"])
        # 三个场景并行：各自独立 context，互不共享 localStorage / 主题
        await asyncio.gather(
            scenario(b, "home", "load.html", 1200, None, 1.5, THEMES),
            scenario(b, "tools", "load.html", 1200, open_suite, 0.8, THEMES),
            scenario(b, "blog", "blog/index.html", 700, None, 0.8, THEMES),
            wiki_scenario(b),
        )
        await b.close()
    print(("FAILED: " + ", ".join(fails)) if fails else "ALL PASS")
    raise SystemExit(1 if fails else 0)

asyncio.run(main())
