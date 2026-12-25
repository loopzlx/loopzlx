/* projects-data.js —— 作品页（列表 + 详情）唯一数据源
 * 列表页 html/projects/projects.html 与详情页 html/projects/project.html 都从这里渲染，
 * 改一个项目只需改这一处。所有文案都是 { en, zh } 双语，默认英文。 */
(function () {
    'use strict';

    var P = [
        {
            id: 'osu',
            num: '01',
            cover: 'img/projects/osu-kernel-cyber.svg',
            coverLight: 'img/projects/osu-kernel-light.svg',
            coverBrutal: 'img/projects/osu-kernel-brutal.svg',
            title: { en: 'osu! Kernel', zh: 'osu! 内核' },
            kicker: { en: 'RHYTHM ENGINE', zh: '节奏游戏引擎' },
            tagline: {
                en: 'A four-mode rhythm game that runs entirely in the browser — one timing core, four rule sets, no server.',
                zh: '纯浏览器运行的四模式音游：一个判定核心、四套规则，没有服务器。'
            },
            year: '2025–2026',
            status: { en: 'LIVE', zh: '线上可玩' },
            tone: 'live',
            shot: 'img/projects/shots/osu.webp',
            shotCap: { en: 'osu! mode · beatmap library', zh: 'osu! 模式 · 谱面库' },
            role: { en: 'Engine · Gameplay · UI', zh: '引擎 · 玩法 · 界面' },
            stack: ['Canvas 2D', 'Web Audio', 'JSZip'],
            cmd: '/warp osu',
            primary: { label: { en: 'Play in browser', zh: '站内开玩' }, href: '../../load.html?osu' },
            links: [
                { label: { en: 'Source on GitHub', zh: 'GitHub 源码' }, href: 'https://github.com/loopzlx/loopzlx.github.io', ext: true }
            ],
            overview: {
                en: [
                    'Standard, taiko, catch and mania live in one module and share a single audio clock, hit-window table and results screen. Only the judgement rules, sprites and input layout branch per mode.',
                    'The goal is faithfulness before flourish: approach rate, circle size, stacking thresholds and combo colours are derived from the original formulas, so a beatmap reads the way it should.'
                ],
                zh: [
                    'std、taiko、catch、mania 四种模式共用一个模块，共享同一套音频时钟、判定窗口表和结算界面；按模式分开的只有判定规则、贴图和输入布局。',
                    '原则是先还原再谈表现：AR、CS、堆叠阈值和连击色都由原版公式推导，谱面打起来先得像原版。'
                ]
            },
            highlights: [
                {
                    t: { en: 'One timing core, four rule sets', zh: '一个判定核心，四套规则' },
                    d: { en: 'Every mode listens to the same clock and hit windows; only judgement and rendering rules differ.', zh: '四种模式听同一个时钟、用同一套命中窗口，不同的只有判定与渲染规则。' }
                },
                {
                    t: { en: '.osz straight from disk', zh: '直接读 .osz 文件' },
                    d: { en: 'Drop a .osz or .osu file in and JSZip unpacks it in the browser — nothing is uploaded.', zh: '拖入 .osz / .osu 文件，用 JSZip 在本地解包，不上传任何东西。' }
                },
                {
                    t: { en: 'Skins, storyboards, replays', zh: '皮肤、故事板、回放' },
                    d: { en: 'Custom skins swap the HUD, storyboard layers play behind the playfield, and finished runs can be reviewed as replays.', zh: '自定义皮肤替换整套 HUD，故事板图层在场地后播放，打完的一局可以当回放复盘。' }
                },
                {
                    t: { en: 'Mouse, keys and touch', zh: '鼠标、键盘、触屏' },
                    d: { en: 'Pointer Events feed one input pipeline, so desktop play and mobile landscape play share the same code path.', zh: 'Pointer Events 统一输入管线，桌面与手机横屏走同一条代码路径。' }
                }
            ],
            specs: [
                { k: { en: 'Rendering', zh: '渲染' }, v: { en: 'Canvas 2D at devicePixelRatio with a DOM HUD overlay and a live FPS graph.', zh: '按 devicePixelRatio 绘制的 Canvas 2D，加 DOM HUD 覆盖层与实时 FPS 曲线。' } },
                { k: { en: 'Audio', zh: '音频' }, v: { en: 'Web Audio schedules music and hitsounds on one clock so offsets stay stable across modes.', zh: 'Web Audio 用同一个时钟调度音乐与打击音，各模式偏移保持一致。' } },
                { k: { en: 'Delivery', zh: '加载' }, v: { en: 'Lazy-loaded overlay: the home page ships zero rhythm-game code until you open it.', zh: '覆盖层懒加载：不打开就不加载任何音游代码。' } }
            ]
        },
        {
            id: 'gamehub',
            num: '02',
            cover: 'img/projects/game-hub-cyber.svg',
            coverLight: 'img/projects/game-hub-light.svg',
            coverBrutal: 'img/projects/game-hub-brutal.svg',
            title: { en: 'GameHub', zh: '游戏中心' },
            kicker: { en: 'MINI ARCADE', zh: '迷你街机' },
            tagline: {
                en: '2048, Snake and Minesweeper in one shell with shared bests, save slots and full-screen touch gestures.',
                zh: '2048、贪吃蛇、扫雷装进同一个壳：共享最高分、存档位与整屏手势。'
            },
            year: '2025–2026',
            status: { en: 'LIVE', zh: '线上可玩' },
            tone: 'live',
            shot: 'img/projects/shots/gamehub.webp',
            shotCap: { en: 'Arcade menu · every game in one shell', zh: '街机菜单 · 一个外壳里的全部游戏' },
            role: { en: 'Gameplay · Shell · Mobile', zh: '玩法 · 外壳 · 移动端' },
            stack: ['Vanilla JS', 'Pointer Events', 'localStorage'],
            cmd: '/warp gamehub',
            primary: { label: { en: 'Open GameHub', zh: '打开游戏中心' }, href: '../../load.html?gamehub' },
            links: [
                { label: { en: 'Source on GitHub', zh: 'GitHub 源码' }, href: 'https://github.com/loopzlx/loopzlx.github.io', ext: true }
            ],
            overview: {
                en: [
                    'A small arcade built on one shared shell: 2048, Snake and Minesweeper sit next to reaction and memory toys, all using the same score bar, view switcher and save conventions.',
                    'It is also the sandbox for heavier experiments — a WASM view loads extra games on demand without slowing the rest of the hub down.'
                ],
                zh: [
                    '一个小型街机，架在同一个外壳上：2048、贪吃蛇、扫雷旁边放着反应力与记忆力小玩具，全部共用计分条、视图切换和存档约定。',
                    '它同时也是较重实验的沙盒——WASM 视图按需加载额外游戏，不拖慢整个游戏中心。'
                ]
            },
            highlights: [
                {
                    t: { en: '2048 with 20-step undo', zh: '2048 支持 20 步撤销' },
                    d: { en: 'Queued input during tile transitions and a 20-step history, so fast swipes never drop a move.', zh: '方块过渡期间输入排队，保留 20 步历史，连滑不会丢步。' }
                },
                {
                    t: { en: 'Shared score bar and saves', zh: '统一计分条与存档' },
                    d: { en: 'Best scores for every game are stored locally and travel with the site save code.', zh: '每个游戏的最高分都存在本地，并随站点存档码一起迁移。' }
                },
                {
                    t: { en: 'Desktop drag = phone swipe', zh: '桌面拖拽 = 手机滑动' },
                    d: { en: 'One pointer gesture layer dispatches direction and tap for every game, on every screen size.', zh: '一层整屏指针手势为所有游戏分发方向与点击，各种屏幕尺寸通用。' }
                },
                {
                    t: { en: 'WASM loader on the side', zh: '旁挂 WASM 加载器' },
                    d: { en: 'A dedicated WASM view keeps larger, heavier ports out of the core bundle.', zh: '独立的 WASM 视图让更大、更重的移植不进入核心包。' }
                }
            ],
            specs: [
                { k: { en: 'State', zh: '状态' }, v: { en: 'Each game restores from its own localStorage slot; the shell keeps scores and bests in sync.', zh: '每个游戏从自己的 localStorage 槽位恢复，外壳同步分数与最高分。' } },
                { k: { en: 'Input', zh: '输入' }, v: { en: 'Pointer Events feed one direction / tap dispatcher shared by mouse, pen and touch.', zh: 'Pointer Events 喂给同一个方向/点击分发器，鼠标、笔、触屏共用。' } },
                { k: { en: 'Screens', zh: '适配' }, v: { en: 'Portrait and landscape layouts, safe-area padding and a fullscreen play mode on phones.', zh: '竖屏与横屏两套布局、安全区内边距，手机上可全屏游玩。' } }
            ]
        },
        {
            id: 'celeste',
            num: '03',
            cover: 'img/projects/celeste-layer-cyber.svg',
            coverLight: 'img/projects/celeste-layer-light.svg',
            coverBrutal: 'img/projects/celeste-layer-brutal.svg',
            title: { en: 'Celeste Layer', zh: '蔚蓝复刻' },
            kicker: { en: 'PRECISION PLATFORMER', zh: '精确平台跳跃' },
            tagline: {
                en: 'A browser take on Celeste movement at 320×180 and a fixed 60 fps, plus a level editor that exports share links.',
                zh: '在浏览器里复刻蔚蓝手感：320×180、固定 60 fps 逻辑步长，外加能导出分享链接的关卡编辑器。'
            },
            year: '2025–2026',
            status: { en: 'LIVE', zh: '线上可玩' },
            tone: 'live',
            shot: 'img/projects/shots/celeste.webp',
            shotCap: { en: 'Forsaken City 1A · live gameplay', zh: '被遗忘的城市 1A · 实机画面' },
            role: { en: 'Physics · Editor · Rendering', zh: '物理 · 编辑器 · 渲染' },
            stack: ['Canvas 2D', 'Fixed 60 fps', 'Level editor'],
            cmd: '/warp celeste',
            primary: { label: { en: 'Play in browser', zh: '站内开玩' }, href: '../../load.html?celeste' },
            links: [
                { label: { en: 'Celeste Wiki · 77 techs', zh: '蔚蓝技巧百科 · 77 项' }, href: '../wiki/wiki.html' },
                { label: { en: 'Source on GitHub', zh: 'GitHub 源码' }, href: 'https://github.com/loopzlx/loopzlx.github.io', ext: true }
            ],
            overview: {
                en: [
                    'Celeste\'s movement rewritten in vanilla JavaScript: 320×180 logical resolution, 8-pixel tiles and a fixed 60 fps step. Run, jump, dash, climb, wall-jump, dream blocks and berries are all here.',
                    'The editor is part of the same build. Sketch a room, drop spikes and springs, test it immediately, then hand someone a link that only pre-fills the level — nothing is written until the player chooses to load it.'
                ],
                zh: [
                    '用原生 JavaScript 重写的蔚蓝移动：320×180 逻辑分辨率、8 像素瓦片、固定 60 fps 逻辑步长。跑、跳、冲刺、攀爬、踢墙、果冻和草莓都在。',
                    '关卡编辑器与游戏在同一个构建里：画房间、放刺和弹簧、立刻试玩，然后把链接发给别人——链接只预填关卡，玩家确认后才会载入。'
                ]
            },
            highlights: [
                {
                    t: { en: 'Constants from Player.cs', zh: '常量取自 Player.cs' },
                    d: { en: 'Run 90, jump −105, gravity 900, coyote 0.1 s, jump buffer 0.15 s — the original values, not tuned by feel.', zh: '跑速 90、起跳 −105、重力 900、土狼时间 0.1 秒、跳跃缓冲 0.15 秒，全部沿用原版常量而不是凭手感调参。' }
                },
                {
                    t: { en: 'Level editor + share links', zh: '关卡编辑器 + 分享链接' },
                    d: { en: 'Build a room, clear it, and share it through the URL. Levels live in the link, not on a server.', zh: '做一张图、自己通关，再用 URL 分享。关卡装在链接里，不存服务器。' }
                },
                {
                    t: { en: 'Portrait phone layout', zh: '竖屏手机布局' },
                    d: { en: 'The overlay adapts to portrait screens with touch controls, so it plays on a phone without a keyboard.', zh: '覆盖层适配竖屏并带触屏操作，没有键盘也能在手机上玩。' }
                },
                {
                    t: { en: 'Companion reference', zh: '配套资料库' },
                    d: { en: 'Every trick the engine implements is documented frame by frame in the Celeste Wiki.', zh: '引擎里实现的每个技巧，都在蔚蓝百科里按帧记录。' }
                }
            ],
            specs: [
                { k: { en: 'Loop', zh: '主循环' }, v: { en: 'An accumulator advances physics in fixed 1/60 s steps; rendering follows the latest state.', zh: '累加器按固定 1/60 秒推进逻辑，渲染跟随最新状态。' } },
                { k: { en: 'Physics', zh: '物理' }, v: { en: '8 px tile collision with 4 / 5 px corner correction, coyote time and input buffering.', zh: '8 像素瓦片碰撞，4 / 5 像素擦角修正，土狼时间与输入缓冲。' } },
                { k: { en: 'Source', zh: '来源' }, v: { en: 'Public physics constants taken from decompiled Celeste 1.4.0.0 — no original code shipped.', zh: '公开物理常量取自 Celeste 1.4.0.0 反编译版，不包含原版代码。' } }
            ]
        },
        {
            id: 'wiki',
            num: '04',
            cover: 'img/projects/wiki-cyber.svg',
            coverLight: 'img/projects/wiki-light.svg',
            coverBrutal: 'img/projects/wiki-brutal.svg',
            title: { en: 'Celeste Wiki', zh: '蔚蓝技巧百科' },
            kicker: { en: 'REFERENCE · 77 TECHS', zh: '资料库 · 77 项技巧' },
            tagline: {
                en: 'A bilingual Celeste reference: 77 techniques with frame counts, source evidence and a reverse number lookup.',
                zh: '双语蔚蓝资料库：77 项技巧的帧数、源码佐证，外加数值反查。'
            },
            year: '2025–2026',
            status: { en: 'ONLINE', zh: '已上线' },
            tone: 'online',
            shot: 'img/projects/shots/wiki.webp',
            shotCap: { en: 'Celeste Wiki · 77 techniques and constants', zh: '蔚蓝百科 · 77 项技巧与常量' },
            role: { en: 'Research · Writing · Front-end', zh: '考据 · 撰稿 · 前端' },
            stack: ['Static HTML', 'Decompiled source', 'CSV / JSON export'],
            cmd: '/wiki',
            primary: { label: { en: 'Read the wiki', zh: '打开百科' }, href: '../wiki/wiki.html' },
            links: [
                { label: { en: 'Technique · Live engine', zh: '复刻引擎 · 在线试玩' }, href: '../../load.html?celeste' }
            ],
            overview: {
                en: [
                    'A single-page reference for Celeste tech, measured at 60 fps: 77 entries covering 63 vanilla techniques and 14 GM+ extensions, each with difficulty, key numbers and a one-line principle.',
                    'Numbers are not folklore here. Every constant is tagged with where it comes from — decompiled source, community wiki, or empirical testing — and the decompiled Player.cs is included as evidence.'
                ],
                zh: [
                    '一页式蔚蓝技巧资料库，统一按 60 fps 口径：77 个条目涵盖原版 63 项与 GM+ 扩展 14 项，每条都标出难度、关键数值和一句话原理。',
                    '这里的数字不讲传说：每个常量都标注出处——反编译源码、社区 wiki 或实测推导，并附上反编译的 Player.cs 作佐证。'
                ]
            },
            highlights: [
                {
                    t: { en: '77 entries on one page', zh: '一页 77 条' },
                    d: { en: 'Grouped by family, searchable, with a full sortable table of every technique.', zh: '按类别分组、可搜索，并附完整总表。' }
                },
                {
                    t: { en: 'Reverse number lookup', zh: '数值反查' },
                    d: { en: 'Type 240, 18, 0.25 or 288 and find which technique uses that number.', zh: '输入 240、18、0.25 或 288，直接倒查哪个技巧用到这个数。' }
                },
                {
                    t: { en: '36 source snippets', zh: '36 段源码' },
                    d: { en: 'Quoted line ranges from decompiled 1.4.0.0 Player.cs, each copyable and foldable, plus the full file to download.', zh: '摘自 1.4.0.0 反编译 Player.cs 的行号片段，可复制、可折叠，整份文件也能下载。' }
                },
                {
                    t: { en: 'Export and embed modes', zh: '导出与嵌入模式' },
                    d: { en: 'Export the master table as CSV, JSON or Markdown; ?embed=1 strips the chrome for the in-site window.', zh: '总表可导出 CSV / JSON / Markdown；?embed=1 去掉外壳供站内窗口内嵌。' }
                }
            ],
            specs: [
                { k: { en: 'Data', zh: '数据' }, v: { en: 'One self-contained HTML page, no database and no build step at runtime.', zh: '单个自包含 HTML 页面，无数据库、运行时无构建步骤。' } },
                { k: { en: 'Languages', zh: '语言' }, v: { en: 'Chinese and English are switchable in place, and the choice is passed into the embedded view.', zh: '中英文就地切换，并传入站内嵌入视图。' } },
                { k: { en: 'Offline', zh: '离线' }, v: { en: 'Listed in the site service-worker pack, so the whole reference can be cached for offline reading.', zh: '列入 Service Worker 离线清单，可整页缓存离线阅读。' } }
            ]
        },
        {
            id: 'tools',
            num: '05',
            cover: 'img/projects/tools-suite-cyber.svg',
            coverLight: 'img/projects/tools-suite-light.svg',
            title: { en: 'Tools Suite', zh: '工具箱' },
            kicker: { en: 'LOCAL UTILITIES · 11 PAGES', zh: '本地工具 · 11 页' },
            tagline: {
                en: 'Eleven standalone utilities — network, media, text and desktop helpers — that all run locally in your browser.',
                zh: '十一个独立小工具——网络、媒体、文字与桌面助手——全部在浏览器本地运行。'
            },
            year: '2025–2026',
            status: { en: 'LIVE', zh: '线上可用' },
            tone: 'live',
            shot: 'img/projects/shots/tools.webp',
            shotCap: { en: 'Toolbox · eleven local utilities', zh: '工具箱 · 十一个本地工具' },
            role: { en: 'Interface · Tooling', zh: '界面 · 工具' },
            stack: ['Vanilla JS', 'WebRTC', 'Offline-first'],
            cmd: '/goto tools',
            primary: { label: { en: 'Open the suite', zh: '打开工具箱' }, href: '../../load.html?tools' },
            links: [
                { label: { en: 'Utility suite page', zh: '综合工具箱页面' }, href: '../tools/toolkit.html' },
                { label: { en: 'LAN Share · WebRTC', zh: '局域网分享 · WebRTC' }, href: '../tools/lan-share.html' }
            ],
            overview: {
                en: [
                    'A drawer of small, sharp tools: a VPN node manager, an audio / video workbench, a LAN file sharer over WebRTC, song recognition, a network speed test, type and CSS gradient previews, ASCII and Unicode tools, a format converter and a desktop helper.',
                    'Each one is its own HTML document loaded into a shared in-page shell. No accounts, no uploads, and no framework — files stay on the machine.'
                ],
                zh: [
                    '一抽屉小而利落的工具：VPN 节点管理器、音视频工作台、基于 WebRTC 的局域网传文件、识歌、网络测速、字体与 CSS 渐变预览、ASCII 与字符查询、格式转换，以及桌面小工具。',
                    '每一个都是独立的 HTML 文档，装进同一个站内外壳里。不要账号、不上传文件、不用框架——数据留在本机。'
                ]
            },
            highlights: [
                {
                    t: { en: 'Network', zh: '网络' },
                    d: { en: 'VPN node manager (parse subscriptions, filter, test latency, export YAML), LAN sharing over WebRTC, network speed test.', zh: 'VPN 节点管理器（解析订阅、筛选、测延迟、导出 YAML）、基于 WebRTC 的局域网分享、网络测速。' }
                },
                {
                    t: { en: 'Media & type', zh: '媒体与字体' },
                    d: { en: 'Audio / video processing, song identification, type specimen with CSS gradient lab, ASCII toolkit.', zh: '音视频处理、识歌、字体展示与 CSS 渐变实验室、ASCII 工具箱。' }
                },
                {
                    t: { en: 'Text & files', zh: '文字与文件' },
                    d: { en: 'Unicode lookup, format conversion, desktop widgets, and a developer / security / QR / clipboard suite.', zh: '字符查询、格式转换、桌面小工具，以及开发者 / 安全 / 二维码 / 剪贴板综合套件。' }
                },
                {
                    t: { en: 'Local by design', zh: '本地优先' },
                    d: { en: 'Files are read with File APIs and processed in the tab; nothing is sent to a server.', zh: '文件通过 File API 读取并在标签页内处理，不向服务器发送任何内容。' }
                }
            ],
            specs: [
                { k: { en: 'Shell', zh: '外壳' }, v: { en: 'An iframe overlay loads each page on first visit and syncs the theme and language into it.', zh: 'iframe 覆盖层首次访问才载入页面，并把主题与语言同步进去。' } },
                { k: { en: 'Privacy', zh: '隐私' }, v: { en: 'No analytics, no uploads: local processing is the default for every tool.', zh: '没有统计、没有上传：每个工具默认本地处理。' } },
                { k: { en: 'Offline', zh: '离线' }, v: { en: 'Pages and fonts are precached by the service worker, so most tools keep working without a network.', zh: '页面与字体由 Service Worker 预缓存，断网时大多数工具照常可用。' } }
            ]
        },
        {
            id: 'blog',
            num: '06',
            cover: 'img/projects/cyber-terminal-cyber.svg',
            coverLight: 'img/projects/cyber-terminal-light.svg',
            coverBrutal: 'img/projects/cyber-terminal-brutal.svg',
            title: { en: 'Blog & Notes', zh: '博客与笔记' },
            kicker: { en: 'WRITING · DEV LOG', zh: '写作 · 开发日志' },
            tagline: {
                en: 'A static blog with a Swiss-2.0 reading layout, Markdown posts, RSS and comments that live on GitHub Issues.',
                zh: '静态博客：瑞士现代 2.0 阅读版式、Markdown 文章、RSS，以及挂在 GitHub Issues 上的评论。'
            },
            year: '2025–2026',
            status: { en: 'ONLINE', zh: '已上线' },
            tone: 'online',
            posts: ['hello-loopzlx', 'github-issues-comments', 'theme-fouc'],
            shot: 'img/projects/shots/blog.webp',
            shotCap: { en: 'Blog index · posts, tags and archive', zh: '博客首页 · 文章、标签与归档' },
            role: { en: 'Writing · Design · Build', zh: '写作 · 设计 · 构建' },
            stack: ['Markdown', 'GitHub Issues', 'Static build'],
            cmd: '/blog',
            primary: { label: { en: 'Open the blog', zh: '打开博客' }, href: '../../blog/' },
            links: [
                { label: { en: 'RSS feed', zh: 'RSS 订阅' }, href: '../../blog/feed.xml' }
            ],
            overview: {
                en: [
                    'Long-form notes on building the rest of this site: browser game engines, static-site deployment, theme flicker, design decisions and the occasional detour.',
                    'No database sits behind it. Posts are built into static HTML at release time, search and archive are precomputed, and each post gets its own cover and share card.'
                ],
                zh: [
                    '记录站点其余部分的搭建过程：浏览器游戏引擎、静态站部署、主题闪烁、设计取舍，偶尔也写点跑题的东西。',
                    '背后没有数据库：文章在发版时静态生成，搜索与归档预先算好，每篇都有自己的封面与分享卡。'
                ]
            },
            highlights: [
                {
                    t: { en: 'Swiss reading layout', zh: '瑞士风阅读版式' },
                    d: { en: 'Grid-paper background, two-column article with sticky table of contents, reading progress and prev / next links.', zh: '网格纸背景、双栏正文配吸顶目录、阅读进度条和上一篇 / 下一篇。' }
                },
                {
                    t: { en: 'Comments without a backend', zh: '没有后端的评论' },
                    d: { en: 'Threads are GitHub Issues. When the API rate-limits, a 12-hour session cache keeps the thread readable.', zh: '评论就是 GitHub Issues；接口限流时用 12 小时会话缓存兜底，评论区照常可读。' }
                },
                {
                    t: { en: 'Search, archive, RSS', zh: '搜索、归档、RSS' },
                    d: { en: 'A static search index, category archive, feed.xml and generated cover images — all built ahead of time.', zh: '静态搜索索引、分类归档、feed.xml 和自动生成的封面图，全部构建期产出。' }
                },
                {
                    t: { en: 'Local writing desk', zh: '本地写作台' },
                    d: { en: 'An admin page drafts and previews Markdown locally before a post is committed.', zh: '后台页可以在本地起草、预览 Markdown，确认后再提交。' }
                }
            ],
            specs: [
                { k: { en: 'Markdown', zh: 'Markdown' }, v: { en: 'marked for parsing and DOMPurify for sanitising before anything reaches the page.', zh: 'marked 解析、DOMPurify 消毒后才写入页面。' } },
                { k: { en: 'Comments', zh: '评论' }, v: { en: 'GitHub Issues API with a sessionStorage fallback cache for rate limits.', zh: 'GitHub Issues API，限流时以 sessionStorage 缓存兜底。' } },
                { k: { en: 'Build', zh: '构建' }, v: { en: 'Static posts, index and covers generated by the release build — deployable to any static host.', zh: '静态文章、索引与封面由发版构建生成，可部署到任意静态托管。' } }
            ]
        },
        {
            id: 'glyph',
            num: '07',
            cover: 'img/projects/glyph-engine-cyber.svg',
            coverLight: 'img/projects/glyph-engine-light.svg',
            title: { en: 'Glyph Engine', zh: '字符引擎' },
            kicker: { en: 'ASCII RENDERER', zh: 'ASCII 渲染器' },
            tagline: {
                en: 'Twenty-four live ASCII demos — from donut.c and extruded text to video, camera and fluid simulation — drawn on a character grid.',
                zh: '二十四个实时 ASCII 演示——从 donut.c、立体字到视频、摄像头与流体模拟——全部画在字符网格上。'
            },
            year: '2025–2026',
            status: { en: 'IN-SITE', zh: '站内可用' },
            tone: 'lab',
            shot: 'img/projects/shots/glyph.webp',
            shotCap: { en: 'Glyph Engine · ASCII donut render', zh: '字符引擎 · ASCII 甜甜圈渲染' },
            role: { en: 'Renderer · Shaders · Presets', zh: '渲染 · 着色器 · 预设' },
            stack: ['Canvas 2D', 'WebGL', 'Monospace grid'],
            cmd: '/glyph',
            primary: { label: { en: 'Open Glyph Engine', zh: '打开字符引擎' }, href: '../../load.html?glyph' },
            links: [],
            overview: {
                en: [
                    'A typographic playground with 24 presets. Each frame is quantised to characters and painted on a dense monospace grid — some run on Canvas 2D, the heavier ray-marched scenes use WebGL.',
                    'It covers a deliberately wide range: generative art (fluid ink, reaction–diffusion, Boids, falling sand), maths (Fourier epicycles, double pendulum, fractal zoom, tesseract), and inputs that stay local (video or camera decoded into glyphs, audio spectrum).'
                ],
                zh: [
                    '一个带 24 个预设的排版游乐场：每一帧都量化成字符再画到高密度等宽网格上——大部分跑在 Canvas 2D，较重的光线步进场景走 WebGL。',
                    '覆盖面刻意拉得很宽：生成艺术（流体墨水、反应扩散、Boids、落沙）、数学（傅里叶圆、双摆、分形缩放、超立方体），以及全在本地的输入（视频 / 摄像头解码成字符、音频频谱）。'
                ]
            },
            highlights: [
                {
                    t: { en: '24 presets on one grid', zh: '24 个预设同一个网格' },
                    d: { en: 'From the classic donut.c torus and “LOOPZLX” particle text to wireframe city, CRT terminal and playable snake.', zh: '从经典 donut.c 环面和 “LOOPZLX” 粒子字，到线框城市、CRT 终端和可玩的贪吃蛇。' }
                },
                {
                    t: { en: 'Local video and camera', zh: '本地视频与摄像头' },
                    d: { en: 'Drop a GIF / MP4 / WebM or switch on the camera and it is decoded into a character matrix in the tab — nothing uploaded.', zh: '拖入 GIF / MP4 / WebM 或打开摄像头，画面在标签页内解码成字符矩阵，不上传。' }
                },
                {
                    t: { en: 'Export PNG or 5 s clip', zh: '导出 PNG 或 5 秒片段' },
                    d: { en: 'Save the current frame as PNG or record five seconds of canvas output to WebM.', zh: '当前帧可保存为 PNG，也能把画布录成 5 秒 WebM 片段。' }
                },
                {
                    t: { en: 'Theme independent', zh: '不受主题影响' },
                    d: { en: 'The canvas keeps its own palette and only follows the site language.', zh: '画布保持自己的配色，只跟随站点语言切换。' }
                }
            ],
            specs: [
                { k: { en: 'Shell', zh: '外壳' }, v: { en: 'Lazy-loaded in an iframe overlay; nothing loads until the first open.', zh: '懒加载于 iframe 覆盖层，首次打开前不加载。' } },
                { k: { en: 'Rendering', zh: '渲染' }, v: { en: 'Canvas 2D for simulations, WebGL for SDF ray-marching; exported through toBlob PNG or captureStream WebM.', zh: '模拟走 Canvas 2D，SDF 光线步进走 WebGL；通过 toBlob 导出 PNG 或 captureStream 录制 WebM。' } }
            ]
        },
        {
            id: 'save',
            num: '08',
            cover: 'img/projects/neural-matrix-cyber.svg',
            coverLight: 'img/projects/neural-matrix-light.svg',
            coverBrutal: 'img/projects/neural-matrix-brutal.svg',
            title: { en: 'Save Code', zh: '存档码' },
            kicker: { en: 'PORTABLE PROGRESS', zh: '可携带的进度' },
            tagline: {
                en: 'Pack every local record — scores, times, themes, achievements — into one text code that can be encrypted and merged.',
                zh: '把本地全部记录——成绩、用时、主题、成就——压成一串可加密、可合并的文本存档码。'
            },
            year: '2025–2026',
            status: { en: 'BUILT-IN', zh: '站内内置' },
            tone: 'builtin',
            shot: 'img/projects/shots/save.webp',
            shotCap: { en: 'Console → Save · export and merge', zh: '控制台 → 存档 · 导出与合并' },
            role: { en: 'Format · Crypto · Tooling', zh: '格式 · 加密 · 工具' },
            stack: ['Web Crypto', 'CompressionStream', 'localStorage'],
            cmd: '/save',
            primary: { label: { en: 'Open save panel', zh: '打开存档面板' }, href: '../../load.html?save' },
            links: [
                { label: { en: 'Try /save in the console', zh: '在控制台试 /save' }, href: '../../load.html#transmission' }
            ],
            overview: {
                en: [
                    'Switch devices without losing progress: this toolkit collects the records the site keeps in localStorage — osu! bests, Celeste times, GameHub scores, theme, language and achievements — and packs them into one portable text string.',
                    'Import is deliberately conservative: a code is validated first, only whitelisted keys are written, and merging keeps the better record on each side instead of overwriting blindly.'
                ],
                zh: [
                    '换设备不丢进度：这套工具把站点存在 localStorage 里的记录——osu! 最佳成绩、蔚蓝用时、GameHub 分数、主题、语言和成就——收拢并打包成一串可携带的文本。',
                    '导入刻意保守：先校验，只写入白名单里的键；合并时两边各取更好的记录，而不是盲目覆盖。'
                ]
            },
            highlights: [
                {
                    t: { en: 'One code, whole site', zh: '一串码带走全站' },
                    d: { en: 'Downloaded as a plain save.txt or kept as text — no account or cloud sync required.', zh: '可下载为 save.txt 或直接保存文本，不需要账号或云同步。' }
                },
                {
                    t: { en: 'Encrypt or compress', zh: '加密或压缩' },
                    d: { en: 'Optional password protection with AES-GCM, on top of browser-native compression when available.', zh: '可选 AES-GCM 密码保护，浏览器支持时再叠加原生压缩。' }
                },
                {
                    t: { en: 'Merge, don\u2019t overwrite', zh: '合并而非覆盖' },
                    d: { en: 'Bring a second device\u2019s code and merge records with a preview before anything is written.', zh: '带来另一台设备的码，先预览再合并，不会直接覆盖现有记录。' }
                },
                {
                    t: { en: 'Console reminders', zh: '控制台提醒' },
                    d: { en: 'Set /remind every N days and the console nudges you when it is time for a backup.', zh: '用 /remind 设置间隔天数，到期时控制台会提醒导出备份。' }
                }
            ],
            specs: [
                { k: { en: 'Crypto', zh: '加密' }, v: { en: 'Web Crypto AES-GCM for password-protected codes; CompressionStream for size.', zh: 'Web Crypto AES-GCM 保护带密码的存档码，CompressionStream 负责体积。' } },
                { k: { en: 'Input rules', zh: '输入规则' }, v: { en: 'Only whitelisted keys are imported, and only after validation succeeds.', zh: '只导入白名单里的键，且必须先通过校验。' } },
                { k: { en: 'Entry points', zh: '入口' }, v: { en: 'Console /save and /load, or the save panel inside the site toolkit.', zh: '控制台 /save、/load，或站内工具箱的存档分区。' } }
            ]
        }
    ];

    window.LZX_PROJECTS = P;
    window.LZXProject = {
        all: function () { return P; },
        get: function (id) {
            for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i];
            return null;
        }
    };
})();