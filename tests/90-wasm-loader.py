"""WASM 加载器巡检：卡片入口、预设地址、zip → Service Worker 虚拟文件 → 内层游戏真的取到 .wasm。"""
import asyncio, os, sys, tempfile, zipfile
from playwright.async_api import async_playwright

BASE = os.environ.get("PORT", "8770")
BASE = "http://localhost:%s" % os.path.basename(BASE) if not BASE.startswith("http") else BASE
CHROMIUM = os.environ.get("CHROMIUM", "/usr/local/bin/chromium")

HTML = """<!doctype html><html><head><meta charset="utf-8"><title>booting</title></head>
<body style="background:#111;color:#0f0;font:16px monospace"><h1 id="out">...</h1>
<script src="app.js"></script></body></html>"""
JS = """(async function(){
  const out = document.getElementById('out');
  const r = await fetch('demo.wasm');
  const buf = await r.arrayBuffer();
  const u = new Uint8Array(buf);
  const ok = u[0] === 0 && u[1] === 0x61 && u[2] === 0x73 && u[3] === 0x6d;
  const ct = r.headers.get('content-type') || '';
  out.textContent = 'WASM PIPELINE ' + (ok ? 'OK' : 'BAD') + ' ' + r.status + ' ' + u.length + ' ' + ct;
  document.title = ok ? 'WASM OK' : 'WASM BAD';
})().catch(e => { document.getElementById('out').textContent = 'FAIL ' + e; });"""
WASM = bytes([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00])


def make_zip():
    d = tempfile.mkdtemp()
    p = os.path.join(d, "demo.zip")
    with zipfile.ZipFile(p, "w") as z:
        z.writestr("demo/index.html", HTML)
        z.writestr("demo/app.js", JS)
        z.writestr("demo/demo.wasm", WASM)
    return p


async def main():
    zip_path = make_zip()
    fails = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROMIUM, args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1280, "height": 860})
        pg = await ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(BASE + "/load.html", wait_until="load")
        await pg.wait_for_timeout(2200)
        await pg.evaluate("()=>{document.querySelectorAll('#preloader,#lzx-boot').forEach(e=>e.remove());window.GameHubWarp.open()}")
        await pg.wait_for_timeout(900)
        card = await pg.query_selector('[data-game="wasm"]')
        print("ok card" if card else "FAIL card missing")
        if not card:
            fails += 1
        await pg.click('[data-game="wasm"]')
        await pg.wait_for_timeout(500)
        on = await pg.evaluate("()=>document.getElementById('gh-wasm').classList.contains('is-on')")
        print("ok view" if on else "FAIL view not on")
        if not on:
            fails += 1

        await pg.click('[data-wasm-preset="pvz"]')
        await pg.wait_for_timeout(300)
        src = await pg.evaluate("()=>document.getElementById('gh-wasm-frame').getAttribute('src')")
        good = src and "PvZ-Portable" in src
        print("ok preset pvz" if good else "FAIL preset %s" % src)
        if not good:
            fails += 1
        await pg.click('#gh-wasm-stop')
        await pg.wait_for_timeout(300)

        await pg.set_input_files('#gh-wasm-zip', zip_path)
        text = ""
        for _ in range(40):
            await pg.wait_for_timeout(400)
            frames = [f for f in pg.frames if "/files/index.html" in f.url]
            if frames:
                try:
                    text = await frames[0].evaluate("()=>document.getElementById('out').textContent")
                except Exception:
                    text = ""
                if text.startswith("WASM PIPELINE"):
                    break
        ok = text.startswith("WASM PIPELINE OK") and "application/wasm" in text
        print("ok zip pipeline" if ok else "FAIL zip pipeline: %r" % text)
        if not ok:
            fails += 1

        sw = await pg.evaluate("async()=>{const r=await navigator.serviceWorker.getRegistrations();return r.map(x=>x.scope)}")
        ok = any("/html/gamehub/wasm" in s for s in sw)
        print("ok sw scope" if ok else "FAIL sw scope %s" % sw)
        if not ok:
            fails += 1

        st = await pg.evaluate("()=>document.getElementById('gh-wasm-state').textContent")
        ok = st.strip().upper() == "WASM"
        print("ok state" if ok else "FAIL state %s" % st)
        if not ok:
            fails += 1

        if errs:
            print("FAIL js errors %s" % errs)
            fails += 1

        # 手机：无横向滚动
        ctx2 = await b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        pg2 = await ctx2.new_page()
        await pg2.goto(BASE + "/load.html", wait_until="load")
        await pg2.wait_for_timeout(2100)
        await pg2.evaluate("()=>{document.querySelectorAll('#preloader,#lzx-boot').forEach(e=>e.remove());window.GameHubWarp.open()}")
        await pg2.wait_for_timeout(800)
        await pg2.click('[data-game="wasm"]')
        await pg2.wait_for_timeout(700)
        over = await pg2.evaluate("()=>document.documentElement.scrollWidth-document.documentElement.clientWidth")
        print("ok mobile overflow" if over == 0 else "FAIL mobile overflow %s" % over)
        if over != 0:
            fails += 1
        await ctx2.close()
        await ctx.close()
        await b.close()

    os.unlink(zip_path)
    print("ALL OK" if fails == 0 else "FAILED %d" % fails)
    sys.exit(1 if fails else 0)


asyncio.run(main())