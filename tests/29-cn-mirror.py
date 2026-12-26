"""中国 IP 镜像优先：IP 判定为 CN 时音频先走 gh-proxy；非 CN 保持 GitHub Pages 直连优先；结果写入 sessionStorage"""
import asyncio, json, os, re, struct
from playwright.async_api import async_playwright

PORT = os.environ.get("PORT", "8770")
fails = []


def check(name, ok, info=""):
    print(("PASS " if ok else "FAIL ") + name, info if not ok else "")
    if not ok:
        fails.append(name)


def wav(sec=4, sr=8000):
    n = sec * sr
    return b"RIFF" + struct.pack("<I", 36 + n) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, sr, sr, 1, 8) + b"data" + struct.pack("<I", n) + bytes([128]) * n


async def run_case(p, country, label):
    body = wav()
    browser = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
    ctx = await browser.new_context(viewport={"width": 1280, "height": 900})
    pg = await ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))

    async def geo(route):
        await route.fulfill(status=200, content_type="application/json",
                            headers={"access-control-allow-origin": "*"},
                            body=json.dumps({"country": country, "ip": "203.0.113.1"}))

    async def audio(route):
        h = {"content-type": "audio/wav", "accept-ranges": "bytes", "access-control-allow-origin": "*"}
        await route.fulfill(status=200, body=body, headers=h)

    await pg.route("**/api.country.is/**", geo)
    await pg.route("**/get.geojs.io/**", geo)
    await pg.route(re.compile(r"\.m4a(\?|$)"), audio)
    await pg.goto(f"http://localhost:{PORT}/load.html")
    # IP 判定是异步的（页面里 1.6s 超时 + 结果回填后改 src），并发跑测试时容易踩在回填前，轮询等结果
    want = "gh-proxy.com" if country == "CN" else "loopzlx.github.io/loopzlx-music/audio/"
    try:
        await pg.wait_for_function(
            "(w)=>((document.getElementById('bg-audio')||{}).getAttribute"
            " ? document.getElementById('bg-audio').getAttribute('src')||'' : '').includes(w)",
            arg=want, timeout=8000)
    except Exception:
        pass
    await pg.wait_for_timeout(200)
    src = await pg.evaluate("()=>document.getElementById('bg-audio').getAttribute('src')||''")
    cached = await pg.evaluate("()=>sessionStorage.getItem('lzx.cnip')")

    if country == "CN":
        check(f"{label}: CN 音频首源为 gh-proxy", "gh-proxy.com" in src, src[:120])
        check(f"{label}: 判定结果写入会话缓存", cached == "1", cached)
    else:
        check(f"{label}: 非 CN 保持直连优先", "gh-proxy.com" not in src and "loopzlx.github.io/loopzlx-music/audio/" in src, src[:120])
        check(f"{label}: 非 CN 也记住结果避免重复请求", cached == "0", cached)
    check(f"{label}: 无 JS 报错", not errs, errs)
    await browser.close()


async def main():
    async with async_playwright() as p:
        await run_case(p, "CN", "IP=CN")
        await run_case(p, "US", "IP=US")
    raise SystemExit(1 if fails else 0)


asyncio.run(main())