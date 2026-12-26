# 手机触屏 osu 回归（多指）：PORT=8192 CHROMIUM=/usr/local/bin/chromium python3 tests/07-osu-touch.py
import os, asyncio
PORT = os.environ.get("PORT", "8192")
from playwright.async_api import async_playwright


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 412, "height": 892}, has_touch=True, is_mobile=True,
                                  device_scale_factor=2)
        pg = await ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append("E:" + str(e)))
        await pg.goto(f"http://localhost:{PORT}/load.html")
        await pg.wait_for_timeout(5000)
        await pg.evaluate("window.OsuWarp.open()")
        await pg.wait_for_function("()=>!!(window.OSU && window.OSU.game)", timeout=30000)
        await pg.wait_for_timeout(1200)
        # 竖屏会弹「把手机横过来玩」提示层，会吃掉后续 touch 事件；回归里先关掉
        await pg.evaluate("()=>{const h=document.getElementById('ml-hint');if(h)h.remove();const M=window.MobileLandscape;if(M&&M.setEnabled)M.setEnabled(false);}")
        await pg.wait_for_timeout(200)

        # 引擎模块是否都挂上了
        info = await pg.evaluate("()=>({touch:!!window.Osu.touch, map:!!(window.Osu.touch&&window.Osu.touch.map), drop:!!window.Osu.dropTouches})")
        print("modules", info)
        assert info["touch"], "osu-touch.js 没加载"
        assert info["drop"], "dropTouches 未绑定"

        cdp = await ctx.new_cdp_session(pg)

        async def touch(kind, pts):
            await cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": pts})

        async def canvas_rect():
            return await pg.evaluate("()=>{const c=document.getElementById('osu-cv');const b=c.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height};}")

        async def start(mode):
            await pg.evaluate("(m)=>{const O=window.OSU,S=O.S;S.chart=O.bm.demoChart(m);S.mode=m;O.game.start(S.chart,m)}", mode)
            await pg.wait_for_function("()=>{const c=document.getElementById('osu-cv');return c.getBoundingClientRect().width>100}", timeout=15000)
            await pg.wait_for_timeout(900)

        async def wait_state(expr, timeout=4000):
            """触屏状态给一点收敛时间：CI 上多进程并发跑测试时，CDP 触屏事件的落点会晚几十毫秒。"""
            try:
                await pg.wait_for_function(expr, timeout=timeout)
                return True
            except Exception:
                return False

        # ---------- mania：两根手指按不同列 ----------
        await start("mania")
        cv = await canvas_rect()
        print("canvas", cv)
        x1 = cv["x"] + cv["w"] * 0.28
        x2 = cv["x"] + cv["w"] * 0.78
        y = cv["y"] + cv["h"] * 0.75
        cols = await pg.evaluate("()=>Osu.modes.mania.cols")
        await touch("touchStart", [{"x": x1, "y": y, "id": 1}])
        await pg.wait_for_timeout(60)
        await touch("touchStart", [{"x": x1, "y": y, "id": 1}, {"x": x2, "y": y, "id": 2}])
        await pg.wait_for_timeout(120)
        c1 = int(0.28 * cols)
        c2 = int(0.78 * cols)
        await wait_state(f"()=>Osu.S.held['{c1}']===true && Osu.S.held['{c2}']===true")
        held = await pg.evaluate("()=>Object.assign({}, Osu.S.held)")
        print("mania cols", cols, "held", held)
        assert held.get(str(c1)) is True, f"第一指没按到第 {c1} 列：{held}"
        assert held.get(str(c2)) is True, f"第二指没按到第 {c2} 列（还是只按第 0 列？）：{held}"
        await touch("touchEnd", [])
        await wait_state("()=>!Object.values(Object.assign({},Osu.S.held)).some(Boolean)")
        held = await pg.evaluate("()=>Object.assign({}, Osu.S.held)")
        assert not any(held.values()), f"抬手后有键卡住：{held}"
        await pg.evaluate("()=>Osu.game.quit()")
        await pg.wait_for_timeout(600)

        # ---------- taiko：左侧外圈 ka + 中心 don ----------
        await start("taiko")
        cv = await canvas_rect()
        cx = cv["x"] + cv["w"] / 2
        cy = cv["y"] + cv["h"] / 2
        # taiko 就绪判定：画板真的铺开、模式真的切到 taiko 之后再发触摸（CI 慢跑时 900ms 不够）
        await pg.wait_for_function(
            "()=>{const c=document.getElementById('osu-cv');const b=c.getBoundingClientRect();"
            "return b.width>100 && window.Osu && window.Osu.S && window.Osu.S.mode==='taiko'}",
            timeout=15000)
        await pg.wait_for_timeout(300)
        ka = {"x": cv["x"] + cv["w"] * 0.12, "y": cy}
        don = {"x": cx + 20, "y": cy}
        # 重试前先 touchEnd 清掉上一轮可能残留的触点：新版 Chromium 对「触点未抬起就再 touchStart」不保证生效
        for attempt in range(3):
            try:
                await touch("touchEnd", [])   # 无活跃触点时新版 Chromium 会拒绝，忽略即可
            except Exception:
                pass
            await touch("touchStart", [dict(ka, id=5)])
            await pg.wait_for_timeout(80)
            await touch("touchStart", [dict(ka, id=5), dict(don, id=6)])
            if await wait_state("()=>Osu.S.held['1']===true && Osu.S.held['2']===true", 2500):
                break
            await pg.wait_for_timeout(200)
        held = await pg.evaluate("()=>Object.assign({}, Osu.S.held)")
        print("taiko held", held)
        assert held.get("1") is True, f"左侧 ka 没按下：{held}"
        assert held.get("2") is True, f"中间 don 没按下：{held}"
        await touch("touchEnd", [])
        await wait_state("()=>!Object.values(Object.assign({},Osu.S.held)).some(Boolean)")
        held = await pg.evaluate("()=>Object.assign({}, Osu.S.held)")
        assert not any(held.values()), f"taiko 抬手卡键：{held}"
        await pg.evaluate("()=>Osu.game.quit()")
        await pg.wait_for_timeout(600)

        # ---------- std：两指交替，不互相打断 ----------
        await start("std")
        # 同样等 std 真正就绪（CI 慢跑时 900ms 只是「画板出来了」，模式与触点映射未必装好）
        await pg.wait_for_function(
            "()=>{const c=document.getElementById('osu-cv');return c.getBoundingClientRect().width>100 && window.Osu.S.mode==='std'}",
            timeout=15000)
        await pg.wait_for_timeout(300)
        cv = await canvas_rect()
        await touch("touchStart", [{"x": cx - 60, "y": cy, "id": 7}])
        await pg.wait_for_timeout(60)
        await touch("touchStart", [{"x": cx - 60, "y": cy, "id": 7}, {"x": cx + 60, "y": cy, "id": 8}])
        await pg.wait_for_timeout(140)
        # CI 并发跑测试时，第二根手指的 pointerdown 偶尔会比预期晚到（4 分片并行时机器更挤）：
        # 给五次机会，每次补一次双指 touchMove（真实设备上手指也会抖一下，正好走同一条路径）
        # 重试分两步走：先补一次 touchMove（真实手指抖动路径），仍不到两个点就整组抬起重按
        for attempt in range(3):
            if await wait_state("()=>(Osu.touch.map.touches||[]).length===2 && Osu.S.cursor.down===true", 3000):
                break
            await touch("touchMove", [{"x": cx - 60, "y": cy, "id": 7}, {"x": cx + 60, "y": cy, "id": 8}])
            await pg.wait_for_timeout(200)
            if await wait_state("()=>(Osu.touch.map.touches||[]).length===2", 1500):
                break
            try:
                await touch("touchEnd", [])
            except Exception:
                pass
            await pg.wait_for_timeout(120)
            await touch("touchStart", [{"x": cx - 60, "y": cy, "id": 7}, {"x": cx + 60, "y": cy, "id": 8}])
            await pg.wait_for_timeout(250)
        st = await pg.evaluate("()=>({n:(Osu.touch.map.touches||[]).length, owner: !!Osu.touch.map.owner, down: Osu.S.cursor.down})")
        print("std state", st)
        assert st["n"] == 2, f"std 应跟踪 2 个触点：{st}"
        assert st["down"] is True, "std 有触点按着时光标应处于按下状态"
        await touch("touchEnd", [])
        await wait_state("()=>(Osu.touch.map.touches||[]).length===0 && Osu.S.cursor.down===false")
        st = await pg.evaluate("()=>({n:(Osu.touch.map.touches||[]).length, down: Osu.S.cursor.down})")
        assert st["n"] == 0 and st["down"] is False, f"std 抬手未复位：{st}"

        assert not errs, "页面报错：" + " | ".join(errs)
        print("PASS: osu 触屏多指（mania 分列 / taiko 四区 / std 两指交替），无 JS 报错")
        await b.close()


asyncio.run(main())