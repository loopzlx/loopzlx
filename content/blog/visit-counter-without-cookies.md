---
title: "页脚那两个数字，是怎么变真的"
description: "从本地模拟到全局计数：一个不写 cookie、不加载第三方统计脚本、请求失败也不会把数字打回零的访问量方案，包括那个只剩 3 个字符的坑。"
date: "2026-12-26"
slug: "visit-counter-without-cookies"
series: "buildlog"
series_order: 10
category: "工程"
tags: [统计, 隐私, 踩坑]
published: true
lang: "zh-CN"
---

## 一开始是假的

页脚右下角有一行小字：浏览 7678 · 访客 73。

这两个数字最初**完全来自 localStorage**：写死一个基准值，然后按"每 50 分钟 +1 浏览、每 6 小时 +1 访客"自然增长，单次补涨限制在 +40 / +6。刷新不清零，看着像真的。

当时的理由站得住：不想为两个数字引入 Google Analytics 或者百度统计——它们要 cookie、要第三方脚本、要在这个纯静态站上多 100KB 的 JS。但代价是这两个数只对**这台浏览器**成立。换个设备就是 7678，清一下 localStorage 就回到起点。

## 先试自建：写得出，部署不了

自建的方案其实写完了：一个 `api/stats.js`，跑在 Vercel 函数上，用 KV 存两个整数。

无 cookie 的 UV 怎么算：

```js
const day = new Date().toISOString().slice(0, 10);
const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim();
const net = ip.split('.').slice(0, 3).join('.');          // C 段，粗略到城市级
const ua = (req.headers['user-agent'] || '').slice(0, 80);
const id = sha256(day + '|' + net + '|' + ua).slice(0, 16); // 当天的匿名指纹，跨天失效
```

思路是"当天内可去重、跨天自动失忆"，不落任何原始 IP。方案没问题，问题在环境：这台机器上没有 `vercel` CLI、没有 `~/.vercel/auth.json`、也没有 `VERCEL_*` 环境变量，函数写好了没地方跑。

## 折中：用别人的计数器，但只发一个数

退一步，找免注册的公共计数器。我对它的要求只有三条：

1. 一个 `GET` 就完成自增，返回值是新的计数；
2. 不带 cookie、不落任何浏览器信息；
3. 挂了的时候不拖慢页面——失败就当没发生。

最后用的是 `abacus.jasoncameron.dev`，接口极简：

```text
GET https://abacus.jasoncameron.dev/hit/loopzlx-site/pageviews   → {"value": 62}
GET https://abacus.jasoncameron.dev/hit/loopzlx-site/visitors    → {"value": 50}
```

`/hit/` 自增并返回，`/get/` 只读。CORS 是 `*`，前端直接 fetch 就行。

于是显示逻辑变成：

```js
显示 = 基准（7678 / 73） + 全局计数
```

这样数字既是"真的"（来自全局计数，所有访问者共享），又保留了之前那段看起来像老站的历史（基准）。不假装它是从零开始的真实统计，也没有把基准直接改成一个编造的六位数。

## 那个坑：key 至少 3 个字符

第一版把 key 写成 `pv` / `uv`，上线后数字纹丝不动，控制台里躺着：

```json
{"error":"Invalid key: length must be between 3 and 64 characters inclusive"}
```

接口对 key 长度有限制，而 `pv` 只有两个字符。改成 `pageviews` / `visitors` 之后立刻生效，线上实测计数器 `pageviews=62` 时页脚显示 **7740**（7678 + 62）。

这个坑的代价是一次无效发版（v7.93.91）。教训不在"要读文档"，而在**这类静默失败必须能在本地测出来**——见下一节。

## 三个不能被破的约束

写这类"给页面加个数字"的代码，容易在三种情况下崩掉：

**一、请求失败不能变 0。** 被墙、离线、计数器限流，任何一种都可能让 `fetch` 抛错或返回非 JSON。所以真实计数只存在 `real.pv` / `real.uv` 里，`null` 就表示"没拿到"，此时继续用本地模拟的值，页面绝不会从 7740 跳到 0。

**二、UV 不能每刷新一次就 +1。** 同一浏览器同一天只打一次 `visitors`，用本地日期切天：

```js
const newDay = st.day !== dayKey();
if (newDay) bump('uv');
bump('pv');   // 浏览量每次访问都 +1
```

**三、请求不能挡住首屏。** 计数是 `fetch(..., { keepalive: true })` 发出去的，不 await、不影响任何渲染。关页时请求也能发完。

顺带留了个后门：页面里如果有 `<meta name="lzx-stats-api">` 或 `window.LZX_STATS_API`，就优先用自建端点。哪天 Vercel 那边跑起来了，改一行配置就能切回自己的计数器，不用动逻辑。

## 怎么测一个"打网络"的模块

`tests/30-stats.py` 的做法是把外部世界完全替换掉：

- 用 Playwright 的 `page.route('**abacus.jasoncameron.dev/**', ...)` 拦截，返回伪造的 `{"value": 120}`，断言页脚 = 7678 + 120 = **7798**、73 + 120 = **193**；
- 另一个用例拦截后直接 `abort()`，断言数字仍然是本地模拟的合法值、不为 0、不为 `NaN`；
- 还有一条断言"首次访问只打 pageviews 和 visitors 两次计数"，防止哪天多写了一个 key 白送一次请求。

这三条覆盖的正是上面三个约束。写完回头看，**那个 `pv` 长度错误如果当时有"伪造响应 + 断言具体数值"的用例，根本不会上线**——因为 Fake 响应里 key 是任意的，错的是真实接口的校验规则，本地测不出来。这是外部依赖的固有盲区：能测的是"我怎么处理响应"，测不到"对方会不会拒绝我"。所以线上验证不能省，那次也是靠 `curl` 看到真实数字才确认的。

## 遗留问题

诚实地说，这仍然是把统计交给了别人的服务：

- 计数器哪天关站，数字会退回本地模拟（不会崩，但也不真了）；
- 无法做"过去 30 天趋势"这类查询，接口只给总数；
- 基准 7678 / 73 是历史遗留，不是真实累计。

要彻底解决只有一条路：把那个已经写好的 Vercel 函数部署上去。功能不是障碍，凭据才是——这件事就停在这里，等有 CLI 和 token 的那天。
