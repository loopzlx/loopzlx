"""工具页双语巡检：desk / speed / songid 默认英文、可切中文、无横向溢出、无 JS 报错。"""
import asyncio, os, sys
from playwright.async_api import async_playwright

PORT = os.environ.get("PORT", "8770")
BASE = f"http://localhost:{PORT}"
PAGES = ["desk", "speed", "songid", "ascii", "unicode", "media"]
# lan-share / vpn-node-manager 自带语言开关，不接本层（见 tool-i18n.js 的早退）
# 允许保留的中文：语言名按钮 / 切换器本身
WHITELIST = {"中文", "中", "English"}
# 数据本身带中文：识歌无；unicode 页的样式演示文本（"Hello 世界 123" 及其变体）属于内容而非界面
DATA_OK = ("世界", "界世")

async def cjk_texts(page):
    return await page.evaluate("""() => {
        const out = [];
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) {
            const t = n.nodeValue.trim();
            const p = n.parentNode.nodeName;
            if (!t || p === 'SCRIPT' || p === 'STYLE') continue;
            if (/[\\u4e00-\\u9fa5]/.test(t)) out.push(t);
        }
        return out;
    }""")


async def native_pages(b):
    """自带语言开关的两页：默认英文、跟随 lzx.lang、点自己的按钮会写回站点语言。"""
    fails = []
    for name in ["lan-share", "vpn-node-manager"]:
        for preset in [None, "zh"]:
            ctx = await b.new_context(viewport={"width": 1100, "height": 900})
            pg = await ctx.new_page()
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            script = "try{localStorage.clear();"
            if preset:
                script += "localStorage.setItem('lzx.lang','zh');"
            script += "}catch(e){}"
            await pg.add_init_script(script)
            await pg.goto(f"{BASE}/html/tools/{name}.html")
            await pg.wait_for_timeout(1000)
            label = f"{name}@{preset or 'unset'}"
            want = "zh-CN" if preset == "zh" else "en"
            got = await pg.evaluate("() => document.documentElement.lang")
            if got != want:
                fails.append(f"{label}: 期望 {want}，实际 {got}")
            else:
                print("ok", label, "lang", got)
            sel = "#langEn, #lang-en" if preset == "zh" else "#langZh, #lang-zh"
            btn = await pg.query_selector(sel)
            if btn:
                await btn.click()
                await pg.wait_for_timeout(400)
                back = await pg.evaluate("() => localStorage.getItem('lzx.lang')")
                expect = "en" if preset == "zh" else "zh"
                if back != expect:
                    fails.append(f"{label}: 切换未写回 lzx.lang（{back}）")
                else:
                    print("ok", label, "writes back lzx.lang =", back)
            if errs:
                fails.append(f"{label}: JS 报错 {errs[:1]}")
            await ctx.close()
    return fails

async def main():
    fails = []
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
        for name in PAGES:
            for w, h, mobile in [(1100, 900, False), (390, 844, True)]:
                ctx = await b.new_context(viewport={"width": w, "height": h}, is_mobile=mobile,
                                          has_touch=mobile, device_scale_factor=2 if mobile else 1)
                pg = await ctx.new_page()
                errs = []
                pg.on("pageerror", lambda e: errs.append(str(e)))
                await pg.add_init_script("try{localStorage.removeItem('lzx.lang')}catch(e){}")
                await pg.goto(f"{BASE}/html/tools/{name}.html")
                await pg.wait_for_timeout(900)

                label = f"{name}@{w}"
                # 1. 默认英文
                if await pg.evaluate("() => document.documentElement.lang") != "en":
                    fails.append(f"{label}: 默认不是 en")
                left = [t for t in await cjk_texts(pg) if t not in WHITELIST and not any(k in t for k in DATA_OK)]
                if left:
                    fails.append(f"{label}: 英文模式残留中文 {left[:4]}")
                else:
                    print("ok", label, "default EN")
                # 2. 切中文
                await pg.click('#tp-lang button[data-l="zh"]')
                await pg.wait_for_timeout(500)
                if await pg.evaluate("() => document.documentElement.lang") != "zh-CN":
                    fails.append(f"{label}: 切中文失败")
                zh = await cjk_texts(pg)
                if len(zh) < 5:
                    fails.append(f"{label}: 中文模式内容过少 {len(zh)}")
                else:
                    print("ok", label, "switch to zh, cjk", len(zh))
                # 3. 切回英文
                await pg.click('#tp-lang button[data-l="en"]')
                await pg.wait_for_timeout(500)
                left2 = [t for t in await cjk_texts(pg) if t not in WHITELIST and not any(k in t for k in DATA_OK)]
                if left2:
                    fails.append(f"{label}: 切回英文残留 {left2[:4]}")
                else:
                    print("ok", label, "back to EN")
                # 4. 无横向溢出 / 无报错
                ov = await pg.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
                if ov > 0:
                    fails.append(f"{label}: 横向溢出 {ov}px")
                else:
                    print("ok", label, "no overflow")
                if errs:
                    fails.append(f"{label}: JS 报错 {errs[:1]}")
                await ctx.close()
        fails += await native_pages(b)
        await b.close()
    if fails:
        print("FAIL", len(fails))
        for f in fails:
            print(" -", f)
        sys.exit(1)
    print("ALL OK")

asyncio.run(main())