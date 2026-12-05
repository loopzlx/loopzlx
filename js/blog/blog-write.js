/* 作者发布页：GitHub OAuth 登录 → 校验 login === CFG.author → 提交 content/blog/<slug>.md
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
  function slugify(s) { return String(s).toLowerCase().trim().replace(/[^\w\u4e00-\u9fff]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'post-' + Date.now().toString(36); }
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
    var out = $('#w-out'); if (out) out.onclick = function (e) { e.preventDefault(); TOKEN = LOGIN = ''; try { sessionStorage.removeItem(TK); } catch (x) {} setStatus(); };
    var inn = $('#w-in'); if (inn) inn.onclick = login;
  }
  function lockForm() { var f = $('#w-form'); if (f) { f.setAttribute('disabled', ''); f.classList.add('is-lock'); } }

  function login() {
    var o = (CFG.comments && CFG.comments.oauth) || {};
    if (!o.proxy || !o.clientId) { alert('未配置 OAuth'); return; }
    if (o.origin && o.origin !== location.origin) { alert('请在主域 ' + o.origin + ' 打开本页'); return; }
    var w = window.open(o.proxy.replace(/\/$/, '') + '/login?client_id=' + encodeURIComponent(o.clientId), 'lzx-gh-login', 'width=560,height=700');
    var origin = new URL(o.proxy).origin;
    var timer = setInterval(function () {
      if (!w || w.closed) { clearInterval(timer); }
    }, 800);
    window.addEventListener('message', function onMsg(ev) {
      if (ev.origin !== origin || !ev.data || ev.data.type !== 'lzx-blog-oauth') return;
      clearInterval(timer);
      window.removeEventListener('message', onMsg);
      if (ev.data.error || !ev.data.token) { alert('登录失败：' + (ev.data.error || 'no token')); return; }
      TOKEN = ev.data.token;
      try { sessionStorage.setItem(TK, TOKEN); } catch (e) {}
      gh('/user').then(function (u) { LOGIN = u && u.login || ''; setStatus(); }).catch(function () { LOGIN = ''; setStatus(); });
    });
  }

  /* ---------- 表单 ---------- */
  function collect() {
    var title = $('#w-title').value.trim();
    if (!title) throw new Error('请填标题');
    var body = $('#w-body').value.replace(/\r\n/g, '\n').trim();
    if (!body) throw new Error('正文不能为空');
    var slug = ($('#w-slug').value.trim() || slugify(title));
    if (!/^[\w\u4e00-\u9fff-]{1,80}$/.test(slug)) throw new Error('slug 只能含字母、数字、中文、连字符');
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
    fm.push('issue: 0');
    fm.push('---', '', body, '');
    return { slug: slug, md: fm.join('\n') };
  }

  async function save() {
    var out = $('#w-msg');
    try {
      var d = collect();
      out.className = 'bl-wmsg';
      out.textContent = '提交中…';
      var path = '/repos/' + CFG.repo + '/contents/content/blog/' + encodeURIComponent(d.slug) + '.md';
      var cur = await gh(path + '?ref=main');
      var body = { message: (cur ? 'blog: 更新 ' : 'blog: 新增 ') + d.slug, content: b64(d.md), branch: 'main' };
      if (cur && cur.sha) body.sha = cur.sha;
      var r = await gh(path, { method: 'PUT', body: body });
      out.className = 'bl-wmsg is-ok';
      out.innerHTML = '已提交 <b>' + esc(d.slug) + '</b>' + (d.slug && r && r.commit ? ' · <a href="' + esc(r.commit.html_url) + '" target="_blank" rel="noopener">查看提交</a>' : '') +
        '<br>GitHub Pages 约 40 秒后自动重建；Vercel 若已连 Git 也会自动部署，否则需要我手动发一次。';
    } catch (e) {
      out.className = 'bl-wmsg is-bad';
      out.textContent = '失败：' + e.message;
    }
  }

  /* ---------- 已有文章 ---------- */
  function loadList() {
    gh('/repos/' + CFG.repo + '/contents/content/blog?ref=main').then(function (arr) {
      var box = $('#w-list');
      if (!arr) { box.innerHTML = '<p class="bl-muted">读不到文章列表</p>'; return; }
      box.innerHTML = arr.filter(function (f) { return /\.md$/.test(f.name); }).map(function (f) {
        return '<li><a href="#" data-path="' + esc(f.path) + '" data-sha="' + esc(f.sha) + '">' + esc(f.name.replace(/\.md$/, '')) + '</a></li>';
      }).join('');
      [].forEach.call(box.querySelectorAll('a[data-path]'), function (a) {
        a.onclick = function (e) { e.preventDefault(); openFile(a.getAttribute('data-path')); };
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
      CFG = c;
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
      try { TOKEN = sessionStorage.getItem(TK) || ''; } catch (e) {}
      if (TOKEN) gh('/user').then(function (u) { LOGIN = u && u.login || ''; setStatus(); }).catch(function () { TOKEN = ''; setStatus(); });
      else setStatus();
    }).catch(function () { $('#w-status').textContent = '配置加载失败'; });
  });
})();