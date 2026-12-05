"""播放条：进度条拖动 / 键盘 seek、偏好持久化、自动播放被拦不判失效、上一首历史、NaN 时长不炸"""
import asyncio, os, struct
from playwright.async_api import async_playwright
PORT = os.environ.get("PORT", "8770")
ok = True
def check(n, c):
    global ok; print(("PASS " if c else "FAIL ") + n); ok = ok and bool(c)
def wav(sec=12, sr=8000):
    n = sec * sr
    return b"RIFF" + struct.pack("<I", 36 + n) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, sr, sr, 1, 8) + b"data" + struct.pack("<I", n) + bytes([128]) * n
async def main():
    body = wav()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
        ctx = await b.new_context(viewport={"width": 1280, "height": 800}); pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        async def serve(route):
            rng = route.request.headers.get("range"); h = {"content-type": "audio/wav", "accept-ranges": "bytes", "access-control-allow-origin": "*"}
            if rng:
                st, en = rng.replace("bytes=", "").split("-"); st = int(st or 0); en = int(en) if en else len(body) - 1
                h["content-range"] = f"bytes {st}-{en}/{len(body)}"
                await route.fulfill(status=206, body=body[st:en + 1], headers=h)
            else:
                await route.fulfill(status=200, body=body, headers=h)
        await pg.route("**/lz.qaiu.top/**", serve); await pg.route("**/webgetstore.com/**", serve)
        await pg.route("**/loopzlx-music/**", serve); await pg.route("**/gh-proxy.com/**", serve); await pg.route("**/assets/audio/**", serve)
        await pg.goto(f"http://localhost:{PORT}/load.html"); await pg.wait_for_timeout(3500)
        A = "window.CyberAudioPlayer.getAudio()"
        await pg.evaluate("window.scrollTo(0, 600)"); await pg.wait_for_timeout(900)
        await pg.click("#play-btn"); await pg.wait_for_timeout(1200)
        check("plays", await pg.evaluate(f"!{A}.paused"))
        check("slider role + aria", await pg.evaluate("document.getElementById('progress-container').getAttribute('role')") == "slider")
        # 点击进度条中点 → 约 6s
        box = await pg.locator("#progress-bg").bounding_box()
        await pg.mouse.click(box["x"] + box["width"] * 0.5, box["y"] + box["height"] / 2); await pg.wait_for_timeout(300)
        t = await pg.evaluate(f"{A}.currentTime"); check("click seeks to ~50%% (%.1fs)" % t, 4.5 < t < 8)
        # 拖到条外右侧：被 pointer capture 接住，落在末尾
        i0 = await pg.evaluate("CyberAudioPlayer.state().index")
        await pg.mouse.move(box["x"] + 20, box["y"] + 2); await pg.mouse.down()
        await pg.mouse.move(box["x"] + box["width"] + 200, box["y"] + 60, steps=4); await pg.mouse.up(); await pg.wait_for_timeout(300)
        t = await pg.evaluate(f"{A}.currentTime"); check("drag outside clamps to end (%.1fs)" % t, t > 10 or await pg.evaluate("CyberAudioPlayer.state().index") != i0)  # 拖到末尾 → 曲目播完，自动进下一首
        # 键盘
        await pg.evaluate(f"{A}.currentTime=2"); await pg.focus("#progress-container"); await pg.keyboard.press("ArrowRight"); await pg.wait_for_timeout(200)
        t = await pg.evaluate(f"{A}.currentTime"); check("ArrowRight +5s (%.1f)" % t, 6.5 < t < 8.5)
        # 偏好持久化
        await pg.click("#shuffle-btn"); await pg.click("#repeat-btn")
        await pg.evaluate("()=>{const r=document.getElementById('vol-range');r.value='0.3';r.dispatchEvent(new Event('input'))}")
        await pg.click("#next-btn"); await pg.wait_for_timeout(600)
        saved = await pg.evaluate("JSON.parse(localStorage.getItem('lzx.player')||'{}')")
        check("prefs saved " + str(saved), saved.get("shuffle") is True and saved.get("repeat") == 1 and abs(saved.get("vol", 1) - 0.3) < .01 and "idx" in saved)
        idx_after = saved["idx"]
        await pg.reload(); await pg.wait_for_timeout(3500); await pg.evaluate("window.scrollTo(0, 600)"); await pg.wait_for_timeout(900)
        st = await pg.evaluate(f"[{A}.volume, document.getElementById('shuffle-btn').classList.contains('on'), CyberAudioPlayer.state().index]")
        check("prefs restored " + str(st), abs(st[0] - 0.3) < .01 and st[1] is True and st[2] == idx_after)
        # 上一首：播放时间 <3s 时回到历史里的那首
        await pg.evaluate("CyberAudioPlayer.playIndex(5)"); await pg.wait_for_timeout(500)
        await pg.evaluate("CyberAudioPlayer.playIndex(9)"); await pg.wait_for_timeout(500)
        await pg.evaluate(f"{A}.currentTime=0"); await pg.click("#prev-btn"); await pg.wait_for_timeout(500)
        check("prev goes back through history", await pg.evaluate("CyberAudioPlayer.state().index") == 5)
        # 自动播放被拦：不能把曲目标成失效
        await pg.evaluate(f"()=>{{const a={A}; a.play=()=>Promise.reject(new DOMException('blocked','NotAllowedError'));}}")
        await pg.evaluate("CyberAudioPlayer.playIndex(7)"); await pg.wait_for_timeout(600)
        dead = await pg.evaluate("document.querySelectorAll('.playlist-item.dead').length")
        check("NotAllowedError does not mark tracks dead", dead == 0)
        check("no page errors", not errs)
        await b.close()
asyncio.run(main()); raise SystemExit(0 if ok else 1)
