"""osu! 导入 .osz：JSZip 走本地、按 AudioFilename 取真正的歌（不是包里第一个 wav）、导入不解码整首歌、耗时合理"""
import asyncio, os, io, zipfile, struct, tempfile, time
PORT = os.environ.get("PORT", "8770")
from playwright.async_api import async_playwright
ok = True
def check(n, c):
    global ok; print(("PASS " if c else "FAIL ") + n); ok = ok and bool(c)
def wav(n, tag):
    return b"RIFF" + struct.pack("<I", 36 + n) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, 8000, 8000, 1, 8) + b"data" + struct.pack("<I", n) + bytes([tag]) * n
osu = """osu file format v14

[General]
AudioFilename: song.wav
Mode: 0

[Metadata]
Title:Import Test
Artist:T
Creator:T
Version:Easy

[Difficulty]
HPDrainRate:5
CircleSize:4
OverallDifficulty:5
ApproachRate:5
SliderMultiplier:1.4
SliderTickRate:1

[Events]
0,0,"bg.jpg",0,0

[TimingPoints]
0,500,4,1,0,100,1,0

[HitObjects]
""" + "\n".join(f"{100+i*30},192,{1000+i*500},1,0" for i in range(20)) + "\n"
async def main():
    d = tempfile.mkdtemp(); path = os.path.join(d, "t.osz")
    with zipfile.ZipFile(path, "w", zipfile.ZIP_STORED) as z:
        z.writestr("a-hitnormal.wav", wav(1000, 1))        # 诱饵：排在最前面的 hitsound
        z.writestr("skin.png", b"\x89PNG" + b"0" * 50)      # 诱饵：不是背景
        z.writestr("song.wav", wav(400000, 7))
        z.writestr("bg.jpg", b"\xff\xd8" + b"1" * 5000)
        z.writestr("Easy.osu", osu)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width": 1280, "height": 800}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        reqs = []; pg.on("request", lambda r: reqs.append(r.url))
        await pg.goto(f"http://localhost:{PORT}/load.html"); await pg.wait_for_timeout(3000)
        await pg.wait_for_function("()=>!!window.OsuWarp", timeout=20000)   # 并发时加载器可能晚到，先等它挂上
        await pg.evaluate("window.OsuWarp.open()")
        await pg.wait_for_function("()=>window.OSU && OSU.ui && OSU.bm", timeout=25000)
        await pg.evaluate("()=>{window.__dec=0; const o=OSU.audio.decode; OSU.audio.decode=function(b){window.__dec++;return o.apply(this,arguments)}}")
        await pg.wait_for_timeout(2500)
        t = time.time()
        await pg.set_input_files("#osu-file", path)
        await pg.wait_for_function("()=>document.querySelectorAll('#osu-song-list [role=listitem], #osu-song-list > *').length>0 && /Import Test/.test(document.getElementById('osu-song-list').textContent)", timeout=15000)
        dt = time.time() - t
        check("import finished fast (%.2fs)" % dt, dt < 2.0)
        check("JSZip came from local file", any("js/vendor/jszip.min.js" in u for u in reqs) and not any("cdnjs" in u and "jszip" in u for u in reqs))
        sizes = await pg.evaluate("""async()=>{const items=await OSU.bm.allItems();const it=items.find(x=>x.title==='Import Test');
            return it?[it.audioBlob&&it.audioBlob.size,it.bgBlob&&it.bgBlob.size]:null}""")
        check("audio is song.wav (400044 bytes), not the hitsound", sizes and sizes[0] == 400044)
        check("background is bg.jpg, not skin.png", sizes and sizes[1] == 5002)
        check("no full decode during import burst", await pg.evaluate("window.__dec") <= 1)
        check("no page errors", not errs)
        await b.close()
asyncio.run(main()); raise SystemExit(0 if ok else 1)
