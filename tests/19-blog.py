"""Blog：列表 / 搜索 / 文章 / 主题 / 评论（模拟 GitHub API）/ 手机无横向滚动。"""
import asyncio, os, sys, json
PORT = os.environ.get("PORT", "8770")
from playwright.async_api import async_playwright
BASE = f"http://localhost:{PORT}/blog/index.html"
async def main():
    bad = []
    def ok(c, m):
        print(("ok  " if c else "FAIL"), m)
        if not c: bad.append(m)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1280, "height": 800})
        pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        calls = []
        state = {"comments": [
            {"id": 11, "user": {"login": "alice", "avatar_url": "https://avatars.githubusercontent.com/u/1?v=4", "html_url": "https://github.com/alice"}, "author_association": "NONE",
             "created_at": "2026-12-01T00:00:00Z", "updated_at": "2026-12-01T00:00:00Z", "html_url": "https://github.com/x/y/issues/2#issuecomment-11",
             "body": "hi", "body_html": "<p>hello <img src=x onerror=\"window.__xss=1\"><script>window.__xss=2</script></p>", "reactions": {"+1": 2}},
            {"id": 12, "user": {"login": "loopzlx", "avatar_url": "https://avatars.githubusercontent.com/u/2?v=4", "html_url": "https://github.com/loopzlx"}, "author_association": "OWNER",
             "created_at": "2026-12-02T00:00:00Z", "updated_at": "2026-12-02T00:00:00Z", "html_url": "https://github.com/x/y/issues/2#issuecomment-12",
             "body": "thanks", "body_html": "<p>thanks</p>", "reactions": {}}], "mode": "ok"}
        async def gh(route):
            req = route.request; u = req.url.replace("https://api.github.com", ""); m = req.method
            calls.append((m, u))
            H = {"content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*"}
            if m == "OPTIONS": return await route.fulfill(status=204, headers=H)
            if state["mode"] == "net": return await route.abort()
            if state["mode"] == "rate": return await route.fulfill(status=403, headers={**H, "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1893456000"}, body="{}")
            if u.startswith("/search/issues"): return await route.fulfill(headers=H, body=json.dumps({"items": [{"number": 7, "title": "[blog] github-issues-comments"}]}))
            if u == "/user": return await route.fulfill(headers=H, body=json.dumps({"login": "bob", "avatar_url": "https://avatars.githubusercontent.com/u/3?v=4"}))
            if u.endswith("/issues/2") and m == "GET": return await route.fulfill(headers=H, body=json.dumps({"number": 7, "comments": len(state["comments"])}))
            if "/issues/2/comments" in u and m == "GET": return await route.fulfill(headers=H, body=json.dumps(state["comments"]))
            if "/issues/2/comments" in u and m == "POST":
                c = {"id": 99, "user": {"login": "bob", "avatar_url": "https://avatars.githubusercontent.com/u/3?v=4", "html_url": "https://github.com/bob"}, "author_association": "NONE",
                     "created_at": "2026-12-05T00:00:00Z", "updated_at": "2026-12-05T00:00:00Z", "html_url": "https://github.com/x/y/issues/2#issuecomment-99", "body": json.loads(req.post_data)["body"], "body_html": "<p>new</p>", "reactions": {}}
                state["comments"].append(c); return await route.fulfill(status=201, headers=H, body=json.dumps(c))
            if "/issues/comments/99" in u and m == "DELETE":
                state["comments"] = [c for c in state["comments"] if c["id"] != 99]; return await route.fulfill(status=204, headers=H)
            return await route.fulfill(status=404, headers=H, body="{}")
        await ctx.route("https://loopzlx-oauth.vercel.app/**", lambda r: r.fulfill(status=200, headers={"content-type":"application/json","access-control-allow-origin":"*"}, body="{}"))
        await ctx.route("https://api.github.com/**", gh)
        await ctx.route("https://avatars.githubusercontent.com/**", lambda r: r.fulfill(status=200, content_type="image/gif", body=bytes.fromhex("47494638396101000100800000000000ffffff21f90401000000002c00000000010001000002024401003b")))

        # —— 列表（篇数从 posts.json 现算，别硬编码，否则加文章就红）
        ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        posts = [p for p in json.load(open(os.path.join(ROOT, "blog/data/posts.json"), encoding="utf-8"))["posts"] if not p["draft"]]
        try:
            per = json.load(open(os.path.join(ROOT, "blog/data/config.json"), encoding="utf-8")).get("perPage") or 8
        except Exception:
            per = 8
        want_cards = min(len(posts), per) - 1   # 第一张是置顶/最新的大图卡，剩下的才是 .bl-card
        await pg.goto(BASE); await pg.wait_for_selector(".bl-card")
        ok(await pg.locator(".bl-card").count() == want_cards, f"列表首页 {want_cards} 张卡片（共 {len(posts)} 篇 / 每页 {per}）")
        ok(await pg.evaluate("()=>{const f=document.querySelector('.bl-feature h2');return !!f && /你好/.test(f.textContent) && document.querySelectorAll('.bl-pin').length>=1}"), "置顶排在最前")
        def expect(pred):
            return min(sum(1 for p in posts if pred(p)), per)   # 筛选态没有置顶大图卡，卡片数 = min(命中数, 每页)
        n_dev = expect(lambda p: p.get("category") == "开发")
        n_theme = expect(lambda p: "Theme" in (p.get("tags") or []))
        await pg.fill("#bl-q", "typographic"); await pg.press("#bl-q", "Enter"); await pg.wait_for_timeout(300)
        ok(await pg.locator(".bl-card").count() == 1, "搜索 typographic → 1 篇")
        await pg.goto(BASE + "#/cat/" + "开发"); await pg.wait_for_timeout(300)
        ok(await pg.locator(".bl-card").count() == n_dev, f"分类筛选（开发 {n_dev} 篇）")
        await pg.goto(BASE + "#/tag/Theme"); await pg.wait_for_timeout(300)
        ok(await pg.locator(".bl-card").count() == n_theme, f"标签筛选（Theme {n_theme} 篇）")
        await pg.goto(BASE + "#/search/zzzz-none"); await pg.wait_for_timeout(300)
        ok(await pg.locator(".bl-state").count() == 1, "无结果空状态")

        # —— 主题 / Swiss
        await pg.goto(BASE); await pg.wait_for_selector(".bl-card")
        await pg.select_option("#bl-theme", "theme-paper"); await pg.wait_for_timeout(200)
        r = await pg.evaluate("()=>[getComputedStyle(document.querySelector('.bl-card')).borderTopLeftRadius, document.documentElement.classList.contains('theme-paper'), localStorage.getItem('theme')]")
        ok(r == ["0px", True, "theme-paper"], f"Swiss 零圆角且写回主站主题 {r}")
        # —— 语言
        await pg.click("#bl-lang"); await pg.wait_for_timeout(200)
        ok("posts" in (await pg.inner_text(".bl-nav")).lower(), "切英文，导航变 Posts")
        await pg.click("#bl-lang")

        # —— 文章
        await pg.goto(BASE + "#/post/github-issues-comments"); await pg.wait_for_selector("#bl-body h2")
        ok(await pg.locator("#bl-toc li").count() == 3, "目录 3 项")
        await pg.goto(BASE + "#/post/hello-loopzlx"); await pg.wait_for_selector(".bl-code")
        ok(await pg.locator(".bl-code code.hljs span").count() > 0, "代码高亮")
        ok(await pg.locator("nav.bl-pn a").count() == 1, "上一篇/下一篇（首篇只有一个方向）")
        await pg.click("#bl-fav"); fav = await pg.evaluate("()=>localStorage.getItem('lzx.blog.fav')")
        ok("hello-loopzlx" in fav, "收藏写入 localStorage")
        ok(await pg.locator(".bl-rel").count() == 0, "无关联时不显示相关文章")
        await pg.goto(BASE + "#/post/static-site-deploy-notes"); await pg.wait_for_selector(".bl-code, #bl-body h2, #bl-body p")
        ok(await pg.locator(".bl-rel .bl-pn a").count() >= 1, "相关文章（同分类/同标签）")
        ok("hello-loopzlx" in await pg.evaluate("()=>localStorage.getItem('lzx.blog.read')"), "已读标记写入")
        await pg.evaluate("()=>{const p=JSON.parse(localStorage.getItem('lzx.blog.pos')||'{}');p['github-issues-comments']=0.5;localStorage.setItem('lzx.blog.pos',JSON.stringify(p))}")
        await pg.goto(BASE + "#/post/github-issues-comments"); await pg.wait_for_selector("#bl-body h2")
        ok(await pg.locator(".bl-resume").count() == 1 and "50%" in await pg.inner_text(".bl-resume"), "继续阅读按钮")
        sk = await pg.evaluate("()=>fetch('../js/app/savecode.js').then(r=>r.text())")
        ok("'lzx.blog.read'" in sk and "'lzx.blog.pos'" in sk, "阅读进度进入存档码键")
        ok(os.path.exists(os.path.join(os.path.dirname(__file__), "..", "blog", "p", "hello-loopzlx.html")), "分享页 blog/p/<slug>.html 已生成")
        sp = open(os.path.join(os.path.dirname(__file__), "..", "blog", "p", "hello-loopzlx.html"), encoding="utf-8").read()
        ok('og:image" content="https://' in sp and "blog/og/hello-loopzlx.png" in sp and "twitter:card" in sp, "分享页含 OG/Twitter 标签")
        ok(os.path.exists(os.path.join(os.path.dirname(__file__), "..", "blog", "og", "hello-loopzlx.png")), "分享图已生成")
        await pg.goto(BASE + "#/post/no-such"); await pg.wait_for_timeout(300)
        ok("不存在" in await pg.inner_text("#bl-main"), "不存在的文章 404 提示")

        # —— 评论：匿名读
        await pg.goto(BASE + "#/post/github-issues-comments"); await pg.wait_for_selector(".bl-c")
        ok(await pg.locator(".bl-c").count() == 2, "匿名读到 2 条评论")
        ok(await pg.evaluate("()=>window.__xss") is None, "评论里的 <script>/onerror 已被清洗")
        ok(await pg.locator(".bl-badge").count() == 1, "作者徽章")
        ok(await pg.locator("#bl-cm-ta").count() == 0, "未登录没有输入框")
        ok(await pg.locator("#bl-cm-auth .bl-cm-auth-hint").count() == 1, "未登录显示只读提示")
        ok(await pg.locator("#bl-cm-auth a.bl-btn-pri[href*='github.com']").count() == 1, "在 GitHub 上评论是主按钮")
        # —— 登录 + 发表 + 删除
        await pg.click("#bl-cm-tokbtn"); await pg.fill("#bl-cm-tokin", "github_pat_test"); await pg.click("#bl-cm-tok button[type=submit]")
        await pg.wait_for_selector("#bl-cm-ta")
        ok("bob" in await pg.inner_text("#bl-cm-auth"), "Token 登录成功显示用户名")
        ok(await pg.evaluate("()=>{const a=JSON.parse(localStorage.getItem('lzx.gh.auth')||'{}');return a.token==='github_pat_test' && sessionStorage.getItem('lzx.blog.gh')===null}"), "Token 持久保存在统一登录存储 lzx.gh.auth")
        await pg.fill("#bl-cm-ta", "第一条评论 **bold**"); await pg.click("#bl-cm-send"); await pg.wait_for_timeout(800)
        ok(any(c[0] == "POST" and "/issues/2/comments" in c[1] for c in calls), "POST 评论发出")
        ok(await pg.locator(".bl-c").count() == 3, "发表后列表刷新为 3 条")
        await pg.locator(".bl-cm").screenshot(path=os.path.join(os.environ.get("OUT_DIR", "/tmp"), "blog-comments.png"))
        await pg.fill("#bl-cm-ta", "太快了"); await pg.click("#bl-cm-send"); await pg.wait_for_timeout(300)
        ok("秒" in await pg.inner_text("#bl-cm-msg"), "冷却限制")
        pg.once("dialog", lambda d: asyncio.ensure_future(d.accept()))
        await pg.locator("#bl-c-99 [data-act=del]").click(); await pg.wait_for_timeout(800)
        ok(await pg.locator(".bl-c").count() == 2, "删除自己的评论")
        # 存档码不含 token
        has = await pg.evaluate("async()=>{await new Promise(r=>setTimeout(r,200));return typeof LZXTool}")
        # —— 错误态
        # 限流但本会话刚成功加载过：走 sessionStorage 缓存兜底，评论仍显示
        await pg.click("#bl-cm-out"); state["mode"] = "rate"
        await pg.goto(BASE + "#/post/hello-loopzlx"); await pg.goto(BASE + "#/post/github-issues-comments")
        # 兜底渲染依赖上一次成功加载写入的会话缓存，慢机器上 800ms 不一定够：轮询到条件成立再断言
        try:
            await pg.wait_for_function("()=>document.querySelectorAll('.bl-c').length>=2 && Object.keys(sessionStorage).some(k=>k.indexOf('lzx.gh.cache:')===0)", timeout=5000)
        except Exception:
            pass
        ok(await pg.locator(".bl-c").count() >= 2 and await pg.evaluate("()=>Object.keys(sessionStorage).some(k=>k.indexOf('lzx.gh.cache:')===0)"), "限流时用上次缓存兜底")
        # 没有缓存可兜时（清掉持久缓存并整页刷新，内存缓存也归零），才显示频率限制提示
        await pg.evaluate("()=>sessionStorage.clear()")
        await pg.reload(); await pg.wait_for_timeout(1200)
        ok("频率限制" in await pg.inner_text("#bl-cm-msg") or "rate limit" in await pg.inner_text("#bl-cm-msg"), "限流提示（无缓存）")
        state["mode"] = "net"
        await pg.evaluate("()=>sessionStorage.clear()")
        await pg.goto(BASE + "#/post/swiss-theme-notes"); await pg.wait_for_timeout(1200)
        ok("GitHub" in await pg.inner_text("#bl-cm-msg"), "网络受限提示")
        ok(await pg.locator("#bl-body h2").count() >= 1, "评论失败不影响正文")

        # —— 友链
        await pg.goto(BASE + "#/friends"); await pg.wait_for_selector(".bl-friend")
        ok(await pg.locator(".bl-friend").count() == 1 and await pg.locator(".bl-apply a").count() == 1, "友链 + 申请入口")
        ok(not errs, "无页面错误 " + str(errs[:2]))
        await ctx.close()

        # —— 手机
        m = await b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        mp = await m.new_page(); await m.route("https://api.github.com/**", gh)
        for h in ["", "#/post/github-issues-comments", "#/friends"]:
            await mp.goto(BASE + h); await mp.wait_for_timeout(1200)
            w = await mp.evaluate("()=>document.documentElement.scrollWidth")
            ok(w <= 391, f"手机 {h or '列表'} 无横向滚动 (scrollWidth={w})")
        await b.close()
    sys.exit(1 if bad else 0)
asyncio.run(main())
