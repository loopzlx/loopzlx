#!/usr/bin/env python3
"""真实首屏性能门禁：本机起静态服务器，用 Chromium 量 LCP / CLS（桌面 + 390 手机）。

不测外部依赖（GitHub API / 音乐 / 图片镜像）：外部请求会 abort，只衡量站点自身 HTML/CSS/JS/字体的首屏表现，
这样门槛稳定、可重复，不会被第三方抖动影响。

用法：
    CHROMIUM=/usr/local/bin/chromium python3 tools/perf-audit.py
    npm run check:perf
环境变量：
    PORT=8772（默认）
    PERF_LCP_DESKTOP=1500 / PERF_LCP_MOBILE=2000 / PERF_CLS=0.10 可覆盖阈值（毫秒 / 无单位）
"""
import asyncio, os, sys, subprocess, time, urllib.request, json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORT = os.environ.get("PORT", "8772")
BASE = f"http://localhost:{PORT}/"
LCP_DESKTOP = float(os.environ.get("PERF_LCP_DESKTOP", "1500"))
LCP_MOBILE = float(os.environ.get("PERF_LCP_MOBILE", "2000"))
CLS_MAX = float(os.environ.get("PERF_CLS", "0.10"))

PAGES = [
    ("home", "load.html", 2300),
    ("blog", "blog/index.html", 1700),
    ("photos", "html/photos/index.html", 1800),
    ("wiki", "html/wiki/wiki.html", 1600),
]

METRICS_JS = """
window.__perf = { lcp: 0, cls: 0, long: 0 };
try {
  new PerformanceObserver(function (list) {
    list.getEntries().forEach(function (e) { window.__perf.lcp = e.startTime || 0; });
  }).observe({ type: 'largest-contentful-paint', buffered: true });
} catch (e) {}
try {
  new PerformanceObserver(function (list) {
    list.getEntries().forEach(function (e) {
      if (!e.hadRecentInput) window.__perf.cls += e.value || 0;
    });
  }).observe({ type: 'layout-shift', buffered: true });
} catch (e) {}
try {
  new PerformanceObserver(function (list) {
    list.getEntries().forEach(function (e) { window.__perf.long += e.duration || 0; });
  }).observe({ type: 'longtask', buffered: true });
} catch (e) {}
"""


def wait_server():
    for _ in range(80):
        try:
            urllib.request.urlopen(BASE + "load.html", timeout=1).read(64)
            return True
        except Exception:
            time.sleep(0.15)
    return False


async def run():
    from playwright.async_api import async_playwright
    rows, fails = [], []
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None, args=["--no-sandbox"])
        for view, ctx_opts, lcp_limit in [
            ("desktop", {"viewport": {"width": 1280, "height": 800}, "device_scale_factor": 1}, LCP_DESKTOP),
            ("mobile", {"viewport": {"width": 390, "height": 844}, "device_scale_factor": 2, "is_mobile": True, "has_touch": True}, LCP_MOBILE),
        ]:
            ctx = await browser.new_context(**ctx_opts)
            await ctx.add_init_script(METRICS_JS)
            # 外部依赖全部拦掉：只量本站首屏，避免网络抖动把门禁变成随机数
            async def route(r):
                u = r.request.url
                if u.startswith(BASE) or u.startswith("data:") or u.startswith("blob:"):
                    await r.continue_()
                else:
                    await r.abort()
            await ctx.route("**/*", route)
            for name, path, wait_ms in PAGES:
                page = await ctx.new_page()
                errs = []
                page.on("pageerror", lambda e: errs.append(str(e)))
                try:
                    await page.goto(BASE + path, wait_until="load", timeout=30000)
                    await page.wait_for_timeout(wait_ms)
                    m = await page.evaluate("""() => {
                        const nav = performance.getEntriesByType('navigation')[0] || {};
                        const res = performance.getEntriesByType('resource') || [];
                        const bytes = res.reduce((n, r) => n + (r.transferSize || r.encodedBodySize || 0), 0);
                        return {
                            lcp: Math.round(window.__perf.lcp),
                            cls: +window.__perf.cls.toFixed(4),
                            long: Math.round(window.__perf.long),
                            dcl: Math.round(nav.domContentLoadedEventEnd || 0),
                            bytes: Math.round(bytes / 1024)
                        };
                    }""")
                except Exception as e:
                    fails.append(f"{view}/{name}: 打开失败 {str(e)[:140]}")
                    await page.close()
                    continue
                await page.close()
                lcp, cls = m["lcp"], m["cls"]
                ok = lcp <= lcp_limit and cls <= CLS_MAX and not errs
                rows.append((view, name, lcp, cls, m["long"], m["dcl"], m["bytes"], ok, errs[:1]))
                if lcp > lcp_limit: fails.append(f"{view}/{name}: LCP {lcp}ms > {int(lcp_limit)}ms")
                if cls > CLS_MAX: fails.append(f"{view}/{name}: CLS {cls} > {CLS_MAX}")
                if errs: fails.append(f"{view}/{name}: JS 报错 {errs[0][:120]}")
            await ctx.close()
        await browser.close()
    print(f"{'视图':8} {'页面':8} {'LCP':>7} {'CLS':>7} {'长任务':>7} {'DCL':>6} {'资源KB':>7}  结果")
    for view, name, lcp, cls, long_, dcl, kb, ok, errs in rows:
        print(f"{view:8} {name:8} {lcp:6}ms {cls:7} {long_:5}ms {dcl:5}ms {kb:6}KB  {'✓' if ok else '✗'}")
    if fails:
        print("\n性能门禁未通过：")
        for f in fails:
            print("  - " + f)
        return 1
    print(f"\n✓ 性能门禁通过（LCP 桌面 ≤ {int(LCP_DESKTOP)}ms / 手机 ≤ {int(LCP_MOBILE)}ms，CLS ≤ {CLS_MAX}）")
    return 0


def main():
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                           cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        if not wait_server():
            raise SystemExit(f"无法启动本地静态服务器（端口 {PORT}）")
        rc = asyncio.run(run())
    finally:
        srv.terminate()
        try:
            srv.wait(timeout=3)
        except Exception:
            srv.kill()
    sys.exit(rc)


if __name__ == "__main__":
    main()