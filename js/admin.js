/* Admin 后台：GitHub OAuth 登录 → 校验 login === CFG.author → 提交 content/blog/<slug>.md
 * 安全模型：页面只做 UX 校验，真正的权限由 GitHub 仓库写权限保证；
 * 访客登录拿到的 token 没有 loopzlx/loopzlx 的写权限，PUT 会被 GitHub 直接拒绝。 */
(function () {
  'use strict';
  var CFG = null, TOKEN = '', LOGIN = '';
  var API = 'https://api.github.com';
  var $ = function (s) { return document.querySelector(s); };
  var TK = 'lzx.write.token';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function slugify(s) {
    var x = String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    return x || 'post-' + Date.now().toString(36);
  }
  function plain(md) {
    return String(md).replace(/```[\s\S]*?```/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^\s{0,3}#{1,6}\s+/gm, '')
      .replace(/[>*_`~|]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function readMin(text) {
    var cjk = (text.match(/[\u4e00-\u9fff\u3040-\u30ff]/g) || []).length;
    var words = (text.replace(/[\u4e00-\u9fff\u3040-\u30ff]/g, ' ').match(/[A-Za-z0-9_'-]+/g) || []).length;
    return Math.max(1, Math.round(cjk / 400 + words / 220));
  }
  function b64(str) {
    var bytes = new TextEncoder().encode(str), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function unb64(b) {
    var bin = atob(String(b).replace(/\s/g, '')), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function gh(path, opt) {
    opt = opt || {};
    return fetch(API + path, {
      method: opt.method || 'GET',
      headers: Object.assign({ Accept: 'application/vnd.github+json', Authorization: 'token ' + TOKEN }, opt.body ? { 'content-type': 'application/json' } : {}),
      body: opt.body ? JSON.stringify(opt.body) : undefined
    }).then(function (r) {
      if (r.status === 404) return null;
      if (!r.ok) return r.text().then(function (t) { throw new Error(r.status + ' ' + t.slice(0, 200)); });
      return r.status === 204 ? null : r.json();
    });
  }

  /* ---------- 门禁：先验身份，再显示功能 ---------- */
  var OWNER = 'loopzlx';
  function authed() { return !!TOKEN && LOGIN === OWNER; }

  function gate(on, msg) {
    var g = $('#a-gate'), tabs = $('#a-tabs'), st = $('#a-status'), main = $('.ad-main');
    if (g) g.classList.toggle('is-hidden', on);
    if (tabs) tabs.classList.toggle('is-hidden', !on);
    if (st) st.classList.toggle('is-hidden', !on);
    document.querySelectorAll('.ad-sec').forEach(function (s) {
      if (!on) s.classList.remove('is-on');
    });
    if (main) main.classList.toggle('is-gated', !on);
    if (msg) { var e = $('#a-gate-err'); if (e) e.textContent = msg; }
  }

  function setStatus() {
    var box = $('#a-status');
    if (authed()) {
      gate(true);
      if (box) {
        box.className = 'ad-state is-ok';
        box.innerHTML = '已登录 <b>@' + esc(LOGIN) + '</b> · <a href="#" id="a-out">退出</a>';
      }
      var out = $('#a-out'); if (out) out.onclick = function (e) { e.preventDefault(); logout(); };
      var f = $('#a-form'); if (f) { f.removeAttribute('disabled'); f.classList.remove('is-locked'); }
      showTab(location.hash.slice(1));
      loadList(); loadOverview();
      return;
    }

    /* 未通过：只留门禁屏 */
    gate(false);
    var err = '';
    if (TOKEN && LOGIN) err = '当前账号 @' + LOGIN + ' 不是站长，拒绝访问。';
    else if (TOKEN) err = '读取账号信息失败，请重新登录。';
    var gerr = $('#a-gate-err'); if (gerr) gerr.textContent = err;
    var ghint = $('#a-gate-hint');
    if (ghint) ghint.textContent = LOGIN && LOGIN !== OWNER ? '如需切换账号，先到 GitHub 退出登录后重试。' : '';
    var inn = $('#a-in'); if (inn) inn.onclick = login;
    var tf = $('#a-tok-f'); if (tf) tf.onsubmit = function (e) {
      e.preventDefault(); var v = ($('#a-tok').value || '').trim(); if (!v) return;
      TOKEN = v; try { sessionStorage.setItem(TK, TOKEN); } catch (x) {}
      $('#a-tok').value = '';
      gh('/user').then(function (u) { LOGIN = u && u.login || ''; setStatus(); }).catch(function () { TOKEN = ''; LOGIN = ''; setStatus(); var g = $('#a-gate-err'); if (g) g.textContent = 'Token 无效或已过期。'; });
    };
    lockForm();
  }

  function logout() {
    TOKEN = LOGIN = '';
    try { sessionStorage.removeItem(TK); } catch (e) {}
    setStatus();
  }

  function lockForm() { var f = $('#a-form'); if (f) { f.setAttribute('disabled', ''); f.classList.add('is-locked'); } }

  function showTab(name) {
    if (['overview', 'write', 'posts'].indexOf(name) < 0) name = 'overview';
    document.querySelectorAll('.ad-tab').forEach(function (b) { b.classList.toggle('is-on', b.dataset.tab === name); });
    document.querySelectorAll('.ad-sec').forEach(function (s) { s.classList.toggle('is-on', s.dataset.sec === name); });
    if (location.hash.slice(1) !== name) history.replaceState(null, '', '#' + name);
  }

  /* ---------- 概览 ---------- */
  async function loadOverview() {
    var stats = $('#a-stats'), cl = $('#a-commits');
    try {
      var idxFile = await gh('/repos/' + CFG.repo + '/contents/blog/data/posts.json?ref=main');
      var idx = idxFile ? JSON.parse(unb64(idxFile.content)) : { posts: [] };
      var posts = idx.posts || [];
      var draft = posts.filter(function (p) { return p.draft; }).length;
      var pinned = posts.filter(function (p) { return p.pinned && !p.draft; }).length;
      var views = 0;
      if (CFG.views && CFG.views.proxy && posts.length) {
        try {
          var r = await fetch(CFG.views.proxy + '?slugs=' + encodeURIComponent(posts.map(function (p) { return p.slug; }).join(',')));
          if (r.ok) { var d = await r.json(); Object.keys(d).forEach(function (k) { views += Number(d[k]) || 0; }); }
        } catch (e) {}
      }
      if (stats) stats.innerHTML =
        '<div class="ad-stat"><b>' + posts.filter(function (p) { return !p.draft; }).length + '</b><span>已发布</span></div>' +
        '<div class="ad-stat"><b>' + draft + '</b><span>草稿</span></div>' +
        '<div class="ad-stat"><b>' + pinned + '</b><span>置顶</span></div>' +
        '<div class="ad-stat"><b>' + views + '</b><span>总阅读</span></div>';
    } catch (e) {
      if (stats) stats.innerHTML = '<div class="ad-stat"><b>—</b><span>读取失败</span></div>';
    }
    try {
      var commits = await gh('/repos/' + CFG.repo + '/commits?per_page=6&sha=main');
      if (cl && commits) cl.innerHTML = commits.map(function (c) {
        var d = new Date(c.commit.author.date);
        return '<li><time>' + d.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }) + '</time><span>' + esc(c.commit.message.split('\n')[0]) + '</span></li>';
      }).join('');
    } catch (e) {}
  }

  async function login() {
    var o = (CFG.comments && CFG.comments.oauth) || {};
    if (!o.proxy || !o.clientId) { alert('未配置 OAuth'); return; }
    var tk = '';
    if (window.LZXOAuth && LZXOAuth.usable(o)) tk = await LZXOAuth.login(o);
    else {
      tk = await new Promise(function (resolve) {
        var w = window.open(o.proxy.replace(/\/$/, '') + '/login?client_id=' + encodeURIComponent(o.clientId) + '&origin=' + encodeURIComponent(location.origin), 'lzx-gh-login', 'width=560,height=700');
        if (!w) { resolve(''); return; }
        var origin = new URL(o.proxy).origin, done = false;
        function end(t) { if (done) return; done = true; window.removeEventListener('message', onMsg); try { w.close(); } catch (e) {} resolve(t || ''); }
        function onMsg(ev) { if (ev.origin !== origin || !ev.data || ev.data.type !== 'lzx-blog-oauth') return; end(ev.data.token ? String(ev.data.token) : ''); }
        window.addEventListener('message', onMsg);
        setInterval(function () { if (w.closed) setTimeout(function () { end(''); }, 400); }, 500);
        setTimeout(function () { end(''); }, 180000);
      });
    }
    if (!tk) { alert('登录失败：' + ((window.LZXOAuth && LZXOAuth.reason()) || '没有拿到 token')); return; }
    TOKEN = tk;
    try { sessionStorage.setItem(TK, TOKEN); } catch (e) {}
    gh('/user').then(function (u) { LOGIN = u && u.login || ''; setStatus(); }).catch(function () { LOGIN = ''; setStatus(); });
  }

  /* ---------- 表单 ---------- */
  function collect() {
    var title = $('#a-title').value.trim();
    if (!title) throw new Error('请填标题');
    var body = $('#a-body').value.replace(/\r\n/g, '\n').trim();
    if (!body) throw new Error('正文不能为空');
    var slug = ($('#a-slug').value.trim() || slugify(title));
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('slug 只能是小写字母/数字/连字符（中文标题请自己填英文 slug）');
    var date = $('#a-date').value.trim() || today();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('日期需为 YYYY-MM-DD');
    var tags = $('#a-tags').value.split(/[,，\s]+/).filter(Boolean);
    var fm = ['---',
      'title: "' + title.replace(/"/g, '\\"') + '"',
      'description: "' + ($('#a-desc').value.trim() || title).replace(/"/g, '\\"') + '"',
      'date: "' + date + '"',
      'slug: "' + slug + '"',
      'category: "' + ($('#a-cat').value.trim() || '随笔').replace(/"/g, '\\"') + '"',
      'tags:' + (tags.length ? '' : ' []')];
    tags.forEach(function (t) { fm.push('  - "' + t.replace(/"/g, '\\"') + '"'); });
    fm.push('cover: ""');
    fm.push('published: ' + ($('#a-pub').checked ? 'true' : 'false'));
    fm.push('pinned: ' + ($('#a-pin').checked ? 'true' : 'false'));
    fm.push('lang: "zh-CN"');
    fm.push('issue: ' + (collect.issue || 0));
    fm.push('---', '', body, '');
    return {
      slug: slug, md: fm.join('\n'), body: body, title: title, date: date,
      desc: $('#a-desc').value.trim() || title, cat: ($('#a-cat').value.trim() || '未分类'),
      tags: tags, pinned: $('#a-pin').checked, published: $('#a-pub').checked
    };
  }

  async function save() {
    var out = $('#a-msg');
    try {
      var d = collect();
      out.className = 'bl-wmsg';
      out.textContent = '读取仓库状态…';
      var repo = CFG.repo;

      var ref = await gh('/repos/' + repo + '/git/ref/heads/main');
      var headSha = ref.object.sha;
      var head = await gh('/repos/' + repo + '/git/commits/' + headSha);

      var idxFile = await gh('/repos/' + repo + '/contents/blog/data/posts.json?ref=main');
      var idx = JSON.parse(unb64(idxFile.content));
      var text = plain(d.body);
      var entry = {
        slug: d.slug, title: d.title, description: d.desc, date: d.date, updated: today(),
        category: d.cat, tags: d.tags, cover: '', pinned: d.pinned, lang: 'zh-CN',
        draft: !d.published, minutes: readMin(text), issue: 0, text: text.slice(0, 2400).toLowerCase()
      };
      var old = idx.posts.find(function (p) { return p.slug === d.slug; });
      collect.issue = old && old.issue ? old.issue : 0;
      if (old) { entry.date = old.date; entry.issue = old.issue || 0; entry.updated = today(); }

      /* 存草稿：只写源文件，不进公开索引；原来是已发布的，撤回线上产物 */
      if (!d.published) {
        out.textContent = '保存草稿…';
        var dfiles = [{ path: 'content/blog/' + d.slug + '.md', content: d.md }];
        if (old) {
          idx.posts = idx.posts.filter(function (p) { return p.slug !== d.slug; });
          idx.generated = today();
          dfiles.push({ path: 'blog/posts/' + d.slug + '.md', content: null });
          dfiles.push({ path: 'blog/data/posts.json', content: JSON.stringify({ generated: idx.generated, posts: idx.posts }, null, 1) });
          dfiles.push({ path: 'blog/feed.xml', content: feedXml(idx.posts) });
        }
        var dc = await commitFiles(dfiles, 'blog: 存草稿 ' + d.slug);
        out.className = 'ad-msg is-ok';
        out.innerHTML = '草稿已保存 <b>' + esc(d.slug) + '</b> · <a href="' + esc(dc.html_url) + '" target="_blank" rel="noopener">提交记录</a>' +
          '<br>草稿不会出现在公开的博客列表里。';
        loadList(); loadOverview();
        return;
      }
      idx.posts = idx.posts.filter(function (p) { return p.slug !== d.slug; });
      idx.posts.push(entry);
      idx.posts.sort(function (a, b) { return (b.pinned - a.pinned) || b.date.localeCompare(a.date); });
      idx.generated = today();

      var feed = feedXml(idx.posts);

      // 新文章先建评论 Issue，把编号写进 frontmatter
      if (!old && d.published && CFG.comments && CFG.comments.repo) {
        out.textContent = '创建评论区…';
        try {
          var iss = await gh('/repos/' + CFG.comments.repo + '/issues', { method: 'POST', body: {
            title: '[blog] ' + d.title, labels: ['blog-comment'],
            body: '文章：https://loopzlx.vercel.app/blog/#/post/' + d.slug + '\n\n' + d.desc
          } });
          if (iss && iss.number) entry.issue = iss.number;
        } catch (e) { /* Issue 建失败不阻断发布 */ }
      }
      collect.issue = entry.issue;
      d.md = collect().md;

      out.textContent = '提交中…';
      var commit = await commitFiles([
        { path: 'content/blog/' + d.slug + '.md', content: d.md },
        { path: 'blog/posts/' + d.slug + '.md', content: d.body + '\n' },
        { path: 'blog/data/posts.json', content: JSON.stringify({ generated: idx.generated, posts: idx.posts }, null, 1) },
        { path: 'blog/feed.xml', content: feed }
      ], (d.published ? 'blog: 发布 ' : 'blog: 存草稿 ') + d.slug);

      out.className = 'bl-wmsg is-ok';
      out.innerHTML = (d.published ? '已发布' : '已存草稿') + ' <b>' + esc(d.slug) + '</b> · <a href="' + esc(commit.html_url) + '" target="_blank" rel="noopener">提交记录</a>' +
        '<br>GitHub Pages 镜像约 40 秒自动生效；主站 loopzlx.vercel.app 需要部署一次（告诉我就行）。';
      loadList();
    } catch (e) {
      out.className = 'bl-wmsg is-bad';
      out.textContent = '失败：' + e.message;
    }
  }

  var BLOG = location.origin + '/blog/';
  function xesc(v) { return String(v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function feedXml(posts) {
    return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>\n' +
      '<title>LOOPZLX Blog</title><link>' + BLOG + '</link><description>LOOPZLX Blog</description>\n' +
      posts.filter(function (p) { return !p.draft; }).slice(0, 20).map(function (p) {
        return '<item><title>' + xesc(p.title) + '</title><link>' + BLOG + '#/post/' + p.slug + '</link><guid isPermaLink="false">lzx-blog-' + p.slug +
          '</guid><pubDate>' + new Date(p.date + 'T00:00:00Z').toUTCString() + '</pubDate><description>' + xesc(p.description) + '</description></item>';
      }).join('\n') + '\n</channel></rss>\n';
  }

  /* 一次提交多个文件（content 传 null 表示删除该文件） */
  async function commitFiles(files, message) {
    var repo = CFG.repo;
    var ref = await gh('/repos/' + repo + '/git/ref/heads/main');
    var headSha = ref.object.sha;
    var head = await gh('/repos/' + repo + '/git/commits/' + headSha);
    var tree = await gh('/repos/' + repo + '/git/trees', { method: 'POST', body: {
      base_tree: head.tree.sha,
      tree: files.map(function (f) {
        return f.content === null
          ? { path: f.path, mode: '100644', type: 'blob', sha: null }
          : { path: f.path, mode: '100644', type: 'blob', content: f.content };
      })
    } });
    var commit = await gh('/repos/' + repo + '/git/commits', { method: 'POST', body: { message: message, tree: tree.sha, parents: [headSha] } });
    await gh('/repos/' + repo + '/git/refs/heads/main', { method: 'PATCH', body: { sha: commit.sha } });
    return commit;
  }

  async function closeIssue(num, note) {
    if (!num || !CFG.comments || !CFG.comments.repo) return;
    var base = '/repos/' + CFG.comments.repo + '/issues/' + num;
    try { await gh(base + '/comments', { method: 'POST', body: { body: note || '文章已删除，评论区关闭。' } }); } catch (e) {}
    try { await gh(base, { method: 'PATCH', body: { state: 'closed', state_reason: 'not_planned' } }); } catch (e) {}
  }

  async function remove(slug, issue) {
    if (!confirm('删除《' + slug + '》？\n\n正文、索引、RSS 会一起删掉，评论 Issue #' + (issue || '—') + ' 会被关闭。')) return;
    var out = $('#a-msg');
    try {
      out.className = 'bl-wmsg';
      out.textContent = '删除中…';
      var idxFile = await gh('/repos/' + CFG.repo + '/contents/blog/data/posts.json?ref=main');
      var idx = JSON.parse(unb64(idxFile.content));
      var target = idx.posts.find(function (p) { return p.slug === slug; });
      idx.posts = idx.posts.filter(function (p) { return p.slug !== slug; });
      idx.generated = today();

      var commit = await commitFiles([
        { path: 'content/blog/' + slug + '.md', content: null },
        { path: 'blog/posts/' + slug + '.md', content: null },
        { path: 'blog/data/posts.json', content: JSON.stringify({ generated: idx.generated, posts: idx.posts }, null, 1) },
        { path: 'blog/feed.xml', content: feedXml(idx.posts) }
      ], 'blog: 删除 ' + slug);

      await closeIssue((target && target.issue) || issue, '这篇《' + slug + '》已删除，评论区关闭。');

      out.className = 'bl-wmsg is-ok';
      out.innerHTML = '已删除 <b>' + esc(slug) + '</b> · <a href="' + esc(commit.html_url) + '" target="_blank" rel="noopener">提交记录</a>' +
        '<br>GitHub Pages 镜像约 40 秒生效；主站需要部署一次。';
      loadList();
    } catch (e) {
      out.className = 'bl-wmsg is-bad';
      out.textContent = '删除失败：' + e.message;
    }
  }

  /* ---------- 文章列表（已发布 + 草稿） ---------- */
  function parseFM(txt) {
    var m = String(txt).match(/^---\n([\s\S]*?)\n---/);
    var meta = {};
    if (!m) return meta;
    m[1].split("\n").forEach(function (line) {
      var kv = line.match(/^(\w+):\s*(.*)$/);
      if (kv) meta[kv[1]] = kv[2].trim().replace(/^"|"$/g, "");
    });
    return meta;
  }

  async function loadList() {
    var box = $('#a-list');
    if (!box) return;
    box.innerHTML = '<li class="ad-msg">读取中…</li>';
    try {
      var arr = await gh('/repos/' + CFG.repo + '/contents/content/blog?ref=main');
      var idxFile = await gh('/repos/' + CFG.repo + '/contents/blog/data/posts.json?ref=main');
      var idx = idxFile ? JSON.parse(unb64(idxFile.content)) : { posts: [] };
      var pub = {};
      (idx.posts || []).forEach(function (p) { pub[p.slug] = p; });
      var rows = (arr || []).filter(function (f) { return /\.md$/.test(f.name); }).map(function (f) {
        var slug = f.name.replace(/\.md$/, "");
        var info = pub[slug];
        return { slug: slug, path: f.path, title: info ? info.title : "", date: info ? info.date : "", draft: !info, issue: info ? (info.issue || 0) : 0 };
      });
      rows.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)) || a.slug.localeCompare(b.slug); });
      var showDraft = $('#a-filter') ? $('#a-filter').value : 'all';
      var list = rows.filter(function (r) { return showDraft === 'all' || (showDraft === 'draft' ? r.draft : !r.draft); });
      box.innerHTML = list.length ? list.map(function (r) {
        return '<li><span class="ad-slug"><a href="#" data-open="' + esc(r.path) + '">' + esc(r.title || r.slug) + '</a>' +
          (r.draft ? ' <span class="ad-badge">草稿</span>' : '') +
          '<span class="ad-sub">' + esc(r.slug) + (r.date ? ' · ' + esc(r.date) : '') + '</span></span>' +
          (r.draft ? '<button type="button" class="btn" data-pub="' + esc(r.slug) + '">发布</button>' : '') +
          '<button type="button" class="btn ad-del" data-del="' + esc(r.slug) + '">删除</button></li>';
      }).join('') : '<li class="ad-msg">没有符合条件的文章</li>';
      [].forEach.call(box.querySelectorAll('[data-open]'), function (a) {
        a.onclick = function (e) { e.preventDefault(); openFile(a.getAttribute('data-open')); };
      });
      [].forEach.call(box.querySelectorAll('[data-del]'), function (b) {
        b.onclick = function () { remove(b.getAttribute('data-del'), 0); };
      });
      [].forEach.call(box.querySelectorAll('[data-pub]'), function (b) {
        b.onclick = function () { publishDraft(b.getAttribute('data-pub'), b); };
      });
    } catch (e) {
      box.innerHTML = '<li class="ad-msg is-bad">读取失败：' + esc(e.message) + '</li>';
    }
  }

  /* 草稿 → 发布 */
  async function publishDraft(slug, btn) {
    var out = $('#a-msg');
    try {
      if (btn) { btn.disabled = true; btn.textContent = '…'; }
      var f = await gh('/repos/' + CFG.repo + '/contents/content/blog/' + encodeURIComponent(slug) + '.md?ref=main');
      if (!f) throw new Error('找不到 ' + slug);
      var txt = unb64(f.content).replace(/^published:\s*false\s*$/m, 'published: true');
      var meta = parseFM(txt);
      meta.tags = meta.tags || [];
      var body = txt.split(/^---$/m).slice(2).join('---').trim();

      var idxFile = await gh('/repos/' + CFG.repo + '/contents/blog/data/posts.json?ref=main');
      var idx = JSON.parse(unb64(idxFile.content));
      var text = plain(body);
      var entry = {
        slug: slug, title: meta.title, description: meta.description || text.slice(0, 120),
        date: meta.date || today(), updated: today(), category: meta.category || '未分类',
        tags: [], cover: meta.cover || '', pinned: meta.pinned === 'true', lang: meta.lang || 'zh-CN',
        draft: false, minutes: readMin(text), issue: meta.issue ? Number(meta.issue) : 0,
        text: text.slice(0, 2400).toLowerCase()
      };
      if (CFG.comments && CFG.comments.repo) {
        try {
          var iss = await gh('/repos/' + CFG.comments.repo + '/issues', { method: 'POST', body: {
            title: '[blog] ' + entry.title, labels: ['blog-comment'],
            body: '文章：https://loopzlx.vercel.app/blog/#/post/' + slug + '\n\n' + entry.description
          } });
          if (iss && iss.number) entry.issue = iss.number;
        } catch (e) {}
      }
      idx.posts = idx.posts.filter(function (p) { return p.slug !== slug; });
      idx.posts.push(entry);
      idx.posts.sort(function (a, b) { return (b.pinned - a.pinned) || b.date.localeCompare(a.date); });
      idx.generated = today();

      var commit = await commitFiles([
        { path: 'content/blog/' + slug + '.md', content: txt.replace(/^issue:\s*\d+\s*$/m, 'issue: ' + entry.issue) },
        { path: 'blog/posts/' + slug + '.md', content: body + '\n' },
        { path: 'blog/data/posts.json', content: JSON.stringify({ generated: idx.generated, posts: idx.posts }, null, 1) },
        { path: 'blog/feed.xml', content: feedXml(idx.posts) }
      ], 'blog: 发布草稿 ' + slug);

      if (out) { out.className = 'ad-msg is-ok'; out.innerHTML = '已发布 <b>' + esc(slug) + '</b> · <a href="' + esc(commit.html_url) + '" target="_blank" rel="noopener">提交记录</a>'; }
      loadList(); loadOverview();
    } catch (e) {
      if (out) { out.className = 'ad-msg is-bad'; out.textContent = '发布失败：' + e.message; }
      if (btn) { btn.disabled = false; btn.textContent = '发布'; }
    }
  }

  async function openFile(path) {
    try {
      var f = await gh('/repos/' + CFG.repo + '/contents/' + path + '?ref=main');
      var txt = unb64(f.content);
      var m = txt.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
      var meta = {}, body = txt;
      if (m) {
        body = m[2];
        m[1].split('\n').forEach(function (line) {
          var kv = line.match(/^(\w+):\s*(.*)$/);
          if (!kv) return;
          meta[kv[1]] = kv[2].trim().replace(/^"|"$/g, '');
        });
      }
      $('#a-title').value = meta.title || '';
      $('#a-slug').value = meta.slug || path.split('/').pop().replace(/\.md$/, '');
      $('#a-date').value = meta.date || today();
      $('#a-cat').value = meta.category || '';
      $('#a-desc').value = meta.description || '';
      $('#a-body').value = body.trim();
      $('#a-tags').value = '';
      $('#a-pub').checked = meta.published !== 'false';
      $('#a-pin').checked = meta.pinned === 'true';
      $('#a-msg').className = 'ad-msg';
      $('#a-msg').textContent = '已载入 ' + path + '（标签请重新填写）';
      showTab('write');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      $('#a-msg').className = 'ad-msg is-bad';
      $('#a-msg').textContent = '打开失败：' + e.message;
    }
  }

  /* ---------- 图片上传 ---------- */
  function blobToB64(blob) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result).split(',')[1] || ''); };
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  }

  function shrink(file, max) {
    max = max || 1600;
    return new Promise(function (res) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, s = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * s));
        c.height = Math.max(1, Math.round(h * s));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { res(b || file); }, 'image/webp', 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); res(file); };
      img.src = url;
    });
  }

  function insertAtCursor(text) {
    var ta = $('#a-body');
    if (!ta) return;
    var p = ta.selectionStart || ta.value.length;
    ta.value = ta.value.slice(0, p) + text + ta.value.slice(p);
    ta.selectionStart = ta.selectionEnd = p + text.length;
    ta.focus();
  }

  async function uploadImages(files) {
    var out = $('#a-msg'), list = [].slice.call(files || []).filter(function (f) { return /^image\//.test(f.type); });
    if (!list.length) return;
    for (var i = 0; i < list.length; i++) {
      try {
        if (out) { out.className = 'ad-msg'; out.textContent = '上传图片 ' + (i + 1) + '/' + list.length + '…'; }
        var blob = await shrink(list[i]);
        var ext = (blob.type || '').split('/')[1] || 'webp';
        if (ext === 'jpeg') ext = 'jpg';
        var d = new Date();
        var dir = 'assets/uploads/' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0');
        var name = slugify(list[i].name.replace(/\.[^.]+$/, '')) + '-' + Date.now().toString(36) + '.' + ext;
        var path = dir + '/' + name;
        await gh('/repos/' + CFG.repo + '/contents/' + path, { method: 'PUT', body: {
          message: 'assets: 上传 ' + name, content: await blobToB64(blob), branch: 'main'
        } });
        insertAtCursor('\n![](' + '../' + path + ')\n');
      } catch (e) {
        if (out) { out.className = 'ad-msg is-bad'; out.textContent = '图片上传失败：' + e.message; }
        return;
      }
    }
    if (out) { out.className = 'ad-msg is-ok'; out.textContent = '已插入 ' + list.length + ' 张图片（WebP，最长边 1600px）'; }
  }

  /* ---------- 启动 ---------- */
  /* ---------- 启动 ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    fetch('blog/data/config.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (c) {
      CFG = c; if (c.site) BLOG = c.site + 'blog/';
      $('#a-date').value = today();
      $('#a-title').addEventListener('input', function () {
        if (!$('#a-slug').dataset.touched) $('#a-slug').value = slugify(this.value === '' ? '' : this.value);
      });
      $('#a-slug').addEventListener('input', function () { this.dataset.touched = '1'; });
      $('#a-save').onclick = save;
      document.querySelectorAll('.ad-tab').forEach(function (b) { b.onclick = function () { showTab(b.dataset.tab); }; });
      if (location.hash.length > 1) showTab(location.hash.slice(1)); // 支持 blog/write.html → #write 直落
      window.addEventListener('hashchange', function () { showTab(location.hash.slice(1)); });
      var flt = $('#a-filter'); if (flt) flt.onchange = function () { loadList(); };
      var rf = $('#a-refresh'); if (rf) rf.onclick = function () { loadList(); loadOverview(); };
      var imgIn = $('#a-img'), drop = $('#a-drop');
      if (imgIn) imgIn.onchange = function () { uploadImages(this.files); this.value = ''; };
      if (drop) {
        drop.onclick = function () { if (imgIn) imgIn.click(); };
        ['dragover', 'dragenter'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('is-on'); }); });
        ['dragleave', 'drop'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove('is-on'); }); });
        drop.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files) uploadImages(e.dataTransfer.files); });
      }
      var ta = $('#a-body');
      if (ta) ta.addEventListener('paste', function (e) {
        var items = (e.clipboardData && e.clipboardData.items) || [], imgs = [];
        for (var i = 0; i < items.length; i++) if (/^image\//.test(items[i].type)) { var f = items[i].getAsFile(); if (f) imgs.push(f); }
        if (imgs.length) { e.preventDefault(); uploadImages(imgs); }
      });
      $('#a-preview').onclick = function () {
        var box = $('#a-pv'); var on = box.hasAttribute('hidden');
        if (on) { box.innerHTML = window.marked ? (window.DOMPurify ? DOMPurify.sanitize(marked.parse($('#a-body').value), { FORBID_TAGS: ['style', 'iframe', 'form'] }) : esc($('#a-body').value)) : '<pre>' + esc($('#a-body').value) + '</pre>'; }
        box.toggleAttribute('hidden', !on);
      };
      try { TOKEN = sessionStorage.getItem(TK) || ''; } catch (e) {}
      if (TOKEN) gh('/user').then(function (u) { LOGIN = u && u.login || ''; setStatus(); }).catch(function () { TOKEN = ''; setStatus(); });
      else setStatus();
    }).catch(function () { $('#a-status').textContent = '配置加载失败'; });
  });
})();
