/* celeste-i18n.js —— 蔚蓝覆盖层的英文化（按文案做映射，随站点语言 lzx.lang 走）
   做法：只在 #celeste-layer 内替换文本节点与 placeholder / title / aria-label，
   不碰 canvas 与源码块；切回中文时用反向表还原。新渲染出来的节点由 MutationObserver 兜住。 */
(function () {
    'use strict';

    /* 中文 → English */
    var M = {
        'FORSAKEN CITY 1A · 手感复刻': 'FORSAKEN CITY 1A · feel rebuild',
        '移动': 'Move', '跳': 'Jump', '冲刺': 'Dash', '抓墙': 'Grab', '蹲冲': 'Demo dash',
        '按 PAUSE 或 ESC 继续': 'Press PAUSE or ESC to resume',
        '通关了': 'Level clear', '再来一次': 'Play again', '回到主页': 'Back home',
        '按键': 'Keys', '触屏布局': 'Touch layout', '关卡': 'Level',
        '点「绑定」后按任意键即改键；主键与副键都生效。异变模式不影响原版运动常量。':
            'Click a binding, then press any key. Primary and secondary keys both work. Variants never touch the vanilla motion constants.',
        '左移': 'Left', '右移': 'Right', '上': 'Up', '下 / 蹲': 'Down / crouch', '跳跃': 'Jump',
        '添加按键': 'Add key', '编辑布局': 'Edit layout', '保存布局': 'Save layout',
        '恢复默认': 'Restore defaults', '导出 .js': 'Export .js', '导入布局': 'Import layout',
        '虚拟摇杆（左下，一个手指管方向）': 'Virtual stick (bottom left, one finger steers)',
        '摇杆死区': 'Stick dead zone', '方向锁定': 'Direction lock',
        '8 向（原版手感，冲刺不歪）': '8-way (vanilla feel, dashes stay straight)',
        '模拟量（更顺滑，斜向偏软）': 'Analog (smoother, softer diagonals)',
        '摇杆浮动底座（按左下任意处即出现）': 'Floating base (press anywhere bottom-left)',
        '进入编辑后拖动方块改位置，拖右下角小方块改尺寸；摇杆同样可拖、可改大小。坐标按画面比例存（摇杆尺寸按短边百分比），换设备不会错位。桌面端默认不显示虚拟键，需要时用下面的开关强制显示。':
            'In edit mode drag a button to move it, drag its bottom-right handle to resize; the stick works the same way. Positions are stored as viewport fractions (stick size as a share of the short side) so nothing drifts across devices. Touch keys stay hidden on desktop unless you force them below.',
        '进入时强制横屏（全屏 + 锁横屏）': 'Force landscape on entry (fullscreen + orientation lock)',
        '强制显示触屏按键': 'Always show touch keys',
        '自动（触屏设备才显示）': 'Auto (touch devices only)', '总是显示': 'Always show', '总是隐藏': 'Always hide',
        '速度计 · 横向速度（白字黑边）': 'Speedometer · horizontal (white on black)',
        '速度计 · 纵向速度（白字黑边）': 'Speedometer · vertical (white on black)',
        '体力条（头顶，爬墙体力）': 'Stamina bar (above the head, climb stamina)',
        '异变 · 无限冲刺': 'Variant · infinite dashes',
        '异变 · 尖刺免疫': 'Variant · spike immunity',
        '异变 · 冰面（加速与摩擦变慢）': 'Variant · ice (slow accel and friction)',
        '异变 · 弹簧腿（起跳初速 ×1.35）': 'Variant · spring legs (jump speed ×1.35)',
        '速通 · 按键显示叠层（右下角）': 'Speedrun · key overlay (bottom right)',
        '调试 · 玩家碰撞框': 'Debug · player hitbox',
        '异变 · 重力倍率': 'Variant · gravity scale',
        '异变 · 跑速倍率': 'Variant · run speed scale',
        '全部关闭即回到原版手感': 'Turn everything off for the vanilla feel',
        '重置 MOD': 'Reset mods',
        '打开关卡编辑器': 'Open level editor',
        '载入内置 1A': 'Load built-in 1A',
        '载入自定义图': 'Load custom map',
        '清空自定义图': 'Clear custom map',
        '绑定': 'Bind',
        '蹲冲 DemoDash': 'Demo dash',
        '地面': 'Ground', '橡皮': 'Eraser', '尖刺': 'Spikes', '弹簧': 'Spring', '水晶': 'Crystal',
        '草莓': 'Strawberry', '检查点': 'Checkpoint', '出生点': 'Spawn', '终点': 'Goal',
        '撤销': 'Undo', '重做': 'Redo', '试玩': 'Test play', '保存': 'Save', '导出 JSON': 'Export JSON',
        '分享链接': 'Share link', '图库': 'Library', '导入': 'Import', '载入 1A': 'Load 1A',
        '左键绘制 · 拖动连续画 · 网格 8px · 「试玩」会立刻把当前图装载进游戏':
            'Left click to draw · drag to paint · 8px grid · test play loads the map right away',
        '编辑器在覆盖层里就地画地形与实体，关掉面板后「试玩」会立刻把图装载进游戏。图存在浏览器本地，换设备不跟随。PB 按关卡名分开记，只记最快那一次。':
            'The editor draws terrain and entities right inside the overlay; close the panel and hit test-play to load the map instantly. Maps stay in this browser and do not follow you across devices. Personal bests are tracked per level name and keep only the fastest run.'
    };

    /* 反向表（英文 → 中文），切回中文时用 */
    var R = {};
    Object.keys(M).forEach(function (k) { R[M[k]] = k; });

    function lang() { try { return localStorage.getItem('lzx.lang') === 'zh' ? 'zh' : 'en'; } catch (e) { return 'en'; } }

    var ATTRS = ['placeholder', 'title', 'aria-label'];

    function apply(l) {
        var root = document.getElementById('celeste-layer');
        if (!root) return;
        var map = l === 'en' ? M : R;
        var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        var nodes = [], n;
        while ((n = walker.nextNode())) {
            var p = n.parentNode && n.parentNode.nodeName;
            if (p === 'SCRIPT' || p === 'STYLE' || p === 'CANVAS') continue;
            var raw = n.nodeValue || '';
            var key = raw.trim().replace(/\s+/g, ' ');
            if (!key) continue;
            var hit = map[key];
            if (hit) {
                var lead = raw.match(/^\s*/)[0], tail = raw.match(/\s*$/)[0];
                n.nodeValue = lead + hit + tail;
            }
        }
        ATTRS.forEach(function (a) {
            root.querySelectorAll('[' + a + ']').forEach(function (el) {
                var v = (el.getAttribute(a) || '').trim().replace(/\s+/g, ' ');
                if (map[v]) el.setAttribute(a, map[v]);
            });
        });
    }

    var timer = null;
    function schedule() {
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () { timer = null; apply(lang()); }, 60);
    }

    function boot() {
        var root = document.getElementById('celeste-layer');
        if (!root) { setTimeout(boot, 300); return; }
        apply(lang());
        if (window.MutationObserver) new MutationObserver(schedule).observe(root, { childList: true, subtree: true, characterData: true });
        window.addEventListener('lzx-language-change', function () { schedule(); });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
