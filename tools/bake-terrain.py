import asyncio, json, base64, os
from playwright.async_api import async_playwright

OWN = json.load(open("/tmp/cel/grids-own.json"))  # 由 tools/dump-grids.js 生成
ORIG = json.load(open("/tmp/cel/grid-1a.json"))
OWN["1a-orig"] = {"cols": ORIG["cols"], "rows": ORIG["rows"], "fg": ORIG["fg"], "bg": ORIG["bg"]}
DEST = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "img", "celeste")

async def main():
    os.makedirs(DEST, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/local/bin/chromium", headless=False, args=["--no-sandbox"])
        pg = await b.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("BAKE_URL", "http://localhost:8193/bake-terrain.html"))
        await pg.wait_for_function("window.__ready === true", timeout=15000)
        for lid, g in OWN.items():
            res = await pg.evaluate("""async ({g, layer}) => await window.renderTerrain("./terrain-worker.js", g, 32, layer)""",
                                    {"g": g, "layer": "fg"})
            data = base64.b64decode(res["url"].split(",", 1)[1])
            path = f"{DEST}/terrain-{lid}.png"
            open(path, "wb").write(data)
            print(lid, res["w"], "x", res["h"], len(data) // 1024, "KB", path)
            if lid == "1a-orig":
                res2 = await pg.evaluate("""async ({g}) => await window.renderTerrain("./terrain-worker.js", g, 32, 'bg')""", {"g": g})
                d2 = base64.b64decode(res2["url"].split(",", 1)[1])
                open(f"{DEST}/terrain-{lid}-bg.png", "wb").write(d2)
                print(lid, "bg", len(d2) // 1024, "KB")
        print("errs:", errs[:3])
        await b.close()

asyncio.run(main())