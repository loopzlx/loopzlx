"""工具页双语巡检：desk / speed / songid 默认英文、可切中文、无横向溢出、无 JS 报错。"""
import asyncio, sys
from playwright.async_api import async_playwright

BASE = "http://localhost:8770"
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

async def main():
    fails = []
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path="/usr/local/bin/chromium", args=["--no-sandbox"])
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
        await b.close()
    if fails:
        print("FAIL", len(fails))
        for f in fails:
            print(" -", f)
        sys.exit(1)
    print("ALL OK")

asyncio.run(main())