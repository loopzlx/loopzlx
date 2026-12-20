---
title: "你好，LOOPZLX Blog"
description: "Blog 上线了：Markdown 写文章、GitHub Issues 做评论，主题和中英文都跟着全站走。"
date: "2026-12-05"
updated: "2026-12-05"
slug: "hello-loopzlx"
series: "buildlog"
series_order: 1
category: "站务"
tags:
  - LOOPZLX
  - Blog
cover: ""
published: true
pinned: true
lang: "zh-CN"
issue: 1
---

这是 LOOPZLX 的 Blog。它是一个**纯静态**的独立页面，和主页、GameHub、Tools 互不干扰。

## 它是怎么工作的

- 文章是仓库里 `content/blog/` 下的 Markdown 文件。
- 运行 `node tools/build-blog.mjs` 生成索引和正文，推送即发布。
- 评论存放在 GitHub Issues：每篇文章对应一个 Issue，评论就是 Issue 评论。

## 主题与语言

右上角可以切换全站主题（含 **Swiss 瑞士风格**）和中英文，Blog 会即时跟随。

```js
// 代码块支持高亮和一键复制
const hello = (name) => `Hello, ${name}!`;
console.log(hello('LOOPZLX'));
```

> 想评论？滚到文章底部，用 GitHub 账号登录即可。
