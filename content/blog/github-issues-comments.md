---
title: "评论系统：用 GitHub Issues 当数据库"
description: "不需要后端也不需要数据库：读评论匿名可读，写评论用 GitHub 账号，管理靠 GitHub 自带的审核工具。"
date: "2026-12-04"
slug: "github-issues-comments"
series: "buildlog"
series_order: 4
category: "开发"
tags: [GitHub, Comments, 设计笔记]
published: true
lang: "zh-CN"
issue: 2
---

## 设计取舍

| 需求 | 做法 |
|---|---|
| 读评论 | 直接调用 GitHub REST API，匿名可读（每小时 60 次，带缓存） |
| 写评论 | 登录后以你自己的 GitHub 身份发表 |
| 审核/删除/锁帖 | 在 GitHub 上完成，仓库管理员拥有全部权限 |
| 垃圾评论 | GitHub 自带举报与屏蔽；前端有长度与冷却限制 |

## 登录方式

1. **Token 登录**：在 GitHub 创建一个只对评论仓库有 *Issues 读写* 权限的 fine-grained token，粘贴即可。Token 只保存在你的浏览器里，只发往 `api.github.com`。
2. **OAuth 登录**（可选）：部署 `blog/worker/oauth-worker.js` 这个小 Worker 后，会出现「使用 GitHub 登录」按钮。Client Secret 只存在 Worker 的环境变量里。
3. **不登录**：随时可以点「在 GitHub 上评论」，跳转到对应 Issue 页面。

## 已知限制

评论依赖 GitHub 的可访问性。如果访客网络无法访问 GitHub，评论区会显示提示，文章阅读不受影响。
