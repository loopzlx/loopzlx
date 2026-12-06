"""阶段 C：About 页——联系方式/二维码、留言板折叠 8 条与总数、照片墙仅站长可传、首页项目=前 3 个仓库。"""
import asyncio, os, json
from playwright.async_api import async_playwright
PORT = os.environ.get("PORT", "8770"); B = f"http://localhost:{PORT}"
bad = []
def ok(c, m):
    print(("ok  " if c else "FAIL"), m)
    if not c: bad.append(m)
CORS = {"access-control-allow-origin": "*", "content-type": "application/json", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}
def cm(i): return {"id": 1000 + i, "body": f"msg {i}", "body_html": f"<p>msg {i}</p>", "created_at": "2026-12-01T00:00:00Z", "updated_at": "2026-12-01T00:00:00Z", "html_url": "https://github.com/x", "author_association": "NONE", "user": {"login": f"u{i}", "avatar_url": "https://avatars.githubusercontent.com/u/1?v=4", "html_url": "https://github.com/x"}, "reactions": {}}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1100, "height": 900}, service_workers="block"); pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        puts = []
        async def api(route):
            u = route.request.url; m = route.request.method
            if route.request.method == "OPTIONS": return await route.fulfill(status=204, headers=CORS)
            if "/search/issues" in u: return await route.fulfill(status=200, headers=CORS, body=json.dumps({"items": [{"number": 5, "title": "[blog] guestbook"}]}))
            if u.endswith("/issues/5"): return await route.fulfill(status=200, headers=CORS, body=json.dumps({"comments": 25}))
            if "/issues/5/comments" in u and m == "GET":
                page = int(u.split("&page=")[1].split("&")[0]) if "page=" in u else 1
                lo = (page - 1) * 20; n = min(20, 25 - lo)
                return await route.fulfill(status=200, headers=CORS, body=json.dumps([cm(lo + i) for i in range(max(0, n))]))
            if "/contents/assets/photos" in u and m == "GET": return await route.fulfill(status=200, headers=CORS, body=json.dumps([{"name": f"a{i}.webp", "type": "file", "sha": "s", "download_url": "data:image/gif;base64,R0lGODlhAQABAAAAACw="} for i in range(14)]))
            if "/contents/assets/photos" in u and m == "PUT": puts.append(u); return await route.fulfill(status=201, headers=CORS, body="{}")
            if u.endswith("/user"):
                auth = route.request.headers.get("authorization", "")
                return await route.fulfill(status=200, headers=CORS, body=json.dumps({"login": "loopzlx" if "owner" in auth else "guest", "avatar_url": "https://avatars.githubusercontent.com/u/1?v=4"}))
            return await route.fulfill(status=404, headers=CORS, body="{}")
        await ctx.route("https://api.github.com/**", api)
        await ctx.route("https://avatars.githubusercontent.com/**", lambda r: r.fulfill(status=200, content_type="image/gif", body=bytes.fromhex("47494638396101000100800000000000ffffff21f90401000000002c00000000010001000002024401003b")))
        await pg.goto(B + "/html/about/about.html"); await pg.wait_for_selector(".bl-c", timeout=15000)
        ok(await pg.locator(".ab-link").count() >= 8, "联系方式卡片")
        hrefs = await pg.evaluate("[...document.querySelectorAll('.ab-link-a')].map(a=>a.href)")
        ok(all(x in hrefs for x in ["https://t.me/loopzlx", "https://discord.gg/f9k7yhzU", "https://qm.qq.com/q/Z4yZlTfagy", "https://github.com/loopzlx"]), "TG/Discord/QQ/GitHub 直链")
        await pg.click('[data-id=qq] [data-qr]'); ok(await pg.locator("#ab-qr-svg svg").count() == 1 and await pg.is_visible("#ab-qr"), "QQ 二维码弹窗")
        await pg.click("#ab-qr-x"); ok(not await pg.is_visible("#ab-qr"), "二维码可关闭")
        ok("25" in (await pg.inner_text("#ab-total")), "开头显示留言总数 25")
        ok(await pg.locator(".bl-c").count() == 8, "默认只显示 8 条")
        ok(await pg.is_visible("#bl-cm-more"), "有「显示更多」")
        await pg.click("#bl-cm-more"); await pg.wait_for_timeout(200)
        ok(await pg.locator(".bl-c").count() == 16, "点击后再显示 8 条")
        await pg.click("#bl-cm-more"); await pg.wait_for_timeout(200)
        ok(await pg.locator(".bl-c").count() == 24, "第三次 24 条（跨页）")
        await pg.click("#bl-cm-more"); await pg.wait_for_timeout(500)
        ok(await pg.locator(".bl-c").count() == 25 and not await pg.is_visible("#bl-cm-more"), "全部显示后按钮消失")
        # 照片墙
        ok(await pg.locator(".ab-ph").count() == 12 and await pg.is_visible("#ab-ph-more"), "照片墙先显示 12 张")
        ok(not await pg.is_visible("#ab-upload"), "访客看不到上传入口")
        await pg.click("#ab-owner-btn"); await pg.fill("#ab-tokin", "guest-token"); await pg.click("#ab-tok button[type=submit]"); await pg.wait_for_timeout(500)
        ok(not await pg.is_visible("#ab-upload"), "非站长 Token 不开放上传")
        if not await pg.is_visible("#ab-tokin"): await pg.click("#ab-owner-btn")
        await pg.fill("#ab-tokin", "owner-token"); await pg.click("#ab-tok button[type=submit]"); await pg.wait_for_timeout(500)
        ok(await pg.is_visible("#ab-upload"), "站长 Token 开放上传")
        png = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360f8cf00000003010100c9fe92ef0000000049454e44ae426082")
        await pg.set_input_files("#ab-file", files=[{"name": "a.png", "mimeType": "image/png", "buffer": png}]); await pg.wait_for_timeout(1500)
        ok(len(puts) == 1, "上传走 Contents API PUT")
        tok = await pg.evaluate("JSON.stringify([localStorage.getItem('lzx.write.token'),sessionStorage.getItem('lzx.write.token')])")
        ok("owner-token" in tok, "Token 只在浏览器存储（不进存档码）")
        ok(await pg.evaluate("document.documentElement.scrollWidth <= innerWidth+1"), "桌面无横向滚动")
        m = await ctx.new_page(); await m.set_viewport_size({"width": 390, "height": 800}); await m.goto(B + "/html/about/about.html"); await m.wait_for_timeout(1500)
        ok(await m.evaluate("document.documentElement.scrollWidth <= innerWidth+1"), "手机无横向滚动")
        ok(not [e for e in errs], "无 JS 报错 " + str(errs))
        await b.close()
    raise SystemExit(1 if bad else 0)
asyncio.run(main())
