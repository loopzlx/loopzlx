"""admin 后台：OAuth 之外的 Token 备用登录（只放行站长账号）。"""
import asyncio, os, json
from playwright.async_api import async_playwright
PORT = os.environ.get("PORT", "8770")
bad = []
def ok(c, m):
    print(("ok  " if c else "FAIL"), m)
    if not c: bad.append(m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1100, "height": 800}); pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        who = {"login": "someone"}
        H = {"content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}
        async def gh(route):
            r = route.request
            if r.method == "OPTIONS": return await route.fulfill(status=204, headers=H)
            if r.headers.get("authorization", "") == "token bad": return await route.fulfill(status=401, headers=H, body="{}")
            u = r.url.replace("https://api.github.com", "")
            if u == "/user": return await route.fulfill(headers=H, body=json.dumps(who))
            return await route.fulfill(status=404, headers=H, body="{}")
        await ctx.route("https://api.github.com/**", gh)
        await pg.goto(f"http://localhost:{PORT}/admin.html"); await pg.wait_for_selector("#a-tok-f", state="attached")
        await pg.evaluate("document.querySelector('.ad-gate-alt').open = true")
        async def set_tok(v, submit=True):
            # 门禁每次失败会重渲染表单，#a-tok 会被替换：先等新节点可交互再填，避免 fill 打到脱离的旧节点
            await pg.wait_for_selector("#a-tok", state="visible", timeout=10000)
            await pg.fill("#a-tok", v, timeout=10000)
            if submit: await pg.click("#a-tok-f button")
        await set_tok("bad"); await pg.wait_for_timeout(500)
        ok(await pg.locator("#a-gate").is_visible(), "无效 Token 留在门禁")
        await set_tok("tok-other"); await pg.wait_for_timeout(500)
        ok("不是站长" in await pg.inner_text("#a-gate-err") and await pg.locator("#a-gate").is_visible(), "非站长账号被拒")
        who["login"] = "loopzlx"
        await pg.evaluate("sessionStorage.clear()")
        await set_tok("tok-owner"); await pg.wait_for_timeout(600)
        ok(not await pg.locator("#a-gate").is_visible(), "站长 Token 进入后台")
        ok(await pg.evaluate("()=>{const a=JSON.parse(localStorage.getItem('lzx.gh.auth')||'{}');return a.token==='tok-owner' && localStorage.getItem('lzx.write.token')===null && sessionStorage.getItem('lzx.write.token')===null}"), "Token 持久保存在统一登录存储 lzx.gh.auth")
        ok(not errs, "无 JS 报错 " + str(errs))
        await b.close()
    raise SystemExit(1 if bad else 0)
asyncio.run(main())
