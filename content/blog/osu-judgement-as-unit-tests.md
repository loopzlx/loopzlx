---
title: "把节奏游戏做成可回归的：17 个 node 单测和它们守住的窗口"
description: "判定窗口、Hyperdash 阈值、面条尾的早断与晚放、音频时钟掉了之后的墙钟兜底——这些全部不靠手感验证，靠 assert。"
date: "2026-12-26"
slug: "osu-judgement-as-unit-tests"
series: "buildlog"
series_order: 12
category: "开发"
tags: [osu!, 测试, 游戏逻辑]
published: true
lang: "zh-CN"
---

## 为什么这个项目敢写单元测试

浏览器里跑的游戏，最容易的验证方式就是"我玩一把，感觉对"。问题是**感觉对不了几轮**：改一次判定，四模式里总有一个悄悄坏掉；改一次时钟，长曲末尾开始偏。

但 osu! 复刻有一个天然优势：**判定是纯函数**。给定时间、坐标、输入，结果唯一确定，没有随机、没有网络、没有渲染。这类逻辑完全可以像工具函数一样测——于是 `tests/unit/` 下现在有 17 个 osu 用例、3 个 Celeste 用例，全部是 node 直接跑，不开浏览器：

```text
node tests/unit/osu-accuracy-modes.js     ✓
node tests/unit/osu-clock-fallback.js     ✓
```

`tests/run.sh` 在起服务器之前先跑这一批，任何一个挂都直接让流水线红。它们总共不到两秒。

## 模式不同，权重就不同：一个容易被抄错的地方

准确率看起来是"命中率"，其实四个模式各有一套权重：

- **std**：`(300×300 + 100×100 + 50×50) / (300 × 总数)`
- **taiko**：全部按 300 制（GREAT=300，OK=100，MEH=50）
- **catch**：fruit 300、其他映射到低权重
- **mania**：320 制（PERFECT=320，GREAT=300，GOOD=200，OK=100，MEH=50）

这四个公式写在同一个 `acc()` 里，靠 `S.mode` 分支。分支最容易出的错是"把 taiko 当 std 算"——界面不会报错，只是数字偏了一点，玩的人不一定看得出来。

所以测试直接钉死数值：

```js
check('taiko', { GREAT: 1, OK: 1, MEH: 1, MISS: 1 }, 4, 37.5, 'Taiko 300/100/50/miss');
check('std',   { GREAT: 3, OK: 1, MEH: 1, MISS: 1 }, 6, 58.333333333333336, 'standard weights');
check('mania', { PERFECT: 1, GREAT: 1, GOOD: 1, OK: 1, MEH: 1, MISS: 1 }, 6, 50.520833333333336, 'mania 320 scale');
```

用 `assert.ok(Math.abs(actual - expected) < 1e-9)` 而不是 `===`：浮点求和顺序不同会差最后一位，1e-9 足够严、又不会因为重排而假红。

段位（rank）同理，是"模拟规则"而不是官方算法，那就更该锁住：

```js
assert.equal(rank('std', 100, { GREAT: 99, MISS: 1 }, 100), 'S');    // 满 ACC 但有一个 miss，不能给 SS
assert.equal(rank('catch', 100, { GREAT: 99, BREAK: 1 }, 100), 'S'); // break 也算断连
assert.equal(rank('mania', 100, { PERFECT: 100 }, 100, true), 'F');  // 游戏失败永远是 F
```

## Hyperdash：阈值在帧中间被跨过怎么办

catch 模式的接盘速度只有两个值：`BASE_SPEED = 1.55`、`HYPERDASH_SPEED = 2.65`，触发条件是"朝目标方向按键，且水平距离超过 `HYPERDASH_DISTANCE = 0.34`"。

一帧 16ms 里，接盘可能先按 1.55 走一段、跨过 0.34 之后再按 2.65 走剩下的。直接按整帧套一个速度，会让位置偏——高 BPM 图上就是"明明接住了判 miss"。

实现里把这一帧拆成两段：

```js
const dashTime = aligned && distance > HYPERDASH_DISTANCE
  ? Math.min(dt, (distance - HYPERDASH_DISTANCE) / HYPERDASH_SPEED) : 0;
const baseTime = dt - dashTime;
S.plateX += dir * (HYPERDASH_SPEED * dashTime + BASE_SPEED * baseTime);
```

测试验证的是这个行为本身，不是某个具体坐标：

```js
OSU.S.notes = [{ time: .35, x: .9, type: 'fruit', judged: false }];
M.press(1); M.tick(.1);
assert(M.isHyperdash(), 'moving toward far fruit should trigger dash');
assert(OSU.S.plateX > .5 + 1.55 * .1, 'dash speed should exceed base speed');  // 只要求"比基础速度走得远"
```

