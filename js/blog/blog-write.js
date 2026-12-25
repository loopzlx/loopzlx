/* 作者发布页：GitHub OAuth 登录 → 校验 login === CFG.author → 提交 content/blog/<slug>.md
 * 安全模型：页面只做 UX 校验，真正的权限由 GitHub 仓库写权限保证；
 * 访客登录拿到的 token 没有 loopzlx/loopzlx.github.io 的写权限，PUT 会被 GitHub 直接拒绝。 */
(function () {
  'use strict';
  var CFG = null, TOKEN = '', LOGIN = '';
  var API = 'https://api.github.com';
  var $ = function (s) { return document.querySelector(s); };
  var TK = 'lzx.write.token';
  /* 与全站共用 LZXOAuth 持久登录态（旧 sessionStorage 仅作兜底） */
  function savedToken() { if (window.LZXOAuth && LZXOAuth.getToken) return LZXOAuth.getToken(); try { return sessionStorage.getItem(TK) || ''; } catch (e) { return ''; } }
  function rememberToken(v, user) { if (window.LZXOAuth && LZXOAuth.setToken) { LZXOAuth.setToken(v, user); return; } try { if (v) sessionStorage.setItem(TK, v); else sessionStorage.removeItem(TK); } catch (e) {} }
  function forgetToken() { if (window.LZXOAuth && LZXOAuth.clearToken) { LZXOAuth.clearToken(); return; } try { sessionStorage.removeItem(TK); } catch (e) {} }
  function cachedLogin() { var u = window.LZXOAuth && LZXOAuth.getUser && LZXOAuth.getUser(); return u && u.login ? String(u.login) : ''; }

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

  /* ---------- 登录 ---------- */
  function setStatus() {
    var box = $('#w-status');
    if (TOKEN && LOGIN === (CFG.author || 'loopzlx')) {
      box.className = 'bl-wstate is-ok';
      box.innerHTML = '已登录 GitHub：<b>' + esc(LOGIN) + '</b> · <a href="#" id="w-out">退出</a>';
      $('#w-form').removeAttribute('disabled');
      $('#w-form').classList.remove('is-lock');
      loadList();
    } else if (TOKEN) {
      box.className = 'bl-wstate is-bad';
      box.innerHTML = '当前登录账号 <b>' + esc(LOGIN) + '</b> 不是站长，只有 @' + esc(CFG.author || 'loopzlx') + ' 本人可以发布。';
      lockForm();
    } else {
      box.className = 'bl-wstate';
      box.innerHTML = '未登录。<button type="button" class="bl-btn" id="w-in"><i class="fab fa-github"></i> 用 GitHub 登录</button>';
      lockForm();
    }
    var out = $('#w-out'); if (out) out.onclick = function (e) { e.preventDefault(); TOKEN = LOGIN = ''; forgetToken(); setStatus(); };
    var inn = $('#w-in'); if (inn) inn.onclick = login;
  }
  function lockForm() { var f = $('#w-form'); if (f) { f.setAttribute('disabled', ''); f.classList.add('is-lock'); } }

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
    rememberToken(TOKEN);
    var cl = cachedLogin();
    if (cl) { LOGIN = cl; setStatus(); }
    else gh('/user').then(function (u) { LOGIN = u && u.login || ''; if (u) rememberToken(TOKEN, u); setStatus(); }).catch(function () { LOGIN = ''; setStatus(); });
  }

  /* ---------- 表单 ---------- */
  function collect() {
    var title = $('#w-title').value.trim();
    if (!title) throw new Error('请填标题');
    var body = $('#w-body').value.replace(/\r\n/g, '\n').trim();
    if (!body) throw new Error('正文不能为空');
    var slug = ($('#w-slug').value.trim() || slugify(title));
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('slug 只能是小写字母/数字/连字符（中文标题请自己填英文 slug）');
    var date = $('#w-date').value.trim() || today();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('日期需为 YYYY-MM-DD');
    var tags = $('#w-tags').value.split(/[,，\s]+/).filter(Boolean);
    var fm = ['---',
      'title: "' + title.replace(/"/g, '\\"') + '"',
      'description: "' + ($('#w-desc').value.trim() || title).replace(/"/g, '\\"') + '"',
      'date: "' + date + '"',
      'slug: "' + slug + '"',
      'category: "' + ($('#w-cat').value.trim() || '随笔').replace(/"/g, '\\"') + '"',
      'tags:' + (tags.length ? '' : ' []')];
    tags.forEach(function (t) { fm.push('  - "' + t.replace(/"/g, '\\"') + '"'); });
    fm.push('cover: ""');
    fm.push('published: ' + ($('#w-pub').checked ? 'true' : 'false'));
    fm.push('pinned: ' + ($('#w-pin').checked ? 'true' : 'false'));
    fm.push('lang: "zh-CN"');
    fm.push('issue: ' + (collect.issue || 0));
    fm.push('---', '', body, '');
    return {
      slug: slug, md: fm.join('\n'), body: body, title: title, date: date,
      desc: $('#w-desc').value.trim() || title, cat: ($('#w-cat').value.trim() || '未分类'),
      tags: tags, pinned: $('#w-pin').checked, published: $('#w-pub').checked
    };
  }

  async function save() {
    var out = $('#w-msg');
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
    var out = $('#w-msg');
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

  /* ---------- 已有文章 ---------- */
  function loadList() {
    gh('/repos/' + CFG.repo + '/contents/content/blog?ref=main').then(function (arr) {
      var box = $('#w-list');
      if (!arr) { box.innerHTML = '<p class="bl-muted">读不到文章列表</p>'; return; }
      box.innerHTML = arr.filter(function (f) { return /\.md$/.test(f.name); }).map(function (f) {
        var slug = f.name.replace(/\.md$/, '');
        return '<li><a href="#" data-path="' + esc(f.path) + '">' + esc(slug) + '</a> <button type="button" class="bl-wdel" data-del="' + esc(slug) + '" title="删除">删除</button></li>';
      }).join('');
      [].forEach.call(box.querySelectorAll('a[data-path]'), function (a) {
        a.onclick = function (e) { e.preventDefault(); openFile(a.getAttribute('data-path')); };
      });
      [].forEach.call(box.querySelectorAll('button[data-del]'), function (b) {
        b.onclick = function () { remove(b.getAttribute('data-del'), 0); };
      });
    }).catch(function () {});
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
          var v = kv[2].trim().replace(/^"|"$/g, '');
          meta[kv[1]] = v;
        });
      }
      $('#w-title').value = meta.title || '';
      $('#w-slug').value = meta.slug || path.split('/').pop().replace(/\.md$/, '');
      $('#w-date').value = meta.date || today();
      $('#w-cat').value = meta.category || '';
      $('#w-desc').value = meta.description || '';
      $('#w-body').value = body.trim();
      $('#w-tags').value = '';
      $('#w-pub').checked = meta.published !== 'false';
      $('#w-pin').checked = meta.pinned === 'true';
      $('#w-msg').className = 'bl-wmsg';
      $('#w-msg').textContent = '已载入 ' + path + '（标签请重新填写）';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      $('#w-msg').className = 'bl-wmsg is-bad';
      $('#w-msg').textContent = '打开失败：' + e.message;
    }
  }

  /* ---------- 启动 ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    fetch('../blog/data/config.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (c) {
      CFG = c; if (c.site) BLOG = c.site + 'blog/';
      $('#w-date').value = today();
      $('#w-title').addEventListener('input', function () {
        if (!$('#w-slug').dataset.touched) $('#w-slug').value = slugify(this.value === '' ? '' : this.value);
      });
      $('#w-slug').addEventListener('input', function () { this.dataset.touched = '1'; });
      $('#w-save').onclick = save;
      $('#w-preview').onclick = function () {
        var box = $('#w-pv'); var on = box.hasAttribute('hidden');
        if (on) { box.innerHTML = window.marked ? marked.parse($('#w-body').value) : '<pre>' + esc($('#w-body').value) + '</pre>'; }
        box.toggleAttribute('hidden', !on);
      };
      TOKEN = savedToken();
      LOGIN = TOKEN ? cachedLogin() : '';
      if (TOKEN && LOGIN) {
        setStatus();
        gh('/user').then(function (u) { if (!u || !u.login) { TOKEN = LOGIN = ''; forgetToken(); setStatus(); return; } LOGIN = u.login; rememberToken(TOKEN, u); }).catch(function () {});
      } else if (TOKEN) gh('/user').then(function (u) { LOGIN = u && u.login || ''; if (u) rememberToken(TOKEN, u); setStatus(); }).catch(function () { TOKEN = ''; forgetToken(); setStatus(); });
      else setStatus();
      if (window.LZXOAuth && LZXOAuth.onChange) {
        LZXOAuth.onChange(function () { var t = savedToken(), cu = t ? cachedLogin() : ''; if (t === TOKEN && cu === LOGIN) return; TOKEN = t; LOGIN = cu; if (t && !cu) gh('/user').then(function (u) { LOGIN = u && u.login || ''; setStatus(); }).catch(function () {}); else setStatus(); });
      }
    }).catch(function () { $('#w-status').textContent = '配置加载失败'; });
  });
})();