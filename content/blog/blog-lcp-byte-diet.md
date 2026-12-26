---
title: "博客首屏：把 276KB 的串行脚本拆成按需加载"
description: "LCP 1.79 秒的根因不是图片也不是字体，是四个没人看的脚本排在正文前面。记录拆解过程、拆完之后出现的那个 null 崩溃，以及为什么最后敢砍。"
date: "2026-12-26"
slug: "blog-lcp-byte-diet"
series: "buildlog"
series_order: 7
category: "性能"
tags: [性能, LCP, JavaScript]
published: true
lang: "zh-CN"
---

## 症状：1.79 秒的首屏

性能门禁设的是桌面 LCP ≤ 1500ms，博客首页稳定在 **1790ms**，只有它在拖后腿：首页 444ms、照片墙 228ms、Wiki 292ms，全都是绿的。

第一反应是图片。查完发现不是：列表只有五个不带图的卡片，字体是本地子集，`font-display: swap` 也早就配了。

于是看瀑布图。真正的问题在 `<head>` 底部——那里排着五行脚本：

```text
marked.min.js        60KB   Markdown 渲染
purify.min.js        32KB   HTML 消毒
highlight.min.js    128KB   代码高亮
oauth.js             16KB   GitHub 登录
blog-comments.js     40KB   评论区
```

加起来 276KB。它们是**串行**下载的，而 `blog-app.js` 要等它们全部就绪才开始渲染列表——也就是说，列表页要等一个代码高亮库下载完才能显示标题。

## 拆分：列表页不需要渲染 Markdown

把这五个脚本按"谁真的需要"分三档：

| 时机 | 脚本 | 理由 |
| --- | --- | --- |
| 立刻要 | `blog-theme-init.js`、`blog-i18n.js`、`blog-app.js` | 列表渲染、主题、双语 |
| 进文章才要 | `marked` → `purify` → `highlight` | 只在渲染正文和代码块时用 |
| 展开评论才要 | `oauth` + `blog-comments` | 只在评论区挂载时用 |

首页只留三个，另外两组改成按需加载：

```js
const VENDOR = [
  'js/vendor/marked.min.js',
  'js/vendor/purify.min.js',
  'js/vendor/highlight.min.js',
];
let vendorP;
function ensureVendor() {
  return vendorP || (vendorP = loadSeq(VENDOR)); // 顺序加载，marked 先到位
}
```

`loadSeq` 是一个最小的串行加载器：一个 `Promise` 链，插一个 `<script>`、等 `onload`、下一个。顺序不能乱——`purify` 依赖 `marked` 的产物结构，`highlight` 要挂在 `marked` 的 renderer 后面，并发插标签会让它们互相等不到。

评论那边同理，`ensureComments()` 返回同一个被缓存的 Promise，重复调用不会重复插标签。

`renderPost()` 里改成：

```js
const body = await fetchPost(slug);
await ensureVendor();          // 抓正文和等脚本并行
renderBody(body);
```

抓正文的网络请求和高亮库的下载同时在跑，用户感知到的等待是一次而不是两次。

## 拆完就崩了：Cannot set properties of null

改完本地自测全过，CI 的 `19-blog` 用例报"无页面错误"失败：

```text
TypeError: Cannot set properties of null (setting 'innerHTML')
```

原因很朴素：脚本是**异步**回来的。用户点了文章，又在 `marked` 到位之前按了返回，列表已经重绘、评论区那个容器已经被移除，回调里缓存的 `$('#bl-comments')` 是个已脱离文档的旧节点。

修法不是加标志位，而是回调里重新取一次：

```js
ensureComments().then(() => {
  const box = document.getElementById('bl-comments');
  if (!box) return;      // 用户已经走了，什么都不用做
  box.innerHTML = html;
});
```

惰性加载的代码有个共性：它被执行的时间点，比你写它时以为的时间点晚很多。任何异步回调里对"当前页面长什么样"的假设都要重新验证一遍。

## 结果

`npm run check:perf` 前后对比：

| 页面 | 桌面 LCP | 手机 LCP |
| --- | --- | --- |
| 博客（改前） | 1790ms | —— |
| 博客（改后） | **228ms** | 208ms |
| 首页 | 444ms | 336ms |
| 照片墙 | 228ms | 196ms |

CLS 0.061，全部页面过门禁。列表页少下载 276KB、少五次串行往返，才有了这个数量级的差距。

## 代价与边界

有代价，但很小：

- 点进文章时，高亮库还是得下载，只是这次是"和正文并行"，不再是"挡在列表前面"。
- 离线场景依赖 Service Worker 的网络优先策略：这三个 `vendor` 脚本访问过一次就有缓存副本，第二次进文章不联网也能渲染。

顺带一个判断：**代码高亮不该出现在列表页的依赖链上**。它体积最大（128KB）、用户最不需要（列表里一行代码都没有），却排在第一位被下载——这种"全局引入、个别页面用"的脚本，是静态站最常见的首屏税。
