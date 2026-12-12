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
            'card.reflex.desc': '反应力 · 手速 · 瞄准 · 序列记忆',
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
            'mines.hint': '左键揭开 · 右键或长按插旗 · 数字为周围雷数 · 点数字可快速展开',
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
            'card.reflex.desc': 'Reaction · click speed · aim · sequence',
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
            'mines.hint': 'Left click reveal · right click or long-press flag · numbers count nearby mines',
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
