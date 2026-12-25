#!/usr/bin/env python3
"""线上巡检：版本一致性 + 核心资源 200 + 关键页面真实打开无 JS 报错。

默认检查两个入口：
  GitHub Pages  https://loopzlx.github.io/loopzlx/
  Vercel 镜像    https://loopzlx.vercel.app/

用法：
    python3 tools/uptime-check.py                 # 两个入口 + Chromium 页面巡检
    python3 tools/uptime-check.py --primary-only  # 只查 GitHub Pages（本地网络到不了 Vercel 时自测用）
    python3 tools/uptime-check.py --no-browser    # 只查 HTTP 与版本，不开浏览器
环境变量：
    UPTIME_REPORT=/path/report.md   把 Markdown 报告写到文件（工作流用它填 Issue）
    CHROMIUM=/usr/local/bin/chromium  可选，指定浏览器
"""
import asyncio, json, os, sys, time, urllib.request, urllib.error

PAGES = os.environ.get("PAGES_BASE", "https://loopzlx.github.io/loopzlx/").rstrip("/") + "/"
VERCEL = os.environ.get("VERCEL_BASE", "https://loopzlx.vercel.app/").rstrip("/") + "/"
REQUIRED = [
    "version.json", "load.html", "html/home/home.html", "js/bundles/core.js", "js/bundles/deferred.js",
    "data/latest.json", "html/photos/index.html", "blog/index.html", "sitemap.xml", "manifest.json",
    "offline.html", "sw.js", "assets/wechat-qr.png",
]
# (名称, 路径, 等待毫秒, 必须存在的选择器, 最少数量)
BROWSER_PAGES = [
    ("home", "load.html", 2600, "h1", 1),
    ("blog", "blog/index.html", 1800, "body", 1),
    ("photos", "html/photos/index.html", 2200, "#filters .hud-filter", 4),
    ("wiki", "html/wiki/wiki.html", 1600, "body", 1),
    ("changelog", "html/changelog/changelog.html", 1400, "body", 1),
    ("about", "html/about/about.html", 1800, "#ab-guest", 1),
]

problems, notes, lines = [], [], []


def add_problem(msg):
    problems.append(msg)
    lines.append("- ❌ " + msg)


def fetch(url, timeout=20, attempts=3):
    req = urllib.request.Request(url, headers={"User-Agent": "loopzlx-uptime/1.0", "Cache-Control": "no-cache"})
    last = (0, b"", 0, "")
    for n in range(attempts):
        t0 = time.time()
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                body = r.read()
                res = (r.status, body, round((time.time() - t0) * 1000), "")
                if r.status == 200 and body:
                    return res
                last = res
        except urllib.error.HTTPError as e:
            last = (e.code, b"", round((time.time() - t0) * 1000), f"HTTP {e.code}")
        except Exception as e:
            last = (0, b"", round((time.time() - t0) * 1000), str(e))
        if n + 1 < attempts:
            time.sleep(1.5 * (n + 1))
    return last


def check_http(base, label, required):
    result = {}
    for rel in required:
        url = base + rel + ("?t=" + str(int(time.time())) if rel == "version.json" else "")
        status, body, ms, err = fetch(url)
        ok = status == 200 and len(body) > 0
        result[rel] = {"status": status, "bytes": len(body), "ms": ms, "ok": ok}
        if not ok:
            add_problem(f"{label} `{rel}` 不可用：{err or ('HTTP ' + str(status))}")
    return result


def check_version(base, label):
    status, body, ms, err = fetch(base + "version.json?t=" + str(int(time.time())))
    if status != 200 or not body:
        add_problem(f"{label} version.json 拉取失败：{err or status}")
        return None
    try:
        j = json.loads(body.decode("utf-8"))
    except Exception as e:
        add_problem(f"{label} version.json 不是合法 JSON：{e}")
        return None
    v = str(j.get("version") or "")
    if not v or not all(x.isdigit() for x in v.split(".")):
        add_problem(f"{label} version.json 缺少合法 version：{v!r}")
    ch = j.get("changelog") or []
    if ch and str(ch[0].get("version")) != v:
        add_problem(f"{label} changelog 顶部 {ch[0].get('version')} 与 version {v} 不一致")
    lines.append(f"- {label} 版本：**{v or '?'}**（{ms}ms，changelog {len(ch)} 条）")
    return v


