import os, tempfile, asyncio, json
PORT = os.environ.get("PORT", "8192")
OUT_DIR = os.environ.get("OUT_DIR", tempfile.gettempdir())
from playwright.async_api import async_playwright

CDP_TOUCH = """
async ([type, pts]) => {
  const cdp = window.__cdp;
  await cdp.send('Input.dispatchTouchEvent', {type, touchPoints: pts});
}
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 412, "height": 892}, has_touch=True, is_mobile=True,
                                  device_scale_factor=2)
        pg = await ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append("E:" + str(e)))
        await pg.add_init_script("""
            try {
              localStorage.setItem('celeste.settings.v2', JSON.stringify({
                padOn: 'on',
                pad: { stick: { x: 0.055, y: 0.56, w: 0.30, dead: 0.20, on: true, dynamic: true, analog: false },
                       buttons: [
                         { k:'jump', x:0.835, y:0.66, w:0.145, h:0.235, label:'JUMP' },
                         { k:'dash', x:0.685, y:0.49, w:0.125, h:0.165, label:'DASH' },
                         { k:'grab', x:0.685, y:0.685, w:0.125, h:0.165, label:'GRAB' }
                       ] }
              }));
            } catch (e) {}
        """)
        await pg.goto(f"http://localhost:{PORT}/load.html")
        await pg.wait_for_timeout(6000)
        await pg.evaluate("()=>document.querySelector('[data-gamehub-open]')?.click()")
        await pg.wait_for_timeout(2000)
        await pg.evaluate("()=>document.querySelector('.gh-card-cel')?.click()")
        await pg.wait_for_function("()=>window.Celeste && window.CelesteWarp && CelesteWarp.app()", timeout=25000)
        await pg.wait_for_timeout(800)

        cdp = await ctx.new_cdp_session(pg)
        await pg.evaluate("(c)=>{window.__cdp=c;}", None) if False else None
        # 把 cdp 会话挂到 page 上（用 evaluate 打包）
        await pg.expose_function("__noop", lambda: None)

        async def touch(kind, pts):
            await cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": pts})

        async def box(sel):
            r = await pg.evaluate("(s)=>{const e=document.querySelector(s);if(!e)return null;const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height};}", sel)
            return r

        jump = await box(".cl-pad-btn[data-k='jump']")
        dash = await box(".cl-pad-btn[data-k='dash']")
        pad = await box(".cl-pad")
        print("jump", jump, "dash", dash, "pad", pad)
        assert jump and dash, "pad 没显示"

        ui = "()=>{const a=CelesteWarp.app();return {held:Object.keys(a.ui.held),dir:a.ui.dir,touch:a.appEl._touch,y:Math.round(a.player.y),vy:Math.round(a.player.Speed.y),contacts:Object.keys(a.ui.contacts).length};}"

        # 1) 极短点按（20ms 内抬起）——最容易“断触”的场景；直接数 Jump() 调用
        await pg.evaluate("""()=>{const a=CelesteWarp.app();window.__jp=0;
            if(!a.player.__hook){a.player.__hook=1;const o=a.player.Jump.bind(a.player);
              a.player.Jump=function(){window.__jp++;return o();};}}""")
        await touch("touchStart", [{"x": jump["x"], "y": jump["y"], "id": 1, "radiusX": 6, "radiusY": 6, "force": 1}])
        await asyncio.sleep(0.02)
        await touch("touchEnd", [])
        await pg.wait_for_timeout(300)
        jp = await pg.evaluate("()=>window.__jp")
        st = await pg.evaluate(ui)
        print("A 极短点按 Jump 次数 ->", jp, st)
        a_ok = jp >= 1

        # 2) 按住 jump 滑到 dash：不用抬手也能换键
        await pg.evaluate("()=>CelesteWarp.app().restart()")
        await pg.wait_for_timeout(400)
        await touch("touchStart", [{"x": jump["x"], "y": jump["y"], "id": 1, "radiusX": 6, "radiusY": 6, "force": 1}])
        await pg.wait_for_timeout(80)
        s1 = await pg.evaluate(ui)
        await touch("touchMove", [{"x": dash["x"], "y": dash["y"], "id": 1, "radiusX": 6, "radiusY": 6, "force": 1}])
        await pg.wait_for_timeout(80)
        s2 = await pg.evaluate(ui)
        await touch("touchEnd", [])
        await pg.wait_for_timeout(60)
        s3 = await pg.evaluate(ui)
        print("B 滑键 按下:", s1["held"], "滑到dash:", s2["held"], "抬手:", s3["held"], "contacts", s2["contacts"])
        b_ok = "jump" in s1["held"] and s2["held"] == ["dash"] and s3["held"] == []

        # 3) 摇杆 45° 右上：应锁到 dir=7 且不抖
        await pg.evaluate("()=>CelesteWarp.app().restart()")
        await pg.wait_for_timeout(300)
        ox, oy = pad["x"] * 0.55, pad["y"] * 1.55
        await touch("touchStart", [{"x": ox, "y": oy, "id": 2, "radiusX": 8, "radiusY": 8, "force": 1}])
        await pg.wait_for_timeout(60)
        d0 = await pg.evaluate(ui)
        await touch("touchMove", [{"x": ox + 52, "y": oy - 49, "id": 2, "radiusX": 8, "radiusY": 8, "force": 1}])
        await pg.wait_for_timeout(80)
        d1 = await pg.evaluate(ui)
        # 轻微抖动 ±3° 不应换方向
        await touch("touchMove", [{"x": ox + 50, "y": oy - 53, "id": 2, "radiusX": 8, "radiusY": 8, "force": 1}])
        await pg.wait_for_timeout(60)
        d2 = await pg.evaluate(ui)
        await touch("touchEnd", [])
        await pg.wait_for_timeout(60)
        d3 = await pg.evaluate(ui)
        print("C 摇杆 起始:", d0["dir"], "右上:", d1["dir"], round(d1["touch"]["x"], 2), round(d1["touch"]["y"], 2),
              "抖动后:", d2["dir"], "松手:", d3["dir"], d3["touch"]["x"])
        c_ok = d1["dir"] == 7 and d2["dir"] == 7 and d3["dir"] is None and d3["touch"]["x"] == 0

        # 4) 双指：一根按 jump + 一根推摇杆向右
        await pg.evaluate("()=>CelesteWarp.app().restart()")
        await pg.wait_for_timeout(300)
        await touch("touchStart", [{"x": ox, "y": oy, "id": 2, "radiusX": 8, "radiusY": 8, "force": 1}])
        await touch("touchMove", [{"x": ox + 60, "y": oy, "id": 2, "radiusX": 8, "radiusY": 8, "force": 1}])
        await pg.wait_for_timeout(60)
        await touch("touchStart", [
            {"x": ox + 60, "y": oy, "id": 2, "radiusX": 8, "radiusY": 8, "force": 1},
            {"x": jump["x"], "y": jump["y"], "id": 3, "radiusX": 6, "radiusY": 6, "force": 1}])
        await pg.wait_for_timeout(90)
        m1 = await pg.evaluate(ui)
        await touch("touchEnd", [])
        await pg.wait_for_timeout(60)
        await pg.evaluate("()=>CelesteWarp.app().restart()")
        await pg.wait_for_timeout(300)
        # 双指只抬一根：用真实 PointerEvent 精确验证（CDP 的 touchEnd 只能整批抬）
        m3 = await pg.evaluate("""([jx,jy,sx,sy])=>{
            const app=CelesteWarp.app(), host=app.appEl;
            const ev=(t,id,x,y)=>new PointerEvent(t,{pointerId:id,pointerType:'touch',clientX:x,clientY:y,bubbles:true,cancelable:true});
            host.dispatchEvent(ev('pointerdown',11,sx,sy));       // 手指1：摇杆
            host.dispatchEvent(ev('pointermove',11,sx+60,sy));
            host.dispatchEvent(ev('pointerdown',12,jx,jy));       // 手指2：跳
            const a={held:Object.keys(app.ui.held),dir:app.ui.dir,x:app.ui._touch?0:0};
            host.dispatchEvent(ev('pointerup',12,jx,jy));         // 只抬跳
            const b={held:Object.keys(app.ui.held),dir:app.ui.dir,tx:app.appEl._touch.x};
            host.dispatchEvent(ev('pointerup',11,sx+60,sy));      // 再抬摇杆
            const c={held:Object.keys(app.ui.held),dir:app.ui.dir,contacts:Object.keys(app.ui.contacts).length};
            return {a,b,c};
        }""", [jump["x"], jump["y"], ox, oy])
        print("D 双指 按下:", m3["a"], "抬跳:", m3["b"], "全抬:", m3["c"])
        m2 = {"held": m3["c"]["held"]}
        d_ok = m3["a"]["held"] == ["jump"] and m3["a"]["dir"] == 0 and m3["b"]["held"] == [] \
               and m3["b"]["dir"] == 0 and m3["b"]["tx"] > 0.9 and m3["c"]["held"] == []

        # 5) 系统打断（touchCancel）：不能留粘键
        await touch("touchStart", [{"x": jump["x"], "y": jump["y"], "id": 1, "radiusX": 6, "radiusY": 6, "force": 1}])
        await pg.wait_for_timeout(80)
        k1 = await pg.evaluate(ui)
        await touch("touchCancel", [])
        await pg.wait_for_timeout(80)
        k2 = await pg.evaluate(ui)
        print("E 打断前:", k1["held"], "打断后:", k2["held"], k2["contacts"])
        e_ok = k1["held"] == ["jump"] and k2["held"] == [] and k2["contacts"] == 0

        await pg.evaluate("()=>{const a=CelesteWarp.app();a.ui.padEl.setAttribute('data-force','on');}")
        await pg.screenshot(path=os.path.join(OUT_DIR, "v56-touch.png"))
        print("RESULT", {"A 极短点按": a_ok, "B 滑动换键": b_ok, "C 8向锁定+迟滞": c_ok,
                         "D 双指同时": d_ok, "E 打断清空": e_ok}, "errs:", errs)
        await b.close()

asyncio.run(main())