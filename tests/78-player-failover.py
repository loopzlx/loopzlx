import asyncio, os, tempfile
PORT = os.environ.get("PORT", "8770")
from playwright.async_api import async_playwright
fails = []
def check(name, ok, info=""):
    print(("PASS " if ok else "FAIL ") + name, info if not ok else "")
    if not ok: fails.append(name)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
        ctx = await b.new_context(viewport={"width": 1280, "height": 900})
        # 所有外部音频一律失败（模拟网盘直链全部失效），本站资源放行
        await ctx.route(lambda u: not u.startswith(f"http://localhost:{PORT}"), lambda r: r.abort())
        pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(f"http://localhost:{PORT}/load.html"); await pg.wait_for_timeout(7000)
        idx0 = await pg.evaluate("()=>window.CyberAudioPlayer.index ? window.CyberAudioPlayer.index() : 0")
        await pg.evaluate("()=>document.getElementById('play-btn').click()")
        await pg.wait_for_timeout(7000)
        dead = await pg.evaluate("()=>document.querySelectorAll('.playlist-item.dead').length")
        check("failed tracks are marked dead", dead >= 2, dead)
        act = await pg.evaluate("()=>{const a=document.querySelector('.playlist-item.active');return a?parseInt(a.dataset.index,10):-1}")
        check("auto-advanced past the first track", act > 0, act)
        await pg.evaluate("()=>{const c=document.getElementById('audio-player-container')||document.querySelector('.no-signal,.audio-player'); }")
        # 暂停（用户不想播放了）后不再继续跳
        await pg.evaluate("()=>document.getElementById('play-btn').click()")
        await pg.wait_for_timeout(1500)
        a1 = await pg.evaluate("()=>document.querySelectorAll('.playlist-item.dead').length")
        await pg.wait_for_timeout(4000)
        a2 = await pg.evaluate("()=>document.querySelectorAll('.playlist-item.dead').length")
        check("stops skipping after the user pauses", a2 - a1 <= 1, (a1, a2))
        check("no page errors", not errs, errs)
        await b.close()
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
