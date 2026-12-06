"""排行榜（GitHub OAuth/Token 登录才记录）+ GameHub RANK + osu 经典曲目文件夹（镜像站全部 mock）。"""
import asyncio, os, json
from playwright.async_api import async_playwright
PORT = os.environ.get("PORT", "8770"); B = f"http://localhost:{PORT}"
bad = []
def ok(c, m):
    print(("ok  " if c else "FAIL"), m)
    if not c: bad.append(m)
CORS = {"access-control-allow-origin": "*", "content-type": "application/json", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1200, "height": 850}, service_workers="block"); pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        posts = []; comments = []
        async def api(route):
            u = route.request.url; m = route.request.method; auth = route.request.headers.get("authorization", "")
            if m == "OPTIONS": return await route.fulfill(status=204, headers=CORS)
            if u.endswith("/user"):
                return await route.fulfill(status=200, headers=CORS, body=json.dumps({"login": "alice", "avatar_url": "https://avatars.githubusercontent.com/u/1?v=4"}) if auth else "{}") if auth else await route.fulfill(status=401, headers=CORS, body="{}")
            if "/search/issues" in u:
                import urllib.parse as up
                q = up.unquote(u); t = q.split('in:title "')[1].split('"')[0]
                return await route.fulfill(status=200, headers=CORS, body=json.dumps({"items": [{"number": 9 if t.endswith("2048") else 10, "title": t, "user": {"login": "loopzlx"}}]}))
            if u.endswith("/issues/9/comments?per_page=100&page=1") and m == "GET":
                return await route.fulfill(status=200, headers=CORS, body=json.dumps(comments))
            if "/comments?per_page=100" in u and m == "GET": return await route.fulfill(status=200, headers=CORS, body="[]")
            if "/issues/9/comments" in u and m == "POST" or ("/issues/10/comments" in u and m == "POST"):
                body = json.loads(route.request.post_data)["body"]; posts.append(body)
                cm = {"id": 77, "body": body, "user": {"login": "alice", "avatar_url": "https://avatars.githubusercontent.com/u/1?v=4", "html_url": "https://github.com/alice"}}; comments.append(cm)
                return await route.fulfill(status=201, headers=CORS, body=json.dumps(cm))
            return await route.fulfill(status=404, headers=CORS, body="{}")
        await ctx.route("https://api.github.com/**", api)
        await ctx.route("https://avatars.githubusercontent.com/**", lambda r: r.fulfill(status=200, content_type="image/gif", body=bytes.fromhex("47494638396101000100800000000000ffffff21f90401000000002c00000000010001000002024401003b")))
        await pg.goto(B + "/load.html"); await pg.wait_for_function("!document.getElementById('lzx-boot')", timeout=25000); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("typeof LZXLB === 'object'"), "LZXLB 已加载")
        r = await pg.evaluate("LZXLB.report('2048', 4096)")
        ok(r.get("why") == "login", "未登录不记录成绩")
        await pg.evaluate("sessionStorage.setItem('lzx.blog.gh','tok')")
        r = await pg.evaluate("LZXLB.report('2048', 4096)")
        ok(r.get("ok") and r.get("updated") and len(posts) == 1 and "lzx-lb" in posts[0], "登录后写入一条成绩评论")
        r = await pg.evaluate("LZXLB.submit('2048', 100)")
        ok(r.get("ok") and not r.get("updated") and len(posts) == 1, "更差成绩不覆盖")
        r = await pg.evaluate("LZXLB.submit('2048', 99999999999)")
        ok(r.get("why") == "range", "越界成绩被拒")
        rows = await pg.evaluate("LZXLB.top('2048', 10)")
        ok(len(rows) == 1 and rows[0]["s"] == 4096, "榜单读取")
        # GameHub RANK
        await pg.evaluate("document.querySelector('[data-gamehub-open]').click()"); await pg.wait_for_timeout(2500)
        await pg.evaluate("GH.show('rank')"); await pg.wait_for_selector(".lzx-lb li", timeout=8000)
        ok(await pg.locator("#gh-rank-sel option").count() >= 16, "RANK 榜单下拉")
        ok("alice" in await pg.inner_text("#gh-rank-host"), "RANK 显示玩家")
        # lz_* 钩子
        n0 = len(posts)
        await pg.evaluate("localStorage.setItem('lz_reaction_best', '250')"); await pg.wait_for_timeout(800)
        ok(len(posts) == n0 + 1, "lz_* 个人最佳触发上报")
        await pg.evaluate("window.__lzxImporting=true; localStorage.setItem('lz_seq_best','9'); window.__lzxImporting=false"); await pg.wait_for_timeout(500)
        ok(len(posts) == n0 + 1, "导入存档不触发上报")
        # ---- osu 经典曲目（镜像站 mock）----
        import io, zipfile, urllib.parse as up
        def osz(title):
            objs = "\n".join(f"{100+ (i*37)%300},{80+(i*53)%200},{1000+i*400},1,0,0:0:0:0:" for i in range(40))
            osu = f"osu file format v14\n\n[General]\nAudioFilename: a.mp3\nMode: 0\n\n[Metadata]\nTitle:{title}\nArtist:Test\nCreator:me\nVersion:Normal\n\n[Difficulty]\nHPDrainRate:5\nCircleSize:4\nOverallDifficulty:5\nApproachRate:5\nSliderMultiplier:1.4\nSliderTickRate:1\n\n[TimingPoints]\n0,500,4,1,0,100,1,0\n\n[HitObjects]\n{objs}\n"
            bio = io.BytesIO()
            with zipfile.ZipFile(bio, "w") as z: z.writestr("map.osu", osu)
            return bio.getvalue()
        titles = {"disco prince": ("DISCO PRINCE", "Kenji Ninuma", 101), "believer": ("Believer", "Imagine Dragons", 102), "senbonzakura": ("Senbonzakura", "Kurousa-P", 103)}
        async def search(route):
            q = up.unquote(route.request.url.split("query=")[1].split("&")[0]).lower()
            for k, (t, a, i) in titles.items():
                if k in q: return await route.fulfill(status=200, headers=CORS, body=json.dumps({"beatmapsets": [{"id": i, "title": t, "artist": a, "status": "ranked"}]}))
            return await route.fulfill(status=200, headers=CORS, body=json.dumps({"beatmapsets": []}))
        async def dl(route):
            i = int(route.request.url.rsplit("/", 1)[1]); t = [v for v in titles.values() if v[2] == i][0][0]
            await route.fulfill(status=200, headers={"access-control-allow-origin": "*"}, content_type="application/zip", body=osz(t))
        await ctx.route("https://osu.direct/api/v2/search*", search)
        await ctx.route("https://osu.direct/api/d/*", dl)
        await pg.evaluate("localStorage.removeItem('osu.classics.autodone')")
        await pg.goto(B + "/load.html"); await pg.wait_for_function("!document.getElementById('lzx-boot')", timeout=25000); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('[data-gamehub-open]').click()"); await pg.wait_for_selector("[data-osu-open]", state="attached", timeout=15000); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelector('[data-osu-open]').click()"); await pg.wait_for_selector("#osu-classics-btn", state="attached", timeout=20000)
        await pg.wait_for_function("document.querySelectorAll('[data-n]').length>=0 && (localStorage.getItem('osu.classics.autodone')==='1')", timeout=40000)
        await pg.evaluate("document.querySelector('#osu-classics-btn').click()"); await pg.wait_for_selector(".cl-tier"); 
        ok(await pg.locator(".cl-tier").count() == 5, "5 个难度文件夹（易→难）")
        ok(await pg.locator('.cl-tier').first.locator('.cl-row button:has-text("READY")').count() == 3, "入门 3 首后台自动下载完成")
        await pg.evaluate("document.querySelector('.osu-classics [data-x]').click()"); await pg.evaluate("document.querySelector('#osu-btn-play').click()"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('.osu-mode-card[data-mode=std]') && document.querySelector('.osu-mode-card[data-mode=std]').click()"); await pg.wait_for_timeout(800)
        ok(await pg.locator(".osu-folder").count() >= 1 and await pg.locator(".osu-song-card .song-badge:has-text('DEMO')").count() >= 1, "选曲列表：内置演示谱保留 + 经典文件夹")
        await pg.locator(".osu-song-card").nth(1).click(); await pg.wait_for_timeout(300)
        ok(await pg.locator(".osu-lb-open").count() == 1, "经典曲目详情有 RANK 排行榜按钮")
        ok(not errs, "无 JS 报错 " + str(errs))
        await b.close()
    raise SystemExit(1 if bad else 0)
asyncio.run(main())
