"""无障碍体检：对比度 + 可访问名 + 图片 alt + aria-hidden 焦点 + 重复 id + 横向溢出
覆盖：全部主要页面 × 6 主题（桌面 1280）+ 390/320 手机宽度 + 键盘焦点检查
（主题面板 / 成就墙 / 赞助弹层 / 手机菜单：焦点进入、Tab 锁定、Esc 关闭、焦点返回）。

用 Chromium 真跑页面，拿 getComputedStyle 的最终颜色（站点用的是 oklab()，
普通 rgb 解析会得出假值），用 canvas 取像素换算成真正的 sRGB 再算对比度。

用法：
    CHROMIUM=/usr/local/bin/chromium python3 tools/a11y-audit.py
    npm run check:a11y
    python3 tools/a11y-audit.py --quick                 # 只跑默认主题 + 手机宽度 + 键盘（快速自查）
    python3 tools/a11y-audit.py --page home --theme theme-paper
    python3 tools/a11y-audit.py --no-mobile --no-keyboard --no-serve
    A11Y_JOBS=6 python3 tools/a11y-audit.py    # 并发度（默认 4）
"""
import asyncio, os, sys, json, subprocess, time, urllib.request
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
PORT = os.environ.get("PORT", "8770")
BASE = f"http://localhost:{PORT}/"
THEMES = ["theme-cyber", "theme-sweet-pink", "theme-sunset", "theme-ocean", "theme-paper", "theme-brutal"]
DEFAULT_THEME = "theme-cyber"

# (label, path, extra_wait_ms, wait_for_boot)
PAGES = [
    ("home", "load.html", 1400, True),
    ("toolkit", "html/tools/toolkit.html", 1100, False),
    ("ascii", "html/tools/ascii.html", 900, False),
    ("wiki", "html/wiki/wiki.html?t=dark&lang=en", 1300, False),
    ("blog", "blog/index.html", 1000, False),
    ("post", "blog/index.html#/post/hello-loopzlx", 1100, False),
    ("changelog", "html/changelog/changelog.html", 800, False),
    ("gamehub", "load.html", 1400, True),   # 覆盖层：走首页入口，片段本身不能单独打开
    ("projects", "html/projects/projects.html", 900, False),
    ("photos", "html/photos/index.html", 1200, False),
    ("about", "html/about/about.html", 1100, False),
    ("licenses", "html/licenses/licenses.html", 700, False),
    ("404", "404.html", 700, False),
]
MOBILE_PAGES = ["home", "toolkit", "wiki", "blog", "about", "gamehub", "projects", "photos"]
MOBILE_WIDTHS = [390, 320]

HELPERS = r"""
() => {
  window.__a11y = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 1;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    function rgba(str) {
      cx.clearRect(0, 0, 1, 1);
      cx.fillStyle = '#000';
      cx.fillStyle = str;
      cx.fillRect(0, 0, 1, 1);
      const d = cx.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    }
    function lum([r, g, b]) {
      const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    }
    function ratio(a, b) {
      const l1 = lum(a), l2 = lum(b);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    }
    function bgOf(el) {
      let node = el, acc = [255, 255, 255, 1];
      const stack = [];
      while (node && node.nodeType === 1) {
        const c = rgba(getComputedStyle(node).backgroundColor);
        if (c[3] > 0) stack.push(c);
        if (c[3] >= 0.99) break;
        node = node.parentElement;
      }
      if (!stack.length) {
        const body = rgba(getComputedStyle(document.body).backgroundColor);
        stack.push(body[3] > 0 ? body : [255, 255, 255, 1]);
      }
      for (let i = 0; i < stack.length; i++) {
        const c = stack[i];
        acc = [c[0] * c[3] + acc[0] * (1 - c[3]), c[1] * c[3] + acc[1] * (1 - c[3]), c[2] * c[3] + acc[2] * (1 - c[3]), 1];
      }
      return acc;
    }
    function visible(el) {
      let n = el;
      while (n && n.nodeType === 1) {
        const st = getComputedStyle(n);
        if (st.display === 'none' || st.visibility === 'hidden' || +st.opacity === 0) return false;
        n = n.parentElement;
      }
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    }
    function ownText(el) {
      let t = '';
      for (const n of el.childNodes) if (n.nodeType === 3) t += n.nodeValue;
      return t.trim();
    }
    function path(el) {
      const parts = [];
      let n = el;
      while (n && n.nodeType === 1 && parts.length < 4) {
        let s = n.tagName.toLowerCase();
        if (n.id) s += '#' + n.id;
        else if (n.className && typeof n.className === 'string') s += '.' + n.className.trim().split(/\s+/).slice(0, 2).join('.');
        parts.unshift(s);
        n = n.parentElement;
      }
      return parts.join(' > ');
    }
    return { rgba, ratio, bgOf, visible, ownText, path };
  })();
  return true;
}
"""

