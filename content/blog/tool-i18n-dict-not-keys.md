---
title: "双语不是翻译：一张 511 条的对照表和它的体检脚本"
description: "工具页的中英切换靠「中文原文 → 英文」字典，不靠 key。这套土办法为什么好用，以及怎么用一个脚本拦住「新加了一句中文忘了翻」。"
date: "2026-12-26"
slug: "tool-i18n-dict-not-keys"
series: "buildlog"
series_order: 14
category: "前端"
tags: [i18n, 双语, 构建检查]
published: true
lang: "zh-CN"
---

## 业界做法与这里的做法

常见 i18n 是 key 制：

```js
t('tool.desk.title')   // → "Desk Tools"
```

好处是结构清晰、支持复数与变量；坏处是**写页面的时候多一层间接**：你写中文文案时得先在别处想一个 key，再在两个语言文件里各写一遍。工具页这种"文案密集、结构简单、单人维护"的场景，key 制会变成纯粹的负担。

这里用的是最土的办法：**把中文原文当 key**。

```js
var DESK = {
    '桌面小工具 · LOOPZLX': 'Desk Tools · LOOPZLX',
    '打字测速': 'Typing',
    '节拍器': 'Metronome',
    '点这里开始打字，第一次按键开始计时': 'Start typing here — the clock starts on your first keystroke',
};
```

页面 HTML 里照常用中文写，运行时扫一遍 DOM，遇到字典里有的文本节点就换掉。新增一句文案只需要做一件事：把中文和英文并排写进字典。

## 三个必须处理的细节

**一、页面按文件名选表。**

`desk.html` → `DESK`，`keymon.html` → `KEYMON`：

```js
var DICTS = {
    desk: DESK, type: TYPE, speed: SPEED, songid: SONGID,
    ascii: ASCII, unicode: UNI, media: MEDIA, 'lan-share': LAN, 'vpn-node-manager': VPN,
    convert: CONVERT, keymon: KEYMON
};
var raw = DICTS[page];
if (!raw) return;   // 没有字典的页面直接不接管
```

12 张表、511 条，覆盖 11 个工具页。选表靠 `location.pathname` 的文件名，所以**新增工具页 = 新建文件 + 加一行映射**，不需要注册任何东西。

**二、空白差异会让整句匹配失败。**

HTML 源码里的换行和缩进会进文本节点：

```html
<p>
    没打开过的页面需要联网后才能看。
</p>
```

`textContent` 拿到的可能是 `"\n    没打开过的页面需要联网后才能看。\n  "`。字典里当然不会这么写。所以两边都做"合并空白 + 去首尾"：

```js
function norm(s) { return s.replace(/\s+/g, ' ').trim(); }
Object.keys(raw).forEach(k => { dict[norm(k)] = raw[k]; });
```

这一步看起来不起眼，但它是"字典明明有这条、页面上却没翻"的最常见原因。用正则合并包括全角空格在内的空白，比在字典里逐条迁就源码格式要可靠得多。

**三、切回中文要靠快照还原。**

英文不是"另一份 HTML"，而是"把中文节点改掉"。所以切回中文时不能反向查表（一个英文可能对应多条中文），必须留快照：

```js
var origText = new WeakMap();   // textNode → 原文
var origAttr = new WeakMap();   // el → { attr: 原文 }
```

`WeakMap` 而不是 `dataset`：不写进 DOM、不产生属性、节点被回收时自动释放。属性（`placeholder` / `title` / `aria-label`）单独记一份，因为它们的原文不在 `textContent` 里。

## 动态文案：`TP()`

字典只能处理"页面里写死的文案"。JS 渲染出来的字符串（计时结果、错误提示、按钮状态）拿不到。所以暴露一个一行的函数：

```js
window.TP = function (zh, en) { return lang === 'zh' ? zh : en; };
window.TP.set = function (el, zh, en) { pairs.set(el, [zh, en]); el.textContent = lang === 'zh' ? zh : en; };
```

调用处读起来是这样的：

```js
status.textContent = TP('已复制', 'Copied');
TP.set(label, '按住任意键', 'Hold any key');
```

`TP.set` 额外把这对文案记进 `pairs`，这样用户切语言时不需要重新执行那段逻辑——一层循环就能把所有登记过的节点重新刷一遍。这是"命令式渲染 + 声明式翻译"的接缝处，接得好就不会出现"切了语言，按钮文字还是旧的"。

## JS 渲染的内容怎么翻

工具页大量内容由 JS 生成（比如按回车才出现的测速结果）。`DOMContentLoaded` 之后扫一遍是不够的。

```js
var mo = new MutationObserver(function () {
    if (lang !== 'en' || pending) return;
    pending = requestAnimationFrame(function () { pending = 0; walk(document.body); applyPairs(); });
});
mo.observe(document.body, { childList: true, subtree: true, characterData: true });
```

三个约束缺一不可：

- **只在英文态观察**。中文态下 DOM 一变就扫，等于把自己改的节点再当成新节点，白跑。
- **`requestAnimationFrame` 合帧**。一次渲染可能触发几十条 mutation 记录，逐条处理会卡；合到下一帧只扫一次。
- **`pending` 防重入**。扫描自己会改 `characterData`，不挡住就会无限循环。

## 体检脚本：真正的问题是"忘"

翻译错不可怕——会翻译的人自己看得出来。**忘**才可怕：新加一句中文、没进字典，英文界面里就冒出一行中文，而开发者自己一直用中文界面，永远看不到。

`tools/check-i18n.mjs` 干三件事：

1. **字典自检**：值等于键（等于没翻）、重复键。
2. **覆盖率**：把页面 HTML 里所有中文字符串（文本节点、`placeholder`、`title`、`aria-label`）抽出来，逐条查是否在该页字典里。
3. **反向**：字典里有、页面里已经不存在的老条目——只提示，不算失败。

第 3 条为什么不算失败：字典里有残留条目是无害的（多一点内存），而且有时是"文案临时下线、下次还要用"。但每次构建都提示一行，久了会想清掉。

构建日志现在是：

```text
字典 12 张 / 511 条；覆盖 11 个工具页
  （提示 13 条字典条目疑似未使用，不计失败）
✓ 双语体检通过：没有漏翻、没有空翻译（3 处固定保留中文）
```

那"3 处固定保留中文"是白名单：语言开关按钮上的"中文"必须显示中文（不然英文界面里点"Chinese"找不到中文），示例文本 `Hello 世界 123` 也是内容而不是界面文案。

```js
const ALLOW = new Set(['中文', '英文', 'Hello 世界 123']);
```

白名单是个危险的东西——它让检查变成"有例外的检查"。所以它必须极小、必须有理由、而且**任何新增都要能说出为什么**。目前这三条都能。

## 这套方案的边界

诚实地说，它不适合：

- **需要复数/性/格的文案**（英文 "1 file" / "2 files"）。这里靠手写两条 `TP(a, b)` 绕过，量小可行。
- **多人协作**。中文原文当 key，意味着**改一个标点就断了翻译**。单人维护、文案改动随手同步字典，可以接受；一改就得通知译者的场景，就该上 key 制。
- **右到左语言**。完全没有考虑。

但对一个中文为主、英文为辅的个人站，"中文原文 → 英文"字典的实际收益是：**写页面时零心智负担，检查交给脚本，漏翻在 CI 里被拦住。**工具链的价值不在优雅，在于它让"忘记"这件事变得不可能发生。
