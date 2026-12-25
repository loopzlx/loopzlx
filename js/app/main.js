(function () {
    'use strict';

    const themes = ['theme-cyber', 'theme-sweet-pink', 'theme-sunset', 'theme-ocean', 'theme-paper', 'theme-brutal'];
    /* 7.42：主题收到 5 个，旧存档里的 hacker/sneaker/synthwave 统一回落到 cyber */
    /* theme 存的可能是 'auto'：跟随系统深浅，浅色系统给 SWISS、深色给 CYBER */
    const prefersLight = () => !!(window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches);
    const resolveTheme = (v) => (v === 'auto' ? (prefersLight() ? 'theme-paper' : 'theme-cyber') : v);
    const storedTheme = localStorage.getItem('theme');
    let themeMode = storedTheme === 'auto' ? 'auto' : (themes.includes(storedTheme) ? storedTheme : 'theme-cyber');
    let currentTheme = resolveTheme(themeMode);
    let currentLang = 'en';

    let progress = 0;
    const progressBar = document.getElementById('load-progress');
    const percentText = document.getElementById('load-percent');
    const preloader = document.getElementById('preloader');
    if (progressBar && percentText) {
        let finished = false;
        const finish = () => {
            if (finished) return;
            finished = true;
            progressBar.style.width = '100%';
            percentText.textContent = '100%';
            if (preloader) preloader.classList.add('hidden');
        };
        const loadInterval = setInterval(() => {
            progress += Math.random() * 17 + 5;
            const complete = document.readyState === 'complete';
            /* 页面（含字体/图片）没加载完先停在 92%，但不再无限等 */
            if (!complete && progress > 92) progress = 92;
            if (progress >= 100 || complete) { clearInterval(loadInterval); finish(); }
            progressBar.style.width = progress + '%';
            percentText.textContent = Math.floor(progress) + '%';
        }, 110);
        /* 兜底：外链字体 / 接口卡住时最多 8 秒也让用户进站 */
        setTimeout(() => { clearInterval(loadInterval); finish(); }, 8000);
    }

    const CyberClock = (function () {
        let intervalId = null;
        let lang = 'en';

        /* 时钟跟系统时间同步：以前写死 UTC，国内看着永远差 8 小时；现在显示本机时间，标签给时区偏移 */
        function tzLabel() {
            var off = -new Date().getTimezoneOffset() / 60;
            var sign = off >= 0 ? '+' : '-';
            var abs = Math.abs(off);
            return 'UTC' + sign + (abs % 1 ? abs.toFixed(1) : abs);
        }

        function render() {
            const clock = document.getElementById('live-clock');
            const dateEl = document.getElementById('live-date');
            if (!clock || !dateEl) return;

            const now = new Date();
            const h = String(now.getHours()).padStart(2, '0');
            const m = String(now.getMinutes()).padStart(2, '0');
            const s = String(now.getSeconds()).padStart(2, '0');

            clock.innerHTML = `${h}:${m}:${s} <span class="text-[9px] font-normal opacity-50">${tzLabel()}</span>`;

            const weeks = { en: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], zh: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] };
            const y = now.getFullYear(), mo = String(now.getMonth() + 1).padStart(2, '0'), d = String(now.getDate()).padStart(2, '0');

            dateEl.textContent = `${y}.${mo}.${d} ${weeks[lang][now.getDay()]}`;
        }

        return {
            start() {
                render();
                if (intervalId) clearInterval(intervalId);
                /* 对齐到系统时间的下一个整秒，秒数不会越走越偏 */
                var tick = function () {
                    render();
                    intervalId = setTimeout(tick, 1000 - (Date.now() % 1000));
                };
                intervalId = setTimeout(tick, 1000 - (Date.now() % 1000));
            },
            stop() { if (intervalId) { clearTimeout(intervalId); clearInterval(intervalId); } },
            setLang(newLang) { lang = newLang; render(); }
        };
    })();

    const config = {
        zh: { quote: "“代码构建逻辑，跑酷打破重力，设计连接你我。”", words: ["前端工程师", "跑酷玩家", "界面架构师"] },
        en: { quote: '"Code shapes the logic. Movement defies gravity. Design bridges the gap."', words: ["Frontend Engineer", "Traceur", "Interface Architect"] }
    };

    /* 静态文案字典：key -> [中文, 英文]。home.html 里用 data-i18n="key" 引用，切语言只换文本节点 */
    const UI_TEXT = {
        type_help_for_command_list: ['输入 /help 查看命令列表...', 'Type /help for command list...'],
        home: ['主页', 'Home'],
        projects: ['项目', 'Projects'],
        more: ['更多', 'More'],
        contact: ['联系', 'Contact'],
        neural_link_stable: ['神经连接：稳定', 'Neural Link: Stable'],
        sponsor_this: ['赞助支持', 'Sponsor this'],
        sponsor_wechat: ['微信赞助', 'WeChat Pay'],
        sponsor_scan: ['微信扫码赞助，感谢支持。', 'Scan with WeChat to support. Thank you.'],
        sponsor_github: ['GitHub Sponsors', 'GitHub Sponsors'],
        gh_signin: ['GitHub 登录', 'GitHub sign in'],
        gh_profile: ['GitHub 主页', 'GitHub profile'],
        gh_signout: ['退出登录', 'Sign out'],
        gh_logging_in: ['登录中…', 'Signing in…'],
        gh_login_failed: ['登录未完成', 'Sign-in incomplete'],
        straight_in_no_scroll: ['免翻 · 直接进', 'straight in · no scroll'],
        osu_celeste: ['osu! · 蔚蓝', 'osu! · Celeste'],
        '77_techs_frames': ['77 项技巧 · 帧数', '77 techs · frames'],
        subpixel_save_editor: ['亚像素 · 存档编辑', 'subpixel · save editor'],
        dev_notes: ['开发笔记', 'dev notes'],
        latest: ['最近', 'LATEST'],
        updates: ['更新', 'UPDATES'],
        full_log: ['全部更新记录 ↗', 'FULL LOG ↗'],
        code_shapes_the_logic_movement: ['代码塑造逻辑，运动对抗重力。', 'Code shapes the logic. Movement defies gravity.'],
        recently: ['最近', 'Recently'],
        recently_sub: ['最近写的一篇、拍的一张、改的一处。', 'One recent post, one recent frame, one recent change.'],
        selected_works: ['精选作品', 'Selected Works'],
        gallery: ['影像', 'Photographs'],
        gallery_hint: ['几张精选 · 点任意一张进图片集', 'A few frames · click any to open the set'],
        gallery_all: ['看全部照片 →', 'ALL PHOTOS →'],
        new_tab: ['新标签页 ↗', 'New tab ↗'],
        all: ['全部', 'All'],
        dev: ['开发', 'Dev'],
        parkour: ['跑酷', 'Parkour'],
        all_tools: ['全部工具', 'ALL TOOLS'],
        loopzlx_utility_hub: ['LOOPZLX · 工具中心', 'LOOPZLX · UTILITY HUB'],
        theme: ['主题', 'THEME'],
        cyber: ['赛博', 'Cyber'],
        hacker: ['终端绿', 'Hacker'],
        sweet: ['樱粉', 'Sweet'],
        sunset: ['落日', 'Sunset'],
        ocean: ['深海', 'Ocean'],
        synth: ['合成波', 'Synth'],
        sneaker: ['浅灰', 'Sneaker'],
        swiss: ['瑞士现代2.0', 'Swiss Modernism 2.0'],
        brutal: ['新粗野主义', 'Neo-brutalism'],
        close: ['关闭', 'CLOSE'],
        tools: ['工具箱', 'TOOLS'],
        select_a_utility: ['选择一项工具', 'SELECT A UTILITY'],
        vpn_node_manager: ['VPN 节点管理器', 'VPN NODE MANAGER'],
        inspect_subscriptions_filter_nodes_test: ['解析订阅 · 筛选节点 · 测试延迟 · 导出 YAML', 'Inspect subscriptions · filter nodes · test latency · export YAML'],
        ready: ['就绪', 'READY'],
        utility_suite: ['综合工具箱', 'UTILITY SUITE'],
        developer_network_files_security_qr: ['开发者 · 网络 · 文件 · 安全 · 二维码与剪贴板', 'Developer · Network · Files · Security · QR & Clipboard'],
        new: ['新增', 'NEW'],
        lan_share: ['局域网分享', 'LAN SHARE'],
        peer_to_peer_file_transfer: ['设备直连传文件 · WebRTC · 不经过文件服务器', 'Peer-to-peer file transfer · WebRTC · No file server'],
        beta: ['测试版', 'BETA'],
        desk_utilities: ['桌面小工具', 'DESK UTILITIES'],
        typing_speed_metronome_frame_monitor: ['打字测速 · 节拍器 · 帧率监视', 'Typing speed · metronome · frame monitor'],
        type_css: ['字体与 CSS', 'TYPE & CSS'],
        font_specimens_and_css_gradients: ['字体展示 · 字符集 · 字号阶梯 · CSS 渐变', 'Font specimens · glyphs · type scale · gradients'],
        audio_video: ['音视频处理', 'AUDIO / VIDEO'],
        convert_title: ['格式转换', 'CONVERT'],
        ico_svg_gif_convert: ['图片转 ICO / SVG · 视频转 GIF，全程本地', 'Image → ICO / SVG · video → GIF, all local'],
        trim_convert_compress_gif_batch: ['裁剪 · 转码 · 压缩 · GIF · 批量，全程本地', 'Trim · convert · compress · GIF · batch (local only)'],
        song_id: ['识歌', 'SONG ID'],
        record_or_drop_a_clip: ['录一段或丢个文件，识别是什么歌', 'Record or drop a clip, identify the track'],
        speed_test: ['网络测速', 'SPEED TEST'],
        latency_jitter_download_upload: ['延迟 · 抖动 · 下载 · 上传', 'Latency · jitter · download · upload'],
        ascii_toolbox: ['ASCII 工具箱', 'ASCII TOOLBOX'],
        image_gif_text_to_ascii: ['图片 / GIF / 文字转字符画 · 编码', 'Image / GIF / text to ASCII · encoders'],
        unicode: ['字符查询', 'UNICODE'],
        look_up_any_character_block: ['查任意字符、区块与码位', 'Look up any character, block or code point'],
        keymon: ['按键监测', 'KEY MONITOR'],
        key_hold_touch_ms: ['键盘按住 · 触屏时长（毫秒）', 'Keyboard hold · touch duration (ms)'],
        '3_utilities_available_runs_locally': ['3 项工具可用 · 在浏览器本地运行', '3 utilities available · Runs locally in your browser'],
        i_o_interface: ['信号接口', 'I/O Interface'],
        console: ['控制台', 'CONSOLE'],
        system_output: ['系统输出', 'SYSTEM OUTPUT'],
        clear: ['清空', 'CLEAR'],
        run: ['执行', 'RUN'],
        social_links: ['社交主页', 'SOCIAL LINKS'],
        all_systems_online: ['系统运行正常', 'ALL SYSTEMS ONLINE'],
        pl_search: ['搜索曲目…', 'Search tracks…'],
        pl_tab_all: ['歌单', 'Shelf'],
        pl_tab_recent: ['最近', 'Recent'],
        pl_tab_fav: ['收藏', 'Liked'],
        pl_tab_lyrics: ['歌词', 'Lyrics'],
        auto: ['跟随系统', 'Auto'],
    };

    const radarData = [
        { en: "Code", zh: "编程", val: 0.95 }, { en: "Design", zh: "设计", val: 0.82 },
        { en: "Motion", zh: "动效", val: 0.75 }, { en: "Flow", zh: "流动", val: 0.90 },
        { en: "Visual", zh: "视觉", val: 0.85 }, { en: "Logic", zh: "逻辑", val: 0.88 }
    ];


    /* ---- 双语小工具 ---- */
    function uiText(key) {
        const row = UI_TEXT[key];
        if (!row) return null;
        return currentLang === 'zh' ? row[0] : row[1];
    }
    /* 只换文本节点，保留元素里的图标等子元素 */
    function setNodeText(el, v) {
        let hasEl = false;
        el.childNodes.forEach(n => { if (n.nodeType === 1) hasEl = true; });
        if (hasEl) el.childNodes.forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) n.textContent = v; });
        else el.textContent = v;
    }
    /* JS 拼出来的文案用这个登记：biText(el, '中文', 'English') */
    const biPairs = new WeakMap();
    function biText(el, zh, en) {
        if (!el) return;
        biPairs.set(el, { zh: zh, en: en });
        el.classList.add('i18n-bi');
        setNodeText(el, currentLang === 'zh' ? zh : en);
    }
    function writeBi(el) { const p = biPairs.get(el); if (p) setNodeText(el, currentLang === 'zh' ? p.zh : p.en); }
    /* 模板里临时写 data-bi-zh / data-bi-en，插入 DOM 后调一次，转成 biText 并清掉属性 */
    function hydrateBi(root) {
        (root || document).querySelectorAll('[data-bi-zh]').forEach(el => {
            biText(el, el.getAttribute('data-bi-zh'), el.getAttribute('data-bi-en'));
            el.removeAttribute('data-bi-zh'); el.removeAttribute('data-bi-en');
        });
    }

    function makeColorSvg(base, accent, mark) {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400"><rect width="600" height="400" fill="${base}"/><circle cx="480" cy="90" r="170" fill="${accent}" opacity=".13"/><path d="M0 300 L600 170 L600 400 L0 400Z" fill="${accent}" opacity=".10"/><rect x="44" y="44" width="512" height="312" fill="none" stroke="${accent}" opacity=".32"/><text x="60" y="330" font-family="monospace" font-size="26" fill="${accent}" opacity=".8">LZX / ${mark}</text></svg>`;
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    /* act: 点击卡片时的动作（打开覆盖层 / 聚焦终端 / 滚动到贡献墙）；封面在 img/projects/ */
    const projectList = [
        { cat: 'dev', act: 'terminal', title: 'Cyber Terminal', en: 'CLI Portfolio · 37 commands', zh: '终端作品集 · 37 条命令',
          imgCyber: 'img/projects/cyber-terminal-cyber.svg', imgSneaker: 'img/projects/cyber-terminal-light.svg' },
        { cat: 'dev', act: 'osu', title: 'osu! Kernel', en: 'Four-mode rhythm game, .osz import', zh: '四模式音游 · 支持导入 .osz',
          imgCyber: 'img/projects/osu-kernel-cyber.svg', imgSneaker: 'img/projects/osu-kernel-light.svg' },
        { cat: 'parkour', act: 'celeste', title: 'Celeste Layer', en: 'Precision platformer + level editor', zh: '精确平台跳跃 · 关卡编辑器',
          imgCyber: 'img/projects/celeste-layer-cyber.svg', imgSneaker: 'img/projects/celeste-layer-light.svg' },
        { cat: 'dev', act: 'gamehub', title: 'Game Hub', en: '2048 · Snake · Minesweeper', zh: '2048 · 贪吃蛇 · 扫雷',
          imgCyber: 'img/projects/game-hub-cyber.svg', imgSneaker: 'img/projects/game-hub-light.svg' },
        { cat: 'dev', act: 'changelog', title: 'Build Log', en: 'Version notes, straight from version.json', zh: '版本更新 · 直接读 version.json',
          imgCyber: 'img/projects/neural-matrix-cyber.svg', imgSneaker: 'img/projects/neural-matrix-light.svg' },
        { cat: 'dev', act: 'wiki', title: 'Celeste Wiki', en: '77 techs · frames · decompiled source', zh: '蔚蓝百科 · 77 项技巧 / 帧数 / 源码',
          imgCyber: 'img/projects/wiki-cyber.svg', imgSneaker: 'img/projects/wiki-light.svg' }
    ];

    /* 站点百科：在页内窗口（iframe）里打开 wiki.html；按住 Ctrl/⌘ 点链接或点窗口里的「新标签页」仍可单独打开 */
    let wikiWin = null;
    function openWiki(target) {
        if (!wikiWin) {
            const w = document.createElement('div');
            w.className = 'lzx-wiki'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Celeste Wiki');
            w.innerHTML = '<div class="lzx-wiki-box"><div class="lzx-wiki-bar"><b>CELESTE WIKI</b><span></span>' +
                '<a class="lzx-wiki-ext" href="html/wiki/wiki.html" target="_blank" rel="noopener">新标签页 ↗</a>' +
                '<button type="button" class="lzx-wiki-x" aria-label="关闭">✕</button></div>' +
                '<iframe class="lzx-wiki-frame" title="Celeste Wiki" loading="lazy"></iframe></div>';
            document.body.appendChild(w);
            w.addEventListener('click', e => { if (e.target === w) closeWiki(); });
            w.querySelector('.lzx-wiki-x').addEventListener('click', closeWiki);
            wikiWin = w;
        }
        const light = /theme-(sneaker|paper)/.test(document.documentElement.className);
        const f = wikiWin.querySelector('iframe');
        const page = 'html/wiki/wiki.html';
        let url = page + '?embed=1&t=' + (light ? 'light' : 'dark') + '&lang=' + (currentLang === 'zh' ? 'zh' : 'en');
        if (target) url += '#' + encodeURIComponent(target);   // ⌘K 跳章节
        const ext = wikiWin.querySelector('.lzx-wiki-ext');
        ext.setAttribute('href', page); ext.textContent = currentLang === 'zh' ? '新标签页 ↗' : 'New tab ↗';
        wikiWin.querySelector('.lzx-wiki-x').setAttribute('aria-label', currentLang === 'zh' ? '关闭' : 'Close');
        if (f.getAttribute('src') !== url) f.setAttribute('src', url);
        wikiWin.classList.add('open'); document.body.classList.add('wiki-open');
        /* 从终端回车打开时焦点留在输入框：若立刻把焦点移到关闭按钮，回车 keyup 会触发点击把自己关掉 */
        const ae = document.activeElement;
        if (!ae || !/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) wikiWin.querySelector('.lzx-wiki-x').focus();
    }
    function closeWiki() {
        if (!wikiWin) return;
        wikiWin.classList.remove('open'); document.body.classList.remove('wiki-open');
    }
    /* 给 ⌘K 面板用：打开百科并落到某一章 */
    window.LZXWiki = { open: openWiki, close: closeWiki };
    document.addEventListener('click', e => {
        const a = e.target && e.target.closest && e.target.closest('a[href="html/wiki/wiki.html"]');
        if (!a || a.closest('.lzx-wiki') || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
        e.preventDefault(); openWiki();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && wikiWin && wikiWin.classList.contains('open')) closeWiki(); });
    window.addEventListener('message', e => { if (e.origin === location.origin && e.data === 'lzx-wiki-close') closeWiki(); });

    /* ---- 赞助二维码弹层（只展示纯二维码，点击首页赞助入口打开） ---- */
    const sponsorModal = document.getElementById('sponsor-modal');
    function openSponsor() {
        if (!sponsorModal) return;
        sponsorModal.hidden = false;
        document.body.classList.add('sponsor-open');
        const x = document.getElementById('sponsor-close');
        if (x) x.focus({ preventScroll: true });
    }
    function closeSponsor() {
        if (!sponsorModal || sponsorModal.hidden) return;
        sponsorModal.hidden = true;
        document.body.classList.remove('sponsor-open');
        const t = document.getElementById('hero-sponsor');
        if (t) t.focus({ preventScroll: true });
    }
    window.LZXSponsor = { open: openSponsor, close: closeSponsor };
    (function () {
        if (!sponsorModal) return;
        const trigger = document.getElementById('hero-sponsor');
        const closeBtn = document.getElementById('sponsor-close');
        if (trigger) trigger.addEventListener('click', openSponsor);
        if (closeBtn) closeBtn.addEventListener('click', closeSponsor);
        sponsorModal.addEventListener('click', e => { if (e.target === sponsorModal) closeSponsor(); });
        sponsorModal.addEventListener('keydown', e => {
            if (e.key !== 'Tab') return;
            const items = [closeBtn].concat(Array.prototype.slice.call(sponsorModal.querySelectorAll('.sponsor-gh'))).filter(Boolean);
            if (!items.length) return;
            const first = items[0], last = items[items.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        });
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && !sponsorModal.hidden) { e.preventDefault(); e.stopPropagation(); closeSponsor(); }
        }, true);
    })();

    /* ---- 主页 GitHub 账号入口：登录一次持久保存，全站评论区 / 留言板 / 排行榜 / 控制台 / 后台共用同一登录态 ---- */
    (function () {
        const btn = document.getElementById('hero-gh');
        const pop = document.getElementById('hero-gh-pop');
        const av = document.getElementById('hero-gh-av');
        const ico = document.getElementById('hero-gh-ico');
        const label = document.getElementById('hero-gh-label');
        const out = document.getElementById('hero-gh-out');
        if (!btn || !label) return;
        let authCfgP = null;
        function loadAuthCfg() {
            if (authCfgP) return authCfgP;
            const base = /\/(html|js)\//.test(location.pathname) ? '../../' : '';
            authCfgP = fetch(base + 'blog/data/config.json', { cache: 'no-cache' }).then(r => r.json()).then(c => (c && c.comments && c.comments.oauth) || null).catch(() => null);
            return authCfgP;
        }
        function closePop() { if (!pop) return; pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
        function openPop() { if (!pop) return; pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); }
        function signedIn() { return !!(window.LZXOAuth && LZXOAuth.getToken && LZXOAuth.getToken()); }
        function renderAccount() {
            const u = signedIn() && LZXOAuth.getUser ? LZXOAuth.getUser() : null;
            if (signedIn() && u && u.login) {
                btn.dataset.state = 'in';
                label.removeAttribute('data-i18n');
                label.textContent = '@' + u.login;
                if (u.avatar_url) {
                    av.src = u.avatar_url + (u.avatar_url.indexOf('?') >= 0 ? '&' : '?') + 's=64';
                    av.hidden = false; ico.hidden = true;
                } else { av.hidden = true; ico.hidden = false; }
                btn.title = TL('已登录 GitHub · 点击查看账号菜单', 'Signed in to GitHub · open account menu');
                btn.disabled = false;
            } else {
                btn.dataset.state = signedIn() ? 'wait' : 'out';
                label.setAttribute('data-i18n', 'gh_signin');
                label.textContent = uiText('gh_signin') || 'GitHub 登录';
                av.hidden = true; ico.hidden = false;
                btn.title = signedIn() ? TL('GitHub 已登录', 'Signed in to GitHub') : TL('登录 GitHub 账号，全站通用', 'Sign in to GitHub across the site');
                btn.disabled = false;
                if (!signedIn()) closePop();
            }
        }
        btn.addEventListener('click', async () => {
            if (signedIn()) { if (pop) { pop.hidden ? openPop() : closePop(); } return; }
            if (!window.LZXOAuth) return;
            label.removeAttribute('data-i18n');
            label.textContent = uiText('gh_logging_in') || '登录中…';
            btn.disabled = true;
            const o = await loadAuthCfg();
            if (!o) {
                btn.disabled = false;
                label.textContent = uiText('gh_login_failed') || '登录未完成';
                setTimeout(() => { if (!signedIn()) renderAccount(); }, 1800);
                return;
            }
            const tk = await LZXOAuth.login(o);
            btn.disabled = false;
            if (!tk) {
                label.removeAttribute('data-i18n');
                label.textContent = uiText('gh_login_failed') || '登录未完成';
                setTimeout(() => { if (!signedIn()) renderAccount(); }, 1800);
                return;
            }
            if (!LZXOAuth.getUser()) LZXOAuth.refreshUser().then(renderAccount).catch(renderAccount);
            else renderAccount();
        });
        if (out) out.addEventListener('click', () => { closePop(); if (window.LZXOAuth) LZXOAuth.clearToken(); });
        if (av) av.addEventListener('error', () => { av.hidden = true; if (ico) ico.hidden = false; });
        document.addEventListener('click', e => {
            if (!pop || pop.hidden) return;
            const t = e.target && e.target.closest ? e.target : null;
            if (t && (t.closest('#hero-gh') || t.closest('#hero-gh-pop'))) return;
            closePop();
        });
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && pop && !pop.hidden) { closePop(); btn.focus({ preventScroll: true }); }
        });
        if (window.LZXOAuth && LZXOAuth.onChange) LZXOAuth.onChange(() => renderAccount());
        window.addEventListener('lzx-language-change', () => renderAccount());
        renderAccount();
        if (signedIn() && LZXOAuth.getUser && !LZXOAuth.getUser()) LZXOAuth.refreshUser().then(renderAccount).catch(renderAccount);
    })();

    /* 精选作品卡片的动作表：模块没加载 / 失败时静默跳过，不抛错 */
    const PROJECT_ACTIONS = {
        terminal: () => { const el = $('danmaku-input'); const sec = $('transmission'); if (sec) sec.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' }); setTimeout(() => el && el.focus({ preventScroll: true }), 450); },
        changelog: () => { const el = $('hero-updates'); if (el) el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' }); },
        wiki: () => openWiki(),
        osu: () => window.OsuWarp && window.OsuWarp.open(),
        celeste: () => window.CelesteWarp && window.CelesteWarp.open(),
        gamehub: () => window.GameHubWarp && window.GameHubWarp.open()
    };
    /* 给首页 Gallery 复用同一套动作，避免两处各写一份 */
    window.__lzxProjectAction = (k) => { const fn = PROJECT_ACTIONS[k]; if (fn) { try { fn(); } catch (e) {} } };

    let typingWords = config.en.words;
    let typeTimer = null, wI = 0, cI = 0, isDeleting = false;
    let matrixRunning = false, matrixRaf = null, matrixWasRunning = false;
    let matrixColor = '#8a2be2'; 
    let discoTimer = null, gravityTimer = null;
    let glitchTimer = null, vibrateTimer = null, echoTimer = null;
    let mDrops = [];

    const $ = id => document.getElementById(id);
    const logContent = $('log-content');
    const logMode = $('log-mode');
    const typingEl = $('typing-text');
    const mCanvas = $('matrix-canvas');
    const mCtx = mCanvas ? mCanvas.getContext('2d') : null;
    const dCont = $('danmaku-container');

    function prefersReducedMotion() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

    /* 终端文案：当前语言取一边 */
    function TL(zh, en) { return currentLang === 'zh' ? zh : en; }

    function addLog(msg) {
        if (!logContent) return;
        const now = new Date().toLocaleTimeString('en-GB', { hour12: false });
        const entry = document.createElement('div');
        entry.className = 'log-entry';
        let color = 'var(--text-main)';
        if (/Critical|FAILURE|WARNING|Error/i.test(msg)) color = 'var(--secondary)';
        if (/Execute|SUCCESS|Active|Granted/i.test(msg)) color = 'var(--primary-ink)';
        const time = document.createElement('span');
        time.className = 'log-time';
        time.textContent = '[' + now + ']';
        const text = document.createElement('span');
        text.style.color = color;
        text.textContent = String(msg).toUpperCase();
        entry.append(time, document.createTextNode(' '), text);
        logContent.appendChild(entry);
        trimLog();
    }

    /* 块状日志：标题 + 任意 DOM，用于 /help 这种一次要多行但不想刷屏的输出 */
    function addLogBlock(title, node, sub) {
        if (!logContent) return;
        const now = new Date().toLocaleTimeString('en-GB', { hour12: false });
        const entry = document.createElement('div');
        entry.className = 'log-entry log-entry-block';
        const time = document.createElement('span');
        time.className = 'log-time';
        time.textContent = '[' + now + ']';
        const box = document.createElement('div');
        box.className = 'log-block';
        const head = document.createElement('div');
        head.className = 'log-block-head';
        head.textContent = title;
        if (sub) { const em = document.createElement('em'); em.textContent = sub; head.append(' · ', em); }
        box.append(head, node);
        entry.append(time, document.createTextNode(' '), box);
        logContent.appendChild(entry);
        trimLog();
    }

    function trimLog() {
        while (logContent.children.length > 100) logContent.removeChild(logContent.firstChild);
        logContent.scrollTop = logContent.scrollHeight;
    }

    /* 标题 / 描述 / 分享卡片随语言切换（分享链接的预览按当前语言显示；爬虫看到的仍是 HTML 里的默认值） */
    const PAGE_META = {
        zh: { title: 'loopzlx | 赛博终端', desc: 'LOOPZLX 的赛博终端风个人主页：osu! 四模式音游内核、GameHub、Celeste 关卡编辑器。' },
        en: { title: 'loopzlx | Cyber Nexus Terminal', desc: 'LOOPZLX cyber-terminal portfolio: osu! four-mode kernel, GameHub, Celeste level editor.' }
    };
    function applyPageMeta(lang) {
        const m = PAGE_META[lang]; if (!m) return;
        document.title = m.title;
        const set = (sel, v) => { const el = document.querySelector(sel); if (el) el.setAttribute('content', v); };
        set('meta[name="description"]', m.desc);
        set('meta[property="og:description"]', m.desc);
        set('meta[name="twitter:description"]', m.desc);
    }
    function setLang(lang, force) {
        if (!config[lang] || (lang === currentLang && !force)) return;
        currentLang = lang;
        try { localStorage.setItem('lzx.lang', lang); } catch (e) {}
        window.dispatchEvent(new CustomEvent('lzx-language-change', { detail: { lang } }));
        document.documentElement.lang = (lang === 'zh') ? 'zh-CN' : 'en';
        applyPageMeta(lang);
        const els = document.querySelectorAll('[data-i18n], [data-i18n-ph], .i18n-bi, #about-quote');
        els.forEach(el => el.classList.add('lang-fade-out'));

        setTimeout(() => {
            document.querySelectorAll('[data-original]').forEach(n => { n.textContent = n.dataset.original; delete n.dataset.original; });
            document.querySelectorAll('.lang-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.lang === lang));
            /* 静态文案：data-i18n="key" → UI_TEXT[key][中文?0:1] */
            document.querySelectorAll('[data-i18n]').forEach(el => {
                const v = uiText(el.getAttribute('data-i18n'));
                if (v !== null) setNodeText(el, v);
            });
            document.querySelectorAll('[data-i18n-ph]').forEach(el => {
                const v = uiText(el.getAttribute('data-i18n-ph'));
                if (v !== null) el.placeholder = v;
            });
            /* 运行时生成的文案：biText() 登记过中英对，这里统一重刷 */
            document.querySelectorAll('.i18n-bi').forEach(el => { writeBi(el); });
            const quote = $('about-quote');
            if (quote) quote.textContent = config[lang].quote;
            
            typingWords = config[lang].words;
            restartTyping();
            renderSkillList();
            updateRadarLabels();
            CyberClock.setLang(lang);
            addLog('System: Switched to ' + lang.toUpperCase());
            els.forEach(el => el.classList.remove('lang-fade-out'));
        }, 150);
    }

    function renderSkillList() {
        const el = $('skill-list');
        if (!el) return;
        el.innerHTML = radarData.map(d => `<div class="flex justify-between border-b border-white/5 pb-2"><span>${currentLang === 'en' ? d.en : d.zh}</span><span style="color:var(--secondary)">${Math.round(d.val * 100)}%</span></div>`).join('');
    }

    function restartTyping() { clearTimeout(typeTimer); wI = 0; cI = 0; isDeleting = false; if (typingEl) typingEl.textContent = ''; type(); }
    function type() {
        if (!typingEl) return;
        clearTimeout(typeTimer);
        const word = typingWords[wI] || '';
        typingEl.textContent = isDeleting ? word.substring(0, cI - 1) : word.substring(0, cI + 1);
        cI = isDeleting ? cI - 1 : cI + 1;
        let speed = isDeleting ? 50 : 120;
        if (!isDeleting && cI === word.length) { speed = 2000; isDeleting = true; }
        else if (isDeleting && cI === 0) { isDeleting = false; wI = (wI + 1) % typingWords.length; speed = 500; }
        typeTimer = setTimeout(type, speed);
    }

    const RADAR_CX = 200, RADAR_CY = 200, RADAR_R = 140;
    const radarAngle = i => i * Math.PI * 2 / radarData.length - Math.PI / 2;

    function initRadar() {
        const grids = $('radar-grids'), axes = $('radar-axes'), labels = $('radar-labels');
        if (!grids || !axes || !labels) return;
        grids.innerHTML = ''; axes.innerHTML = ''; labels.innerHTML = '';
        const SVG_NS = 'http://www.w3.org/2000/svg';
        for (let lvl = 1; lvl <= 5; lvl++) {
            const rr = RADAR_R / 5 * lvl;
            const pts = radarData.map((_, i) => `${RADAR_CX + rr * Math.cos(radarAngle(i))},${RADAR_CY + rr * Math.sin(radarAngle(i))}`).join(' ');
            const poly = document.createElementNS(SVG_NS, 'polygon');
            poly.setAttribute('points', pts); poly.setAttribute('fill', 'none'); poly.setAttribute('stroke', 'var(--glass-border)');
            grids.appendChild(poly);
        }
        radarData.forEach((d, i) => {
            const line = document.createElementNS(SVG_NS, 'line');
            line.setAttribute('x1', RADAR_CX); line.setAttribute('y1', RADAR_CY);
            line.setAttribute('x2', RADAR_CX + RADAR_R * Math.cos(radarAngle(i)));
            line.setAttribute('y2', RADAR_CY + RADAR_R * Math.sin(radarAngle(i)));
            line.setAttribute('stroke', 'var(--glass-border)');
            axes.appendChild(line);
            const txt = document.createElementNS(SVG_NS, 'text');
            txt.setAttribute('x', RADAR_CX + (RADAR_R + 32) * Math.cos(radarAngle(i)));
            txt.setAttribute('y', RADAR_CY + (RADAR_R + 28) * Math.sin(radarAngle(i)));
            txt.setAttribute('text-anchor', 'middle'); txt.setAttribute('dominant-baseline', 'middle');
            txt.setAttribute('class', 'radar-label'); txt.setAttribute('data-id', i);
            txt.setAttribute('fill', 'var(--text-main)');
            labels.appendChild(txt);
        });
        updateRadarLabels();
        const svg = $('radar-svg');
        if (!svg) { animateRadar(); return; }
        let animated = false;
        const run = () => { if (animated) return; animated = true; animateRadar(); };
        if ('IntersectionObserver' in window) {
            const io = new IntersectionObserver(entries => { entries.forEach(e => { if (e.isIntersecting) { run(); io.disconnect(); } }); }, { threshold: 0.2 });
            io.observe(svg);
        } else { run(); }
    }

    function updateRadarLabels() {
        document.querySelectorAll('.radar-label').forEach(el => {
            const d = radarData[Number(el.getAttribute('data-id'))];
            if (d) el.textContent = currentLang === 'en' ? d.en : d.zh;
        });
    }

    function animateRadar() {
        const area = $('radar-value-area');
        if (!area) return;
        const apply = (e) => {
            area.setAttribute('points', radarData.map((d, i) => {
                const rr = RADAR_R * d.val * e;
                return `${RADAR_CX + rr * Math.cos(radarAngle(i))},${RADAR_CY + rr * Math.sin(radarAngle(i))}`;
            }).join(' '));
        };
        if (prefersReducedMotion()) { apply(1); return; }
        const start = performance.now(), DURATION = 1200;
        function frame(now) {
            const p = Math.min((now - start) / DURATION, 1);
            const e = 1 - Math.pow(1 - p, 3);
            apply(e);
            if (p < 1) requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
    }

    function makeFallbackSvg(title) {
        const safeTitle = String(title).replace(/[<>&"]/g, '');
        const isLight = ['theme-sneaker', 'theme-paper'].includes(currentTheme);
        const bg = isLight ? '#f3f4f6' : '#0a0a0a';
        const fg = isLight ? '#111111' : '#ffffff';
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="${bg}"/><text x="300" y="200" fill="${fg}" font-family="monospace" font-size="20" text-anchor="middle" dominant-baseline="middle" opacity="0.7">${safeTitle}</text></svg>`;
        return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
    }

    /* 精选作品 = GitHub 账号 loopzlx 最近有推送的前 3 个仓库（非 fork、未归档）；5 分钟会话缓存，失败给出入口卡片 */
    const GH_USER = 'loopzlx';
    const LANG_COLORS = { JavaScript: '#f1e05a', TypeScript: '#3178c6', HTML: '#e34c26', CSS: '#563d7c', Python: '#3572A5', Go: '#00ADD8', Rust: '#dea584', C: '#555555', 'C++': '#f34b7d', 'C#': '#178600', Java: '#b07219', Lua: '#000080', Shell: '#89e051' };
    function escH(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
    async function fetchTopRepos() {
        const K = 'lzx.repos.cache';
        try { const c = JSON.parse(sessionStorage.getItem(K) || 'null'); if (c && Date.now() - c.t < 300000) return c.v; } catch (e) {}
        /* 数据由 tools/build-repos.mjs 在构建时抓成同源 JSON，首屏不再打 api.github.com（未登录会 403 限流） */
        const r = await fetch('data/repos.json', { cache: 'no-cache' });
        if (!r.ok) throw new Error('http ' + r.status);
        const payload = await r.json();
        const all = Array.isArray(payload) ? payload : (payload.repos || []);
        const v = (Array.isArray(all) ? all : []).filter(x => !x.fork && !x.archived).slice(0, 3).map(x => ({ name: x.name, desc: x.description || '', lang: x.language || '', stars: x.stargazers_count || 0, forks: x.forks_count || 0, url: x.html_url, pushed: x.pushed_at, home: x.homepage || '' }));
        try { sessionStorage.setItem(K, JSON.stringify({ t: Date.now(), v })); } catch (e) {}
        return v;
    }
    function repoCard(x) {
        const col = LANG_COLORS[x.lang] || 'var(--primary)';
        const d = x.pushed ? new Date(x.pushed).toLocaleDateString(currentLang === 'zh' ? 'zh-CN' : 'en-US') : '';
        return `<a class="project-item repo-card reveal glass-card rounded-2xl overflow-hidden group" data-act="repo" href="${escH(x.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escH(x.name)}">
            <div class="p-6 md:p-8 flex flex-col h-full min-h-[190px]">
                <div class="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest mb-3" style="color:var(--primary-ink)"><i class="fab fa-github"></i><span>${GH_USER}</span></div>
                <h3 class="text-lg md:text-xl font-bold text-white mb-2 tracking-wide break-words">${escH(x.name)}</h3>
                <p class="text-gray-400 text-sm font-light mb-4 flex-1">${escH(x.desc) || '<span style="opacity:.5">—</span>'}</p>
                <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-gray-400 font-mono">
                    ${x.lang ? `<span><i class="repo-dot" style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${col};margin-right:5px"></i>${escH(x.lang)}</span>` : ''}
                    <span><i class="fas fa-star"></i> ${x.stars}</span><span><i class="fas fa-code-branch"></i> ${x.forks}</span>
                    ${d ? `<span style="margin-left:auto">${escH(d)}</span>` : ''}
                </div>
            </div></a>`;
    }
    async function initRepos(grid) {
        const f = document.querySelector('#projects .filter-btn'); if (f && f.parentElement) f.parentElement.style.display = 'none';
        const h = document.querySelector('#projects h2');
        if (h) biText(h, 'GitHub 仓库', 'GitHub Repositories');
        grid.innerHTML = '<p class="text-gray-400 text-sm font-mono" id="repo-state">loading…</p>';
        try {
            const list = await fetchTopRepos();
            if (!list.length) throw new Error('empty');
            grid.innerHTML = list.map(repoCard).join('');
            hydrateBi(grid);
            grid.querySelectorAll('.reveal').forEach(el => el.classList.add('active', 'visible', 'is-visible', 'in'));
        } catch (e) {
            grid.innerHTML = `<a class="project-item repo-card glass-card rounded-2xl overflow-hidden" data-act="repo" href="https://github.com/${GH_USER}?tab=repositories" target="_blank" rel="noopener noreferrer"><div class="p-6 md:p-8"><h3 class="text-lg font-bold text-white mb-2">github.com/${GH_USER}</h3><p class="text-gray-400 text-sm" data-bi-zh="暂时读取不到仓库列表，点此打开 GitHub ↗" data-bi-en="Could not load repositories right now — open GitHub ↗">${currentLang === 'zh' ? '暂时读取不到仓库列表，点此打开 GitHub ↗' : 'Could not load repositories right now — open GitHub ↗'}</p></div></a>`;
            hydrateBi(grid);
        }
    }

    function initProjects() {
        const grid = $('project-grid');
        if (!grid) return;
        if (window.LZX_LOCAL_PROJECTS !== true) { initRepos(grid); return; }
        grid.innerHTML = projectList.map((p) => `
            <div class="project-item reveal glass-card rounded-2xl md:rounded-[2.5rem] overflow-hidden group" data-category="${p.cat}" data-act="${p.act || ''}" role="button" tabindex="0" aria-label="${p.title}">
                <div class="h-48 md:h-60 bg-gray-800 relative overflow-hidden">
                    <img src="${p.imgCyber}" data-cyber="${p.imgCyber}" data-sneaker="${p.imgSneaker}" alt="${p.title}" loading="lazy" width="600" height="400" class="w-full h-full object-cover">
                </div>
                <div class="p-6 md:p-8">
                    <h3 class="text-lg md:text-xl font-bold text-white mb-2 uppercase tracking-wide">${p.title}</h3>
                    <p class="text-gray-400 text-sm font-light mb-0" data-bi-zh="${p.zh}" data-bi-en="${p.en}">${p.en}</p>
                    <span class="project-open" data-bi-zh="打开 ↗" data-bi-en="OPEN ↗">OPEN ↗</span>
                </div>
            </div>`).join('');
        hydrateBi(grid);
        const run = (card) => { const fn = PROJECT_ACTIONS[card.dataset.act]; if (fn) { try { fn(); addLog('Open: ' + (card.getAttribute('aria-label') || card.dataset.act)); } catch (e) {} } };
        grid.addEventListener('click', (e) => { const c = e.target.closest('.project-item'); if (c) run(c); });
        grid.addEventListener('keydown', (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; const c = e.target.closest('.project-item'); if (c) { e.preventDefault(); run(c); } });
        grid.querySelectorAll('img').forEach(img => {
            img.addEventListener('error', function handler() {
                this.removeEventListener('error', handler);
                this.classList.add('is-fallback');
                this.src = makeFallbackSvg(this.alt);
            });
        });
    }

    function updateProjectImages() {
        const isLightTheme = ['theme-sneaker', 'theme-paper'].includes(currentTheme);
        document.querySelectorAll('.project-item img').forEach(img => {
            if (img.classList.contains('is-fallback')) return;
            const newSrc = isLightTheme ? img.dataset.sneaker : img.dataset.cyber;
            if (img.src !== newSrc && newSrc) {
                // 预载成功后一次性替换：不做淡出淡入，避免切主题时画面“闪一下”
                const tempImg = new Image();
                tempImg.onload = () => {
                    img.style.transition = 'none';
                    img.src = newSrc;
                    img.style.opacity = '1';
                    requestAnimationFrame(() => { img.style.transition = ''; });
                };
                tempImg.onerror = () => {
                    /* 外链图（unsplash）偶发抖动：先重试一次再报，避免日志里莫名出现 Warning */
                    if (!tempImg.dataset.retry) { tempImg.dataset.retry = '1'; tempImg.src = newSrc; return; }
                    addLog('Warning: Image load failed');
                };
                tempImg.src = newSrc;
            }
        });
    }

    function initFilters() {
        const btns = document.querySelectorAll('.filter-btn');
        btns.forEach(btn => {
            btn.addEventListener('click', () => {
                btns.forEach(b => { b.classList.remove('active', 'text-white'); b.classList.add('text-gray-500'); b.setAttribute('aria-pressed', 'false'); });
                btn.classList.add('active', 'text-white'); btn.classList.remove('text-gray-500'); btn.setAttribute('aria-pressed', 'true');
                const filter = btn.dataset.filter;
                document.querySelectorAll('.project-item').forEach(item => {
                    item.style.display = (filter === 'all' || item.dataset.category === filter) ? '' : 'none';
                });
                addLog('Filter: ' + String(filter).toUpperCase());
            });
        });
    }

    function createD(text, isSelf) {
        if (!dCont) return;
        const el = document.createElement('div');
        el.className = 'danmaku-item';
        el.textContent = text;
        const top = Math.random() * 60 + 5, dur = Math.random() * 5 + 10;
        const reduceMotion = prefersReducedMotion();
        const actualDur = reduceMotion ? 6 : dur;
        el.style.top = top + '%';
        el.style.animationDuration = actualDur + 's';
        if (isSelf) {
            el.style.color = 'var(--secondary)';
            el.style.fontSize = '18px';
            if(!['theme-sneaker', 'theme-paper'].includes(currentTheme)) el.style.textShadow = '0 0 10px var(--secondary)';
        }
        dCont.appendChild(el);
        setTimeout(() => el.remove(), actualDur * 1000);
    }

    const IS_COARSE = (window.matchMedia && window.matchMedia('(pointer:coarse)').matches) || window.innerWidth < 820;
    let matrixCell = 18;
    let matrixGlyph = String.fromCharCode(Math.floor(Math.random() * 128));
    let matrixLast = 0;
    function layerOpen() {
        return document.body.classList.contains('osu-open')
            || document.body.classList.contains('cmdk-open')
            || document.body.classList.contains('gamehub-open')
            || document.body.classList.contains('celeste-open');
    }
    function initMatrix() {
        if (!mCanvas || !mCtx) return;
        // 移动端 / 触屏设备降低渲染分辨率与列密度，省电省帧
        const dpr = Math.min(window.devicePixelRatio || 1, IS_COARSE ? 1.4 : 2);
        const w = window.innerWidth, h = window.innerHeight;
        mCanvas.width = Math.floor(w * dpr);
        mCanvas.height = Math.floor(h * dpr);
        mCanvas.style.width = w + 'px';
        mCanvas.style.height = h + 'px';
        mCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        matrixCell = IS_COARSE ? 22 : 18;
        const cols = Math.max(1, Math.floor(w / matrixCell));
        mDrops = new Array(cols).fill(1);
    }

    function refreshMatrixColor() {
        try {
            const c = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim();
            matrixColor = c || '#8a2be2';
            if(['theme-sneaker', 'theme-paper'].includes(currentTheme)) matrixColor = '#9ca3af';
        } catch (e) { matrixColor = '#8a2be2'; }
    }

    function lowPower() { return !!(window.LZXPower && window.LZXPower.on()); }
    function scheduleMatrix() { if (matrixRunning && !matrixRaf && !document.hidden && !layerOpen() && !lowPower()) matrixRaf = requestAnimationFrame(drawMatrix); }
    function startMatrix() {
        if (matrixRunning || !mCtx) return;
        if (prefersReducedMotion()) { addLog('System: Motion reduced — matrix stream skipped'); return; }
        matrixRunning = true;
        initMatrix();
        refreshMatrixColor();
        mCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        scheduleMatrix();
    }

    function drawMatrix(ts) {
        matrixRaf = null;
        if (!matrixRunning || !mCtx || document.hidden || layerOpen() || lowPower()) return;
        matrixRaf = requestAnimationFrame(drawMatrix);
        // 限帧：移动端 30fps，桌面 50fps（肉眼足够，省一半以上绘制开销）
        const budget = IS_COARSE ? 1000 / 24 : 1000 / 40;
        const now = ts || performance.now();
        if (now - matrixLast < budget - 1) return;
        matrixLast = now;
        const w = window.innerWidth, h = window.innerHeight;
        const cell = matrixCell;
        const isLight = ['theme-sneaker', 'theme-paper'].includes(currentTheme);
        mCtx.fillStyle = isLight ? 'rgba(243,244,246,0.1)' : 'rgba(0,0,0,.05)';
        mCtx.fillRect(0, 0, w, h);
        matrixGlyph = String.fromCharCode(32 + Math.floor(Math.random() * 94));
        mCtx.fillStyle = matrixColor;
        mCtx.font = cell + 'px monospace';
        for (var i = 0; i < mDrops.length; i++) {
            var y = mDrops[i];
            mCtx.fillText(matrixGlyph, i * cell, y * cell);
            if (y * cell > h && Math.random() > 0.975) { mDrops[i] = 0; }
            mDrops[i]++;
        }
    }

    function stopMatrix() {
        matrixRunning = false;
        if (matrixRaf) cancelAnimationFrame(matrixRaf);
        matrixRaf = null;
    }
    document.addEventListener('visibilitychange', function () {
        if (document.hidden && matrixRaf) { cancelAnimationFrame(matrixRaf); matrixRaf = null; }
        else scheduleMatrix();
    });
    document.addEventListener('lzx:power', () => { if (lowPower()) { if (matrixRaf) { cancelAnimationFrame(matrixRaf); matrixRaf = null; } } else scheduleMatrix(); });
    if (window.MutationObserver) new MutationObserver(scheduleMatrix).observe(document.body, { attributes: true, attributeFilter: ['class'] });

    function resetGravity() { document.querySelectorAll('.gravity-applied').forEach(el => { el.style.transform = ''; el.classList.remove('gravity-applied'); }); }

    function resetAll() {
        document.documentElement.className = 'theme-cyber scroll-smooth';
        currentTheme = 'theme-cyber';
        document.body.style.filter = 'none';
        document.body.style.animation = 'none';
        if (logMode) logMode.textContent = 'STABLE';
        stopMatrix();
        refreshMatrixColor();
        if (mCanvas) { mCanvas.style.opacity = '0'; mCanvas.style.background = 'transparent'; }
        if (discoTimer) { clearInterval(discoTimer); discoTimer = null; }
        if (gravityTimer) { clearTimeout(gravityTimer); gravityTimer = null; }
        if (glitchTimer) { clearTimeout(glitchTimer); glitchTimer = null; }
        if (vibrateTimer) { clearTimeout(vibrateTimer); vibrateTimer = null; }
        if (echoTimer) { clearTimeout(echoTimer); echoTimer = null; }
        resetGravity();
        document.querySelectorAll('[data-original]').forEach(node => { node.textContent = node.dataset.original; delete node.dataset.original; });
        document.querySelectorAll('h1, h2, .glass-card').forEach(el => { el.style.textShadow = ''; });
        document.documentElement.style.removeProperty('--primary');
        document.documentElement.style.removeProperty('--secondary');
        updateProjectImages();
        localStorage.setItem('theme', 'theme-cyber');
        addLog('System: All parameters reset');
    }

    /* 覆盖层（osu / gamehub / celeste）的顶栏也要能切主题，这里把 switchTheme 暴露出去 */
    window.CyberTheme = {
        next: function () { switchTheme(); return currentTheme; },
        set: function (name) {
            if (name !== 'auto' && !themes.includes(name)) return currentTheme;
            switchThemeTo(name);
            addLog('Theme: ' + name.replace('theme-', '').toUpperCase());
            return currentTheme;
        },
        current: function () { return currentTheme; },
        mode: function () { return themeMode; },
        list: themes
    };

    /* auto 模式下系统改深浅色，页面跟着换（只在 auto 时生效，手动选过就不插手） */
    if (window.matchMedia) {
        const mq = matchMedia('(prefers-color-scheme: light)');
        const onScheme = () => {
            if (themeMode !== 'auto') return;
            if (resolveTheme('auto') !== currentTheme) switchThemeTo('auto');
        };
        if (mq.addEventListener) mq.addEventListener('change', onScheme);
        else if (mq.addListener) mq.addListener(onScheme);
    }

    /* 切换风格时的渐变过渡：旧主题底色 → 旧主色 → 新底色 的对角渐变扫过并淡出（reduce-motion 时跳过） */
    function themeGradient(snap) {
        try {
            if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            if (localStorage.getItem('lzx.themefade') === 'off') return;
            const cs = getComputedStyle(document.documentElement);
            const nb = (cs.getPropertyValue('--bg-base') || '#000').trim();
            const old = document.getElementById('lzx-theme-fade'); if (old) old.remove();
            const el = document.createElement('div'); el.id = 'lzx-theme-fade';
            el.style.cssText = 'position:fixed;inset:0;z-index:9990;pointer-events:none;opacity:1;background-size:300% 300%;background-position:0% 50%;' +
                'background-image:linear-gradient(120deg,' + snap.bg + ' 0%,' + snap.p + ' 38%,' + snap.s + ' 52%,' + nb + ' 70%,' + nb + ' 100%);' +
                'transition:background-position .75s cubic-bezier(.4,0,.2,1),opacity .55s ease .25s';
            document.body.appendChild(el);
            requestAnimationFrame(() => requestAnimationFrame(() => { el.style.backgroundPosition = '100% 50%'; el.style.opacity = '0'; }));
            setTimeout(() => el.remove(), 1100);
        } catch (e) {}
    }
    function themeSnap() {
        const cs = getComputedStyle(document.documentElement), g = (k, d) => (cs.getPropertyValue(k) || d).trim() || d;
        return { bg: g('--bg-base', '#000'), p: g('--primary', '#8a2be2'), s: g('--secondary', '#ff69b4') };
    }

    function switchTheme() {
        const html = document.documentElement;
        const snap = themeSnap();
        muteTransitions();
        html.classList.remove(currentTheme);
        let idx = themes.indexOf(currentTheme);
        idx = (idx + 1) % themes.length;
        currentTheme = themes[idx];
        html.classList.add(currentTheme);
        localStorage.setItem('theme', currentTheme);
        themeGradient(snap);
        document.body.classList.remove('hacker-mode');
        if (matrixRunning) refreshMatrixColor();
        document.querySelectorAll('.radar-label').forEach(el => el.setAttribute('fill', 'var(--text-main)'));
        updateProjectImages();
        addLog('Theme: Switched to ' + currentTheme.replace('theme-', '').toUpperCase());
    }

    /* ---------- 站内搜索（/s 关键词）：博客文章 + html/ 下的静态页 ---------- */
    let SEARCH_IDX = null;
    async function loadIndex() {
        if (SEARCH_IDX) return SEARCH_IDX;
        try {
            const r = await fetch('data/search-index.json', { cache: 'no-cache' });
            if (!r.ok) throw 0;
            SEARCH_IDX = (await r.json()).items || [];
        } catch (e) { SEARCH_IDX = []; }
        return SEARCH_IDX;
    }
    function score(it, words) {
        const hay = it.text || '';
        let n = 0;
        for (const w of words) {
            if (hay.indexOf(w) < 0) return 0;
            n += (it.t || '').toLowerCase().indexOf(w) >= 0 ? 3 : 1;
        }
        return n;
    }
    async function searchSite(q) {
        q = String(q || '').trim();
        if (!q) { addLog(TL('用法：/s <关键词>  （搜索博客与全站页面）', 'Usage: /s <keyword>  (search posts and site pages)')); return; }
        if (!logContent) return;
        addLog('Search: "' + q + '"');
        const items = await loadIndex();
        if (!items.length) { addLog('Error: search index unavailable'); return; }
        const words = q.toLowerCase().split(/\s+/).filter(Boolean);
        const hits = items.map(it => ({ it, s: score(it, words) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 8);
        if (!hits.length) { addLog('No results for "' + q + '"'); return; }
        const box = document.createElement('div');
        box.className = 'lzx-sr';
        hits.forEach(({ it }) => {
            const row = document.createElement('a');
            row.className = 'lzx-sr-row';
            row.href = it.k === 'post' ? 'blog/index.html' + it.u : it.u;
            row.innerHTML = '<b>' + String(it.t).replace(/[<>&]/g, '') + '</b>' +
                '<em>' + (it.d || '') + '</em>' +
                '<i>' + (it.k === 'post' ? 'BLOG' : 'PAGE') + '</i>';
            row.addEventListener('click', (e) => {
                if (it.k === 'post' && window.BlogWarp) { e.preventDefault(); window.BlogWarp.open(it.u.replace(/^#/, '')); }
                else if (it.k === 'post') { e.preventDefault(); location.href = 'blog/index.html' + it.u; }
            });
            box.appendChild(row);
        });
        logContent.appendChild(box);
        logContent.scrollTop = logContent.scrollHeight;
        while (logContent.children.length > 100) logContent.removeChild(logContent.firstChild);
    }

    /* ---- 本地错误日志（最近 20 条，/errors 查看）+ 存档导出提醒（/remind） ---- */
    (function () {
        const K = 'lzx.errlog';
        function push(m) { try { const a = JSON.parse(localStorage.getItem(K) || '[]'); a.push({ t: Date.now(), m: String(m).slice(0, 160) }); localStorage.setItem(K, JSON.stringify(a.slice(-20))); } catch (e) {} }
        window.addEventListener('error', (e) => { if (e.message) push(e.message + ' @ ' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || 0)); });
        window.addEventListener('unhandledrejection', (e) => push('promise: ' + (e.reason && e.reason.message || e.reason)));
        setTimeout(() => {
            try {
                const r = JSON.parse(localStorage.getItem('lzx.backup.remind') || 'null');
                if (!r || !r.on) return;
                const last = +localStorage.getItem('lzx.backup.last') || 0, days = r.days || 30;
                if (Date.now() - last > days * 864e5) addLog(TL('提醒：已超过 ' + days + ' 天没有导出存档码（控制台的「存档」分区可导出；/remind off 关闭）', 'Reminder: no save export for over ' + days + ' days (export from the console Save tab; /remind off to stop)'));
            } catch (e) {}
        }, 4000);
    })();

    /* /open 与 /goto 共用的目标表：返回 true 表示已打开，false 表示模块尚未就绪 */
    const OPEN_TARGETS = {
        osu: () => { commands['/warp']('osu'); return true; },
        gamehub: () => { commands['/warp']('gamehub'); return true; },
        celeste: () => { commands['/warp']('celeste'); return true; },
        tools: () => !!(window.ToolsWarp && window.ToolsWarp.open) && (window.ToolsWarp.open(), true),
        photos: () => !!(window.PhotosWarp && window.PhotosWarp.open) && (window.PhotosWarp.open(), true),
        blog: () => !!(window.BlogWarp && window.BlogWarp.open) && (window.BlogWarp.open(), true),
        glyph: () => !!(window.GlyphWarp && window.GlyphWarp.open) && (window.GlyphWarp.open(), true),
        wiki: () => { openWiki(); return true; },
        about: () => !!(window.AboutWarp && window.AboutWarp.open) && (window.AboutWarp.open(), true),
        achievements: () => !!(window.LZXAchWall && window.LZXAchWall.open) && (window.LZXAchWall.open(), true),
        save: () => !!(window.LZXTool && window.LZXTool.open) && (window.LZXTool.open('save'), true),
        projects: () => { location.href = 'html/projects/projects.html'; return true; }
    };

    const commands = {
        '/errors': (arg) => {
            if (String(arg || '').trim() === 'clear') { try { localStorage.removeItem('lzx.errlog'); } catch (e) {} addLog('Errors: cleared'); return; }
            let a = []; try { a = JSON.parse(localStorage.getItem('lzx.errlog') || '[]'); } catch (e) {}
            if (!a.length) { addLog('Errors: none recorded'); return; }
            a.slice(-5).forEach((x) => addLog('Err ' + new Date(x.t).toLocaleString() + ' · ' + x.m));
            if (a.length > 5) addLog(TL('错误：共 ' + a.length + ' 条，仅显示最近 5 条（/errors clear 清空）', 'Errors: ' + a.length + ' total, showing the latest 5 (/errors clear to wipe)'));
        },
        '/remind': (arg) => {
            const v = String(arg || '').trim().toLowerCase();
            let r = {}; try { r = JSON.parse(localStorage.getItem('lzx.backup.remind') || '{}') || {}; } catch (e) {}
            if (v === 'off') r.on = false; else if (v === 'on' || !v) r.on = true; else if (/^\d{1,3}$/.test(v)) { r.on = true; r.days = Math.max(1, +v); }
            else { addLog(TL('用法：/remind on|off|<天数>', 'Usage: /remind on|off|<days>')); return; }
            try { localStorage.setItem('lzx.backup.remind', JSON.stringify(r)); } catch (e) {}
            addLog(TL('提醒：' + (r.on ? '每 ' + (r.days || 30) + ' 天提醒导出存档' : '关闭'), 'Reminder: ' + (r.on ? 'every ' + (r.days || 30) + ' days' : 'off')));
        },
        '/projects': () => { addLog('Opening projects…'); location.href = 'html/projects/projects.html'; },
        /* /root 已移除：强制切 hacker 主题会破坏当前主题观感 */
        '/matrix': () => { startMatrix(); if (mCanvas) { mCanvas.style.opacity = '1'; } refreshMatrixColor(); addLog('System: Matrix stream engaged'); },
        '/echo': () => {
            document.querySelectorAll('h1, h2, .glass-card').forEach(el => { el.style.textShadow = '5px 5px 0 var(--primary), -5px -5px 0 var(--secondary)'; });
            addLog('Effect: Visual echo synchronized');
            if (echoTimer) clearTimeout(echoTimer);
            echoTimer = setTimeout(() => { document.querySelectorAll('h1, h2, .glass-card').forEach(el => { el.style.textShadow = ''; }); echoTimer = null; }, 10000);
        },
        '/wiki': () => { addLog('Opening wiki…'); openWiki(); },
        '/blog': () => {
            if (window.BlogWarp) { window.BlogWarp.open(); addLog('Warp: blog mounted (in-page)'); }
            else { addLog('Error: blog offline'); }
        },
        '/glyph': () => {
            if (window.GlyphWarp) { window.GlyphWarp.open(); addLog('Warp: glyph engine mounted (in-page)'); }
            else { addLog('Error: glyph offline'); }
        },
        '/about': () => {
            if (window.AboutWarp) { window.AboutWarp.open(); addLog('Warp: about mounted (in-page)'); }
            else { addLog('Error: about offline'); }
        },
        '/s': (arg) => { searchSite(arg); },
        '/search': (arg) => { searchSite(arg); },
        '/admin': () => {
            addLog('Auth: redirecting to admin…');
            location.href = 'admin.html';
        },
        '/vibrate': () => {
            document.body.style.animation = 'shake .2s infinite';
            if (vibrateTimer) clearTimeout(vibrateTimer);
            vibrateTimer = setTimeout(() => { document.body.style.animation = 'none'; vibrateTimer = null; }, 3000);
            addLog('Warning: Shake active');
        },
        '/gravity': () => {
            document.querySelectorAll('.reveal, .glass-card, .project-item, h1, h2, p, img').forEach(el => {
                el.classList.add('gravity-applied');
                el.style.transform = `translate(${(Math.random() - 0.5) * 400}px, ${Math.random() * 400}px) rotate(${(Math.random() - 0.5) * 180}deg)`;
            });
            if (gravityTimer) clearTimeout(gravityTimer);
            gravityTimer = setTimeout(() => { resetGravity(); gravityTimer = null; }, 5000);
            addLog('Warning: Gravity engine failure');
        },
        '/glitch': () => {
            document.body.style.filter = 'contrast(1.5) saturate(2) hue-rotate(45deg)';
            document.body.style.animation = 'v-flicker .06s infinite';
            if (glitchTimer) clearTimeout(glitchTimer);
            glitchTimer = setTimeout(() => { document.body.style.filter = 'none'; document.body.style.animation = 'none'; glitchTimer = null; }, 3000);
            addLog('Critical: Data corruption detected');
        },
        '/binary': () => {
            document.querySelectorAll('h1, h2, p, a, span').forEach(node => {
                if (node.closest('#log-window') || node.id === 'typing-text' || node.id === 'logo-main' || node.children.length > 0 || node.dataset.original) return;
                node.dataset.original = node.textContent;
                node.textContent = node.textContent.replace(/[^\s]/g, () => Math.floor(Math.random() * 10));
            });
            addLog('System: Language deconstructed');
        },
        '/warp': (arg) => {
            const target = String(arg || '').toLowerCase().replace('!', '').trim();
            if (target === 'osu') {
                if (window.OsuWarp && window.OsuWarp.open) {
                    window.OsuWarp.open();
                    if (window.LZXAch) window.LZXAch.visit('osu');
                    addLog('Warp: osu! kernel mounted (in-page)');
                } else {
                    addLog('Error: osu! kernel offline');
                }
            } else if (target === 'gamehub' || target === 'game') {
                if (window.GameHubWarp && window.GameHubWarp.open) {
                    window.GameHubWarp.open();
                    if (window.LZXAch) window.LZXAch.visit('gamehub');
                    addLog('Warp: gamehub mounted (in-page)');
                } else {
                    addLog('Error: gamehub offline');
                }
            } else if (target === 'celeste') {
                if (window.CelesteWarp) {
                    window.CelesteWarp.open();
                    if (window.LZXAch) window.LZXAch.visit('celeste');
                    addLog('Warp: celeste mounted (in-page)');
                } else {
                    addLog('Error: celeste offline');
                }
            } else { addLog('Error: Unknown warp target — try "warp osu / warp gamehub / warp celeste"'); }
        },
        '/exit': () => { resetAll(); addLog('Session reset'); },
        '/help': () => {
            const keys = Object.keys(commands).filter(k => k !== '/help').sort();
            const grid = document.createElement('div');
            grid.className = 'cmd-grid';
            keys.forEach(k => {
                const cell = document.createElement('button');
                cell.type = 'button';
                cell.className = 'cmd-cell';
                cell.title = (currentLang === 'zh' ? '点击填入 ' : 'Click to fill in ') + k;
                const b = document.createElement('b'); b.textContent = k;
                const pd = PALETTE_DESC[k];
                const desc = pd ? (currentLang === 'zh' ? pd[0] : pd[1]) : '';
                const sp = document.createElement('span'); sp.textContent = desc || '—';
                cell.append(b, sp);
                cell.addEventListener('click', () => {
                    const el = $('danmaku-input');
                    if (!el) return;
                    el.value = k + ' ';
                    el.focus({ preventScroll: true });
                    try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {}
                });
                grid.appendChild(cell);
            });
            addLogBlock('Available commands · ' + keys.length, grid, 'Click a command to fill it in.');
            addLog(TL('播放器快捷键：Space 播放/暂停 · ← → ±5 秒 · ↑ ↓ 音量 · M 静音（输入框里不触发）', 'Player keys: Space play/pause · ← → seek 5s · ↑ ↓ volume · M mute (not while typing)'));
        },

        /* ---- 实用命令（v4.9） ---- */
        '/ls': () => {
            addLog('Modules: osu! · gamehub · celeste · tools · photos · glyph · wiki · about');
            addLog('Jump with /open <target> or /goto <target>');
        },
        '/goto': (arg) => {
            const t = String(arg || '').toLowerCase().replace('!', '').trim();
            if (t === 'home' || t === 'top') { resetAll(); window.scrollTo({ top: 0, behavior: 'smooth' }); addLog('Warp: home'); return; }
            if (t === 'game') { commands['/warp']('gamehub'); return; }
            if (t === 'osu' || t === 'gamehub' || t === 'celeste') { commands['/warp'](t); return; }
            if (OPEN_TARGETS[t]) { commands['/open'](t); return; }
            addLog('Error: /goto <osu|gamehub|celeste|tools|photos|blog|glyph|wiki|about|achievements|projects|home>');
        },
        '/open': (arg) => {
            const t = String(arg || '').toLowerCase().replace(/^#/, '').replace('!', '').trim();
            if (!t || !OPEN_TARGETS[t]) {
                addLog('Usage: /open <' + Object.keys(OPEN_TARGETS).join('|') + '>');
                return;
            }
            const ok = OPEN_TARGETS[t]();
            if (!ok) addLog('Error: ' + t + ' offline');
        },
        '/play': (arg) => {
            const P = window.CyberAudioPlayer;
            if (!P || !P.tracks) { addLog('Error: player offline'); return; }
            const list = P.tracks();
            if (!list.length) { addLog('Error: playlist empty'); return; }
            const q = String(arg || '').trim().toLowerCase();
            if (!q) {
                const cur = P.state ? P.state().title : '';
                addLog('Now: ' + (cur || '—'));
                addLog('Usage: /play <song or artist>');
                return;
            }
            const i = list.findIndex(x => String(x).toLowerCase().includes(q));
            if (i < 0) {
                addLog('No track matches "' + q + '"');
                addLog('Tracks: ' + list.slice(0, 6).join(' · ') + (list.length > 6 ? ' …' : ''));
                return;
            }
            P.playIndex(i);
            addLog('Playing: ' + list[i]);
        },
        '/theme': (arg) => {
            const ids = { cyber: 'theme-cyber', ocean: 'theme-ocean', sunset: 'theme-sunset', sweet: 'theme-sweet-pink', paper: 'theme-paper', brutal: 'theme-brutal' };
            const alias = { swiss: 'paper', 'sweet-pink': 'sweet', pink: 'sweet', 'neo-brutalism': 'brutal' };
            let t = String(arg || '').toLowerCase().replace('theme-', '').trim();
            if (alias[t]) t = alias[t];
            if (!t) { addLog('Themes: ' + Object.keys(ids).join(' · ')); return; }
            if (!ids[t]) { addLog('Error: unknown theme, try /theme ' + Object.keys(ids).join('|')); return; }
            switchThemeTo(ids[t]);
            addLog('Theme: Switched to ' + t.toUpperCase());
        },
        '/lang': (arg) => {
            const t = String(arg || '').toLowerCase().trim();
            if (t !== 'zh' && t !== 'en') { addLog('Usage: /lang zh|en'); return; }
            setLang(t);
        },
        '/ach': (arg) => {
            if (!window.LZXAch) { addLog('Error: achievements offline'); return; }
            const n = window.LZXAch.count(), total = window.LZXAch.total();
            const plain = String(arg || '').trim().toLowerCase() === 'list' || !window.LZXAchWall;
            if (!plain) {
                window.LZXAchWall.open();
                addLog('Achievements: ' + n + '/' + total + TL(' · 已打开成就墙（/ach list 看文本列表）', ' · wall opened (/ach list for text)'));
                return;
            }
            addLog('Achievements: ' + n + '/' + total);
            window.LZXAch.list().forEach(a => {
                if (a.at) addLog('  [' + a.id + '] ' + a.zh + ' — ' + a.desc);
            });
        },
        '/stats': () => {
            const rows = [];
            try {
                for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    if (!/best|pb|record|high/i.test(k)) continue;
                    let v = localStorage.getItem(k);
                    if (v && v.length > 26) { try { v = JSON.stringify(JSON.parse(v)); } catch (e) {} }
                    rows.push(k + ' = ' + String(v).slice(0, 40));
                }
            } catch (e) {}
            addLog('Local records: ' + (rows.length || 0));
            rows.slice(0, 8).forEach(r => addLog('  ' + r));
            if (!rows.length) addLog('  (none yet — go play something)');
        },
        '/clear': () => {
            if (logContent) logContent.innerHTML = '';
            addLog('Log cleared');
        },
        '/whoami': () => {
            let visits = 0;
            try { visits = parseInt(localStorage.getItem('lzx.visits') || '0', 10) + 1; localStorage.setItem('lzx.visits', String(visits)); } catch (e) {}
            addLog('guest@loopzlx — uid ' + (localStorage.getItem('lzx.uid') || 'anonymous'));
            addLog('Shell: LZX-KERNEL · visits: ' + visits);
        },
        '/date': () => {
            const d = new Date();
            addLog('Local time: ' + d.toString().replace(/ GMT.*/, '') + ' (UTC' + (d.getTimezoneOffset() <= 0 ? '+' : '-') + Math.abs(d.getTimezoneOffset() / 60) + ')');
        },
        '/uptime': () => {
            const t = Math.round(performance.now() / 1000);
            addLog('Session uptime: ' + Math.floor(t / 60) + 'm ' + (t % 60) + 's');
        },
        '/coffee': () => {
            addLog('       ( (');
            addLog('        ) )');
            addLog('      ........');
            addLog('      |      |]');
            addLog('      \\      /');
            addLog('       `----\'');
            addLog('Now brewing. Caffeine module engaged.');
        },
        '/diag': async () => {
            if (!window.LZXTool) { addLog('Error: diagnostics offline'); return; }
            addLog('Running self-check…');
            var r = await window.LZXTool.diag();
            addLog('Self-check: ' + (r.bad ? r.bad + ' FAILED / ' : '') + r.ok + ' OK');
            r.rows.forEach(function (row) {
                addLog('  ' + (row.state === 'ok' ? '[ok]  ' : row.state === 'warn' ? '[warn]' : '[FAIL]') + ' ' + row.name + (row.detail ? ' — ' + row.detail : ''));
            });
            if (r.bad) addLog(TL('提示：控制台「自检」分区可以复制完整报告', 'Hint: copy the full report from the console Diag tab'));
        },
        '/about': () => {
            if (!window.LZXTool) { addLog('Error: toolkit offline'); return; }
            window.LZXTool.open('about');
            addLog('Panel: about / shortcuts');
        },
        '/save': () => {
            if (!window.LZXTool) { addLog('Error: toolkit offline'); return; }
            window.LZXTool.open('save');
            addLog(TL('面板：存档（导出 / 导入）', 'Panel: save (export / import)'));
        },
        '/load': () => {
            if (!window.LZXTool) { addLog('Error: toolkit offline'); return; }
            window.LZXTool.open('save');
            addLog(TL('提示：在「存档」分区粘贴旧存档，先校验再导入', 'Hint: paste an old save in the Save tab, validate, then import'));
        },
        '/pb': () => {
            var rows = [];
            try {
                var opb = JSON.parse(localStorage.getItem('osu.best.v2') || '{}');
                var n = Object.keys(opb).length;
                var mx = 0;
                Object.keys(opb).forEach(function (k) { var v = opb[k]; var sc = (v && typeof v === 'object') ? (v.score || 0) : v; if (sc > mx) mx = sc; });
                rows.push(['osu!', n + TL(' 张图 · 最高 ', ' maps · best ') + (mx ? mx.toLocaleString() : '—')]);
            } catch (e) {}
            try {
                var cpb = JSON.parse(localStorage.getItem('celeste.pb.v1') || '{}');
                Object.keys(cpb).forEach(function (k) { rows.push(['celeste · ' + k, (parseFloat(cpb[k]) || 0).toFixed(2) + 's']); });
            } catch (e) {}
            [['2048', 'gh_2048_best'], ['snake', 'gh_snake_best'], ['mines', 'gh_mines_best']].forEach(function (p) {
                var v = localStorage.getItem(p[1]);
                if (v != null) rows.push([p[0], v]);
            });
            addLog('Personal bests:');
            if (!rows.length) addLog('  (none yet — go play something)');
            rows.forEach(function (r) { addLog('  ' + r[0] + ' — ' + r[1]); });
        },
        '/reset-ach': (arg) => {
            if (!window.LZXAch) { addLog('Error: achievements offline'); return; }
            if (String(arg || '').trim().toLowerCase() !== 'yes') { addLog(TL('警告：/reset-ach yes 会把成就清空', 'Warning: /reset-ach yes wipes achievements')); return; }
            window.LZXAch.reset();
            addLog('Achievements reset');
        }
    };

    /* 切主题时短暂关掉所有过渡：避免整页元素同时渐变、出现“闪一下”的观感 */
    let themeNoTransTimer = null;
    function muteTransitions() {
        const html = document.documentElement;
        html.classList.add('lzx-notrans');
        if (themeNoTransTimer) clearTimeout(themeNoTransTimer);
        themeNoTransTimer = setTimeout(() => html.classList.remove('lzx-notrans'), 420);
    }

    function switchThemeTo(targetTheme) {
        const snap = themeSnap();
        muteTransitions();
        const next = resolveTheme(targetTheme);
        document.documentElement.classList.remove(currentTheme);
        currentTheme = next;
        themeMode = targetTheme;
        document.documentElement.classList.add(currentTheme);
        localStorage.setItem('theme', targetTheme);
        document.documentElement.dataset.themeMode = targetTheme === 'auto' ? 'auto' : '';
        themeGradient(snap);
        if (matrixRunning) refreshMatrixColor();
        updateProjectImages();
    }

    function sendDanmaku() {
        const inputEl = $('danmaku-input');
        if (!inputEl) return;
        const raw = inputEl.value.trim();
        if (!raw) return;
        // 兼容不带斜杠的 warp（warp osu / warp osu!）
        const bareWarp = raw.match(/^warp\s+(.+)$/i);
        if (bareWarp) {
            addLog('Execute: /warp ' + bareWarp[1]);
            commands['/warp'](bareWarp[1]);
            inputEl.value = '';
            return;
        }
        /* 历史（最多 30 条）+ 终端积极度计数 */
        try {
            const hist = window.__lzxCmdHist ? window.__lzxCmdHist() : null;
            if (hist) {
                if (hist[hist.length - 1] !== raw) hist.push(raw);
                if (hist.length > 30) hist.shift();
                localStorage.setItem('lzx.hist', JSON.stringify(hist));
            }
        } catch (e) {}
        if (window.LZXAch) window.LZXAch.bump('cmd', 1, 'terminal-10', 10);

        if (raw.startsWith('/')) {
            const parts = raw.split(/\s+/);
            const cmd = parts[0].toLowerCase();
            const arg = parts.slice(1).join(' ');
            const fn = commands[cmd];
            addLog('Execute: ' + cmd + (arg ? ' ' + arg : ''));
            if (fn) fn(arg); else addLog('Error: Unknown command');
        } else {
            createD(raw, true);
            addLog('Broadcast: "' + raw.substring(0, 12) + '..."');
        }
        inputEl.value = '';
        lzxSuggestCommands();
    }

    /* v7.96 命令行：输入 / 时在输入栏上方给出命令补全，点一下即可填入；Esc / 失焦收起 */
    function lzxSuggestCommands() {
        const di = $('danmaku-input'), box = $('console-suggest');
        if (!di || !box) return;
        const rawV = di.value;
        const v = rawV.toLowerCase();
        if (document.activeElement !== di || !v.startsWith('/') || v.length > 48) {
            box.hidden = true; box.innerHTML = ''; return;
        }
        const hits = [];
        const sp = v.indexOf(' ');
        if (sp < 0) {
            Object.keys(commands).filter(k => k.startsWith(v))
                .sort((a, b) => (a === v ? -1 : b === v ? 1 : a.length - b.length || a.localeCompare(b)))
                .slice(0, 7).forEach(k => {
                    const d = PALETTE_DESC[k];
                    hits.push({ k: k, ins: k + ' ', d: d ? TL(d[0], d[1]) : '' });
                });
        } else {
            const name = v.slice(0, sp), arg = v.slice(sp + 1).toLowerCase();
            const SETS = {
                '/theme': ['cyber', 'ocean', 'sunset', 'sweet', 'paper', 'brutal'],
                '/open': Object.keys(OPEN_TARGETS),
                '/goto': ['home'].concat(Object.keys(OPEN_TARGETS)),
                '/lang': ['zh', 'en']
            };
            const opts = SETS[name];
            if (opts) opts.filter(o => o.startsWith(arg) && o !== arg).slice(0, 7).forEach(o => {
                hits.push({ k: o, ins: name + ' ' + o + ' ', d: TL('填入 ' + name + ' ' + o, 'Fill ' + name + ' ' + o) });
            });
        }
        if (!hits.length) { box.hidden = true; box.innerHTML = ''; return; }
        box.innerHTML = hits.map(h =>
            '<button type="button" class="console-sug" role="option" data-ins="' + h.ins.replace(/"/g, '&quot;') + '">' +
              '<b>' + h.k + '</b><span>' + h.d + '</span></button>'
        ).join('') + '<em class="console-sug-tip">' + TL('↑↓ 历史 · Tab 补全 · Enter 执行 · Esc 收起', '↑↓ history · Tab complete · Enter run · Esc close') + '</em>';
        box.hidden = false;
    }

    /* ---- 命令面板（Cmd/Ctrl+K）与快捷键速查（?） ---- */
    /* 命令说明：[中文, English]，渲染时按 currentLang 取 */
    const PALETTE_DESC = {
        '/s': ['站内搜索：博客文章 + 全站页面', 'Search posts and site pages'],
        '/search': ['同上，/search 关键词', 'Same as /s'],
        '/blog': ['打开博客（文章列表 + 评论）', 'Open the blog (posts + comments)'],
        '/glyph': ['打开字符引擎（站内覆盖层）', 'Open the glyph engine (in-page overlay)'],
        '/admin': ['站长入口（本地标记）', 'Admin switch (local flag)'],
        '/errors': ['查看最近的页面错误', 'Show recent page errors'],
        '/remind': ['存档导出提醒（on / off / 天数）', 'Save-export reminder (on / off / days)'],
        '/projects': ['作品页', 'Projects page'],
        '/warp': ['进入一个模块（osu / gamehub / celeste）', 'Enter a module (osu / gamehub / celeste)'],
        '/goto': ['跳到模块或回到首页', 'Jump to a module or home'],
        '/open': ['打开任意模块（tools / photos / blog / glyph / wiki / achievements / projects…）', 'Open any view (tools / photos / blog / glyph / wiki / achievements / projects…)'],
        '/play': ['按关键词播放歌单里的歌（/play 歌名）', 'Play a playlist track by keyword (/play title)'],
        '/ls': ['列出所有模块', 'List all modules'],
        '/theme': ['切换主题（cyber / ocean / sunset / sweet / paper / brutal）', 'Switch theme (cyber / ocean / sunset / sweet / paper / brutal)'],
        '/lang': ['切换语言（/lang zh|en）', 'Switch language (/lang zh|en)'],
        '/ach': ['打开成就墙（/ach list 看文本列表）', 'Open the achievement wall (/ach list for text)'],
        '/stats': ['查看本地最佳记录', 'Show local bests'],
        '/clear': ['清空终端日志', 'Clear the terminal log'],
        '/whoami': ['显示来访身份与会话信息', 'Show visitor and session info'],
        '/date': ['显示本地时间', 'Show local time'],
        '/uptime': ['显示本次会话已运行多久', 'Show session uptime'],
        '/coffee': ['泡一杯咖啡', 'Brew a coffee'],
        '/reset-ach': ['重置成就（/reset-ach yes）', 'Reset achievements (/reset-ach yes)'],
        '/diag': ['跑一遍站点自检（存储/模块/帧率/报错）', 'Run site self-check (storage/modules/fps/errors)'],
        '/about': ['打开关于面板（版本 / 快捷键）', 'Open the about panel (version / shortcuts)'],
        '/save': ['导出存档码（成绩 + 成就打包）', 'Export a save code (scores + achievements)'],
        '/load': ['导入存档码（先校验再合并）', 'Import a save code (validate, then merge)'],
        '/pb': ['列出各模块个人最佳', 'List personal bests per module'],
        '/matrix': ['数字雨', 'Digital rain'],
        '/glitch': ['画面故障', 'Screen glitch'],
        '/gravity': ['重力失效', 'Gravity off'],
        '/vibrate': ['屏幕震动', 'Screen shake'],
        '/wiki': ['打开站点百科（中 / 英）', 'Open the site wiki (zh / en)'],
        '/echo': ['回显一段文字', 'Echo some text'],
        '/help': ['列出全部命令', 'List every command'],
        '/binary': ['文字转二进制', 'Text to binary'],
        '/exit': ['复位画面特效', 'Reset screen effects']
    };

    /* v7.44.1：旧的 COMMAND PALETTE 已并入 ⌘K 命令面板（js/app/cmdk.js），
       这里只留一个给面板用的终端入口——把命令丢给终端执行。 */
    function initTerminalBridge() {
        window.__lzxRun = function (cmd) {
            const di = $('danmaku-input');
            if (!di) return false;
            di.value = String(cmd || '');
            if (typeof sendDanmaku === 'function') { sendDanmaku(); return true; }
            return false;
        };
    }

    function initHotkeys() {
        /* ? 的速查表已换成 7.48 的分组面板（main.js 末尾 openKeys），这里只留 1/2/3/4 与 Esc */
        const map = { '1': 'osu', '2': 'gamehub', '3': 'celeste' };
        document.addEventListener('keydown', e => {
            const tag = (e.target && e.target.tagName) || '';
            const typing = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable);
            if (typing) return;
            /* "/" 交给 ⌘K 面板（js/app/cmdk.js）打开命令模式 */
            const anyOverlay = document.body.classList.contains('osu-open') ||
                document.body.classList.contains('gamehub-open') ||
                document.body.classList.contains('celeste-open') ||
                document.body.classList.contains('wiki-open');
            if (anyOverlay) return;
            if (e.key === '4' && !e.ctrlKey && !e.metaKey && !e.altKey) { openWiki(); return; }
            if (map[e.key] && !e.ctrlKey && !e.metaKey && !e.altKey) {
                commands['/warp'](map[e.key]);
            }
        });
    }

    /* 首屏「最近更新」：只留最新 2 条（之前 3 条把首屏右栏撑太高），跟着站点语言切中英 */
    function initHeroLaunch() {
        const list = $('hu-list'), ver = $('hu-ver');
        if (!list) return;
        let payload = null;
        const isZh = () => (document.documentElement.lang || 'en').indexOf('zh') === 0;
        function paint() {
            if (!payload) return;
            const items = (payload.items || payload.changelog || []).slice(0, 2);
            if (!items.length) { list.innerHTML = '<li class="hu-item hu-empty">—</li>'; return; }
            const zh = isZh();
            list.innerHTML = '';
            items.forEach(c => {
                const li = document.createElement('li');
                li.className = 'hu-item';
                const v = document.createElement('span');
                v.className = 'hu-v';
                v.textContent = c.version || '';
                const dt = document.createElement('em');
                dt.textContent = (c.date || '').slice(5).replace('-', '.');
                v.appendChild(dt);
                const note = document.createElement('span');
                note.className = 'hu-note';
                note.textContent = (zh ? c.note : (c.noteEn || c.note)) || '';
                li.appendChild(v); li.appendChild(note);
                list.appendChild(li);
            });
        }
        /* data/latest.json 只含最近三条（由 tools/build.mjs 生成），比整份 version.json 小一个数量级 */
        fetch('data/latest.json', { cache: 'no-cache' })
            .then(r => r.json())
            .then(d => {
                payload = d;
                if (ver && d.version) ver.textContent = d.version;
                paint();
            })
            .catch(() => { list.innerHTML = '<li class="hu-item hu-empty">—</li>'; });
        window.addEventListener('lzx-language-change', () => setTimeout(paint, 220));
    }

    /* 首页 Recently 三栏：文章 / 照片 / 更新，读 data/recent.json，跟着语言切换 */
    function initRecently() {
        const grid = $('rc-grid');
        if (!grid) return;
        let data = null;
        const isZh = () => (document.documentElement.lang || 'en').indexOf('zh') === 0;
        const dstr = (d) => d ? String(d).replace(/-/g, '.') : '';
        function paint() {
            if (!data) return;
            const zh = isZh(), items = [];
            if (data.post) items.push({
                no: '01', kind: zh ? '文字' : 'WRITING',
                title: data.post.title,
                desc: zh ? (data.post.category + ' · ' + data.post.minutes + ' 分钟阅读') : (data.post.category + ' · ' + data.post.minutes + ' min read'),
                meta: dstr(data.post.date),
                href: 'blog/p/' + encodeURIComponent(data.post.slug) + '.html',
                go: zh ? '阅读 ↗' : 'READ ↗'
            });
            if (data.photo) items.push({
                no: '02', kind: zh ? '影像' : 'PHOTO',
                title: zh ? data.photo.zh : data.photo.en,
                desc: zh ? '照片墙里最新收进来的一张' : 'The newest frame on the photo wall',
                meta: String(data.photo.id).toUpperCase(),
                href: 'html/photos/index.html?photo=' + encodeURIComponent(data.photo.id),
                go: zh ? '看大图 ↗' : 'VIEW ↗'
            });
            if (data.update) items.push({
                no: '03', kind: zh ? '更新' : 'BUILD',
                title: 'v' + data.update.version,
                desc: zh ? data.update.note : (data.update.noteEn || data.update.note),
                meta: dstr(data.update.date),
                href: 'html/changelog/changelog.html',
                go: zh ? '看日志 ↗' : 'LOG ↗'
            });
            if (!items.length) { grid.innerHTML = '<div class="rc-empty">—</div>'; return; }
            grid.innerHTML = items.map(it =>
                '<a class="rc-item" href="' + it.href + '">' +
                    '<span class="rc-k"><b>' + it.no + '</b> / ' + escH(it.kind) + '</span>' +
                    '<h3>' + escH(it.title) + '</h3>' +
                    '<p>' + escH(it.desc) + '</p>' +
                    '<span class="rc-meta"><span>' + escH(it.meta) + '</span><span class="rc-go">' + escH(it.go) + '</span></span>' +
                '</a>'
            ).join('');
        }
        fetch('data/recent.json', { cache: 'no-cache' })
            .then(r => { if (!r.ok) throw 0; return r.json(); })
            .then(d => { data = d; paint(); })
            .catch(() => { grid.innerHTML = '<div class="rc-empty">—</div>'; });
        window.addEventListener('lzx-language-change', () => setTimeout(paint, 220));
    }

    function initMenu() {
        const toggle = $('menu-toggle'), menu = $('mobile-menu'), backdrop = $('m-backdrop');
        if (!toggle || !menu) return;
        /* 抽屉必须固定在视口左上角：导航栏滚动态带 backdrop-filter 会形成包含块，
           把留着 #mobile-menu 关在导航盒子里，所以提到 body 下 */
        if (menu.parentElement !== document.body) document.body.appendChild(menu);
        const focusables = () => Array.from(menu.querySelectorAll('a, button')).filter(el => el.offsetParent !== null);
        /* 抽屉头部：MENU 标签 + 关，避免只能靠点遮罩退出 */
        if (!menu.querySelector('.m-drawer-head')) {
            const head = document.createElement('div');
            head.className = 'm-drawer-head';
            const label = document.createElement('span');
            label.textContent = 'MENU';
            const close = document.createElement('button');
            close.type = 'button';
            close.className = 'm-drawer-x';
            close.setAttribute('aria-label', 'Close menu');
            close.innerHTML = '<i class="fas fa-times"></i>';
            close.addEventListener('click', () => setMenu(false));
            head.appendChild(label); head.appendChild(close);
            menu.insertBefore(head, menu.firstChild);
        }
        function setMenu(show, instant) {
            /* 立即收起：从抽屉点搜索时，抽屉的 260ms 滑出动画会和面板首帧抢帧 */
            if (instant) {
                menu.classList.add('m-noanim');
                if (backdrop) backdrop.classList.add('m-noanim');
                setTimeout(() => {
                    menu.classList.remove('m-noanim');
                    if (backdrop) backdrop.classList.remove('m-noanim');
                }, 60);
            }
            menu.classList.toggle('hidden', !show);
            menu.classList.toggle('flex', show);
            toggle.innerHTML = show ? '<i class="fas fa-times"></i>' : '<i class="fas fa-bars"></i>';
            toggle.setAttribute('aria-expanded', String(show));
            document.body.classList.toggle('nav-open', show);
            /* 左抽屉：模态语义 + 遮罩 + 焦点管理 */
            menu.setAttribute('role', 'dialog');
            menu.setAttribute('aria-modal', String(show));
            menu.setAttribute('aria-label', 'Menu');
            if (show) {
                const first = focusables()[0];
                if (first) setTimeout(() => first.focus({ preventScroll: true }), 60);
            } else if (!instant && document.body.contains(toggle)) {
                toggle.focus({ preventScroll: true });
            }
        }
        toggle.addEventListener('click', () => setMenu(menu.classList.contains('hidden')));
        if (backdrop) backdrop.addEventListener('click', () => setMenu(false));
        document.addEventListener('keydown', e => {
            const open = !menu.classList.contains('hidden');
            if (e.key === 'Escape' && open) setMenu(false);
            /* Tab 在抽屉内循环，别跑到背后内容上 */
            if (e.key === 'Tab' && open) {
                const list = focusables();
                if (!list.length) return;
                const first = list[0], last = list[list.length - 1];
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
            }
        });
        menu.querySelectorAll('a, button').forEach(el => el.addEventListener('click', () => {
            /* 语言 / 主题这类页内按钮不关闭抽屉，其余跳转关闭 */
            if (el.closest('.lang-switch') || el.id === 'mobile-theme-toggle') return;
            setMenu(false);
        }));
        /* 其它覆盖层（搜索面板）打开时要能把抽屉收掉 */
        window.LZXNav = window.LZXNav || {};
        window.LZXNav.closeMenu = instant => { if (!menu.classList.contains('hidden')) setMenu(false, !!instant); };
        document.addEventListener('lzx:overlay', e => {
            if (e.detail && e.detail.by !== 'menu' && e.detail.open && !menu.classList.contains('hidden')) setMenu(false);
        });
    }

    function init() {
        try {
            if (window.LZXNav) window.LZXNav.render();
            initProjects();
            initFilters();
            initRadar();
            initMenu();
            initHeroLaunch();
            initRecently();
            initTerminalBridge();
            initHotkeys();
            
            // 调用独立的音频模块
            if (window.CyberAudioPlayer) {
                window.CyberAudioPlayer.init(addLog);
            }

            /* 语言记忆：上次选的中文，刷新后仍然是中文 */
            var savedLang = 'en';
            try { savedLang = (localStorage.getItem('lzx.lang') === 'zh') ? 'zh' : 'en'; } catch (e) { savedLang = 'en'; }
            document.documentElement.lang = (savedLang === 'zh') ? 'zh-CN' : 'en';
            if (savedLang === 'zh') {
                document.querySelectorAll('.lang-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.lang === 'zh'));
            }
            setLang(savedLang, true);   /* 强制跑一次初始化：打字机 / 技能条 / 雷达标签 */
            CyberClock.start();

            document.querySelectorAll('.lang-btn').forEach(btn => btn.addEventListener('click', () => setLang(btn.dataset.lang)));

            const tBtn = $('theme-toggle');
            const mBtn = $('mobile-theme-toggle');
            if(tBtn) tBtn.addEventListener('click', switchTheme);
            if(mBtn) mBtn.addEventListener('click', switchTheme);
            updateProjectImages();

            const bc = $('broadcast-btn');
            if (bc) bc.addEventListener('click', sendDanmaku);
            const lc = $('log-clear');
            if (lc) lc.addEventListener('click', () => {
                if (logContent) logContent.textContent = '';
                addLog('System: Console cleared');
            });
            const di = $('danmaku-input');
            if (di) {
                /* ↑↓ 翻历史、Tab 补全命令（v4.9） */
                let hist = [], hi = -1;
                try { hist = JSON.parse(localStorage.getItem('lzx.hist') || '[]') || []; } catch (e) { hist = []; }
                window.__lzxCmdHist = () => hist;
                di.addEventListener('keydown', e => {
                    if (e.key === 'Escape') {
                        const sg = $('console-suggest');
                        if (sg && !sg.hidden) { e.preventDefault(); sg.hidden = true; sg.innerHTML = ''; return; }
                    }
                    if (e.key === 'Enter') {
                        /* 手机软键盘没有 Tab：输入唯一前缀（如 /he）按回车直接补全并执行；
                           多个候选时只补到公共前缀，避免误执行 */
                        const v0 = di.value.trim();
                        const lv = v0.toLowerCase();
                        if (lv.startsWith('/') && lv.indexOf(' ') < 0 && !commands[lv]) {
                            const hits = Object.keys(commands).filter(k => k.startsWith(lv));
                            if (hits.length === 1) {
                                di.value = hits[0] + ' ';
                                sendDanmaku(); hi = -1; return;
                            }
                            if (hits.length > 1) {
                                const pre = hits.reduce((a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return a.slice(0, i); });
                                if (pre.length > lv.length) { di.value = pre; lzxSuggestCommands(); e.preventDefault(); return; }
                            }
                        }
                        sendDanmaku(); hi = -1; return;
                    }
                    if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        if (!hist.length) return;
                        hi = (hi < 0) ? hist.length - 1 : Math.max(0, hi - 1);
                        di.value = hist[hi]; return;
                    }
                    if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        if (hi < 0) return;
                        hi++;
                        if (hi >= hist.length) { hi = -1; di.value = ''; }
                        else di.value = hist[hi];
                        return;
                    }
                    if (e.key === 'Tab') {
                        e.preventDefault();
                        const v = di.value.trim().toLowerCase();
                        if (!v.startsWith('/')) return;
                        const sp = v.indexOf(' ');
                        if (sp < 0) {
                            const hits = Object.keys(commands).filter(k => k.startsWith(v));
                            if (hits.length === 1) di.value = hits[0] + ' ';
                            else if (hits.length > 1) addLog('Match: ' + hits.join(' · '));
                            return;
                        }
                        /* 参数补全：/theme、/open、/goto、/lang */
                        const name = v.slice(0, sp);
                        const arg = v.slice(sp + 1).toLowerCase();
                        const SETS = {
                            '/theme': ['cyber', 'ocean', 'sunset', 'sweet', 'paper', 'brutal'],
                            '/open': Object.keys(OPEN_TARGETS),
                            '/goto': ['home'].concat(Object.keys(OPEN_TARGETS)),
                            '/lang': ['zh', 'en']
                        };
                        const opts = SETS[name];
                        if (!opts) return;
                        const hits = opts.filter(o => o.startsWith(arg));
                        if (hits.length === 1) di.value = name + ' ' + hits[0] + ' ';
                        else if (hits.length > 1) addLog('Match: ' + hits.join(' · '));
                    }
                    setTimeout(lzxSuggestCommands, 0);
                });
                di.addEventListener('input', lzxSuggestCommands);
                di.addEventListener('focus', lzxSuggestCommands);
                di.addEventListener('blur', () => setTimeout(() => {
                    if (document.activeElement !== di) {
                        const sg = $('console-suggest');
                        if (sg) { sg.hidden = true; sg.innerHTML = ''; }
                    }
                }, 140));
                const sug = $('console-suggest');
                if (sug) {
                    sug.addEventListener('pointerdown', e => {
                        const b = e.target && e.target.closest && e.target.closest('.console-sug');
                        if (!b) return;
                        e.preventDefault();
                        di.value = b.getAttribute('data-ins') || '';
                        di.focus();
                        lzxSuggestCommands();
                    });
                }
                window.addEventListener('lzx-language-change', () => { if (document.activeElement === di) lzxSuggestCommands(); });
            }
            /* 点击打开覆盖层记为一次访问 */
            document.addEventListener('click', e => {
                if (!window.LZXAch || !e.target || !e.target.closest) return;
                const el = e.target.closest('[data-osu-open],[data-gamehub-open],[data-celeste-open]');
                if (!el) return;
                if (el.hasAttribute('data-osu-open')) window.LZXAch.visit('osu');
                else if (el.hasAttribute('data-gamehub-open')) window.LZXAch.visit('gamehub');
                else window.LZXAch.visit('celeste');
            }, true);

            window.addEventListener('scroll', () => {
                const nav = $('main-nav');
                if (nav) nav.classList.toggle('scrolled', window.scrollY > 50);
            }, { passive: true });

            window.addEventListener('resize', () => { if (matrixRunning) initMatrix(); });

            document.addEventListener('visibilitychange', () => {
                if (document.hidden) {
                    if (matrixRunning) { matrixWasRunning = true; stopMatrix(); }
                } else if (matrixWasRunning) {
                    matrixWasRunning = false;
                    startMatrix();
                }
            });

            addLog('Kernel: OS initialization successful');
            setInterval(() => {
                if (document.hidden) return;
                const pool = ['Sync OK', 'Buffer stable', 'Link active'];
                addLog('Monitor: ' + pool[Math.floor(Math.random() * pool.length)]);
            }, 6000);
        } catch (err) {
            console.error('[Cyber] init error:', err);
        } finally {
            const reveals = Array.from(document.querySelectorAll('.reveal'));
            const vh = window.innerHeight || document.documentElement.clientHeight;
            reveals.forEach(el => {
                const r = el.getBoundingClientRect();
                if (r.top < vh && r.bottom > 0) el.classList.add('active');
            });
            if ('IntersectionObserver' in window) {
                const observer = new IntersectionObserver(entries => {
                    entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('active'); });
                }, { threshold: 0.1 });
                reveals.forEach(el => observer.observe(el));
            } else {
                reveals.forEach(el => el.classList.add('active'));
            }
            document.body.classList.add('js-ready');
            console.log('%c[Cyber] UI ready', 'color:#00ff41;font-weight:bold');
            /* 深链：load.html#gamehub / #osu / #celeste 直接进对应视图，收藏和 PWA 快捷方式都能用；
               前进后退也走同一套，别只处理首次加载 */
            setTimeout(deepLink, 80);
            window.addEventListener('hashchange', deepLink);

            /* ? / Esc 控制快捷键面板；输入框里不抢键 */
            document.addEventListener('keydown', function (e) {
                const t = e.target;
                const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/i.test(t.tagName));
                if (typing) return;
                if (e.key === '?') {
                    e.preventDefault();
                    const b = document.getElementById('lzx-keys');
                    if (b && !b.hidden) closeKeys(); else openKeys();
                    return;
                }
                if (e.key === 'Escape') closeKeys();
            });
            window.addEventListener('lzx-language-change', function () {
                const box = document.getElementById('lzx-keys');
                if (box && !box.hidden) paintKeys();
            });
        }
    }

    /* ------- 快捷键总览（按 ? 打开） -------
       播放器那组由 audio-player.js 注册（window.LZX_KEYS_PLAYER），改键位不用回来改这里 */
    const KEY_GROUPS = () => ([
        { zh: '播放器', en: 'PLAYER', rows: window.LZX_KEYS_PLAYER || [] },
        {
            zh: '搜索与命令面板', en: 'SEARCH', rows: [
                ['⌘K / Ctrl K', '打开命令面板', 'Command palette'],
                ['↑ ↓', '移动选中项', 'Move selection'],
                ['Enter', '打开选中项', 'Open'],
                ['Esc', '关闭', 'Close'],
            ]
        },
        {
            zh: '终端', en: 'TERMINAL', rows: [
                ['/', '聚焦输入框（主页）', 'Focus prompt'],
                ['↑ ↓', '翻历史命令', 'History'],
                ['/help', '全部命令列表', 'List commands'],
                ['1 2 3', '依次进入 osu! / GameHub / Wiki', 'Warp 1/2/3'],
            ]
        },
        {
            zh: '页面与阅读', en: 'PAGES', rows: [
                ['?', '打开这张表', 'This panel'],
                ['/', 'wiki 页内搜索聚焦', 'Wiki search'],
                ['Esc', '清空 wiki 搜索', 'Clear wiki search'],
                ['← →', '博客静态页：切上下篇', 'Prev / next post'],
            ]
        },
    ]);

    function buildKeyPanel() {
        if (document.getElementById('lzx-keys')) return document.getElementById('lzx-keys');
        const box = document.createElement('div');
        box.id = 'lzx-keys';
        box.className = 'lzx-kp';
        box.hidden = true;
        const zh = document.documentElement.lang !== 'en';
        box.innerHTML = '<div class="lzx-keys-card" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">' +
            '<div class="lzx-keys-head"><b>' + (zh ? '快捷键' : 'SHORTCUTS') + ' // KEYS</b>' +
            '<i class="fas fa-times" id="lzx-keys-x" role="button" aria-label="Close"></i></div>' +
            '<div class="lzx-keys-grid"></div>' +
            '<div class="lzx-keys-foot">' + (zh ? '按 ? 或 Esc 关闭' : 'Press ? or Esc to close') + '</div></div>';
        document.body.appendChild(box);
        box.addEventListener('click', (e) => {
            if (e.target === box || e.target.id === 'lzx-keys-x') closeKeys();
        });
        return box;
    }
    function paintKeys() {
        const box = buildKeyPanel();
        const zh = document.documentElement.lang !== 'en';
        const grid = box.querySelector('.lzx-keys-grid');
        grid.innerHTML = KEY_GROUPS().map((g) => {
            if (!g.rows || !g.rows.length) return '';
            return '<section class="lzx-keys-g"><h4>' + (zh ? g.zh : g.en) + '</h4>' +
                g.rows.map((r) => '<div class="krow"><kbd>' + r[0] + '</kbd><span>' + (zh ? r[1] : r[2]) + '</span></div>').join('') + '</section>';
        }).join('');
        return box;
    }
    function openKeys() { const box = paintKeys(); box.hidden = false; requestAnimationFrame(() => box.classList.add('on')); }
    function closeKeys() { const box = document.getElementById('lzx-keys'); if (!box) return; box.classList.remove('on'); box.hidden = true; }

        /* 深链映射：hash → warp 目标（只认这三个视图，别的 hash 不拦） */
    const DEEP = { gamehub: 'gamehub', game: 'gamehub', osu: 'osu', celeste: 'celeste' };
    let deepBusy = false;
    function deepLink() {
        const h = String(location.hash || '').replace(/^#/, '').toLowerCase();
        const target = DEEP[h];
        if (!target || deepBusy) return;
        deepBusy = true;
        try { commands['/warp'](target); } catch (e) {}
        setTimeout(function () { deepBusy = false; }, 600);
    }

    /* ------- 让外部模块能一键暂停底部音乐播放器（进 osu 时自动停） ------- */
    window.pauseSiteAudio = function () {
        try {
            var a = document.getElementById('bg-audio');
            if (!a || a.paused) return false;
            a.pause();
            var icon = document.getElementById('play-icon');
            if (icon) icon.className = 'fas fa-play';
            var box = document.getElementById('audio-container');
            if (box) box.classList.remove('playing');
            return true;
        } catch (e) { return false; }
    };

    /* ------- 站点防复制 / 防右键（输入框、文本框仍可正常选中输入） ------- */
    function isEditable(el) {
        if (!el || !el.closest) return false;
        return !!el.closest('input, textarea, [contenteditable="true"]');
    }
    document.addEventListener('contextmenu', function (e) {
        if (isEditable(e.target)) return;     /* 输入框里保留原生菜单，方便粘贴 */
        e.preventDefault();
    });
    ['copy', 'cut'].forEach(function (ev) {
        document.addEventListener(ev, function (e) {
            if (isEditable(e.target)) return;
            e.preventDefault();
        });
    });
    document.addEventListener('dragstart', function (e) {
        if (isEditable(e.target)) return;
        e.preventDefault();
    });
    document.addEventListener('selectstart', function (e) {
        if (isEditable(e.target)) return;
        e.preventDefault();
    });

    /* ---- v5.3 分区记忆：刷新 / 重开站点后回到上次所在的覆盖层 ---- */
    (function () {
        var VIEW_KEY = 'lzx.lastview';
        var REMEMBER_KEY = 'lzx.rememberview';
        var MAP = { 'osu-open': 'osu', 'gamehub-open': 'gamehub', 'celeste-open': 'celeste' };
        var last = null, restoring = false;
        try { last = localStorage.getItem(VIEW_KEY); } catch (e) {}

        function remember() {
            try { return localStorage.getItem(REMEMBER_KEY) !== '0'; } catch (e) { return true; }
        }
        function record() {
            if (restoring) return;   /* 恢复期间 body 还是首页状态，不能把「上次所在分区」覆盖成 home */
            var cls = document.body.classList, cur = 'home';
            Object.keys(MAP).forEach(function (c) { if (cls.contains(c)) cur = MAP[c]; });
            if (cur === last) return;
            last = cur;
            try { localStorage.setItem(VIEW_KEY, cur); } catch (e) {}
        }
        function restore() {
            if (!remember() || !last || last === 'home') return;
            /* 各模块是在 main.js 之后按顺序懒加载的：固定等 1.1s 在慢网络下模块还没就绪，恢复会静默失败。
               改成轮询（每 250ms，最多 20s）：模块就绪并真的打开了才算成功；期间用户自己打开了别的覆盖层就不抢。 */
            var openers = {
                osu: function () { if (!window.OsuWarp) return false; window.OsuWarp.open(); return true; },
                gamehub: function () { if (!window.GameHubWarp) return false; window.GameHubWarp.open(); return true; },
                celeste: function () { if (!window.CelesteWarp) return false; window.CelesteWarp.open(); return true; }
            };
            var target = last;
            if (!openers[target]) return;
            var tries = 0;
            restoring = true;
            function done() { clearInterval(poll); restoring = false; record(); }
            var poll = setInterval(function () {
                if (++tries > 80 || layerOpen()) { done(); return; }
                var ok = false;
                try { ok = openers[target](); } catch (e) { ok = false; }
                if (ok) { done(); addLog('Resume: ' + target + ' restored (last session)'); }
            }, 250);
        }

        /* 覆盖层打开/切换/关闭都记录：全部关闭时写回 home，
           否则「进过 osu → 回主页 → 刷新」会被错误地拽回 osu */
        try {
            new MutationObserver(function () { record(); })
                .observe(document.body, { attributes: true, attributeFilter: ['class'] });
        } catch (e) {}

        window.LZXView = {
            last: function () { return last; },
            remember: remember,
            setRemember: function (on) {
                try { localStorage.setItem(REMEMBER_KEY, on ? '1' : '0'); } catch (e) {}
            },
            forget: function () { try { localStorage.removeItem(VIEW_KEY); } catch (e) {} }
        };
        restore();
    })();


    // Synthwave cursor polish (desktop only; touch devices retain native input affordances).
    (function initSynthCursor(){
        if (!window.matchMedia('(hover:hover) and (pointer:fine)').matches) return;
        const cur=document.createElement('div'); cur.id='lzx-synth-cursor'; cur.setAttribute('aria-hidden','true'); document.body.appendChild(cur);
        let raf=0,x=0,y=0; function move(e){x=e.clientX;y=e.clientY;if(!raf)raf=requestAnimationFrame(()=>{cur.style.left=x+'px';cur.style.top=y+'px';cur.classList.add('visible');raf=0;});}
        document.addEventListener('pointermove',move,{passive:true});document.addEventListener('pointerleave',()=>cur.classList.remove('visible'));document.addEventListener('pointerenter',()=>cur.classList.add('visible'));
        document.addEventListener('pointerdown',()=>cur.classList.add('down'));document.addEventListener('pointerup',()=>cur.classList.remove('down'));
        document.addEventListener('mouseover',e=>{if(e.target.closest('a,button,input,select,textarea,[role=button],.project-item,.filter-btn'))cur.classList.add('hover');});document.addEventListener('mouseout',e=>{if(e.target.closest('a,button,input,select,textarea,[role=button],.project-item,.filter-btn'))cur.classList.remove('hover');});
        const themeObs=new MutationObserver(()=>{cur.style.display=document.documentElement.classList.contains('theme-synthwave')?'block':'none';});themeObs.observe(document.documentElement,{attributes:true,attributeFilter:['class']});cur.style.display=document.documentElement.classList.contains('theme-synthwave')?'block':'none';
    })();

    /* 深链：404 页、作品详情页与外部链接用 ?tools / ?gamehub / ?osu / ?save 等直开对应模块 */
    (function deepLink() {
        var q;
        try { q = new URLSearchParams(location.search); } catch (e) { return; }
        var want = null;
        ['tools', 'gamehub', 'osu', 'celeste', 'blog', 'glyph', 'photos', 'about', 'save', 'ach', 'wiki'].some(function (k) { if (q.has(k)) { want = k; return true; } return false; });
        /* osu 谱面深链要等曲库（IndexedDB）读完才用得上，先存一份再清地址栏 */
        if (q.has('osu')) { try { sessionStorage.setItem('osu_deeplink', location.search); } catch (e) {} }
        if (!want) return;
        var tries = 0, tick = setInterval(function () {
            var ok = false;
            try {
                if (want === 'tools') ok = !!(window.ToolsWarp && window.ToolsWarp.open) && (window.ToolsWarp.open(), true);
                else if (want === 'gamehub') ok = !!(window.GameHubWarp && window.GameHubWarp.open) && (window.GameHubWarp.open(), window.LZXAch && window.LZXAch.visit('gamehub'), true);
                else if (want === 'osu') ok = !!(window.OsuWarp && window.OsuWarp.open) && (window.OsuWarp.open(), window.LZXAch && window.LZXAch.visit('osu'), true);
                else if (want === 'celeste') ok = !!(window.CelesteWarp && window.CelesteWarp.open) && (window.CelesteWarp.open(), window.LZXAch && window.LZXAch.visit('celeste'), true);
                else if (want === 'blog') ok = !!(window.BlogWarp && window.BlogWarp.open) && (window.BlogWarp.open(), true);
                else if (want === 'glyph') ok = !!(window.GlyphWarp && window.GlyphWarp.open) && (window.GlyphWarp.open(), true);
                else if (want === 'photos') ok = !!(window.PhotosWarp && window.PhotosWarp.open) && (window.PhotosWarp.open(), true);
                else if (want === 'about') ok = !!(window.AboutWarp && window.AboutWarp.open) && (window.AboutWarp.open(), true);
                else if (want === 'save') ok = !!(window.LZXTool && window.LZXTool.open) && (window.LZXTool.open('save'), true);
                else if (want === 'ach') ok = !!(window.LZXAchWall && window.LZXAchWall.open) && (window.LZXAchWall.open(), true);
                else if (want === 'wiki') { openWiki(); ok = true; }
            } catch (e) { ok = false; }
            if (ok) {
                clearInterval(tick);
                try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
            } else if (++tries > 40) clearInterval(tick);
        }, 200);
    })();

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