SCAN = r"""
() => {
  const A = window.__a11y;
  const out = { contrast: [], names: [], imgs: [], aria: [], dupIds: [], overflow: [] };
  const seen = new Set();

  document.querySelectorAll('body *').forEach((el) => {
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(el.tagName)) return;
    if (!A.visible(el)) return;
    /* aria-hidden 的纯装饰文字（如主页描边底纹）不参与对比度判定 */
    if (el.closest('[aria-hidden="true"]')) return;

    const txt = A.ownText(el);
    if (txt && txt.length > 1) {
      const st = getComputedStyle(el);
      const fg = A.rgba(st.color);
      const bg = A.bgOf(el);
      const size = parseFloat(st.fontSize) || 14;
      const bold = (+st.fontWeight >= 600) || st.fontWeight === 'bold';
      const large = size >= 24 || (bold && size >= 18.66);
      const r = A.ratio([fg[0], fg[1], fg[2]], bg);
      const need = large ? 3 : 4.5;
      if (r + 0.02 < need) {
        const key = A.path(el) + '|' + Math.round(r * 10);
        if (!seen.has(key)) {
          seen.add(key);
          out.contrast.push({ sel: A.path(el), text: txt.slice(0, 40), ratio: +r.toFixed(2), need, size: +size.toFixed(1), color: st.color });
        }
      }
    }

    // 可访问名
    if (['A', 'BUTTON', 'SELECT', 'TEXTAREA', 'INPUT'].includes(el.tagName)) {
      if (el.tagName === 'INPUT' && ['hidden'].includes(el.type)) return;
      const name = (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').trim()
        || (el.getAttribute('aria-labelledby') ? 'labelledby' : '')
        || (el.tagName === 'INPUT' ? (el.value || el.placeholder || '') : '');
      const labelled = el.id && document.querySelector(`label[for="${el.id}"]`);
      if (!name && !labelled) out.names.push({ sel: A.path(el), tag: el.tagName, html: el.outerHTML.slice(0, 90) });
    }

    if (el.tagName === 'IMG' && !el.hasAttribute('alt') && !el.getAttribute('aria-hidden')) {
      out.imgs.push({ sel: A.path(el), src: (el.getAttribute('src') || '').slice(-40) });
    }

    const hidden = el.closest('[aria-hidden="true"]');
    if (hidden && (el.tabIndex >= 0 || ['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName))) {
      const k = A.path(el);
      if (!seen.has('aria|' + k)) { seen.add('aria|' + k); out.aria.push({ sel: k }); }
    }
  });

  const ids = {};
  document.querySelectorAll('[id]').forEach((el) => { ids[el.id] = (ids[el.id] || 0) + 1; });
  for (const [id, n] of Object.entries(ids)) if (n > 1) out.dupIds.push({ id, n });
  if (document.documentElement.scrollWidth > window.innerWidth + 1) {
    const wide = [];
    document.querySelectorAll('body *').forEach((e) => {
      const st = getComputedStyle(e);
      if (st.display === 'none' || st.visibility === 'hidden') return;
      const r = e.getBoundingClientRect();
      if (r.width > 1 && r.right > window.innerWidth + 1) wide.push(A.path(e) + ' r=' + Math.round(r.right));
      else if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && !e.closest('[aria-hidden="true"]')) {
        wide.push(A.path(e) + ' sw=' + e.scrollWidth);
      }
    });
    out.overflow.push({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, wide: wide.slice(0, 6) });
  }
  return out;
}
"""

