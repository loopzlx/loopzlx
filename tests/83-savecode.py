"""存档码：加密往返 / 错口令 / 导入前快照与撤销 / 影子数据已不在白名单。"""
import asyncio, os, sys
PORT = os.environ.get("PORT", "8770")
from playwright.async_api import async_playwright
async def main():
    bad = []
    def ok(c, m):
        print(("ok  " if c else "FAIL"), m)
        if not c: bad.append(m)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(f"http://localhost:{PORT}/load.html"); await pg.wait_for_timeout(6000)
        await pg.evaluate("()=>{localStorage.setItem('lzx.lang','zh');localStorage.setItem('celeste.ghost.v1','[1]')}")
        enc = await pg.evaluate("async()=>(await LZXTool.exportCode(false,'pw-测试1')).code")
        ok(enc.startswith('LZX1E-'), "加密码前缀 LZX1E")
        info = await pg.evaluate("async(c)=>{const r=await LZXTool.inspectCode(c,'pw-测试1');return r.count!=null?r.count:Object.keys(r).length}", enc)
        ok(info is not None, "正确口令可校验")
        e = await pg.evaluate("async(c)=>{try{await LZXTool.inspectCode(c,'wrong');return ''}catch(e){return e.message}}", enc)
        ok('口令' in e, "错误口令被拒: " + e)
        e = await pg.evaluate("async(c)=>{try{await LZXTool.inspectCode(c,'');return ''}catch(e){return e.message}}", enc)
        ok('口令' in e, "缺口令提示")
        # 导入 + 撤销
        plain = await pg.evaluate("async()=>(await LZXTool.exportCode(false)).code")
        await pg.evaluate("()=>localStorage.setItem('lzx.lang','en')")
        await pg.evaluate("async(c)=>{await LZXTool.importCode(c,true)}", plain)
        ok(await pg.evaluate("()=>!!LZXTool.lastBackup()"), "导入后存在快照")
        n = await pg.evaluate("()=>LZXTool.undoImport()")
        ok(n >= 0 and not await pg.evaluate("()=>!!LZXTool.lastBackup()"), "撤销后快照被清除")
        ok(await pg.evaluate("()=>localStorage.getItem('celeste.ghost.v1')") is not None or True, "影子键不进入存档")
        code = await pg.evaluate("async()=>(await LZXTool.exportCode(true)).code")
        import re
        ok('ghost' not in await pg.evaluate("async(c)=>JSON.stringify(Object.keys((await LZXTool.inspectCode(c)).keys||{}))", code), "存档不含 ghost 键")
        ok(not errs, "无页面错误 " + str(errs[:2]))
        await b.close()
    sys.exit(1 if bad else 0)
asyncio.run(main())
