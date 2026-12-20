---
title: "Swiss theme notes"
description: "How the Swiss (International Typographic Style) theme is built on CSS variables, and how Blog follows every theme."
date: "2026-12-03"
slug: "swiss-theme-notes"
series: "buildlog"
series_order: 2
category: "Design"
tags: [Design, Theme, Swiss]
published: true
lang: "en-US"
issue: 3
---

## One rule: no hard-coded colours

Every component reads `--primary`, `--bg-base`, `--text-main`, `--glass-border` and friends.
Switching theme just swaps those variables, so Blog gets all eight themes for free.

## What makes it Swiss

- A white ground, black text and a single red accent.
- 1px black rules instead of shadows; zero border radius.
- Inter in tight, heavy headlines.

```css
html.theme-paper .card { border: 1px solid #0a0a0a; border-radius: 0; box-shadow: none; }
```
