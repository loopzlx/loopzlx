---
title: "CI 从 4 分钟压到 78 秒：一个个人站的流水线改造"
description: "拆 job、缓存 node_modules、按历史耗时切 6 片，加上两个绕不过的坑：setup-python 的 cache 和 token 的 workflow 权限。"
date: "2026-12-26"
slug: "ci-four-minutes-to-ninety"
series: "buildlog"
series_order: 8
category: "工程"
tags: [CI, GitHub Actions, 构建]
published: true
lang: "zh-CN"
---

## 起点：一条串起来的流水线

最早的 `ci.yml` 只有一个 job，从头跑到尾：

```text
npm ci  →  build  →  无障碍审计 44s  →  性能门禁 17s  →  浏览器回归 140s
```

合计将近 4 分钟。难受的不是总时长，是**任何一个环节挂掉都要重跑全部**——回归跑到第 3 分钟挂一个用例，前面 2 分半白跑。

## 第一步：按"能不能并行"拆 job

四类检查之间没有依赖，只有共同的前置（装依赖、构建）：

| job | 干什么 | 为什么独立 |
| --- | --- | --- |
| `static` | 构建 + 一致性 / 体积预算 / 内链 / 双语 | 纯 Node，不需要浏览器，10 秒级 |
| `a11y` | axe 无障碍审计 | 要 Playwright |
| `perf` | LCP / CLS 门禁 | 要 Playwright，但和 a11y 页面不同 |
| `regression` | 浏览器回归，矩阵分片 | 最重的一块，适合横向切 |

拆完总墙钟时间由"最慢的 job"决定，而不是"所有 job 之和"。这一步直接从 4 分钟掉到 1 分 25 秒。

## 第二步：把固定开销做成缓存命中即跳过

并行之后，每个 job 都在重复同样的开销：`npm ci` 十五秒、`pip install playwright pillow` 十秒、`playwright install chromium` 几秒。四个 job 就是四份。

`npm ci` 有个细节：它**每次都会先删掉 `node_modules` 再装**，所以"缓存 ~/.npm 就快了"是错的——那只省了下载包的时间，解包和链接照做。要真的跳过，得缓存 `node_modules` 目录本身，然后按需执行：

```yaml
- uses: actions/cache@v4
  with:
    path: node_modules
    key: nm-${{ runner.os }}-${{ hashFiles('package-lock.json') }}
- name: Install deps (cache miss only)
  run: test -d node_modules/.bin || npm ci --prefer-offline --no-audit --no-fund
```

`hashFiles('package-lock.json')` 做 key：锁文件没变就是同一套依赖，缓存直接还原，`npm ci` 根本不执行。命中时这步从 15 秒变 1 秒。

效果最明显的是 `static`：35 秒 → 10 秒。

## 坑一：setup-python 的 cache 需要 requirements.txt

我顺手把 pip 也交给 `actions/setup-python` 的 `cache: pip`，结果整个 job 在装 Python 那一步就挂了：

```text
##[error]No file in /home/runner/work/... matched to
[**/requirements.txt or **/pyproject.toml], make sure you have checked out the target repository
```

这个仓库是 Node 项目，Python 只用来跑 Playwright 脚本和审计，压根没有 `requirements.txt`。`cache: pip` 是靠依赖文件算哈希的，找不到文件就报错，不是"没缓存就算了"。

两种改法：补一个 `requirements.txt`，或者干脆自己缓存 pip 目录。我选后者，因为不想为了 CI 在根目录多造一个"看起来是依赖清单但其实从没被安装过"的文件：

```yaml
- uses: actions/setup-python@v5
  with: { python-version: "3.12" }
- uses: actions/cache@v4
  with: { path: ~/.cache/pip, key: "pip-v1-${{ runner.os }}" }
```

## 第三步：回归用例按历史耗时切 6 片

回归是最重的一块，单个 job 里跑全部用例要两分多钟。分片的分配不能按文件名切——按字母切会一片 20 个用例、另一片 3 个重用例，等于没切。

仓库里有一份 `tests/durations.json`，记着每个用例的实测耗时。用 LPT（最长优先）装箱：

```python
files.sort(key=lambda f: -w.get(f, 15))
loads, bins = [0.0] * total, [[] for _ in range(total)]
for f in files:
    i = min(range(total), key=lambda k: loads[k])   # 放进当前最轻的一片
    bins[i].append(f); loads[i] += w.get(f, 15)
```

分片数从 4 提到 6，每片的测试时间落在 29–36 秒。`run.sh` 认 `SHARD_INDEX` / `SHARD_TOTAL` 两个环境变量，所以只需要改 workflow 的矩阵：

```yaml
strategy:
  matrix:
    shard: [1, 2, 3, 4, 5, 6]
env:
  SHARD_TOTAL: 6
```

## 坑二：token 没有 workflow 权限，推不上去

改 `.github/workflows/*` 的时候，`git push` 被 GitHub 直接拒了：

```text
! [remote rejected] main -> main
(refusing to allow an OAuth App to create or update workflow
 `.github/workflows/ci.yml` without `workflow` scope)
```

这是刻意的设计：仓库写权限不等于能改 CI，否则一个被盗的 token 就能把测试改成 `echo ok`。补权限要 `gh auth refresh -s workflow`，它会走一次设备码授权；而 GitHub 在后面又加了 sudo 二次验证（邮箱验证码 / 密码），无头环境走不完。

最后的解法很朴素：**用已经登录的浏览器在网页编辑器里改**。网页会话本身有权限，一次粘贴、一次提交，走的是同一条 main 分支。代价是每次提交多一步手工，收益是不用为了 CI 去补一个更大的权限。

顺带一提，`.github/` 在这个仓库里是 gitignore 的（构建产物太多），但它已经被强制 add 过，所以 `git add -A` 依然会带上它——这也是那次 push 被拒的原因：本地 commit 里悄悄混进了 workflow 改动。写 release 脚本的人要留意这类"忽略但已跟踪"的路径。

## 最终数字

| job | 耗时 |
| --- | --- |
| `static` | 16s |
| `perf` | 38s |
| `regression` ×6 | 53–66s（测试本体 29–36s） |
| `a11y` | 65s |
| **总墙钟（含排队）** | **78s** |

4 分钟 → 78 秒。

## 下一个瓶颈在哪

现在关键路径是 `a11y` 的 65 秒——一次审计要跑二十多个页面 × 2 套主题，每次开新 context 做 axe 扫描。再往下压只能把它也切片（桌面 / 手机两个 job），或者减少每次扫描的页面数。

值得做吗？我认为到这里该停了。**78 秒意味着"提交完去看一眼就绿了"，继续优化到 50 秒不会改变任何工作习惯**，而多出来的 job 数与维护面会实打实增加。性能优化总有个点，越过之后收益是给仪表盘的，不是给人的。
