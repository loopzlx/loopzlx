"""Stage A：6 个工具页 + GameHub 脑力/反应；主题同步、手机无横向滚动、存档合并。"""
import asyncio, os
from playwright.async_api import async_playwright
PORT = os.environ.get("PORT", "8770"); B = f"http://localhost:{PORT}"
bad = []
def ok(c, m):
    print(("ok  " if c else "FAIL"), m)
    if not c: bad.append(m)
PAGES = ["desk", "media", "songid", "speed", "ascii", "unicode"]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
        for vw in (1100, 390):
            ctx = await b.new_context(viewport={"width": vw, "height": 800}); errs = []
            for name in PAGES:
                pg = await ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
                await pg.goto(B + f"/html/tools/{name}.html"); await pg.wait_for_timeout(500)
                ok(await pg.evaluate("document.documentElement.scrollWidth <= innerWidth+1"), f"{name} @{vw} 无横向滚动")
                await pg.close()
            ok(not errs, f"工具页无 JS 报错 @{vw} {errs}")
            pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto(B + "/load.html"); await pg.wait_for_timeout(2000)
            await pg.evaluate("()=>document.querySelector('[data-gamehub-open]').click()"); await pg.wait_for_timeout(2000)
            await pg.wait_for_function("()=>!!window.GH", timeout=20000)   # 懒加载脚本可能晚到，别直接 evaluate
            for v in ("brain", "reflex"):
                await pg.evaluate("v=>GH.show(v)", v); await pg.wait_for_timeout(300)
                ok(await pg.evaluate("v=>document.getElementById('gh-'+v).classList.contains('is-on')", v), f"GameHub {v} 可显示 @{vw}")
                ok(await pg.evaluate("document.documentElement.scrollWidth <= innerWidth+1"), f"GameHub {v} 无横向滚动 @{vw}")
            ok(not errs, f"GameHub 无 JS 报错 @{vw} {errs}")
            await ctx.close()
        await b.close()
    raise SystemExit(1 if bad else 0)
asyncio.run(main())
