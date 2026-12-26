"""主页双语巡检：UI_TEXT 字典（data-i18n）覆盖中英、导航跟随语言事件、旧 data-en 属性已清零。"""
import asyncio, sys, os
from playwright.async_api import async_playwright

BASE = os.environ.get("BASE") or "http://localhost:" + os.environ.get("PORT", "8770")

async def snapshot(pg):
    return await pg.evaluate("""() => {
        const txt = s => { const e = document.querySelector(s); return e ? e.textContent.trim().replace(/\\s+/g,' ') : null; };
        return {
            lang: document.documentElement.lang,
            more: txt('#more-panel'),
            cta: txt('[data-i18n="straight_in_no_scroll"]'),
            tools: txt('[data-i18n="utility_suite"]'),
            ph: (document.querySelector('#danmaku-input') || {}).placeholder || null,
            legacy: document.querySelectorAll('[data-en],[data-zh]').length,
            keys: document.querySelectorAll('[data-i18n]').length,
            empty: Array.from(document.querySelectorAll('[data-i18n]')).filter(e => !e.textContent.trim()).length
        };
    }""")

async def one(b, preset):
    ctx = await b.new_context(viewport={"width": 1440, "height": 900})
    pg = await ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.add_init_script("try{localStorage.clear();%s}catch(e){}" % ("localStorage.setItem('lzx.lang','zh');" if preset else ""))
    await pg.goto(BASE + "/load.html", wait_until="load")
    await pg.wait_for_timeout(2400)
    snap = await snapshot(pg)
    await ctx.close()
    return snap, errs

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
        fails = 0

        en, errs = await one(b, None)
        ok = (en["lang"] == "en" and en["legacy"] == 0 and en["empty"] == 0
              and en["cta"] == "straight in · no scroll" and "GameHub · osu!" in (en["more"] or "")
              and "UTILITY SUITE" in (en["tools"] or "") and en["ph"].startswith("Type /help"))
        print("ok en" if ok else "FAIL en %s" % en)
        if not ok: fails += 1
        if errs: print("FAIL en js %s" % errs); fails += 1

        zh, errs = await one(b, "zh")
        ok = (zh["lang"] == "zh-CN" and zh["legacy"] == 0 and zh["empty"] == 0
              and zh["cta"] == "免翻 · 直接进" and "游戏中心 · osu!" in (zh["more"] or "")
              and "综合工具箱" in (zh["tools"] or "") and zh["ph"].startswith("输入 /help"))
        print("ok zh" if ok else "FAIL zh %s" % zh)
        if not ok: fails += 1
        if errs: print("FAIL zh js %s" % errs); fails += 1

        # 页内切换：en → zh → en，菜单与占位符都要跟上
        ctx = await b.new_context(viewport={"width": 1440, "height": 900})
        pg = await ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.add_init_script("try{localStorage.clear()}catch(e){}")
        await pg.goto(BASE + "/load.html", wait_until="load")
        await pg.wait_for_timeout(2200)
        for want in ["zh", "en"]:
            await pg.evaluate("()=>document.querySelectorAll('.lang-btn').forEach(b=>{if(b.dataset.lang==='%s')b.click()})" % want)
            await pg.wait_for_timeout(800)
            snap = await snapshot(pg)
            good = (snap["lang"] == ("zh-CN" if want == "zh" else "en")
                    and ("游戏中心" in (snap["more"] or "")) == (want == "zh")
                    and snap["legacy"] == 0)
            print("ok switch %s" % want if good else "FAIL switch %s %s" % (want, snap))
            if not good: fails += 1
        if errs: print("FAIL switch js %s" % errs); fails += 1
        await ctx.close()

        # 分享链接 ?lang=zh 直接落到中文；全站 RSS 自动发现
        ctx2 = await b.new_context(viewport={"width": 1440, "height": 900})
        pg2 = await ctx2.new_page()
        await pg2.add_init_script("try{localStorage.clear()}catch(e){}")
        await pg2.goto(BASE + "/load.html?lang=zh", wait_until="load")
        await pg2.wait_for_timeout(2200)
        lang_val = await pg2.evaluate("()=>document.documentElement.lang")
        rss_val = await pg2.evaluate("()=>!!document.querySelector('link[rel=\"alternate\"][type=\"application/rss+xml\"][href=\"blog/feed.xml\"]')")
        ls_val = await pg2.evaluate("()=>{try{return localStorage.getItem('lzx.lang')}catch(e){return 'ERR'}}")
        ok = (lang_val == "zh-CN" and rss_val)
        print("ok lang param + rss" if ok else "FAIL lang param/rss lang=%r rss=%r ls=%r" % (lang_val, rss_val, ls_val))
        if not ok: fails += 1
        await ctx2.close()
        await b.close()

        print("ALL OK" if fails == 0 else "FAILED %d" % fails)
        sys.exit(1 if fails else 0)

asyncio.run(main())
