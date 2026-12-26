/* 更新日志页 html/changelog/changelog.html —— 时间轴 + 分类筛选 + 中英切换 */
(() => {
    'use strict';

    const $ = (s) => document.querySelector(s);
    const KEY = 'lzx.lang';
    const lang = () => { try { return localStorage.getItem(KEY) === 'zh' ? 'zh' : 'en'; } catch { return 'en'; } };

    const T = {
        en: {
            title: 'Changelog', sub: (n, a, b) => `${n} releases, ${a} → ${b}`, latest: 'LATEST',
            all: 'All', search: 'Filter versions or words…', empty: 'Nothing matches that filter.',
            home: '← Home', tags: { theme: 'Theme', tools: 'Tools', wiki: 'Wiki', game: 'Game', site: 'Site' },
        },
        zh: {
            title: '更新日志', sub: (n, a, b) => `共 ${n} 个版本，${a} → ${b}`, latest: '最新',
            all: '全部', search: '筛选版本号或关键词…', empty: '没有匹配的版本。',
            home: '← 主页', tags: { theme: '主题', tools: '工具', wiki: '百科', game: '游戏', site: '站务' },
        },
    };

    /* 分类靠关键词判定，一条更新可以同时属于多类 */
    const RULES = [
        ['theme', /主题|配色|调色板|theme|palette|swiss|cyber|sweet|sunset|ocean|浅色|深色/i],
        ['tools', /工具|toolkit|vpn|json|yaml|base64|字符|测速|占位符|chips/i],
        ['wiki', /百科|wiki|蔚蓝|celeste|技巧|帧数|tas/i],
        ['game', /osu|gamehub|游戏|wasm|排行榜|谱面|判定/i],
        ['site', /站务|构建|发版|缓存|service worker|双语|i18n|seo|内链|无障碍|脚本|部署|域名/i],
    ];
    const tagOf = (c) => {
        const blob = c.note + ' ' + (c.noteEn || '');
        return RULES.filter(([, rx]) => rx.test(blob)).map(([k]) => k);
    };

    let data = null;
    let filter = 'all';
    let q = '';

    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const shortDate = (d) => (d || '').replace(/-/g, '.');

    function row(c, i, total) {
        const zh = lang() === 'zh';
        const tags = tagOf(c);
        const t = T[lang()];
        return `<li class="cl-item" data-tags="${tags.join(' ')}">
            <div class="cl-node${i === 0 ? ' is-latest' : ''}"><b>${esc(c.version)}</b><em>${esc(shortDate(c.date))}</em>
                ${i === 0 ? `<span class="cl-badge">${t.latest}</span>` : ''}</div>
            <div class="cl-card">
                <p class="cl-note">${esc(zh ? c.note : (c.noteEn || c.note))}</p>
                <div class="cl-tags">${tags.map((k) => `<span>${t.tags[k]}</span>`).join('')}</div>
            </div>
        </li>`;
    }

    function render() {
        const t = T[lang()];
        const items = (data.changelog || []).filter((c) => {
            const tags = tagOf(c);
            if (filter !== 'all' && !tags.includes(filter)) return false;
            if (!q) return true;
            const s = (c.version + ' ' + c.date + ' ' + c.note + ' ' + (c.noteEn || '')).toLowerCase();
            return s.includes(q.toLowerCase());
        });
        $('#cl-list').innerHTML = items.length
            ? items.map((c, i) => row(c, i, items.length)).join('')
            : `<li class="cl-empty">${t.empty}</li>`;
        $('#cl-count').textContent = `${items.length}/${(data.changelog || []).length}`;
    }

    function paintChrome() {
        const t = T[lang()];
        document.documentElement.lang = lang() === 'zh' ? 'zh-CN' : 'en';
        document.title = lang() === 'zh' ? '更新日志 · LOOPZLX' : 'Changelog · LOOPZLX';
        $('#cl-title').textContent = t.title;
        $('#cl-home').textContent = t.home;
        $('#cl-search').setAttribute('placeholder', t.search);
        $('#cl-search').setAttribute('aria-label', t.search);
        const list = data ? data.changelog || [] : [];
        const newest = list[0] ? list[0].version : '', oldest = list.length ? list[list.length - 1].version : '';
        $('#cl-sub').textContent = t.sub(list.length, oldest, newest);
        document.querySelectorAll('.cl-chip').forEach((b) => {
            const k = b.dataset.f;
            b.textContent = k === 'all' ? t.all : t.tags[k];
            b.classList.toggle('is-on', k === filter);
        });
        const btn = $('#cl-lang');
        if (btn) btn.textContent = lang() === 'en' ? '中文' : 'EN';
    }

    function boot() {
        Promise.all([
            fetch('../../version.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('version.json ' + r.status); return r.json(); }),
            /* 归档文件缺失或读失败不影响主列表 */
            fetch('../../version-archive.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : { changelog: [] })).catch(() => ({ changelog: [] }))
        ])
            .then(([d, a]) => {
                data = { version: d.version, changelog: [...(d.changelog || []), ...((a && a.changelog) || [])] };
                paintChrome(); render();
            })
            .catch(() => { $('#cl-list').innerHTML = '<li class="cl-empty">version.json 读取失败</li>'; });

        document.querySelectorAll('.cl-chip').forEach((b) => {
            b.addEventListener('click', () => { filter = b.dataset.f; paintChrome(); render(); });
        });
        $('#cl-search').addEventListener('input', (e) => { q = e.target.value.trim(); render(); });
        $('#cl-lang').addEventListener('click', () => {
            try { localStorage.setItem(KEY, lang() === 'en' ? 'zh' : 'en'); } catch { }
            paintChrome(); render();
        });
        const sel = $('#cl-theme');
        if (sel) {
            const cur = document.documentElement.className.match(/theme-[a-z-]+/);
            if (cur) sel.value = cur[0];
            sel.addEventListener('change', () => {
                document.documentElement.className = document.documentElement.className.replace(/theme-[a-z-]+/g, '').trim() + ' ' + sel.value;
                try { localStorage.setItem('theme', sel.value); } catch { }
            });
        }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