断言写成"大于基础速度走的距离"而不是"等于 0.265"，是因为阈值切分点在帧内、精确值依赖 `distance` 的取整，钉死数值会让每次微调常量都假红。**测行为，不测常量副本**——常量本身已经有名字了。

同一份用例还覆盖了三个反例：松手后立刻不算冲刺、按反方向不算冲刺、近距离目标不冲刺。这四个断言合起来，才叫"Hyperdash 是对的"。

## 面条尾：早断罚、晚放不罚

mania 的长条（hold）有三段判定：头部、按住、尾部。尾部最难：

- 在尾判窗口**之前**松开 → 断连，判 miss；
- 在尾部 PERFECT 窗口内松开 → PERFECT，并记录偏移；
- 在更宽的窗口内松开 → 按普通判定给 GOOD 之类；
- **超过尾判时间还没松** → 永远不罚，按 PERFECT 收尾并把偏移夹到 0。

最后一条是真实 osu! 的行为，也是最容易被写成 bug 的地方（"你没松手所以算 miss"听起来很合理，但会让长按流玩家全崩）。

测试把四种情况逐一走一遍：

```js
M.press(0, 1); M.release(0, 1.65);
assert(events.some(e => e[0] === 'miss' && e[1] === true), 'release before tail timing window must break');
assert(!events.some(e => e[0] === 'hit' && e[1] === 'PERFECT'), 'early release must not award perfect tail');

M.press(3, 1); M.release(3, 2.11);   // 尾判时间 2.0，晚了 110ms
assert(events.some(e => e[0] === 'hit' && e[1] === 'PERFECT'), 'late release past tail is never penalized');
assert(events.some(e => e[0] === 'offset' && Math.abs(e[1]) < 0.1), 'late tail offset clamps to zero');
```

这里用 `events` 数组当"事件总线"：被测模块调 `addHit` / `addMiss` / `recordHit` 就往数组里塞一条。好处是断言能看"发生了什么"，而不是"最终状态是什么"——判定错误经常表现为"结果对了但过程错了"（比如先 miss 再补一个 hit 把判定改回来）。

## 时钟：音频时钟是会死的

这是整个项目最难的一块。歌曲时间有两个来源：

1. **audio clock**：`audio.currentTime`，唯一权威；
2. **wall clock 兜底**：当音频还没就绪、被浏览器挂起、或者 webview 拿不到 `currentTime` 时，用 `performance.now()` 推算。

兜底时钟有两个致命细节，都被单测钉住了：

**一、同一帧里读多次不能累加。**

```js
perf += 100;
const first = G.songTime();     // 2.1
const second = G.songTime();    // 还是 2.1
assert.strictEqual(first, second, 'multiple reads in same frame must not accumulate elapsed time');
```

如果 `songTime()` 每次调用都 `songTime += now - last` 并更新 `last`，那么渲染循环里调三次，时间就走三倍——表现为歌曲"越跑越快"，而且只在掉帧时明显。修法是**锚点式**：记录 `wallClockAnchor` 与 `wallSongAnchor`，每次都用 `anchor + (now - wallClockAnchor)` 重算，不累加。

**二、暂停恢复要重新锚定，而且不能把倒计时算进去。**

```js
OSU.S.wallClockAnchor = perf; OSU.S.wallSongAnchor = 2.6;
perf += 3000;                 // 暂停 3 秒（含 3-2-1 倒计时）
OSU.S.wallClockAnchor = perf; OSU.S.wallSongAnchor = OSU.S.songTime;
perf += 50;
assert(Math.abs(G.songTime() - 2.65) < 1e-9, 'resume re-anchor excludes pause countdown');
```

如果不重新锚定，恢复后歌曲时间会瞬间跳 3 秒，谱面直接错位。这条断言的价值在于它**写出了一条隐含契约**：恢复时必须重置锚点。没有它，这个 bug 只会在"暂停一次再继续"时出现，靠手感很难定位。

## 这套测试的边界

诚实地说，它不验证手感：AR/OD 换算是否与官方一致、滑条跟随是否顺手、掉帧时判定是否宽容，这些靠单测测不出来，只能靠回放对比和真机试玩。

它验证的是另一类东西——**"这条规则在被修改时不会悄悄变"**。17 个文件、每个几十行、总耗时 1.5 秒，换来的是：改 `acc()` 的分支、调 Hyperdash 常量、动尾判窗口、碰时钟锚点，这四类改动一定会在 CI 里留下痕迹。

对个人项目来说，这是性价比最高的测试形态：不追覆盖率，只钉"我最可能改坏、且改坏后不容易发现"的那几个点。
