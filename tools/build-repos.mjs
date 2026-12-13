#!/usr/bin/env node
/**
 * 把 GitHub 上 loopzlx 的仓库列表固化成 data/repos.json。
 *
 * 为什么：首屏原来直接 fetch api.github.com，未登录每小时只有 60 次，
 * 一到限流就在控制台报 403、项目网格还得走兜底。改成构建时抓一次、随站点发，
 * 首屏就只读同源的静态 JSON（也更快、离线可用）。
 *
 * 用量：node tools/build-repos.mjs        （可选环境变量 GITHUB_TOKEN 提额度）
 * 抓取失败时保留旧文件、退出码 0，不让构建挂掉。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data/repos.json');
const USER = 'loopzlx';
const TOKEN = process.env.GITHUB_TOKEN || '';

function pick(list) {
  return list.map((r) => ({
    name: r.name,
    desc: r.description || '',
    lang: r.language || '',
    stars: r.stargazers_count || 0,
    forks: r.forks_count || 0,
    url: r.html_url,
    home: r.homepage || '',
    pushed: r.pushed_at,
    updated: r.updated_at,
    fork: !!r.fork,
    archived: !!r.archived,
    topics: Array.isArray(r.topics) ? r.topics.slice(0, 6) : [],
  }));
}

async function main() {
  const url = `https://api.github.com/users/${USER}/repos?sort=pushed&per_page=100&type=owner`;
  let res;
  try {
    res = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'loopzlx-build',
        ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
      },
    });
  } catch (e) {
    console.warn('[repos] 网络失败，保留旧 data/repos.json：' + e.message);
    return;
  }
  if (!res.ok) {
    console.warn(`[repos] GitHub 返回 ${res.status}，保留旧 data/repos.json`);
    return;
  }
  const list = await res.json();
  if (!Array.isArray(list) || !list.length) {
    console.warn('[repos] 返回为空，保留旧文件');
    return;
  }
  const payload = {
    generated: new Date().toISOString().slice(0, 10),
    user: USER,
    repos: pick(list),
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(payload, null, 0) + '\n');
  console.log(`[repos] ${payload.repos.length} 个仓库 → data/repos.json（${(fs.statSync(OUT).size / 1024).toFixed(1)} KB）`);
}

main();