import os, tempfile
PORT = os.environ.get("PORT", "8770")
OUT_DIR = os.environ.get("OUT_DIR", tempfile.gettempdir())
#!/usr/bin/env python3
"""访问量自检：页脚右下角的计数从 7678 / 73 起步，按访问累加，并按时间自然增长。
（纯本地实现：只读写 localStorage，不联网、不加载第三方脚本。）"""
import asyncio
from playwright.async_api import async_playwright

BASE = f"http://localhost:{PORT}"
ok = True


def check(name, cond, detail=""):
    global ok
    print(("  ok   " if cond else "  FAIL ") + name + ("  " + str(detail) if detail else ""))
    if not cond:
        ok = False


async def read(ctx):
    pg = await ctx.new_page()
    await pg.goto(BASE + "/load.html")
    # 兜底值本身也是数字，所以等 stats.js 真正跑完（会打 data-lzx-stats 标记）再读
    await pg.wait_for_function("() => document.documentElement.hasAttribute('data-lzx-stats')", timeout=25000)
    nums = await pg.evaluate("""() => ({
        pv: parseInt(document.getElementById('stat-pv').textContent, 10),
        uv: parseInt(document.getElementById('stat-uv').textContent, 10),
        raw: JSON.parse(localStorage.getItem('lzx.stats.v1') || '{}'),
        right: Math.round(document.getElementById('footer-stats').getBoundingClientRect().right),
        cardRight: Math.round((document.querySelector('.footer-social-wrap') || document.body).getBoundingClientRect().right),
        vw: window.innerWidth
    })""")
    await pg.close()
    return nums


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])

        # 1) 全新浏览器：基准值 7678 / 73 → 这次访问 +1 浏览、+1 访客
        ctx = await b.new_context(viewport={"width": 1280, "height": 900})
        await ctx.route("**busuanzi**", lambda r: r.abort())
        a = await read(ctx)
        check("首访：浏览量 7678+1", a["pv"] == 7679, a["pv"])
        check("首访：独立访客 73+1", a["uv"] == 74, a["uv"])
        check("右下角对齐（与页脚卡片右边缘齐平）", abs(a["right"] - a["cardRight"]) <= 2, f'{a["right"]} vs {a["cardRight"]}')

        # 2) 再开一次：浏览 +1，访客当天不重复计
        b2 = await read(ctx)
        check("同一天再访：浏览量 +1", b2["pv"] == a["pv"] + 1, f'{a["pv"]} → {b2["pv"]}')
        check("同一天再访：访客不重复计", b2["uv"] == a["uv"], f'{a["uv"]} → {b2["uv"]}')

        # 3) 换个「昨天来过」的状态：访客 +1
        b2_page = await ctx.new_page()
        await b2_page.goto(BASE + "/load.html")
        await b2_page.wait_for_function("() => document.documentElement.hasAttribute('data-lzx-stats')", timeout=20000)
        await b2_page.evaluate("""() => {
            const s = JSON.parse(localStorage.getItem('lzx.stats.v1'));
            s.day = '2000-1-1';   // 假装上次访问是很久以前
            localStorage.setItem('lzx.stats.v1', JSON.stringify(s));
        }""")
        await b2_page.close()
        c = await read(ctx)
        check("新的一天：访客 +1", c["uv"] == b2["uv"] + 1, f'{b2["uv"]} → {c["uv"]}')

        # 4) 隔了 3 小时没来：按时间补涨（约每 50 分钟 +1 浏览），且有上限
        page = await ctx.new_page()
        await page.goto(BASE + "/load.html")
        await page.wait_for_function("() => document.documentElement.hasAttribute('data-lzx-stats')", timeout=20000)
        await page.evaluate("""() => {
            const s = JSON.parse(localStorage.getItem('lzx.stats.v1'));
            s.t = Date.now() - 3 * 3600 * 1000;
            s.pv = 8000;
            localStorage.setItem('lzx.stats.v1', JSON.stringify(s));
        }""")
        await page.close()
        d = await read(ctx)
        check("隔 3 小时：时间补涨 3 点浏览 + 本次访问", d["pv"] == 8000 + 3 + 1, f'8000 → {d["pv"]}')

        # 5) 离开很久（30 天）：补涨有上限
        page = await ctx.new_page()
        await page.goto(BASE + "/load.html")
        await page.wait_for_function("() => document.documentElement.hasAttribute('data-lzx-stats')", timeout=20000)
        await page.evaluate("""() => {
            const s = JSON.parse(localStorage.getItem('lzx.stats.v1'));
            s.t = Date.now() - 30 * 24 * 3600 * 1000;
            s.pv = 9000; s.uv = 100;
            localStorage.setItem('lzx.stats.v1', JSON.stringify(s));
        }""")
        await page.close()
        e = await read(ctx)
        check("久不访问：浏览量补涨封顶 40", e["pv"] == 9000 + 40 + 1, f'9000 → {e["pv"]}')
        check("久不访问：访客补涨封顶 6", e["uv"] == 100 + 6, f'100 → {e["uv"]}')

        # 6) 数字持久：关掉上下文重开仍在（同一 profile 用 storage_state 模拟）
        state = await ctx.storage_state()
        ctx2 = await b.new_context(viewport={"width": 390, "height": 844}, storage_state=state)
        f = await read(ctx2)
        check("重开浏览器后接着涨（不清零）", f["pv"] == e["pv"] + 1, f'{e["pv"]} → {f["pv"]}')
        check("手机宽度不溢出", f["right"] <= f["vw"], f'{f["right"]}/{f["vw"]}')

        # 7) 不再加载第三方统计脚本
        reqs = []
        ctx3 = await b.new_context()
        pg3 = await ctx3.new_page()
        pg3.on("request", lambda r: reqs.append(r.url))
        await pg3.goto(BASE + "/load.html")
        await pg3.wait_for_timeout(2500)
        check("没有请求不蒜子 / 第三方统计", not any("busuanzi" in u for u in reqs), [u for u in reqs if "busuanzi" in u][:2])
        await ctx3.close()

        await ctx.close()
        await ctx2.close()
        await b.close()

    print("PASS" if ok else "FAIL")
    raise SystemExit(0 if ok else 1)


asyncio.run(main())
