/* 工具页双语层
   - 每页一个「中文原文 → 英文」字典，按文件名自动选表
   - 遍历文本节点 / placeholder / title / aria-label 做替换，切回中文靠原始快照还原
   - 页面 JS 里的动态文案用 TP('中文','English') 或 TP.set(el, '中文', 'English')
   - 语言跟站点一致（localStorage.lzx.lang），默认英文；切换时同步给父页面
*/
(function () {
    'use strict';

    var KEY = 'lzx.lang';
    var page = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');

    var DESK = {
        '桌面小工具 · LOOPZLX': 'Desk Tools · LOOPZLX',
        '打字测速、节拍器、帧率监视、CSS 渐变生成。都是本地算，不上传任何东西。': 'Typing speed, metronome, frame monitor, CSS gradients — all computed locally, nothing uploaded.',
        '打字测速': 'Typing',
        '节拍器': 'Metronome',
        '性能监视': 'Performance',
        'CSS 渐变': 'Gradients',
        '自定义': 'Custom',
        '英文': 'English',
        '换一篇': 'New text',
        '准备': 'Ready',
        '点这里开始打字，第一次按键开始计时': 'Start typing here — the clock starts on your first keystroke',
        '速度': 'Speed',
        '正确率': 'Accuracy',
        '进度': 'Progress',
        '历史最佳': 'Best',
        '中文按字/分统计，英文按 WPM（每 5 个字符算一个词）。打完自动结算。': 'Chinese counts characters per minute, English counts WPM (5 characters = 1 word). It settles as soon as you finish.',
        '开始': 'Start',
        '点拍测速': 'Tap tempo',
        '拍号': 'Signature',
        '重音': 'Accent',
        '音色': 'Tone',
        '首拍重音': 'Downbeat only',
        '每拍重音': 'Every beat',
        '无重音': 'None',
        '短促': 'Click',
        '木鱼': 'Wood',
        '电子': 'Beep',
        '用 WebAudio 前瞻调度，切后台也不会漂。点拍测速：连点几下取平均。': 'Scheduled ahead with WebAudio, so it stays steady in a background tab. Tap tempo averages your last few taps.',
        '开始测量': 'Start',
        '清空': 'Clear',
        '测量时保持页面可见，可以像平时一样滚动': 'Keep this page visible while measuring — scroll as usual',
        '空闲': 'Idle',
        '平均帧率': 'Avg FPS',
        '帧间隔中位数': 'Median frame',
        '95 百分位': '95th percentile',
        '超过 50ms': 'Frames > 50ms',
        '还没采样。': 'No samples yet.',
        '这块页面在干嘛': 'What this page does',
        '用 requestAnimationFrame 采样帧间隔，实时画最近 240 帧的间隔曲线。中位数反映常态流畅度，95 百分位和长帧次数反映卡顿。': 'Samples frame deltas with requestAnimationFrame and plots the last 240 frames live. The median shows typical smoothness; the 95th percentile and long-frame count show stutter.',
        '类型': 'Type',
        '线性': 'Linear',
        '径向': 'Radial',
        '锥形': 'Conic',
        '角度': 'Angle',
        '色标数': 'Stops',
        '复制 CSS': 'Copy CSS',
        '随机配色': 'Randomize'
    };

    var SPEED = {
        '网络测速 · LOOPZLX': 'Speed Test · LOOPZLX',
        '网络测速': 'Speed test',
        '按开发工具网络面板的方式跑：先量延迟与抖动，再分多线程拉下载、推上传，每个请求的耗时和速率都列在下面。': 'Runs the way a devtools network panel does: latency and jitter first, then parallel download and upload, with every request timed and listed below.',
        '节点信息读取中…': 'Reading node info…',
        '开始测速': 'Start test',
        '停止': 'Stop',
        '快速（5 秒）': 'Quick (5s)',
        '标准（8 秒）': 'Standard (8s)',
        '长测（20 秒）': 'Long (20s)',
        '约 20 秒，消耗 20–40 MB 流量': 'About 20s, 20–40 MB of data',
        '空闲': 'Idle',
        '下载': 'Download',
        '上传': 'Upload',
        '延迟': 'Latency',
        '抖动': 'Jitter',
        '丢包': 'Loss',
        '实时吞吐': 'Live throughput',
        '峰值 --': 'Peak --',
        '纵轴 Mbps，横轴秒。下载段为蓝，上传段为绿。': 'Y axis is Mbps, X axis is seconds. Download draws blue, upload draws green.',
        '请求明细': 'Requests',
        '0 个请求': '0 requests',
        '请求': 'Request',
        '状态': 'Status',
        '大小': 'Size',
        '耗时': 'Time',
        '速率': 'Rate',
        '耗时分布': 'Timing',
        '历史记录': 'History',
        '导出 JSON': 'Export JSON',
        '清空': 'Clear',
        '时间': 'Time',
        '节点': 'Node',
        '自定义下载地址（可选）': 'Custom download URL (optional)',
        '留空则使用默认测速端点；填一个大文件直链可测你自己的服务器': 'Leave empty for the default endpoint, or paste a direct link to a large file to test your own server',
        '默认端点由 Cloudflare 提供（speed.cloudflare.com），只测你到最近边缘节点的速率，不代表任何单一网站的速度。 自定义地址需要允许跨域（CORS），否则浏览器会拦掉，这是浏览器安全策略，不是页面问题。': 'The default endpoint is Cloudflare (speed.cloudflare.com): it measures your rate to the nearest edge node, not to any particular website. Custom URLs must allow CORS, otherwise the browser blocks them — that is a security policy, not a page bug.',
        '还没有记录': 'No records yet'
    };

    var SONGID = {
        '识歌 · LOOPZLX': 'Song ID · LOOPZLX',
        '识歌': 'Song ID',
        '录一段或扔个文件进来，交给云端指纹库去认。默认走 AudD，密钥只留在这台机器上。': 'Record a clip or drop a file and let a cloud fingerprint database name it. AudD by default; your key stays on this machine.',
        '① 平台': '① Provider',
        'AudD（默认）': 'AudD (default)',
        '未配置': 'Not configured',
        '已配置': 'Configured',
        '保存': 'Save',
        '现在填的是官方': "This is AudD's official",
        'token，每天只有 10 次，够试。长久用去': 'token — 10 calls a day, enough to try. For regular use, register free at',
        '免费注册，送 300 次（不要卡），之后 $5 / 1000 次。': 'and get 300 calls (no card), then $5 per 1000.',
        'ACRCloud 试用只有 14 天，但它是唯一对「哼唱」还比较宽容的。想用哼唱识别就留着这套配置。': 'ACRCloud trials last 14 days, but it is the only one that is tolerant of humming. Keep this config if you want humming recognition.',
        '② 录一段': '② Record a clip',
        '录音时长': 'Clip length',
        '6 秒': '6 seconds',
        '10 秒': '10 seconds',
        '15 秒': '15 seconds',
        '开始录音': 'Start recording',
        '试听': 'Preview',
        '识别这段': 'Identify',
        '待命': 'Standby',
        '最好直接录「正在播放的原曲」——音箱外放、手机放歌都行。人自己哼的调子，AudD 基本认不出（它就是干录音匹配的）。': 'Best results come from recording the actual track playing — a speaker or another phone is fine. AudD barely recognises humming; it matches recordings.',
        '③ 或者扔个文件': '③ Or drop a file',
        '选择音频 / 视频文件': 'Choose audio / video file',
        '支持 mp3 / wav / m4a / mp4，只分析前 12 秒': 'mp3 / wav / m4a / mp4 supported, only the first 12 seconds are analysed',
        '④ 结果': '④ Result',
        '还没识别过。': 'Nothing identified yet.',
        '原始返回': 'Raw response',
        '录好了': 'Recorded',
        '麦克风不可用': 'Microphone unavailable',
        '录音中…': 'Recording…',
        '转成 16kHz 单声道…': 'Converting to 16kHz mono…',
        '解析中…': 'Parsing…',
        '上传': 'Uploading',
        '等云端比对…': 'waiting for the cloud match…',
        '出错了': 'Something went wrong',
        '没识别成功': 'Identification failed',
        '没认出这首歌': 'No match found',
        '还没配 ACRCloud': 'ACRCloud is not configured yet',
        '补上 host / access key / access secret 再点保存。': 'Fill in host / access key / access secret, then hit save.',
        '认出来了但没曲目信息': 'Matched, but no track metadata',
        '返回里没有 music 字段': 'The response has no music field',
        '无封面': 'No cover',
        '未知曲名': 'Unknown title',
        '未知艺人': 'Unknown artist',
        '网易云': 'NetEase',
        'QQ 音乐': 'QQ Music',
        '识别这段': 'Identify',
        '拿不到麦克风': 'Cannot access the microphone'
    };

    var DICTS = { desk: DESK, speed: SPEED, songid: SONGID };
    var dict = DICTS[page];
    if (!dict) return;

    var lang = readLang();
    var origText = new WeakMap();   // textNode -> 原文
    var origAttr = new WeakMap();   // el -> {attr: 原文}
    var pairs = new Map();          // el -> [zh, en]

    function readLang() {
        try { return localStorage.getItem(KEY) === 'zh' ? 'zh' : 'en'; } catch (e) { return 'en'; }
    }
    function norm(s) { return s.replace(/\s+/g, ' ').trim(); }

    function walk(root) {
        if (!root) return;
        var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        var n;
        while ((n = tw.nextNode())) nodeText(n);
        if (root.querySelectorAll) {
            var list = root.querySelectorAll('[placeholder],[title],[aria-label]');
            for (var i = 0; i < list.length; i++) elAttrs(list[i]);
        }
        if (root.nodeType === 1) elAttrs(root);
    }

    function skipNode(n) {
        var p = n.parentNode;
        if (!p) return true;
        var tag = p.nodeName;
        return tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE' || tag === 'PRE' || p.isContentEditable;
    }

    function nodeText(n) {
        if (skipNode(n)) return;
        var raw = n.nodeValue;
        if (!raw || !/\S/.test(raw)) return;
        if (lang === 'zh') {
            var saved = origText.get(n);
            if (saved != null && saved !== raw) { n.nodeValue = saved; origText.delete(n); }
            return;
        }
        var key = norm(raw);
        var en = dict[key];
        if (!en) return;
        var lead = /^\s/.test(raw) ? ' ' : '';
        var tail = /\s$/.test(raw) ? ' ' : '';
        var out = lead + en + tail;
        if (raw !== out) {
            if (!origText.has(n)) origText.set(n, raw);
            n.nodeValue = out;
        }
    }

    function elAttrs(el) {
        if (!el || !el.getAttribute) return;
        var store = origAttr.get(el) || {};
        ['placeholder', 'title', 'aria-label'].forEach(function (a) {
            if (!el.hasAttribute(a)) return;
            var cur = el.getAttribute(a);
            if (lang === 'zh') {
                if (store[a] != null) { el.setAttribute(a, store[a]); delete store[a]; }
                return;
            }
            var en = dict[norm(cur)];
            if (!en || cur === en) return;
            store[a] = cur;
            el.setAttribute(a, en);
        });
        origAttr.set(el, store);
    }

    function applyPairs() {
        pairs.forEach(function (v, el) {
            var t = lang === 'zh' ? v[0] : v[1];
            if (el.textContent !== t) el.textContent = t;
        });
    }

    function apply() {
        document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
        walk(document.body);
        applyPairs();
        var t = document.querySelector('title');
        if (t) nodeText(t.firstChild);
    }

    function setLang(next, notifyParent) {
        lang = next === 'zh' ? 'zh' : 'en';
        try { if (window.parent === window) localStorage.setItem(KEY, lang); } catch (e) {}
        apply();
        syncButtons();
        window.dispatchEvent(new CustomEvent('tp-lang', { detail: lang }));
        if (notifyParent && window.parent !== window) {
            try { parent.postMessage({ type: 'lzx-tools-request-lang', lang: lang }, '*'); } catch (e) {}
        }
    }

    /* ---------- 切换按钮 ---------- */
    var btn = null;
    function buildUI() {
        var css = document.createElement('style');
        css.textContent = '#tp-lang{position:fixed;top:10px;right:10px;z-index:60;display:flex;gap:2px;padding:3px;' +
            'background:color-mix(in srgb,var(--text-main, #fff) 8%,var(--bg-base, #111));border:1px solid var(--glass-border, rgba(255,255,255,.16));' +
            'border-radius:999px;font:600 11px/1 Inter,sans-serif;letter-spacing:.04em;backdrop-filter:blur(8px)}' +
            '#tp-lang button{cursor:pointer;border:0;background:none;color:var(--text-muted,#9aa3b2);padding:5px 9px;border-radius:999px;font:inherit;transition:color .15s,background .15s}' +
            '#tp-lang button.on{background:var(--primary, #7c5cff);color:var(--bg-base, #111)}' +
            'body.tp header{padding-right:86px}' +
            '@media (max-width:640px){body.tp header{padding-right:78px}#tp-lang{top:8px;right:8px}}';
        document.head.appendChild(css);

        btn = document.createElement('div');
        btn.id = 'tp-lang';
        btn.setAttribute('role', 'group');
        btn.setAttribute('aria-label', 'Language');
        btn.innerHTML = '<button data-l="zh" type="button">中</button><button data-l="en" type="button">EN</button>';
        document.body.appendChild(btn);
        btn.addEventListener('click', function (e) {
            var b = e.target.closest('button[data-l]');
            if (!b) return;
            if (b.dataset.l === lang) return;
            setLang(b.dataset.l, true);
        });
        syncButtons();
    }
    function syncButtons() {
        if (!btn) return;
        Array.prototype.forEach.call(btn.children, function (b) {
            b.classList.toggle('on', b.dataset.l === lang);
        });
    }

    /* 页面 JS 里的动态文案 */
    window.TP = function (zh, en) { return lang === 'zh' ? zh : en; };
    window.TP.set = function (el, zh, en) {
        if (!el) return;
        pairs.set(el, [zh, en]);
        var t = lang === 'zh' ? zh : en;
        if (el.textContent !== t) el.textContent = t;
    };
    window.TP.lang = function () { return lang; };
    window.TP.setLang = function (l) { setLang(l, true); };
    window.TP.onChange = function (fn) {
        window.addEventListener('tp-lang', function (e) { fn(e.detail); });
    };

    /* 父页面（Tools 覆盖层）传语言 */
    window.addEventListener('message', function (e) {
        var d = e.data || {};
        if (d.type === 'lzx-vpn-lang') setLang(d.lang === 'zh' ? 'zh' : 'en', false);
    });

    /* 先按当前语言刷一遍，再监听后续 DOM 变化（工具页大量内容由 JS 渲染） */
    function boot() {
        buildUI();
        apply();
        var pending = 0;
        var mo = new MutationObserver(function () {
            if (lang !== 'en' || pending) return;
            pending = requestAnimationFrame(function () { pending = 0; walk(document.body); applyPairs(); });
        });
        mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();