import asyncio
import os, tempfile
PORT = os.environ.get("PORT", "8770")
OUT_DIR = os.environ.get("OUT_DIR", tempfile.gettempdir())
from playwright.async_api import async_playwright
fails = []
def check(name, ok, info=""):
    print(("PASS " if ok else "FAIL ") + name, info if not ok else "")
    if not ok: fails.append(name)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1440, "height": 900})
        pg = await ctx.new_page()
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        REPOS = [{"name": f"r{i}", "description": "d", "language": "JavaScript", "stargazers_count": i, "forks_count": 0, "html_url": f"https://github.com/loopzlx/r{i}", "pushed_at": "2026-12-01T00:00:00Z", "fork": False, "archived": False} for i in range(5)]
        import json as _j
        await ctx.route("https://api.github.com/users/loopzlx/repos*", lambda r: r.fulfill(status=200, headers={"access-control-allow-origin": "*", "content-type": "application/json"}, body=_j.dumps(REPOS)))
        await pg.goto(f"http://localhost:{PORT}/load.html"); await pg.wait_for_timeout(7000)
        n = await pg.evaluate("()=>document.querySelectorAll('#project-grid .project-item').length")
        check("only top 3 GitHub repos shown", n == 3 and await pg.evaluate("()=>[...document.querySelectorAll('#project-grid .repo-card')].every(a=>a.href.startsWith('https://github.com/loopzlx/'))"), n)
        check("More menu has wiki link", await pg.evaluate("()=>!!document.querySelector('#more-panel a[href=\"html/wiki/wiki.html\"]')"))
        check("no market leftovers", await pg.evaluate("()=>!document.querySelector('[data-market-open],#market-layer')"))
        await pg.evaluate("()=>document.querySelector('#more-panel a[href=\"html/wiki/wiki.html\"]').click()"); await pg.wait_for_timeout(1200)
        check("wiki window open", await pg.evaluate("()=>!!document.querySelector('.lzx-wiki.open') && document.body.classList.contains('wiki-open')"))
        fr = [f for f in pg.frames if f.url.endswith("html/wiki/wiki.en.html?embed=1&t=dark")]
        check("wiki iframe loaded", len(fr) == 1, [f.url for f in pg.frames])
        w = fr[0]; werrs = []
        check("embed class", await w.evaluate("()=>document.documentElement.classList.contains('embed')"))
        check("wiki sections", await w.evaluate("()=>document.querySelectorAll('.art').length") >= 15)
        await w.fill("#q", "/gravity"); await w.wait_for_timeout(200)
        check("wiki search filters rows", await w.evaluate("()=>document.querySelectorAll('#commands tbody tr:not([hidden])').length") == 1)
        check("wiki 27 commands", await w.evaluate("()=>document.querySelectorAll('#commands tbody tr:not(.grp)').length") == 27)
        await pg.keyboard.press("Escape"); await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        check("Esc closes window", await pg.evaluate("()=>!document.querySelector('.lzx-wiki.open')"))
        await pg.click("#more-btn"); await pg.click("#more-panel a[href='html/wiki/wiki.html']"); await pg.wait_for_timeout(500)
        check("More link opens window", await pg.evaluate("()=>!!document.querySelector('.lzx-wiki.open')"))
        await w.evaluate("()=>document.getElementById('q').blur()"); await w.evaluate("()=>parent.postMessage('lzx-wiki-close', location.origin)"); await pg.wait_for_timeout(300)
        check("close message from iframe", await pg.evaluate("()=>!document.querySelector('.lzx-wiki.open')"))
        n = await pg.evaluate("()=>window.CyberAudioPlayer && window.CyberAudioPlayer.tracks ? window.CyberAudioPlayer.tracks().length : -1")
        check("playlist has >=44 tracks", n >= 44, n)   # 歌单会随版本增加，别写死条数，见 7.15.2 扩到 57 
        # 英文版 Wiki + 语言互链 + 404
        ep = await ctx.new_page(); eerrs = []; ep.on("pageerror", lambda e: eerrs.append(str(e)))
        await ep.goto(f"http://localhost:{PORT}/html/wiki/wiki.en.html"); await ep.wait_for_timeout(400)
        check("en wiki lang attr", await ep.evaluate("()=>document.documentElement.lang") == "en")
        check("en wiki 27 commands", await ep.evaluate("()=>document.querySelectorAll('#commands tbody tr:not(.grp)').length") == 27)
        check("en wiki 18 achievements", await ep.evaluate("()=>document.querySelectorAll('#achievements tbody tr').length") == 18)
        check("en wiki has no CJK in body text", await ep.evaluate("()=>!/[\\u4e00-\\u9fff]/.test([...document.querySelectorAll('main section')].filter(s=>!['achievements','changelog'].includes(s.id)).map(s=>s.textContent).join(''))"))
        check("en->zh link", await ep.evaluate("()=>document.getElementById('langbtn').getAttribute('href')") == "wiki.html")
        await ep.fill("#q", "replay"); await ep.wait_for_timeout(200)
        check("en wiki search", await ep.evaluate("()=>document.querySelectorAll('.art:not([hidden])').length") >= 1)
        zp = await ctx.new_page(); await zp.goto(f"http://localhost:{PORT}/html/wiki/wiki.html?embed=1&t=light"); await zp.wait_for_timeout(300)
        check("zh embed keeps query on lang link", await zp.evaluate("()=>document.getElementById('langbtn').getAttribute('href')") == "wiki.en.html?embed=1&t=light")
        np = await ctx.new_page(); nerrs = []; np.on("pageerror", lambda e: nerrs.append(str(e)))
        await np.goto(f"http://localhost:{PORT}/404.html"); await np.wait_for_timeout(300)
        check("404 shows code", "404" in await np.title() and await np.evaluate("()=>!!document.querySelector('svg')"))
        await np.click("[data-set=zh]")
        check("404 switches to zh", await np.evaluate("()=>document.documentElement.lang") == "zh-CN" and "404" in await np.title())
        check("404 home link", await np.evaluate("()=>[...document.querySelectorAll(' a[href]')].filter(a=>a.offsetParent).map(a=>a.getAttribute('href')).includes('/')"))
        check("no page errors", not errs and not eerrs and not nerrs, errs + eerrs + nerrs)
        await b.close()
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
