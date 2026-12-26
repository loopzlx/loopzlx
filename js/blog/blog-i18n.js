/* Blog 界面文案（中 / 英）。文章正文不翻译。键名 data-i18n 或 BlogI18n.t(key, {n}) */
(function () {
    var D = {
        zh: {
            'arch.title': '归档', 'arch.link': '归档 →', 'arch.tags': '标签', 'nav.posts': '文章', 'nav.friends': '友链', 'nav.rss': 'RSS', 'nav.home': '← 主页',
            'state.loading': '加载中…', 'state.empty': '还没有文章。', 'state.noresult': '没有找到相关文章。', 'state.error': '加载失败，请稍后刷新重试。', 'state.404': '文章不存在或已下线。',
            'foot.note': '静态站 · 评论由 GitHub Issues 提供', 'foot.top': '回到顶部 ↑',
            'list.title': '文章', 'list.pinned': '置顶', 'list.draft': '草稿', 'list.search': '搜索标题、摘要、正文…', 'list.cats': '分类', 'list.tags': '标签', 'list.all': '全部',
            'list.filter.cat': '分类：{x}', 'list.filter.tag': '标签：{x}', 'list.filter.q': '搜索：{x}', 'list.clear': '清除筛选', 'list.count': '共 {n} 篇',
            'page.prev': '上一页', 'page.next': '下一页', 'page.of': '第 {p} / {n} 页',
            'post.min': '{n} 分钟阅读', 'post.updated': '更新于 {d}', 'post.toc': '目录', 'post.prev': '上一篇', 'post.next': '下一篇', 'post.back': '← 返回文章列表',
            'post.related': '相关文章', 'post.series': '系列', 'post.series.n': '{n} 篇 · 按时间顺序', 'post.series.read': '已读 {n} / {total}', 'post.resume': '继续阅读（{n}%）', 'post.share': '复制链接', 'post.copied': '已复制', 'post.fav': '收藏', 'post.faved': '已收藏', 'post.lang': '本文语言：{x}', 'code.copy': '复制', 'code.copied': '已复制',
            'friends.title': '友链', 'friends.empty': '暂时还没有友链。', 'friends.apply.title': '申请友链',
            'friends.apply.desc': '欢迎交换友链。请在 GitHub 上提交申请（Issue），审核通过后会加入列表。需要：站点名称、链接、头像地址、一句话介绍，并且你的站点已经放上了本站链接。',
            'friends.apply.btn': '在 GitHub 提交申请', 'friends.visit': '访问',
            'c.title': '评论', 'c.count': '{n} 条评论', 'c.loading': '正在加载评论…', 'c.none': '还没有评论，来抢沙发吧。', 'c.more': '加载更多', 'c.sort.asc': '最早', 'c.sort.desc': '最新',
            'c.login.title': '登录后评论', 'c.login.hint': '看评论不需要登录；发表评论、回复和点赞需要 GitHub 账号。', 'c.login.oauth': '使用 GitHub 登录', 'c.login.token': '使用 Token 登录', 'c.login.gh': '在 GitHub 上评论', 'c.logout': '退出', 'c.as': '以 {x} 身份评论',
            'c.token.help': '创建一个仅对评论仓库有「Issues：读写」权限的 fine-grained Token，粘贴到下面。Token 只保存在你的浏览器里，只会发送给 api.github.com。',
            'c.token.create': '去 GitHub 创建 Token', 'c.token.ph': 'github_pat_… 或 ghp_…', 'c.token.remember': '登录后会一直保存在这台设备上，直到你手动退出', 'c.token.ok': '验证并登录', 'c.token.bad': 'Token 无效或权限不足',
            'c.write': '写评论', 'c.preview': '预览', 'c.ph': '支持 Markdown。请友善交流，评论会公开显示在 GitHub Issue 里。', 'c.submit': '发表评论', 'c.sending': '发送中…', 'c.cooldown': '请等 {n} 秒再发', 'c.empty': '评论不能为空', 'c.toolong': '评论过长（最多 {n} 字）', 'c.draft': '草稿已自动保存', 'c.spam': '链接太多了，最多 3 个', 'c.flood': '发得太快了，请过几分钟再试', 'c.dupe': '你刚刚已经发过相同内容了',
            'c.reply': '回复', 'c.edit': '编辑', 'c.delete': '删除', 'c.save': '保存', 'c.cancel': '取消', 'c.confirmdel': '确定删除这条评论吗？', 'c.edited': '已编辑', 'c.report': '举报', 'c.badge.owner': '作者', 'c.badge.member': '协作者',
            'c.err.net': '连不上 GitHub（网络受限或被拦截）。文章阅读不受影响，你可以稍后重试。', 'c.err.rate': 'GitHub 接口达到频率限制，请在 {t} 后重试；登录后额度更高。', 'c.err.repo': '评论仓库未找到，请检查 blog/data/config.json 里的 repo。', 'c.err.auth': '登录已失效，请重新登录。', 'c.err.perm': '没有权限执行该操作。', 'c.err.other': '操作失败（{x}）',
            'c.retry': '重试', 'c.open': '在 GitHub 打开讨论', 'c.noissue': '这篇文章还没有评论主题，登录后发表第一条评论会自动创建。', 'c.posted': '评论已发表', 'c.deleted': '已删除',
            'time.now': '刚刚', 'time.m': '{n} 分钟前', 'time.h': '{n} 小时前', 'time.d': '{n} 天前'
        },
        en: {
            'arch.title': 'Archive', 'arch.link': 'Archive →', 'arch.tags': 'Tags', 'nav.posts': 'Posts', 'nav.friends': 'Friends', 'nav.rss': 'RSS', 'nav.home': '← Home',
            'state.loading': 'Loading…', 'state.empty': 'No posts yet.', 'state.noresult': 'No matching posts.', 'state.error': 'Failed to load. Please refresh and try again.', 'state.404': 'Post not found or taken down.',
            'foot.note': 'Static site · comments powered by GitHub Issues', 'foot.top': 'Back to top ↑',
            'list.title': 'Posts', 'list.pinned': 'Pinned', 'list.draft': 'Draft', 'list.search': 'Search titles, summaries, text…', 'list.cats': 'Categories', 'list.tags': 'Tags', 'list.all': 'All',
            'list.filter.cat': 'Category: {x}', 'list.filter.tag': 'Tag: {x}', 'list.filter.q': 'Search: {x}', 'list.clear': 'Clear filter', 'list.count': '{n} posts',
            'page.prev': 'Previous', 'page.next': 'Next', 'page.of': 'Page {p} / {n}',
            'post.min': '{n} min read', 'post.updated': 'Updated {d}', 'post.toc': 'Contents', 'post.prev': 'Previous', 'post.next': 'Next', 'post.back': '← Back to posts',
            'post.related': 'Related', 'post.series': 'Series', 'post.series.n': '{n} parts · in order', 'post.series.read': 'Read {n} / {total}', 'post.resume': 'Resume reading ({n}%)', 'post.share': 'Copy link', 'post.copied': 'Copied', 'post.fav': 'Save', 'post.faved': 'Saved', 'post.lang': 'Language: {x}', 'code.copy': 'Copy', 'code.copied': 'Copied',
            'friends.title': 'Friends', 'friends.empty': 'No friend links yet.', 'friends.apply.title': 'Apply for a link',
            'friends.apply.desc': 'Link exchange is welcome. Open an issue on GitHub with your site name, URL, avatar URL and a one-line description, and make sure your site already links here. Approved sites are added to the list.',
            'friends.apply.btn': 'Apply on GitHub', 'friends.visit': 'Visit',
            'c.title': 'Comments', 'c.count': '{n} comments', 'c.loading': 'Loading comments…', 'c.none': 'No comments yet — be the first.', 'c.more': 'Load more', 'c.sort.asc': 'Oldest', 'c.sort.desc': 'Newest',
            'c.login.title': 'Sign in to comment', 'c.login.hint': 'Reading comments needs no sign-in; posting, replying and reacting require a GitHub account.', 'c.login.oauth': 'Sign in with GitHub', 'c.login.token': 'Sign in with a token', 'c.login.gh': 'Comment on GitHub', 'c.logout': 'Sign out', 'c.as': 'Commenting as {x}',
            'c.token.help': 'Create a fine-grained token with “Issues: Read and write” on the comments repo only, then paste it below. It stays in your browser and is only sent to api.github.com.',
            'c.token.create': 'Create a token on GitHub', 'c.token.ph': 'github_pat_… or ghp_…', 'c.token.remember': 'You’ll stay signed in on this device until you sign out', 'c.token.ok': 'Verify & sign in', 'c.token.bad': 'Invalid token or missing permission',
            'c.write': 'Write', 'c.preview': 'Preview', 'c.ph': 'Markdown supported. Be kind — comments are public in the GitHub issue.', 'c.submit': 'Comment', 'c.sending': 'Sending…', 'c.cooldown': 'Please wait {n}s', 'c.empty': 'Comment is empty', 'c.toolong': 'Too long (max {n} chars)', 'c.draft': 'Draft saved', 'c.spam': 'Too many links — max 3', 'c.flood': 'Too fast — please wait a few minutes', 'c.dupe': 'You just posted the same thing',
            'c.reply': 'Reply', 'c.edit': 'Edit', 'c.delete': 'Delete', 'c.save': 'Save', 'c.cancel': 'Cancel', 'c.confirmdel': 'Delete this comment?', 'c.edited': 'edited', 'c.report': 'Report', 'c.badge.owner': 'Author', 'c.badge.member': 'Collaborator',
            'c.err.net': 'Cannot reach GitHub (network restricted or blocked). Reading the post is unaffected; try again later.', 'c.err.rate': 'GitHub API rate limit hit. Try again after {t}; signing in raises the limit.', 'c.err.repo': 'Comments repo not found — check “repo” in blog/data/config.json.', 'c.err.auth': 'Session expired, please sign in again.', 'c.err.perm': 'You do not have permission to do that.', 'c.err.other': 'Failed ({x})',
            'c.retry': 'Retry', 'c.open': 'Open discussion on GitHub', 'c.noissue': 'This post has no discussion yet; your first comment will create it.', 'c.posted': 'Comment posted', 'c.deleted': 'Deleted',
            'time.now': 'just now', 'time.m': '{n} min ago', 'time.h': '{n} h ago', 'time.d': '{n} d ago'
        }
    };
    var lang = 'zh';
    try { lang = localStorage.getItem('lzx.lang') === 'en' ? 'en' : 'zh'; } catch (e) {}
    var I = window.BlogI18n = {
        get lang() { return lang; },
        set: function (l) { lang = l === 'en' ? 'en' : 'zh'; try { localStorage.setItem('lzx.lang', lang); } catch (e) {} document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN'; },
        t: function (k, v) {
            var s = (D[lang] && D[lang][k]) || D.zh[k] || k;
            if (v) for (var x in v) s = s.split('{' + x + '}').join(v[x]);
            return s;
        },
        apply: function (root) {
            (root || document).querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = I.t(el.getAttribute('data-i18n')); });
            var b = document.getElementById('bl-lang'); if (b) b.textContent = lang === 'en' ? '中文' : 'EN';
        }
    };
})();