async def audit_one(browser, label, path, wait_ms, wait_boot, theme, width=1280, height=900, tag=""):
    ctx = await browser.new_context(viewport={"width": width, "height": height})
    pg = await ctx.new_page()
    await pg.add_init_script("localStorage.setItem('lzx.lang','en')")
    if theme:
        await pg.add_init_script("localStorage.setItem('theme','%s')" % theme)
    # 评论区 / 留言板接口置空，避免网络抖动影响审计
    await ctx.route("https://api.github.com/**", lambda r: r.fulfill(
        status=200, headers={"access-control-allow-origin": "*", "content-type": "application/json"},
        body='{"total_count":0,"items":[]}'))
    try:
        await pg.goto(BASE + path, wait_until="domcontentloaded", timeout=20000)
        if wait_boot:
            try:
                await pg.wait_for_function("!document.getElementById('lzx-boot')", timeout=9000)
            except Exception:
                pass
        await pg.wait_for_timeout(wait_ms)
        try:
            await pg.evaluate("document.querySelectorAll('#preloader,#lzx-boot').forEach(e=>e.remove())")
        except Exception:
            pass
        if label == "gamehub":
            # GameHub 是首页覆盖层（片段本身不带样式，不能直接当独立页面访问）
            await pg.evaluate("()=>{const b=document.querySelector('[data-gamehub-open]'); if(b) b.click();}")
            try:
                await pg.wait_for_selector("#gamehub-layer.is-on, #gamehub-slot #gh-hub", timeout=12000)
            except Exception:
                pass
            await pg.wait_for_timeout(1400)
        await pg.evaluate(HELPERS)
        res = await pg.evaluate(SCAN)
    except Exception as e:
        res = {"contrast": [], "names": [], "imgs": [], "aria": [], "dupIds": [], "overflow": [], "error": str(e)[:120]}
    await ctx.close()
    return res

def report_line(name, res):
    n = sum(len(res.get(k, [])) for k in ("contrast", "names", "imgs", "aria", "dupIds", "overflow"))
    mark = "✓" if n == 0 and not res.get("error") else "✗"
    print(f"  {mark} {name}" + ("" if n == 0 else f" — {n} 处"))
    if res.get("error"):
        print("    [error] " + res["error"])
    for k in ("contrast", "names", "imgs", "aria", "dupIds", "overflow"):
        for item in res.get(k, [])[:5]:
            print(f"    [{k}] " + json.dumps(item, ensure_ascii=False)[:170])
        if len(res.get(k, [])) > 5:
            print(f"    [{k}] …还有 {len(res.get(k, [])) - 5} 处")
    return n