async def check_browser(base):
    try:
        from playwright.async_api import async_playwright
    except Exception as e:
        add_problem(f"缺少 Python Playwright，无法做页面巡检：{e}")
        return
    async with async_playwright() as p:
        try:
            browser = await p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None, args=["--no-sandbox"])
        except Exception as e:
            add_problem(f"Chromium 启动失败：{e}")
            return
        ctx = await browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
        for name, path, wait_ms, selector, minimum in BROWSER_PAGES:
            page = await ctx.new_page()
            errors, bad_local = [], []
            page.on("pageerror", lambda exc, arr=errors: arr.append(str(exc)))
            def _console(msg, arr=errors):
                if msg.type != "error":
                    return
                t = msg.text or ""
                # 忽略外部服务（GitHub API / 音乐 / 图片镜像）的网络与 CORS 报错；只看站点脚本自身错误
                if "Failed to load resource" in t or "Access to fetch" in t or "api.github.com" in t or "net::ERR" in t:
                    return
                arr.append(t)
            page.on("console", _console)
            page.on("response", lambda r, arr=bad_local: arr.append(f"{r.status} {r.url}") if r.url.startswith(base) and r.status >= 400 else None)
            try:
                resp, last_err, cnt, title = None, None, 0, ""
                for attempt in range(2):
                    errors.clear()
                    bad_local.clear()
                    resp, last_err = None, None
                    for nav in range(3):
                        try:
                            resp = await page.goto(base + path, wait_until="domcontentloaded", timeout=45000)
                            if resp is not None and resp.status < 500:
                                break
                        except Exception as e:
                            last_err = e
                        if nav < 2:
                            await page.wait_for_timeout(1500)
                    if resp is None and last_err:
                        raise last_err
                    await page.wait_for_timeout(wait_ms)
                    cnt = await page.locator(selector).count()
                    title = await page.title()
                    flaky = resp is None or resp.status != 200 or cnt < minimum or bool(bad_local) or bool(errors)
                    if attempt == 0 and flaky:
                        await page.wait_for_timeout(2500)   # GitHub Pages 偶发 503：整页重试一次再判失败
                        continue
                    break
                if resp is None or resp.status != 200:
                    add_problem(f"页面 {name} HTTP 状态异常：{resp.status if resp else '无响应'}")
                if cnt < minimum:
                    add_problem(f"页面 {name} 未渲染关键元素 `{selector}`（找到 {cnt} 个）")
                if bad_local:
                    add_problem(f"页面 {name} 有站内资源 4xx/5xx：{'; '.join(bad_local[:3])}")
                if errors:
                    add_problem(f"页面 {name} JS/控制台报错：{errors[0][:180]}")
                    notes.append(f"{name} errors: " + " | ".join(errors[:3]))
                if not problems or not any(name in x for x in problems[-5:]):
                    lines.append(f"- ✅ 页面 `{name}` 正常（{title[:40]}，{selector} × {cnt}）")
            except Exception as e:
                add_problem(f"页面 {name} 打开失败：{str(e)[:180]}")
            finally:
                await page.close()
        await browser.close()


def main():
    primary_only = "--primary-only" in sys.argv
    no_browser = "--no-browser" in sys.argv
    t0 = time.time()
    lines.append(f"# 线上巡检报告 · {time.strftime('%Y-%m-%d %H:%M:%S UTC', time.gmtime())}")
    lines.append("")
    lines.append(f"- 主站：{PAGES}")
    if not primary_only:
        lines.append(f"- 镜像：{VERCEL}")
    lines.append("")

    lines.append("## 版本与资源")
    v_pages = check_version(PAGES, "GitHub Pages")
    check_http(PAGES, "GitHub Pages", REQUIRED)
    if not primary_only:
        v_vercel = check_version(VERCEL, "Vercel")
        check_http(VERCEL, "Vercel", ["version.json", "load.html", "sw.js"])
        if v_pages and v_vercel and v_pages != v_vercel:
            add_problem(f"两个入口版本不一致：Pages {v_pages} / Vercel {v_vercel}")
        elif v_pages and v_vercel:
            lines.append(f"- ✅ 两个入口版本一致：{v_pages}")

    if not no_browser:
        lines.append("")
        lines.append("## 关键页面（Chromium 实测）")
        asyncio.run(check_browser(PAGES))

    took = round((time.time() - t0) * 1.0, 1)
    lines.append("")
    lines.append(f"耗时 {took}s · 问题 {len(problems)} 项")
    report = "\n".join(lines) + "\n"
    out = os.environ.get("UPTIME_REPORT")
    if out:
        try:
            with open(out, "w", encoding="utf-8") as f:
                f.write(report)
        except Exception:
            pass
    print(report)
    for n in notes:
        print("  note:", n, file=sys.stderr)
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()