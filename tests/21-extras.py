"""第 2 批：归档 / 灯箱 / 快捷键 / 打印 / 404 推荐 / 错误日志 / 作品页 / 许可证页。"""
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
        ctx = await b.new_context(viewport={"width": 1100, "height": 800}); pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await ctx.route("https://api.github.com/**", lambda r: r.fulfill(status=404, headers={"access-control-allow-origin": "*"}, body="{}"))
        await ctx.route("https://loopzlx-oauth.vercel.app/**", lambda r: r.fulfill(status=200, headers={"access-control-allow-origin": "*", "content-type": "application/json"}, body="{}"))
        # 归档（篇数从 posts.json 现算，加文章不会把用例搞红）
        ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        n_pub = len([x for x in json.load(open(os.path.join(ROOT, "blog/data/posts.json"), encoding="utf-8"))["posts"] if not x["draft"]])
        await pg.goto(B + "/blog/index.html#/archive"); await pg.wait_for_selector(".bl-archive")
        ok(await pg.locator(".bl-arch li").count() == n_pub and await pg.locator(".bl-archive .bl-chip").count() >= 5, f"归档页：{n_pub} 篇 + 标签")
        # 列表里的归档入口
        await pg.goto(B + "/blog/index.html#/"); await pg.wait_for_selector(".bl-card")
        ok(await pg.locator('.bl-listhead a[href="#/archive"]').count() == 1, "列表有归档入口")
        # 快捷键 s / j
        await pg.keyboard.press("s"); ok(await pg.evaluate("document.activeElement && document.activeElement.id") == "bl-q", "s 聚焦搜索")
        await pg.goto(B + "/blog/index.html#/post/github-issues-comments"); await pg.wait_for_selector("#bl-body h2")
        await pg.evaluate("document.activeElement.blur()")
        await pg.keyboard.press("j"); await pg.wait_for_timeout(400)
        ok("#/post/" in pg.url and "github-issues-comments" not in pg.url, "j 跳到下一篇 (" + pg.url.split("#")[-1] + ")")
        # 灯箱
        await pg.evaluate("()=>{const i=document.createElement('img');i.id='tst';i.alt='x';i.src='data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';document.querySelector('.bl-md').appendChild(i)}")
        await pg.click("#tst"); ok(await pg.locator("#bl-lb").count() == 1, "点击图片打开灯箱")
        await pg.keyboard.press("Escape"); ok(await pg.locator("#bl-lb").count() == 0, "Esc 关闭灯箱")
        # 打印
        await pg.goto(B + "/blog/index.html#/post/hello-loopzlx"); await pg.wait_for_selector("#bl-body")
        await pg.emulate_media(media="print")
        ok(await pg.evaluate("getComputedStyle(document.querySelector('.bl-top')).display") == "none", "打印时隐藏顶栏")
        await pg.emulate_media(media="screen")
        # 404 推荐
        await pg.goto(B + "/nope-typographic.html"); await pg.wait_for_timeout(300)
        await pg.goto(B + "/404.html#typographic-swiss"); await pg.wait_for_timeout(1200)
        ok(await pg.locator("#sg-list").count() == 0, "404 保持极简（无搜索/推荐）")
        # 错误日志
        await pg.goto(B + "/load.html"); await pg.wait_for_timeout(1500)
        await pg.evaluate("()=>{setTimeout(()=>{throw new Error('boom-test')},0)}"); await pg.wait_for_timeout(300)
        log = await pg.evaluate("()=>localStorage.getItem('lzx.errlog')")
        ok(log and "boom-test" in log, "错误写入 lzx.errlog")
        # 作品页 / 许可证页：手机无横向滚动
        for path in ["/html/projects/projects.html", "/html/licenses/licenses.html"]:
            m = await ctx.new_page(); await m.set_viewport_size({"width": 390, "height": 800}); me = []
            m.on("pageerror", lambda e: me.append(str(e)))
            await m.goto(B + path); await m.wait_for_timeout(500)
            ok(await m.evaluate("document.documentElement.scrollWidth <= innerWidth+1") and not me and await m.locator("h1").count() == 1, path + " 手机无横向滚动/无报错")
            await m.close()
        other = [e for e in errs if 'boom-test' not in e]
        ok(not other, '无意外 JS 报错 ' + str(other))
        await b.close()
    raise SystemExit(1 if bad else 0)
asyncio.run(main())
