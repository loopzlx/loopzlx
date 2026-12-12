/* gamehub-lab-lang.js —— BRAIN / REFLEX 两个游戏区的英文文案
 *
 * 这两块（数字华容道 / 舒尔特 / 记忆翻牌 / 反应 / 手速 / 瞄准 / 序列 / 成绩）原先文案写死在
 * gamehub.html 与 game-lab.js 里，语言跟着站点切不动。这里用一张「中文 → 英文」表在渲染后
 * 扫一遍文本节点：切到英文就替换，切回中文就还原原文，不动任何结构。
 * 动态数字（步数 / 用时 …）由 game-lab.js 里的 L(zh, en) 处理。
 */
(function () {
    'use strict';
    var GH = window.GH = window.GH || {};

    var MAP = {
        /* 页签 */
        '数字华容道': 'Number Slide',
        '舒尔特方格': 'Schulte Grid',
        '记忆翻牌': 'Memory Match',
        '反应力': 'Reaction',
        '手速': 'Click Speed',
        '瞄准': 'Aim',
        '序列记忆': 'Sequence',
        '成绩': 'Records',

        /* 华容道 */
        '重新开始': 'Restart',
        '准备中': 'Ready',
        '开始移动': 'Start moving',
        '进行中': 'Running',
        '步数': 'Moves',
        '用时': 'Time',
        '最佳步数': 'Best moves',
        '最佳用时': 'Best time',
        '点空格相邻的方块移动，也可以用方向键。打乱使用真实走法，保证一定可解。': 'Tap a tile next to the gap, or use the arrow keys. Shuffled with real moves, so it is always solvable.',

        /* 舒尔特 */
        '新一局': 'New round',
        '点 1 开始': 'Tap 1 to start',
        '下一个': 'Next',
        '最佳': 'Best',
        '错点': 'Misses',
        '完成': 'Done',
        '按 1 到 N 的顺序点，越快越专注。错点会记一次但不重置。': 'Tap in order from 1 to N — the faster the better. A miss is counted but does not reset.',

        /* 记忆翻牌 */
        '8 对': '8 pairs',
        '10 对': '10 pairs',
        '重新洗牌': 'Reshuffle',
        '点牌开始': 'Tap a card to start',
        '翻牌次数': 'Flips',
        '配对': 'Pairs',
        '最佳次数': 'Best flips',
        '两两翻出同样的图案，翻牌次数越少越好。': 'Flip two cards at a time — fewer flips is better.',

        /* 反应力 */
        '开始测试': 'Start test',
        '重来': 'Retry',
        '也可以按空格 / 触摸屏幕': 'Space bar or tap the screen works too',
        '第 0 / 5 轮': 'Round 0 / 5',
        '反应力测试': 'Reaction test',
        '点「开始测试」。画面变绿时立刻点击，五次取平均。': 'Hit "Start test", then click the moment it turns green. Average of five rounds.',
        '平均': 'Average',
        '最快': 'Fastest',
        '最慢': 'Slowest',
        '历史最佳': 'Personal best',
        '分级参考': 'Rough scale',
        '200 毫秒以内：职业选手级别，属于极快反应。': 'Under 200 ms — pro-gamer fast.',
        '200–250 毫秒：很快，明显优于常人。': '200–250 ms — very quick, clearly above average.',
        '250–300 毫秒：正常偏快。': '250–300 ms — a bit faster than normal.',
        '300–380 毫秒：大众平均区间。': '300–380 ms — the average range.',
        '380 毫秒以上：偏慢，可能是没盯着屏幕、设备延迟或睡眠不足。': 'Above 380 ms — slow. Often screen lag, distraction or lack of sleep.',
        '等待绿色…': 'Wait for green…',
        '看到绿色马上点，别急': 'Click as soon as it turns green',
        '点！': 'GO!',
        '抢跑': 'Too soon',
        '抢跑了': 'Too soon',
        '等画面变绿再点，这轮重来': 'Wait for green. This round restarts.',
        '下一轮马上开始…': 'Next round starting…',
        '五次完成': 'Five rounds done',
        '职业级反应': 'Pro reaction',
        '很快': 'Very fast',
        '正常偏快': 'Above average',
        '大众平均': 'Average',
        '偏慢': 'Slow',

        /* 手速 */
        '5 秒': '5 s',
        '10 秒': '10 s',
        '30 秒': '30 s',
        '点击中…': 'Clicking…',
        '快点！': 'Faster!',
        '已结束': 'Finished',
        '准备就绪': 'Ready',
        '点这里开始': 'Tap here to start',
        '平均 CPS': 'Avg CPS',
        '峰值 CPS': 'Peak CPS',
        '总点击': 'Total clicks',
        '最短间隔': 'Shortest gap',
        '峰值按每 1 秒的点击桶取最大；图表是每秒点击数的柱状图。手速别用连点器，测出来也没意义。': 'Peak is the best one-second bucket; the chart shows clicks per second. No autoclickers — the number would be meaningless.',

        /* 瞄准 */
        '开始': 'Start',
        '20 个': '20 targets',
        '40 个': '40 targets',
        '60 个': '60 targets',
        '目标小': 'Small',
        '目标中': 'Medium',
        '目标大': 'Large',
        '点开始': 'Tap start',
        '平均命中': 'Avg hit',
        '命中率': 'Accuracy',
        '目标会随机出现在区域里，点中立刻生成下一个；点空处记一次失手。平均命中时间是「出现到点中」的间隔。': 'Targets pop up at random. Hit one and the next appears; a miss is counted. Average hit time is spawn-to-click.',

        /* 序列 */
        '记住顺序…': 'Watch the order…',
        '轮到你了': 'Your turn',
        '当前长度': 'Length',
        '最高纪录': 'Record',
        '方格会依次亮起，按同样的顺序点回去。每过一轮加一个，错过一次就结束。': 'Tiles light up in order — repeat it. One more tile each round; one mistake ends it.',

        /* 成绩 */
        '本机记录': 'Local records',
        '清空记录': 'Clear',
        '时间': 'When',
        '类型': 'Type',
        '备注': 'Note',
        '得分': 'Score',
        '最高': 'Best',
        '还没有记录': 'No records yet'
    };

    var PREFIX = [['第 ', 'Round ']];

    function lang() { return (GH.i18n && GH.i18n.lang && GH.i18n.lang()) || 'en'; }
    var isZh = function () { return lang() === 'zh'; };

    function translate(raw) {
        var key = raw.trim();
        if (!key) return null;
        if (MAP[key] != null) return raw.replace(key, MAP[key]);
        /* 反应力 / 手速 里的「第 n / 5 轮」这类 */
        var m = key.match(/^第 (\d+) \/ (\d+) 轮$/);
        if (m) return raw.replace(key, 'Round ' + m[1] + ' / ' + m[2]);
        return null;
    }

    function walk(root) {
        if (!root) return;
        var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
        var n, hit;
        while ((n = w.nextNode())) {
            /* 切回中文：直接还原记录的原文（此时节点里已是英文，不能再用"含中文"判断） */
            if (isZh()) {
                if (n.__lzxZh != null && n.nodeValue !== n.__lzxZh) n.nodeValue = n.__lzxZh;
                continue;
            }
            if (!/[\u4e00-\u9fff]/.test(n.nodeValue)) continue;
            if (n.__lzxZh == null) n.__lzxZh = n.nodeValue;
            hit = translate(n.nodeValue);
            if (hit != null) n.nodeValue = hit;
        }
    }

    var ROOTS = ['#gl-brain', '#gl-reflex'];
    var applying = false;
    function applyAll() {
        if (applying) return;
        applying = true;
        ROOTS.forEach(function (sel) { var el = document.querySelector(sel); if (el) walk(el); });
        setTimeout(function () { applying = false; }, 30);
    }

    /* 切语言、开新局、切页签都会动 DOM，统一在变化后补一遍 */
    var timer = null;
    function schedule() { clearTimeout(timer); timer = setTimeout(applyAll, 40); }
    ROOTS.forEach(function (sel) {
        var el = document.querySelector(sel);
        if (el) new MutationObserver(schedule).observe(el, { childList: true, subtree: true, characterData: true });
    });
    window.addEventListener('lzx-language-change', schedule);
    document.addEventListener('click', schedule, true);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
    else schedule();
    schedule();

    GH.labLang = { apply: applyAll };
})();