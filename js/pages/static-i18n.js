/* 静态内容页（作品 / 开源许可）双语：data-i 键 + localStorage.lzx.lang，默认英文
   用法：<body data-page="projects">，脚本末尾自带语言切换按钮 #st-lang 的绑定 */
(function () {
    'use strict';
    var D = {
        projects: {
            zh: {
                title: '作品 · Projects · LOOPZLX',
                desc: 'LOOPZLX 的作品：osu! 复刻、GameHub、Celeste 复刻与编辑器、Tools 工具箱、Blog。',
                'nav.home': '← 主页', 'pj.title': '作品 / Projects',
                'pj.intro': '全部是纯静态、无构建框架、无外部 CDN 的网页应用。在主页终端输入下面的指令即可打开。',
                'pj.osu': 'osu! 复刻', 'pj.osu.d': '支持 std / taiko / catch / mania，导入 .osz，按原版公式还原 AR / CS / 堆叠 / 连击色，含回放与排行。',
                'pj.gh': 'GameHub', 'pj.gh.d': '2048、贪吃蛇、扫雷，统一计分条与存档，手机端可玩，成绩进存档码。',
                'pj.ce': 'Celeste 复刻 + 编辑器', 'pj.ce.d': '可玩关卡、自制关卡编辑器、关卡分享链接，竖屏手机布局。',
                'pj.tools': 'Tools 工具箱', 'pj.tools.d': 'VPN 节点管理器、综合工具箱、局域网分享，全部本地运行。',
                'pj.blog': 'Blog', 'pj.blog.d': 'Markdown 文章、GitHub Issues 评论、站长后台、搜索、归档、RSS；Swiss 主题。',
                'pj.open': '打开 Blog →', 'pj.save': '存档码', 'pj.save.d': '把全站进度压成一串文本（可加密、可合并），换设备不丢。',
                'pj.wiki': '看 Wiki →', 'pj.more': '更多 ▸ Tools'
            },
            en: {
                title: 'Projects · LOOPZLX',
                desc: 'What LOOPZLX builds: an osu! clone, GameHub, a Celeste clone with level editor, the Tools box and the blog.',
                'nav.home': '← Home', 'pj.title': 'Projects',
                'pj.intro': 'Everything is a static web app: no build step, no framework, no external CDN. Type the command below in the home terminal to open it.',
                'pj.osu': 'osu! clone', 'pj.osu.d': 'std / taiko / catch / mania, .osz import, AR / CS / stacking / combo colours from the original formulas, replays and a local board.',
                'pj.gh': 'GameHub', 'pj.gh.d': '2048, snake and minesweeper with one shared score bar and saves; playable on phones, scores go into the save code.',
                'pj.ce': 'Celeste clone + editor', 'pj.ce.d': 'Playable levels, a level editor and share links, portrait phone layout.',
                'pj.tools': 'Tools', 'pj.tools.d': 'VPN node manager, utility suite and LAN share, all running locally.',
                'pj.blog': 'Blog', 'pj.blog.d': 'Markdown posts, GitHub Issues comments, an admin desk, search, archive and RSS; Swiss theme.',
                'pj.open': 'Open the blog →', 'pj.save': 'Save code', 'pj.save.d': 'Compresses all progress into one text string (encryptable, mergeable) so nothing is lost when you switch devices.',
                'pj.wiki': 'Read the wiki →', 'pj.more': 'More ▸ Tools'
            }
        },
        licenses: {
            zh: {
                title: '开源许可 · Licenses · LOOPZLX',
                desc: 'LOOPZLX 使用的第三方库与字体及其许可证。',
                'nav.home': '← 主页', 'lic.title': '开源许可 / Licenses',
                'lic.intro': '站点没有使用任何外部 CDN：下列库与字体全部随站点分发，版本由构建脚本从文件头读取。音乐的版权归原作者所有，仅作个人展示。',
                'lic.name': '名称', 'lic.ver': '版本', 'lic.lic': '许可证', 'lic.file': '文件'
            },
            en: {
                title: 'Licenses · LOOPZLX',
                desc: 'Third-party libraries and fonts used by LOOPZLX, with their licenses.',
                'nav.home': '← Home', 'lic.title': 'Licenses',
                'lic.intro': 'No external CDN is used: every library and font below is served from this site, and versions are read from each file header by a build script. Music remains the property of its original authors and is shown for personal use only.',
                'lic.name': 'Name', 'lic.ver': 'Version', 'lic.lic': 'License', 'lic.file': 'File'
            }
        }
    };

    var page = document.body.getAttribute('data-page') || 'projects';
    var lang = 'en';
    try { lang = localStorage.getItem('lzx.lang') === 'zh' ? 'zh' : 'en'; } catch (e) {}

    function t(k) {
        var d = D[page] || {};
        return (d[lang] && d[lang][k]) || (d.zh && d.zh[k]) || '';
    }

    function apply() {
        document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
        document.title = t('title') || document.title;
        var md = document.querySelector('meta[name="description"]');
        if (md && t('desc')) md.setAttribute('content', t('desc'));
        document.querySelectorAll('[data-i]').forEach(function (el) {
            var s = t(el.getAttribute('data-i'));
            if (s) el.textContent = s;
        });
        var btn = document.getElementById('st-lang');
        if (btn) btn.textContent = lang === 'en' ? '中文' : 'EN';
    }

    function boot() {
        apply();
        var btn = document.getElementById('st-lang');
        if (btn) btn.addEventListener('click', function () {
            lang = lang === 'en' ? 'zh' : 'en';
            try { localStorage.setItem('lzx.lang', lang); } catch (e) {}
            apply();
        });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
