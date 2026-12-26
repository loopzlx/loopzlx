import asyncio, os
PORT = os.environ.get("PORT", "8770")
from playwright.async_api import async_playwright
fails = []
def check(name, ok, info=""):
    print(("PASS " if ok else "FAIL ") + name, info if not ok else "")
    if not ok: fails.append(name)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1280, "height": 900})
        reqs = []
        ctx.on("request", lambda r: reqs.append(r.url))
        pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(f"http://localhost:{PORT}/load.html"); await pg.wait_for_timeout(7000)
        check("no Font Awesome CDN request", not any("font-awesome" in u or "fontawesome" in u for u in reqs), [u for u in reqs if "awesome" in u])
        # 每个出现在页面里的图标类都要有对应的 mask 规则（不然会渲染成一个实心方块）
        bad = await pg.evaluate("""()=>[...document.querySelectorAll('i.fas,i.fab,i.fa-solid,i.fa-brands')].filter(i=>{const c=getComputedStyle(i);return !((c.maskImage&&c.maskImage!=='none')||(c.webkitMaskImage&&c.webkitMaskImage!=='none'))}).map(i=>i.className)""")
        check("every icon has a mask", not bad, bad)
        w = await pg.evaluate("()=>{const i=document.querySelector('#play-icon');const r=i.getBoundingClientRect();return [r.width,r.height]}")
        check("play icon is 1em square", w[0] > 4 and abs(w[0]-w[1]) < 1, w)
        # 成就墙筛选
        await pg.evaluate("()=>document.getElementById('ach-toggle').click()"); await pg.wait_for_timeout(600)
        total = await pg.evaluate("()=>document.querySelectorAll('.lzx-aw-item').length")
        check("ach wall lists 21", total == 21, total)
        await pg.evaluate("()=>document.querySelector('.lzx-aw-chip[data-f=off]').click()")
        vis = await pg.evaluate("()=>[...document.querySelectorAll('.lzx-aw-item')].filter(e=>!e.hidden).length")
        check("locked filter shows only locked", vis == await pg.evaluate("()=>document.querySelectorAll('.lzx-aw-item:not(.on)').length"), vis)
        await pg.evaluate("()=>document.querySelector('.lzx-aw-chip[data-f=all]').click()")
        await pg.fill(".lzx-aw-q", "celeste"); await pg.wait_for_timeout(200)
        vis = await pg.evaluate("()=>[...document.querySelectorAll('.lzx-aw-item')].filter(e=>!e.hidden).length")
        check("search narrows the list", 0 < vis < total, vis)
        await pg.fill(".lzx-aw-q", "zzzz-no-such"); await pg.wait_for_timeout(200)
        check("empty search hides sections", await pg.evaluate("()=>[...document.querySelectorAll('.lzx-aw-sec')].every(e=>e.hidden)"))
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(500)
        # /wiki 命令 与 数字键 4
        await pg.evaluate("()=>{const i=document.getElementById('danmaku-input'); i.value='/wiki'; i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));}")
        await pg.wait_for_timeout(800)
        check("/wiki opens the window", await pg.evaluate("()=>!!document.querySelector('.lzx-wiki.open')"))
        await pg.evaluate("()=>document.querySelector('.lzx-wiki-x').click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("()=>document.activeElement && document.activeElement.blur()")
        await pg.keyboard.press("4"); await pg.wait_for_timeout(800)
        check("key 4 opens the wiki", await pg.evaluate("()=>!!document.querySelector('.lzx-wiki.open')"))
        check("no page errors", not errs, errs)
        await b.close()
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
