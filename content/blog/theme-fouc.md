---
title: "主题切换的首屏闪烁，是怎么被我治好的"
description: "主题存在 localStorage，页面第一次渲染必然还没有它。这篇讲怎么在 CSP 允许范围内消掉那一帧闪烁。"
date: "2026-12-05"
slug: "theme-fouc"
series: "buildlog"
series_order: 5
category: "技术"
tags: [CSS, 主题, 前端]
published: true
lang: "zh-CN"
issue: 11
---

## 症状

主题存在 localStorage 里，主脚本放在 `</body>` 前面。结果是每次进站都能看到一帧默认配色，然后"啪"地跳成你选的配色。深色主题下尤其明显，白闪一下，眼睛很难忽略。

这个问题有个专门的名字：FOUC，样式未加载完导致的闪烁。听起来像加载速度问题，其实不是——是**顺序问题**。

## 第一反应：把判断搬到 head 里

最直接的改法是在 `<head>` 里放一段内联脚本，趁着还没渲染就把 class 打上：

```html
<script>
  document.documentElement.dataset.theme =
    localStorage.getItem('theme') || 'theme-default';
</script>
```

在普通页面里这样就好了。但这个站的 CSP 是 `script-src 'self'`，内联脚本直接被拦掉。放宽 CSP 加 `'unsafe-inline'` 当然能解决，但那等于把这一层防护拆了换一次不闪，不划算。

## 实际做法：一个只干一件事的小文件

head 里改成引一个独立的、极小的脚本：

```html
<script src="./js/blog/blog-theme-init.js"></script>
```

它只做三件事：

1. 读 localStorage 里的主题名；
2. 写到 `<html>` 的 `data-theme` 属性上；
3. 顺手把 `color-scheme` 设对，免得表单控件和滚动条还是亮色。

不 fetch，不等 DOMContentLoaded，不查任何元素。**它必须同步执行完**，因为它的价值就在于"比第一次绘制更早"。

```js
(function () {
  var t;
  try { t = localStorage.getItem('theme'); } catch (e) {}
  var el = document.documentElement;
  el.dataset.theme = t || 'theme-default';
  el.style.colorScheme = /dark|cyber|hacker|synthwave/.test(el.dataset.theme) ? 'dark' : 'light';
})();
```

`try/catch` 不是洁癖：隐私模式下访问 localStorage 会抛异常，抛在这里就白屏了。

## 主脚本只负责"改"，不负责"初值"

初始化搬走之后，主脚本里凡是"启动时读一次主题"的逻辑都可以删掉，只留切换时的写入：

```js
function setTheme(name) {
  document.documentElement.dataset.theme = name;
  try { localStorage.setItem('theme', name); } catch (e) {}
}
```

一个来源，一个出口。之前最容易出的 bug 就是两处都读、两处都写，然后某次改完只有一个地方生效。

## 八套主题，其实只是变量

主题本身没有各自的样式表，全是 CSS 变量：

```css
[data-theme="theme-cyber"] {
  --bg-base: #07080d;
  --text-main: #e6f1ff;
  --primary: #00e5ff;
}
```

组件永远只引用变量。所以加一套主题的成本是"写十几个变量值"，而不是"改几十个选择器"。Blog、Tools、几个小游戏页面都能自动跟着换，因为它们读的是同一批变量。

## 最后别忘了缓存

Service Worker 会预缓存这个 init 脚本。如果它被缓存成旧版本，用户就会一直看到旧主题——即使你明明改了默认值。

所以这个文件在响应头里是 `must-revalidate`，跟 `index.html` 同级对待。**影响首屏的极小的文件，都不该被长时间缓存。**

## 一句话总结

闪烁不是性能问题，是"谁先跑"的问题。把决定主题的那几行代码提前到渲染之前，剩下的就只是把缓存策略配对。