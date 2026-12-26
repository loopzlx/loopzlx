---
title: "⌘K 面板：让「wlbs」也能搜到「维基百科·冲刺」"
description: "63 条索引、七级打分、拼音首字母与全拼两条通路，以及为什么每敲一个键重建 innerHTML 会让手机卡一百多毫秒。"
date: "2026-12-26"
slug: "cmdk-pinyin-and-scoring"
series: "buildlog"
series_order: 11
category: "前端"
tags: [搜索, 拼音, 交互]
published: true
lang: "zh-CN"
---

## 一个搜索框要解决的三种输入

这个站的 ⌘K（手机上从菜单进）要同时吃下三类输入：

- **英文**：`dash`、`ascii`、`jwt`
- **中文**：`冲刺`、`字符`、`许可证`
- **中文但不是中文**：`wlbs`（为了输"维基百科"只按四个键）、`cikeyinqing`

第三种最容易被忽略。用户用中文输入法打"冲刺"要两次选词，但如果他记得目标的名字，直接敲首字母是两个键的事。所以索引必须在构建时就把拼音算好，不能等前端。

## 索引长什么样

`data/cmdk.json` 一条记录：

```json
{
  "t": "Toolkit", "tz": "开发者工具箱",
  "d": "JWT、JSON、YAML、Base64、URL", "de": "JWT, JSON, YAML, Base64, URL",
  "k": "tool", "a": { "type": "tool", "v": "suite" },
  "py": "kfzgjxtoolkit", "pyf": "kaifazhegongjuxiangtoolkit"
}
```

- `t` / `tz`：英文名、中文名，渲染时按当前语言取；
- `d` / `de`：两套说明，中文界面显示中文，英文界面显示英文；
- `k`：分组（wiki / tool / post / project / page / game），决定列表左侧那个小标签和图标；
- `a`：动作，`{type:"tool"}` 在站内覆盖层打开工具，`{type:"url"}` 跳页面；
- `py` / `pyf`：首字母串、全拼串。

当前 63 条：26 个 Celeste Wiki 章节、11 个工具、10 篇文章、8 个作品、7 个页面、1 个游戏。

构建脚本里两行就能算完：

```js
const pyStr = (str, pattern) => pinyin(str, { pattern, toneType: 'none', type: 'array' })
  .join('').toLowerCase().replace(/[^a-z]/g, '');
it.py  = pyStr(src, 'first');     // wlbk
it.pyf = pyStr(src, 'pinyin');    // weilanbaike
```

三个细节，缺一个就会漏搜：

1. **同时收中文名和英文名**（`[it.tz, it.t].join(' ')`）。否则搜 `ascii` 搜不到"图片转字符画"，搜 `zhuan` 也搜不到 ASCII 工具。
2. **去掉开头的编号**。Wiki 章节标题是 `1.1 数字表`、`3.1 冲刺技巧`，拼音库会把 `1.1` 吃掉成空串或者把后续字挤错位，所以先 `replace(/^\s*[\d.]+\s*/, '')`。
3. **只留 a–z**。`toneType: 'none'` 去掉了声调，但仍会有 `ü → v`、空格、标点混进来，统一 `replace(/[^a-z]/g, '')`，这样 `lü`（绿）落成 `lv`，用户按 `lv` 也能中。

## 打分不是模糊匹配，是排优先级

真正决定"手感"的不是能不能搜到，而是**搜到之后谁排第一**。这里是固定阶梯，不是编辑距离：

| 命中方式 | 分 |
| --- | --- |
| 标题完全等于查询 | 100 |
| 标题以查询开头（中/英文任一） | 80 |
| 拼音首字母或全拼开头 | 70 |
| 标题中部包含 | 60 |
| 拼音中部包含 | 40 |
| 正文 hay 包含 | 30 |
| 多词全部命中正文 | 20 |