async def keyboard_checks(browser):
    """键盘可达性：焦点进入弹层、Tab 锁定、Esc 关闭、焦点返回触发按钮。"""
    results = []
    def check(name, ok, detail=""):
        results.append((name, bool(ok), detail))
        print(("  ✓ " if ok else "  ✗ ") + name + ("" if ok else f" — {detail}"))
    ctx = await browser.new_context(viewport={"width": 1280, "height": 900})
    pg = await ctx.new_page()
    await pg.add_init_script("localStorage.setItem('lzx.lang','en')")
    await ctx.route("https://api.github.com/**", lambda r: r.fulfill(status=200, headers={"access-control-allow-origin": "*", "content-type": "application/json"}, body='{"total_count":0,"items":[]}'))
    try:
        await pg.goto(BASE + "load.html", wait_until="domcontentloaded")
        try:
            await pg.wait_for_function("!document.getElementById('lzx-boot')", timeout=10000)
        except Exception:
            pass
        await pg.wait_for_timeout(1200)

        # 1) 主题 / 外观面板
        await pg.focus("#theme-toggle")
        await pg.keyboard.press("Enter")
        await pg.wait_for_timeout(260)
        st = await pg.evaluate("""() => {
            const p = document.querySelector('.lzx-picker');
            if (!p) return null;
            return { show: p.classList.contains('show'), role: p.getAttribute('role'),
                     inside: !!(document.activeElement && document.activeElement.closest('.lzx-picker')),
                     modal: p.getAttribute('aria-modal') };
        }""")
        check("外观面板：Enter 打开并聚焦到面板内", st and st["show"] and st["inside"], st)
        check("外观面板：dialog 语义（role/aria-modal）", st and st["role"] == "dialog" and st["modal"] == "true", st)
        if st and st["show"]:
            for _ in range(8):
                await pg.keyboard.press("Tab")
            inside = await pg.evaluate("!!(document.activeElement && document.activeElement.closest('.lzx-picker'))")
            check("外观面板：Tab 焦点锁在面板内", inside)
            await pg.keyboard.press("Escape")
            await pg.wait_for_timeout(180)
            back = await pg.evaluate("()=>({show:document.querySelector('.lzx-picker')?.classList.contains('show'),active:document.activeElement?.id})")
            check("外观面板：Esc 关闭并返回触发按钮", (not back["show"]) and back["active"] == "theme-toggle", back)

        # 2) 成就墙
        if await pg.locator("#ach-toggle").count():
            await pg.focus("#ach-toggle")
            await pg.keyboard.press("Enter")
            await pg.wait_for_timeout(280)
            aw = await pg.evaluate("""() => {
                const w = document.querySelector('.lzx-achwall');
                return w ? { show: w.classList.contains('show'), role: w.getAttribute('role'), modal: w.getAttribute('aria-modal'),
                             inside: !!(document.activeElement && document.activeElement.closest('.lzx-achwall')) } : null;
            }""")
            check("成就墙：Enter 打开并聚焦到墙内", aw and aw["show"] and aw["inside"], aw)
            check("成就墙：dialog 语义（role/aria-modal）", aw and aw["role"] == "dialog" and aw["modal"] == "true", aw)
            if aw and aw["show"]:
                for _ in range(8):
                    await pg.keyboard.press("Tab")
                inside = await pg.evaluate("!!(document.activeElement && document.activeElement.closest('.lzx-achwall'))")
                check("成就墙：Tab 焦点锁在墙内", inside)
                await pg.keyboard.press("Escape")
                await pg.wait_for_timeout(180)
                back = await pg.evaluate("()=>({show:document.querySelector('.lzx-achwall')?.classList.contains('show'),active:document.activeElement?.id})")
                check("成就墙：Esc 关闭并返回触发按钮", (not back["show"]) and back["active"] == "ach-toggle", back)

        # 3) 赞助二维码弹层
        if await pg.locator("#hero-sponsor").count():
            await pg.focus("#hero-sponsor")
            await pg.keyboard.press("Enter")
            await pg.wait_for_timeout(200)
            sp = await pg.evaluate("""() => { const m = document.getElementById('sponsor-modal');
                return { open: !!m && !m.hidden, role: m && m.getAttribute('role'), modal: m && m.getAttribute('aria-modal'), active: document.activeElement?.id }; }""")
            check("赞助弹层：Enter 打开并聚焦关闭按钮", sp["open"] and sp["active"] == "sponsor-close", sp)
            check("赞助弹层：dialog 语义", sp["role"] == "dialog" and sp["modal"] == "true", sp)
            if sp["open"]:
                for _ in range(4):
                    await pg.keyboard.press("Tab")
                inside = await pg.evaluate("!!(document.activeElement && document.activeElement.closest('#sponsor-modal'))")
                check("赞助弹层：Tab 焦点锁在弹层内", inside)
                await pg.keyboard.press("Escape")
                await pg.wait_for_timeout(180)
                back = await pg.evaluate("()=>({hidden:document.getElementById('sponsor-modal').hidden,active:document.activeElement?.id})")
                check("赞助弹层：Esc 关闭并返回触发按钮", back["hidden"] and back["active"] == "hero-sponsor", back)

        # 4) 手机菜单（390 宽）
        await pg.set_viewport_size({"width": 390, "height": 844})
        await pg.wait_for_timeout(300)
        if await pg.locator("#menu-toggle").is_visible():
            await pg.focus("#menu-toggle")
            await pg.keyboard.press("Enter")
            await pg.wait_for_timeout(260)
            mm = await pg.evaluate("""() => { const m = document.getElementById('mobile-menu');
                return { open: !!m && !m.classList.contains('hidden') && m.classList.contains('flex'),
                         role: m && m.getAttribute('role'), modal: m && m.getAttribute('aria-modal'),
                         inside: !!(document.activeElement && document.activeElement.closest('#mobile-menu')) }; }""")
            check("手机菜单：Enter 打开并聚焦到抽屉内", mm["open"] and mm["inside"], mm)
            check("手机菜单：dialog 语义（role/aria-modal）", mm["role"] == "dialog" and mm["modal"] == "true", mm)
            if mm["open"]:
                for _ in range(10):
                    await pg.keyboard.press("Tab")
                inside = await pg.evaluate("!!(document.activeElement && document.activeElement.closest('#mobile-menu'))")
                check("手机菜单：Tab 焦点锁在抽屉内", inside)
                await pg.keyboard.press("Escape")
                await pg.wait_for_timeout(220)
                back = await pg.evaluate("()=>({active:document.activeElement?.id, hidden:document.getElementById('mobile-menu').classList.contains('hidden')})")
                check("手机菜单：Esc 关闭并返回触发按钮", back["hidden"] and back["active"] == "menu-toggle", back)
    finally:
        await ctx.close()
    return results

