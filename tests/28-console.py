"""控制台（原 About / Diag）：重命名、外观切换、账号、数据面板；顶栏调色盘仍可用。"""
import asyncio, os, json
from playwright.async_api import async_playwright
PORT = os.environ.get("PORT", "8770"); B = f"http://localhost:{PORT}"
bad = []
def ok(c, m):
    print(("ok  " if c else "FAIL"), m)
    if not c: bad.append(m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1200, "height": 850}, service_workers="block"); pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await ctx.route("https://api.github.com/**", lambda r: r.fulfill(status=401, headers={"access-control-allow-origin": "*"}, body="{}"))
        await pg.goto(B + "/load.html"); await pg.wait_for_function("()=>!document.getElementById('lzx-boot')", timeout=25000); await pg.wait_for_timeout(1000)
        ok(await pg.evaluate("[...document.querySelectorAll('#more-panel .more-item span')].some(s=>/Console|控制台/.test(s.textContent))"), "更多菜单：Console / 控制台")
        ok(await pg.evaluate("!document.querySelector('#more-panel')?.textContent.includes('Diag')"), "旧名 About / Diag 已移除")
        await pg.evaluate("document.querySelector('[data-lzx-tool=about]').click()"); await pg.wait_for_selector(".lzx-tool-tabs button")
        tabs = await pg.evaluate("[...document.querySelectorAll('.lzx-tool-tabs button')].map(b=>b.textContent)")
        ok(tabs in (["概览", "外观", "预加载", "存档码", "账号", "数据", "自检"], ["Overview", "Look", "Preload", "Save", "Account", "Data", "Diag"]), f"控制台标签 {tabs}")
        await pg.click('[data-tab=look]'); await pg.wait_for_selector(".lzx-co-theme")
        ok(await pg.locator(".lzx-co-theme").count() == 6, "外观：6 个风格")
        await pg.click('[data-th=theme-paper]'); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("document.documentElement.classList.contains('theme-paper')"), "控制台里切换到 Swiss")
        await pg.click('#co-fade'); ok(await pg.evaluate("localStorage.getItem('lzx.themefade')") == "off", "渐变过渡可关闭")
        await pg.click('[data-tab=account]'); await pg.wait_for_selector("#co-in", timeout=8000); ok(True, "账号：未登录显示 GitHub 登录")
        await pg.click('[data-tab=data]'); await pg.wait_for_selector("#co-sw"); ok(True, "数据：存储用量与维护")
        await pg.click('[data-tab=diag]'); await pg.wait_for_timeout(500); ok(await pg.locator(".lzx-tool-body").inner_text() != "", "自检保留")
        await pg.click('[data-tab=save]')
        try:
            await pg.wait_for_selector("#lzx-do-export", timeout=5000)   # 面板渲染是异步的，等一会儿再数
        except Exception:
            pass
        ok(await pg.locator("#lzx-do-export").count() == 1, "存档码保留")
        ok(await pg.evaluate("!!document.getElementById('theme-toggle')"), "顶栏调色盘快捷键保留")
        ok(not errs, "无 JS 报错 " + str(errs))
        await b.close()
    raise SystemExit(1 if bad else 0)
asyncio.run(main())