```js
if (t === q || z === q) s = 100;
else if (t.indexOf(q) === 0 || z.indexOf(q) === 0) s = 80;
else if (it.py.indexOf(q) === 0 || it.pyf.indexOf(q) === 0) s = 70;
else if (t.indexOf(q) >= 0 || z.indexOf(q) >= 0) s = 60;
else if (it.py.indexOf(q) > 0) s = 40;
else if (it.hay.indexOf(q) >= 0) s = 30;
else { /* 多词 AND */ s = 20; }
```

为什么不排 70 在 60 前面：输 `chong` 时，`冲刺技巧`（首字母 `ccjq`，不匹配）走的是拼音中部，而 `冲刺`开头的条目走 80/70 通路。真正需要 70 > 60 的场景是：**用户按拼音前缀找，而不是按标题子串找**——`kaifa` 应该先给"开发者工具箱"（pyf 开头），而不是某篇正文里出现"开发"的文章。

文章额外带一段 `hay`：标题 + 描述 + 分类 + 标签 + 正文前 2400 字的拼接，构建时就 lowercase 好，运行时只做 `indexOf`。这是"能搜到正文"的全部实现，没有分词、没有索引库——63 条记录 × 一次 `indexOf`，比引入任何搜索库都快。

## 命令也参与同一轮排序

输入 `/` 开头是命令模式（`/theme ocean`、`/lang zh`、`/wiki dash`、`/cache clear`），但即使不带斜杠，搜 `theme`、`play`、`open` 也会把命令捞出来——和条目一起打分、一起排序：

```js
hits = kh.concat(ih)
  .sort((a, b) => b.s - a.s)
  .slice(0, 9)
  .map(x => x.cmd ? { cmd: x.cmd, arg: '' } : { it: x.it });
```

命令的 `scoreCmd` 单独一套规则（命令名精确 / 前缀 / 别名），但最终混进同一个列表、同一个 `active` 游标。用户不需要知道"这是搜索还是命令"，他只需要 ↑↓ 和回车。

结果上限 9 条。这是刻意的：超过 9 条，键盘导航就开始比滚动更累，列表也失去"我大概知道只有这几个"的可信感。

## 真正让手机卡的不是搜索，是重绘

第一版实现很直白：每次输入 → 过滤 → `list.innerHTML = hits.map(row).join('')`。

桌面无感，手机上一百多毫秒的延迟，边打字边跳。原因不是搜索慢（63 条打分是微秒级），而是**每次重建 innerHTML 都强制一轮全文档样式重算 + 重排**，而这个面板是 `position: fixed` 覆盖在整页之上，重排范围牵连底下所有内容。

改成行节点建一次、之后只改文字：

```js
function ensureRows(n) {
  while (rows.length < n) { /* 建 button + <i> + <b> + <em>，先 hidden */ }
}
function paintRow(i, label, title, sub, on) {
  const r = rows[i];
  r.children[0].textContent = label;
  r.children[1].textContent = title;
  r.children[2].textContent = sub;
  r.classList.toggle('on', !!on);
  r.hidden = false;
}
```

多出来的行 `hidden = true` 而不是删掉。节点的数量稳定在 9 个以内，布局树不再重建，只做文字替换与一次 class 切换。

同一个思路还出现在站里另外两处：成就墙的筛选（只切 `hidden`，不重绘，所以输入框不丢焦点）、博客列表的搜索。**"不要重建 DOM"这条规则，在任何一个"边打字边出结果"的界面里都适用**，它不是优化技巧，是正确性问题——卡到掉帧的搜索框，用户会以为它卡死了。

## 顺手修的两个小问题

**首次安装的 SW 不该弹更新提示。** 面板本身没问题，但它是和 SW 一起改的：`promptUpdate()` 里第一行是 `if (!navigator.serviceWorker.controller) return;`——只有"旧版正在控制页面"时才提示，否则第一次访问就弹"有新版本"会让人莫名其妙。

**最近访问要跟着语言走。** `remember()` 存的是整个条目对象（含 `t` 和 `tz`），渲染时再按当前语言取名字。如果只存显示文本，用户切一次语言，"最近"里就会混着中英文两个版本的同一条目。
