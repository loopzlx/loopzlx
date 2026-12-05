import os
"""Tools 工具箱：打开 / 进入工具 / 返回 / 主题同步 / Esc 逐级关闭 / 无页面错误"""
import asyncio, os
from playwright.async_api import async_playwright
PORT = os.environ.get("PORT", "8770")
ok = True
def check(n, c):
    global ok
    print(("PASS " if c else "FAIL ") + n)
    ok = ok and bool(c)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"]); pg = await b.new_page(viewport={"width": 1280, "height": 800})
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(f"http://localhost:{PORT}/load.html"); await pg.wait_for_timeout(2500)
        check("closed layer is invisible", await pg.evaluate("getComputedStyle(document.getElementById('tools-layer')).visibility") == "hidden")
        await pg.click("#more-btn"); await pg.click("#more-panel [data-tools-open]"); await pg.wait_for_timeout(600)
        check("hub opens", await pg.evaluate("document.body.classList.contains('tools-open')"))
        check("3 cards", await pg.locator(".tools-card").count() == 3)
        await pg.click(".tools-card[data-tool=share]"); await pg.wait_for_timeout(800)
        check("iframe loaded lazily", "lan-share.html" in await pg.evaluate("document.getElementById('share-frame').src"))
        check("vpn iframe still blank", await pg.evaluate("document.getElementById('vpn-frame').getAttribute('src')") == "about:blank")
        await pg.click("#tools-theme"); await pg.click("[data-site-palette=theme-ocean]"); await pg.wait_for_timeout(300)
        check("theme applied to site", await pg.evaluate("document.documentElement.classList.contains('theme-ocean')"))
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(200)
        check("Esc returns to hub", await pg.evaluate("!document.getElementById('tools-home').hidden"))
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(400)
        check("Esc closes hub", not await pg.evaluate("document.body.classList.contains('tools-open')"))
        check("no page errors", not errs)
        await b.close()
asyncio.run(main()); raise SystemExit(0 if ok else 1)
