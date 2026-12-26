"""阶段 B：加载动画等待完全加载 / 切换风格渐变 / 瑞士严格模式（无圆角、无阴影）。"""
import asyncio, os
from playwright.async_api import async_playwright
PORT = os.environ.get("PORT", "8770"); B = f"http://localhost:{PORT}"
bad = []
def ok(c, m):
    print(("ok  " if c else "FAIL"), m)
    if not c: bad.append(m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1200, "height": 800}, service_workers="block"); pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await ctx.add_init_script("try{if(!localStorage.getItem('theme'))localStorage.setItem('theme','theme-paper')}catch(e){}")
        # 延迟一个脚本，加载动画必须仍在
        hit = asyncio.Event()
        async def slow(route):
            hit.set(); await asyncio.sleep(4); await route.continue_()
        await ctx.route("**/js/bundles/core.js*", slow)
        await pg.goto(B + "/load.html"); await asyncio.wait_for(hit.wait(), 15); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("!!document.getElementById('lzx-boot')"), "脚本未载完时加载动画仍在")
        await pg.wait_for_function("()=>!document.getElementById('lzx-boot')", timeout=20000)
        ok(await pg.evaluate("document.readyState") == "complete", "加载动画退出时 readyState=complete")
        await pg.wait_for_timeout(800)
        # CSP 收紧：主壳页脚本全部外置，script-src 不再需要 unsafe-inline
        ok(await pg.evaluate("()=>{const m=document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]');return !!m && /script-src 'self';/.test(m.content) && !m.content.includes(\"script-src 'self' 'unsafe-inline'\")}"), "主壳 CSP script-src 不含 unsafe-inline")
        ok(await pg.evaluate("()=>document.querySelectorAll('script:not([src])').length===0"), "主壳页没有内联脚本")
        # 瑞士严格：卡片无圆角、无阴影
        r = await pg.evaluate("""()=>{const c=document.querySelector('.glass-card'); const s=getComputedStyle(c); return [s.borderRadius,s.boxShadow]}""")
        ok(r[0] in ("0px", "0px 0px 0px 0px") and r[1] == "none", f"Swiss 卡片直角无阴影 {r}")
        ok(await pg.evaluate("getComputedStyle(document.querySelector('.grid-plane')).transform") == "none", "Swiss 网格为平面")
        # 渐变过渡
        await pg.evaluate("CyberTheme.set('theme-ocean')"); await pg.wait_for_timeout(120)
        ok(await pg.evaluate("!!document.getElementById('lzx-theme-fade')"), "切换风格出现渐变层")
        await pg.wait_for_timeout(1300)
        ok(await pg.evaluate("!document.getElementById('lzx-theme-fade')"), "渐变层自动移除")
        ok(not errs, "无 JS 报错 " + str(errs))
        await b.close()
    raise SystemExit(1 if bad else 0)
asyncio.run(main())
