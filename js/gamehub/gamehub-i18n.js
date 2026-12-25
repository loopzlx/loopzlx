/* gamehub-i18n.js —— GameHub 中英切换（所有游戏共用一份字典，存 localStorage gh_lang） */
(function () {
    'use strict';

    var GH = window.GH = window.GH || {};
    var KEY = 'gh_lang';

    var DICT = {
        zh: {
            'top.home': '← 主页',
            'top.menu': '← 菜单',
            'top.lang': 'EN',
            'hub.hero': '选择一台街机',
            'hub.select': '选择一个游戏',
            'card.2048.desc': '滑动合并数字 · 支持撤销',
            'card.mines.desc': '三种难度 · 左键揭 / 右键旗',
            'card.snake.desc': '经典贪吃蛇 · 越吃越快',
            'card.brain.desc': '数字华容道 · 舒尔特方格 · 记忆翻牌',
            'card.reflex.desc': '反应力 · 手速 · 序列记忆',
            'card.rank.desc': '排行榜 · GitHub 登录记录成绩', 'rank.pick': '选择榜单', 'rank.note': '只有登录 GitHub 才会记录成绩；每人每榜仅保留最佳一条。成绩由浏览器上报，仅供好友间娱乐。',
            'card.osu.desc': '四模式音游内核 · 导入 .osz · 回放 / 判定 / 榜单',
            'card.celeste.desc': '蔚蓝手感复刻 · 冲刺 / 墙跳',
            'card.toy.celeste.desc': 'B站 toy 官方页 · 我在B站玩蔚蓝 速通版 · 页内直接玩',
            'card.toy.rhythm.desc': 'B站 toy 官方页 · 节奏术力口 · 下落式音游',
            'toy.group': '官方页内嵌 · 需要联网',
            'toy.hint': '手机建议横屏 · 首次加载约 5–10 秒',
            'toy.reload': '↻ 重载',
            'toy.full': '⛶ 全屏',
            'toy.open': '↗ 新标签',
            'toy.back': '← 返回',
            'toy.loading': '正在把 B 站的游戏拉进来…',
            'toy.loadingTip': '首次加载要拉 B 站的资源，5–10 秒是正常的',
            'toy.openNow': '还是白屏？在新标签打开',
            'toy.unlock': '🔓 解锁',
            'unlock.title': '被「三连」拦住了？',
            'unlock.why': '这里加载的是 B 站自己的页面，跨域 iframe 里插不进脚本（浏览器同源策略），所以绕过只能发生在你的浏览器这侧：装一个油猴脚本，之后打开任何 Toy 都直接进。',
            'unlock.s1': '装 Tampermonkey（桌面 Chrome / Edge；安卓用 Kiwi 或 Lemur；iOS 用 App Store 的 Userscripts 扩展）',
            'unlock.s2': '打开下面的脚本地址，点安装',
            'unlock.s3': '回到这个页面刷新，右上角出现绿色标记就是生效了',
            'unlock.install': '安装脚本 ↗',
            'unlock.repo': '脚本仓库 ↗',
            'unlock.note': '脚本由第三方作者维护（关注 / 三连 / 充电 / 登录态一起解），本站只做说明与跳转，不托管也不修改它。',
            'unlock.advTitle': '临时解锁：控制台脚本（桌面，刷新即失效）',
            'unlock.advTip': '点上方「新标签」在浏览器里打开 toy → F12 打开控制台 → 左上角的上下文下拉选到 bilibilitoy.com 那个 frame（不是 bilibili.com）→ 粘贴下面这段 → 回车。',
            'unlock.copy': '复制脚本',
            'unlock.copied': '已复制',


            'toy.credit': '游戏由哔哩哔哩 toy 官方提供并托管，本站只做页面内嵌，版权归原作者与 B 站所有。',
            'card.wasm.desc': '加载 WebAssembly 游戏 · PvZ / 自带 zip',
            'wasm.state': '状态',
            'wasm.size': '体积',
            'wasm.choose': '▤ 换一个',
            'wasm.reload': '↻ 重载',
            'wasm.full': '⛶ 全屏',
            'wasm.stop': '■ 停止',
            'wasm.title': 'WASM 街机',
            'wasm.sub': 'WebAssembly 游戏跑在 iframe 里 · 文件不上传',
            'wasm.presets': '内置预设',
            'wasm.presetMeta': '社区引擎 · 自备 main.pak',
            'wasm.dropSub': '也可以直接拖进来 · 本机起虚拟文件服务',
            'wasm.pvzNote': 'PvZ 用的是社区 WASM 重写引擎（PvZ-Portable），引擎本身不含游戏资源：需要你自己从正版《植物大战僵尸 年度版》里拿出 main.pak 和 properties/ 目录，在加载后的页面里导入。存档存在你浏览器本地。',
            'wasm.own': '载入自己的游戏',
            'wasm.loadUrl': '载入 URL',
            'wasm.pickZip': '选择 zip / 文件夹',
            'wasm.zipTip': 'Emscripten 打包目录压成 zip 丢进来即可：本站用 Service Worker 在本地起一个虚拟文件服务，游戏按原路径取 .wasm / .data / 贴图。',
            'wasm.recent': '最近玩过（存在本机 IndexedDB）',
            'wasm.last': '上次玩的',
            'wasm.warn': '只加载你自己信任的游戏包：本站同源运行，包里的脚本能读到本站 localStorage。',
            'wasm.hint': '音游 / 塔防这类大一点的 WASM 包首次加载要十几秒（wasm 编译 + 资源落盘）；手机建议点「全屏」。',
            'wasm.readyTitle': '挑一个游戏开始',
            'wasm.readyTip': '选个预设、贴个链接，或把 zip 拖进来',
            'wasm.openTab': '↗ 新标签打开',
            'wasm.loading': '正在加载…',
            'wasm.slow': '还在加载 / 可能不允许内嵌',
            'wasm.slowTip': 'WASM 首次编译比较慢；一直黑屏就点下面的「新标签打开」',
            'wasm.unzip': '正在解压…',
            'wasm.mount': '正在挂载虚拟文件…',
            'common.score': '得分',
            'common.best': '最高',
            'common.time': '用时',
            'common.mines': '剩余雷',
            'common.undo': '↺ 撤销',
            'common.new': '新局',
            'common.pause': '暂停',
            'common.resume': '继续',
            'common.restart': '重开',
            '2048.over': '无法再移动',
            '2048.newGame': '新的一局',
            '2048.hint': '在屏幕任意位置滑动 / 方向键或 WASD / 鼠标拖拽',
            'mines.easy': '初级 9×9 · 10',
            'mines.medium': '中级 16×16 · 40',
            'mines.hard': '高级 16×30 · 99',
            'mines.boom': '踩雷了',
            'mines.cleared': '全部清空',
            'mines.again': '再来一局',
            'mines.hint': '轻点/左键揭开 · 长按/右键插旗 · 数字为周围雷数 · 点数字可快速展开',
            'snake.over': '游戏结束',
            'snake.again': '再来一局',
            'snake.win': '满屏通关 · ',
            'snake.hint': '整屏滑动 / 方向键或 WASD / 点击转向 · 空格暂停',
            'toast.newgame': '新的一局',
            'toast.undo': '已撤销',
            'toast.nohistory': '没有可撤销的步骤',
            'toast.paused': '已暂停',
            'toast.resume': '继续',
            'toast.reached': '达成 2048',
            'toast.restart': '已重开',
            'over.prefix': '游戏结束 · ',
            'over.moves': '无法再移动 · '
        },
        en: {
            'top.home': '← HOME',
            'top.menu': '← MENU',
            'top.lang': '中文',
            'hub.hero': 'SELECT A CABINET',
            'hub.select': 'SELECT A GAME',
            'card.2048.desc': 'Merge numbers by sliding · undo',
            'card.mines.desc': 'Three levels · click reveal / right-click flag',
            'card.snake.desc': 'Classic snake · speeds up as you grow',
            'card.brain.desc': '15-puzzle · Schulte table · memory match',
            'card.reflex.desc': 'Reaction · click speed · sequence',
            'card.rank.desc': 'Leaderboards · sign in with GitHub', 'rank.pick': 'Board', 'rank.note': 'Scores are recorded only when signed in with GitHub; one best entry per player per board. Reported by the browser, for fun only.',
            'card.osu.desc': 'Four-mode rhythm kernel · .osz import · replays / judgement / boards',
            'card.celeste.desc': 'Celeste-style physics · dash / wall jump',
            'card.toy.celeste.desc': 'Bilibili Toy official page · Celeste Speedrun, playable inline',
            'card.toy.rhythm.desc': 'Bilibili Toy official page · Rhythm VOCALOID rhythm game',
            'toy.group': 'Embedded official page · online required',
            'toy.hint': 'Landscape on phone · first load 5–10s',
            'toy.reload': '↻ RELOAD',
            'toy.full': '⛶ FULLSCREEN',
            'toy.open': '↗ NEW TAB',
            'toy.back': '← BACK',
            'toy.loading': 'Pulling the Bilibili game in…',
            'toy.loadingTip': 'First load pulls assets from Bilibili — 5–10s is normal.',
            'toy.openNow': 'Still blank? Open it in a new tab',
            'toy.unlock': '🔓 Unlock',
            'unlock.title': 'Blocked by the follow / triple-action gate?',
            'unlock.why': 'This frame loads Bilibili\'s own page. Cross-origin iframes cannot be scripted from here (same-origin policy), so the bypass has to run in your browser: install a userscript once and every Toy opens straight away.',
            'unlock.s1': 'Install Tampermonkey (Chrome / Edge on desktop; Kiwi or Lemur on Android; the Userscripts extension on iOS)',
            'unlock.s2': 'Open the script link below and hit install',
            'unlock.s3': 'Reload this page — a green badge at the top right means it is active',
            'unlock.install': 'Install script ↗',
            'unlock.repo': 'Script repo ↗',
            'unlock.note': 'Maintained by a third-party author (follows, triple actions, charge and login all at once). This site only explains and links to it — it is not hosted or modified here.',
            'unlock.advTitle': 'Quick unlock: console snippet (desktop, until reload)',
            'unlock.advTip': 'Open the toy in a new tab → F12 → in the console frame dropdown pick the bilibilitoy.com frame (not bilibili.com) → paste the snippet → Enter.',
            'unlock.copy': 'Copy snippet',
            'unlock.copied': 'Copied',


            'toy.credit': 'Hosted by Bilibili Toy; embedded here only. All rights belong to the original creators and Bilibili.',
            'card.wasm.desc': 'Run WebAssembly games · PvZ / your own zip',
            'wasm.state': 'STATE',
            'wasm.size': 'SIZE',
            'wasm.choose': '▤ CHANGE',
            'wasm.reload': '↻ RELOAD',
            'wasm.full': '⛶ FULL',
            'wasm.stop': '■ STOP',
            'wasm.title': 'WASM ARCADE',
            'wasm.sub': 'WebAssembly games run in an iframe · nothing is uploaded',
            'wasm.presets': 'BUILT-IN PRESETS',
            'wasm.presetMeta': 'community engine · bring main.pak',
            'wasm.dropSub': 'or drop it here — files served locally',
            'wasm.pvzNote': 'PvZ runs the community WASM engine PvZ-Portable, which ships no game data: drop in main.pak and the properties/ folder from your own legit Plants vs. Zombies GOTY copy on the page it loads. Saves stay in your browser.',
            'wasm.own': 'LOAD YOUR OWN',
            'wasm.loadUrl': 'LOAD URL',
            'wasm.pickZip': 'PICK ZIP / FOLDER',
            'wasm.zipTip': 'Zip an Emscripten build folder and drop it here: a Service Worker serves it as a virtual file system, so the game can fetch .wasm / .data / textures by their original paths.',
            'wasm.recent': 'RECENT (stored in local IndexedDB)',
            'wasm.last': 'PICK UP',
            'wasm.warn': 'Only load packs you trust: they run on this origin and can read site localStorage.',
            'wasm.hint': 'Bigger WASM builds (rhythm, tower defence) take 10-20s on first load while wasm compiles; use FULL on mobile.',
            'wasm.readyTitle': 'PICK A GAME',
            'wasm.readyTip': 'Pick a preset, paste a link, or drop a zip',
            'wasm.openTab': '↗ OPEN IN TAB',
            'wasm.loading': 'LOADING…',
            'wasm.slow': 'STILL LOADING / EMBED MAY BE BLOCKED',
            'wasm.slowTip': 'First WASM compile is slow; if it stays black, open it in a new tab.',
            'wasm.unzip': 'UNZIPPING…',
            'wasm.mount': 'MOUNTING VIRTUAL FILES…',
            'common.score': 'SCORE',
            'common.best': 'BEST',
            'common.time': 'TIME',
            'common.mines': 'MINES',
            'common.undo': '↺ UNDO',
            'common.new': 'NEW',
            'common.pause': 'PAUSE',
            'common.resume': 'RESUME',
            'common.restart': 'RESTART',
            '2048.over': 'NO MORE MOVES',
            '2048.newGame': 'NEW GAME',
            '2048.hint': 'Swipe anywhere / arrow keys or WASD / mouse drag',
            'mines.easy': 'EASY 9×9 · 10',
            'mines.medium': 'MEDIUM 16×16 · 40',
            'mines.hard': 'HARD 16×30 · 99',
            'mines.boom': 'BOOM',
            'mines.cleared': 'CLEARED',
            'mines.again': 'PLAY AGAIN',
            'mines.hint': 'Tap / left-click reveal · long-press / right-click flag · numbers count nearby mines · tap a number to chord',
            'snake.over': 'GAME OVER',
            'snake.again': 'PLAY AGAIN',
            'snake.win': 'BOARD FULL · ',
            'snake.hint': 'Swipe anywhere / arrow keys or WASD / click to steer · space pauses',
            'toast.newgame': 'NEW GAME',
            'toast.undo': 'UNDO',
            'toast.nohistory': 'NO HISTORY',
            'toast.paused': 'PAUSED',
            'toast.resume': 'RESUME',
            'toast.reached': '2048 REACHED',
            'toast.restart': 'RESTART',
            'over.prefix': 'GAME OVER · ',
            'over.moves': 'NO MORE MOVES · '
        }
    };

    var I = GH.i18n = {};
    var cur = 'zh';

    /* 站点语言是唯一真相：lzx.lang（main.js 写入）→ 导航栏 active 键 → <html lang>，缺省英文 */
    function siteLang() {
        try {
            var saved = window.localStorage.getItem('lzx.lang');
            if (saved === 'zh' || saved === 'en') return saved;
        } catch (e) {}
        var active = document.querySelector('.lang-btn.active');
        if (active) {
            var l = active.getAttribute('data-lang');
            if (l === 'zh' || l === 'en') return l;
            var txt = (active.textContent || '').toLowerCase();
            if (/en/.test(txt)) return 'en';
            if (/中|zh/.test(txt)) return 'zh';
        }
        var htmlLang = (document.documentElement.lang || '').toLowerCase();
        return htmlLang.indexOf('zh') === 0 ? 'zh' : 'en';
    }

    I.load = function () {
        /* 不再单独记 gh_lang：以前独立存会残留中文，导致站点英文而 GameHub 中文 */
        try { window.localStorage.removeItem(KEY); } catch (e) {}
        cur = siteLang();
        I.apply();
        /* DOM 可能刚注入，下一帧再刷一遍，保证首屏文案和语言一致 */
        setTimeout(function () { I.apply(); }, 0);
        return cur;
    };

    I.lang = function () { return cur; };

    I.t = function (key) {
        var d = DICT[cur] || DICT.zh;
        if (d[key] != null) return d[key];
        return (DICT.zh[key] != null ? DICT.zh[key] : key);
    };

    I.set = function (lang) {
        cur = (lang === 'en') ? 'en' : 'zh';
        try { window.localStorage.setItem(KEY, cur); } catch (e) {}
        I.apply();
        if (GH.G2048 && GH.G2048.onLang) GH.G2048.onLang();
        if (GH.Mines && GH.Mines.onLang) GH.Mines.onLang();
        if (GH.Snake && GH.Snake.onLang) GH.Snake.onLang();
    };

    /* 顶栏语言键 = 切站点语言，让全站（含 GameHub）一起变 */
    I.toggle = function () {
        var l = cur === 'zh' ? 'en' : 'zh';
        var btn = document.querySelector('.lang-btn[data-lang="' + l + '"]');
        if (btn) { btn.click(); return; }
        I.set(l);
    };
    window.addEventListener('lzx-language-change', function () { I.load(); });

    /* 静态文本（data-i18n）与属性（data-i18n-ph / data-i18n-title） */
    I.apply = function () {
        /* 用 document 作用域，避免 getElementById 拿到占位节点 */
        var nodes = document.querySelectorAll('#gamehub-app [data-i18n]');
        Array.prototype.forEach.call(nodes, function (n) {
            n.textContent = I.t(n.getAttribute('data-i18n'));
        });
        var ph = document.querySelectorAll('#gamehub-app [data-i18n-title]');
        Array.prototype.forEach.call(ph, function (n) {
            n.setAttribute('title', I.t(n.getAttribute('data-i18n-title')));
        });
        var btn = document.getElementById('gh-lang');
        if (btn) {
            btn.textContent = I.t('top.lang');
            btn.setAttribute('title', cur === 'zh' ? 'Switch to English' : '切换为中文');
        }
    };

    GH.t = function (k) { return I.t(k); };
})();