def ensure_server(no_serve):
    try:
        urllib.request.urlopen(BASE + "load.html", timeout=1).read(1)
        return None
    except Exception:
        if no_serve:
            return None
    proc = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=str(ROOT),
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(28):
        time.sleep(0.25)
        try:
            urllib.request.urlopen(BASE + "load.html", timeout=0.5).read(1)
            return proc
        except Exception:
            pass
    proc.terminate()
    raise SystemExit(f"无法启动本地静态服务器（端口 {PORT}）")

async def main():
    args = sys.argv[1:]
    def has(f): return f in args
    def val(f):
        return args[args.index(f) + 1] if f in args and args.index(f) + 1 < len(args) else None
    only = val("--page")
    theme_arg = val("--theme")
    quick = has("--quick")
    if theme_arg:
        themes = [theme_arg]
    elif quick:
        themes = [DEFAULT_THEME]
    else:
        themes = THEMES
    pages = [p for p in PAGES if only is None or p[0].find(only) >= 0 or p[1].find(only) >= 0]
    if not pages:
        raise SystemExit(f"没有匹配的页面：{only}")
    keys = ["contrast", "names", "imgs", "aria", "dupIds", "overflow"]
    total = {k: 0 for k in keys}
    report = {}

    server = ensure_server(has("--no-serve"))
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
            mobile_only = has("--mobile-only")
            # 并发跑页面审计：每个审计大部分时间在等页面渲染/动画，串行纯粹浪费 CI 时间。
            # A11Y_JOBS / --jobs 控制并发度（默认 4，CI 上够用且不会互相抢 CPU 太多）。
            try:
                jobs_n = int(val("--jobs") or os.environ.get("A11Y_JOBS") or 4)
            except ValueError:
                jobs_n = 4
            sem = asyncio.Semaphore(max(1, jobs_n))

            tasks = []   # (key, 说明分组, 协程工厂)
            if not mobile_only:
                desktop = [(label, path, wait, boot, theme) for theme in themes for label, path, wait, boot in pages]
                print(f"== 桌面：{len(pages)} 页 × {len(themes)} 主题 (1280×900)　并发 {jobs_n}")
            else:
                desktop = []
            mob = []
            if not quick and not has("--no-mobile") and (not only or mobile_only):
                mob = [x for x in MOBILE_PAGES if only is None or x == only]
                print(f"== 手机：{len(mob)} 页 × {len(MOBILE_WIDTHS)} 宽度")

            order = []

            async def guarded(key, coro_factory):
                async with sem:
                    return key, await coro_factory()

            coros = []
            for label, path, wait, boot, theme in desktop:
                key = f"{label}@{theme}"
                order.append(key)
                coros.append(guarded(key, lambda l=label, p_=path, w=wait, bt=boot, t=theme: audit_one(b, l, p_, w, bt, t, 1280, 900)))
            for w in MOBILE_WIDTHS:
                for label in mob:
                    pg_info = next((x for x in PAGES if x[0] == label), None)
                    if not pg_info:
                        continue
                    _, path, wait, boot = pg_info
                    key = f"{label}@{w}"
                    order.append(key)
                    coros.append(guarded(key, lambda l=label, p_=path, w_=min(wait, 900), bt=boot, vw=w: audit_one(b, l, p_, w_, bt, DEFAULT_THEME, vw, 844, tag=f"@{vw}")))

            for key, res in await asyncio.gather(*coros):
                report[key] = res
            for key in order:
                report_line(key, report[key])
                for k in keys:
                    total[k] += len(report[key].get(k, []))

            kb_fail = 0
            if not has("--no-keyboard") and not only and not mobile_only:
                print("== 键盘焦点 / Esc / 焦点返回")
                kb = await keyboard_checks(b)
                kb_fail = sum(1 for _, ok, _ in kb if not ok)
            await b.close()
    finally:
        if server:
            server.terminate()
            try:
                server.wait(timeout=3)
            except Exception:
                server.kill()

    print("\n合计:", total, ("键盘失败: %d" % kb_fail) if kb_fail else "")
    with open(os.path.join(os.environ.get("OUT_DIR", "/tmp"), "a11y-report.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    bad = sum(total.values()) + kb_fail
    return 1 if bad else 0

raise SystemExit(asyncio.run(main()))
