"""无障碍体检：对比度 + 可访问名 + 图片 alt + aria-hidden 焦点 + 重复 id

用 Chromium 真跑页面，拿 getComputedStyle 的最终颜色（站点用的是 oklab()，
普通 rgb 解析会得出假值），用 canvas 取像素换算成真正的 sRGB 再算对比度。

用法：
    CHROMIUM=/usr/local/bin/chromium python3 tools/a11y-audit.py
    python3 tools/a11y-audit.py --page html/tools/toolkit.html
"""
import asyncio, os, sys, json
from playwright.async_api import async_playwright

PORT = os.environ.get("PORT", "8770")
BASE = f"http://localhost:{PORT}/"

PAGES = [
    ("home", "load.html", 7000),
    ("toolkit", "html/tools/toolkit.html", 2500),
    ("ascii", "html/tools/ascii.html", 2500),
    ("wiki", "html/wiki/wiki.html?t=dark&lang=en", 2500),
    ("blog", "blog/index.html", 2500),
    ("changelog", "html/changelog/changelog.html", 1800),
    ("404", "404.html", 1200),
]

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
      // 从最里层往外合成
      for (let i = 0; i < stack.length; i++) {
        const c = stack[i];
        acc = [c[0] * c[3] + acc[0] * (1 - c[3]), c[1] * c[3] + acc[1] * (1 - c[3]), c[2] * c[3] + acc[2] * (1 - c[3]), 1];
      }
      return acc;
    }
    function visible(el) {
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || +st.opacity === 0) return false;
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
  const A = window.__a11y, out = { contrast: [], names: [], imgs: [], aria: [], dupIds: [] };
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
      const st = getComputedStyle(el);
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
  return out;
}
"""

async def main():
    only = None
    theme = None
    if "--theme" in sys.argv:
        theme = sys.argv[sys.argv.index("--theme") + 1]
    if "--page" in sys.argv:
        only = sys.argv[sys.argv.index("--page") + 1]
    pages = [p for p in PAGES if only is None or p[1].startswith(only)]
    total = {"contrast": 0, "names": 0, "imgs": 0, "aria": 0, "dupIds": 0}
    report = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=(os.environ.get("CHROMIUM") or None), args=["--no-sandbox"])
        for label, path, wait in pages:
            ctx = await b.new_context(viewport={"width": 1280, "height": 900})
            pg = await ctx.new_page()
            await pg.add_init_script("localStorage.setItem('lzx.lang','en')")
            if theme:
                await pg.add_init_script("localStorage.setItem('theme','%s')" % theme)
            await pg.goto(BASE + path)
            await pg.wait_for_timeout(wait)
            try:
                await pg.evaluate("document.querySelectorAll('#preloader,#lzx-boot').forEach(e=>e.remove())")
            except Exception:
                pass
            await pg.evaluate(HELPERS)
            res = await pg.evaluate(SCAN)
            report[label + ("@" + theme if theme else "")] = res
            n = sum(len(v) for v in res.values())
            print(f"\n== {label} ({path}) — {n} 处")
            for k in ("contrast", "names", "imgs", "aria", "dupIds"):
                for item in res[k][:6]:
                    print(f"  [{k}] " + json.dumps(item, ensure_ascii=False)[:170])
                if len(res[k]) > 6:
                    print(f"  [{k}] …还有 {len(res[k]) - 6} 处")
                total[k] += len(res[k])
            await ctx.close()
        await b.close()
    print("\n合计:", total)
    with open(os.path.join(os.environ.get("OUT_DIR", "/tmp"), "a11y-report.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    return 0

raise SystemExit(asyncio.run(main()))