/* celeste-ui.js —— HUD / 暂停 / 通关 / 触屏按键（可编辑布局）/ 设置面板 / 音效 */
(function () {
    'use strict';
  /* 写入 innerHTML 前转义（名称 / 段位 / 币种码等可能来自存档码、分享链接或外部接口） */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    var Celeste = window.Celeste;
    var C = Celeste.C;

    function fmtTime(t) {
        var m = Math.floor(t / 60);
        var s = t - m * 60;
        var ss = s.toFixed(3);
        if (s < 10) ss = '0' + ss;
        return m + ':' + ss;
    }
    Celeste.fmtTime = fmtTime;

    function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

    function UI(app) {
        this.app = app;
        this.appEl = document.getElementById('celeste-app');
        this.timeEl = document.getElementById('cl-time');
        this.deathEl = document.getElementById('cl-deaths');
        this.berryEl = document.getElementById('cl-berries');
        this.dashEl = document.getElementById('cl-dashes');
        this.pauseEl = document.getElementById('cl-paused');
        this.overEl = document.getElementById('cl-over');
        this.overTime = document.getElementById('cl-over-time');
        this.overDeaths = document.getElementById('cl-over-deaths');
        this.overBerries = document.getElementById('cl-over-berries');
        this.overPB = document.getElementById('cl-over-pb');
        this.overSplits = document.getElementById('cl-over-splits');
        this.sheet = document.getElementById('cl-sheet');
        this.last = { t: -1, d: -1, b: -1, dash: -1 };
        this.held = {};
        this.editing = false;
        this.bind();
        this.buildPad();
        this.buildSettings();
        this.buildKeyOverlay();
        this.updateHint();
    }

    UI.prototype.buildKeyOverlay = function () {
        var el = document.getElementById('cl-keys');
        if (!el) {
            el = document.createElement('div');
            el.id = 'cl-keys';
            el.className = 'cl-keys';
            el.innerHTML = ['left', 'right', 'up', 'down', 'jump', 'dash', 'grab', 'demo'].map(function (k) {
                return '<i data-k="' + k + '">' + k.toUpperCase() + '</i>';
            }).join('');
            document.getElementById('celeste-app').appendChild(el);
        }
        this.keyEl = el;
    };

    UI.prototype.bind = function () {
        var self = this;
        var app = this.app;

        document.getElementById('cl-home').addEventListener('click', function () {
            if (window.CelesteWarp) window.CelesteWarp.close();
        });
        document.getElementById('cl-restart').addEventListener('click', function () { app.restart(); });
        document.getElementById('cl-pause').addEventListener('click', function () { app.togglePause(); });
        document.getElementById('cl-full').addEventListener('click', function () {
            var layer = document.getElementById('celeste-layer') || document.getElementById('cl-stage');
            /* 手机：一次点击同时给全屏 + 横屏锁；桌面退化成普通全屏开关 */
            if (window.MobileLandscape) { window.MobileLandscape.toggle(layer); return; }
            if (document.fullscreenElement) { document.exitFullscreen(); return; }
            if (layer && layer.requestFullscreen) layer.requestFullscreen();
        });
        var theme = document.getElementById('cl-theme');
        if (theme) theme.addEventListener('click', function () {
            if (window.CyberTheme && window.CyberTheme.next) {
                var t = window.CyberTheme.next();
                app.log('THEME · ' + String(t).replace('theme-', ''));
                app.setThemeByDom();
            }
        });
        document.getElementById('cl-over-again').addEventListener('click', function () {
            self.overEl.hidden = true;
            app.restart();
        });
        document.getElementById('cl-over-home').addEventListener('click', function () {
            if (window.CelesteWarp) window.CelesteWarp.close();
        });
    };

/* ---------------- 触屏按键：输入模型照搬 B 站 toy 版 ----------------
       ① 几何命中而不是 DOM 命中：按键外扩 25%（再兜 14px），拇指偏一点也算按到；
       ② 按住不抬手指横向滑过，直接在按键之间换键；
       ③ 摇杆浮动底座：按在左下任意位置就在指尖长出来，划出 0.6R 底座跟着走；
       ④ 方向锁 8 向 + 迟滞（进 0.30 / 出 0.20）+ ±10° 分区宽容，斜向不抖；
       ⑤ 被打断（来电 / 切后台 / 系统手势 / capture 丢失）一律清空，绝不留粘键。 */

    var SQ = Math.SQRT1_2;
    var DIR8 = [
        { x: 1, y: 0 }, { x: SQ, y: SQ }, { x: 0, y: 1 }, { x: -SQ, y: SQ },
        { x: -1, y: 0 }, { x: -SQ, y: -SQ }, { x: 0, y: -1 }, { x: SQ, y: -SQ }
    ];
    var SNAP_SLACK = 10 * Math.PI / 180;      /* 斜向分区宽容度，toy 同款 10° */

    function snap8(a) { return (Math.round(a / (Math.PI / 4)) + 8) % 8; }

    UI.prototype.buildPad = function () {
        var self = this;
        var frame = document.querySelector('.cl-frame');
        if (!frame) return;

        var pad = document.createElement('div');
        pad.className = 'cl-pad';
        frame.appendChild(pad);
        this.padEl = pad;
        this.contacts = {};                   /* pointerId → { x, y, kind, key } */
        this.latched = {};                    /* 本帧按下过的动作（极短点按 / 滑键都不丢） */
        this.held = {};
        this.stickVec = { x: 0, y: 0, len: 0 };
        this.stickOrigin = null;
        this.dir = null;
        this._geom = null;
        this.applyForce();
        this.renderPad();

        document.addEventListener('celeste:padchange', function () { self.renderPad(); });

        /* 绑在整个 app 上：pad 空白处 pointer-events:none 会穿透，画布外黑边也要能起摇杆 */
        var host = this.appEl || frame;

        host.addEventListener('pointerdown', function (e) { self.onDown(e); }, { passive: false });
        host.addEventListener('pointermove', function (e) { self.onMove(e); }, { passive: false });
        /* up 挂 window 捕获：手指滑出画面外再抬起也不会漏（断触的主因之一） */
        function up(e) { self.onUp(e); }
        window.addEventListener('pointerup', up, true);
        window.addEventListener('pointercancel', up, true);
        window.addEventListener('lostpointercapture', up, true);
        host.addEventListener('contextmenu', function (e) {
            if (self.padVisible()) e.preventDefault();      /* 长按不出菜单 */
        });

        /* 系统打断后不能把按键留在按下状态 */
        window.addEventListener('blur', function () { self.clearTouch(); });
        document.addEventListener('visibilitychange', function () { if (document.hidden) self.clearTouch(); });
        window.addEventListener('resize', function () { self.invalidateGeom(); });
        window.addEventListener('orientationchange', function () {
            self.invalidateGeom();
            setTimeout(function () { self.invalidateGeom(); }, 320);
        });
        window.addEventListener('scroll', function () { self.invalidateGeom(); }, true);

        this.touchRefresh = function () { self.refreshTouch(); };
    };

    UI.prototype.padVisible = function () {
        var p = this.padEl;
        return !!p && getComputedStyle(p).display !== 'none';
    };

    UI.prototype.invalidateGeom = function () { this._geom = null; };

    /* 每个元素的位置缓存一次：pointermove 里再调 getBoundingClientRect 会掉帧 */
    UI.prototype.geom = function () {
        if (this._geom) return this._geom;
        var pad = this.padEl;
        if (!pad) return null;
        var pr = pad.getBoundingClientRect();
        if (!pr.width) return null;
        var out = { rect: pr, buttons: [], stick: null };
        var st = pad.querySelector('.cl-stick');
        if (st) {
            var r = st.getBoundingClientRect();
            out.stick = { el: st, x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 };
        }
        Array.prototype.forEach.call(pad.querySelectorAll('.cl-pad-btn'), function (b) {
            var br = b.getBoundingClientRect();
            out.buttons.push({
                key: b.getAttribute('data-k'), el: b,
                x: br.left + br.width / 2, y: br.top + br.height / 2,
                hw: br.width / 2, hh: br.height / 2
            });
        });
        this._geom = out;
        return out;
    };

    /* 命中最近的按键；外扩 25%（小键再兜 14px），返回动作名 */
    UI.prototype.hitButton = function (g, x, y) {
        if (!g) return null;
        var best = null, bestD = Infinity;
        for (var i = 0; i < g.buttons.length; i++) {
            var b = g.buttons[i];
            var ex = Math.max(b.hw * 1.25, b.hw + 14);
            var ey = Math.max(b.hh * 1.25, b.hh + 14);
            var nx = Math.abs(x - b.x) / ex, ny = Math.abs(y - b.y) / ey;
            var d = Math.max(nx, ny);
            if (d <= 1 && d < bestD) { bestD = d; best = b.key; }
        }
        return best;
    };

    UI.prototype.inStickZone = function (g, x, y) {
        if (!g) return false;
        var r = g.rect;
        var cx = g.stick ? g.stick.x : r.left + r.width * 0.2;
        var cr = g.stick ? g.stick.r : r.width * 0.15;
        var limit = Math.max(r.left + r.width * 0.45, cx + cr * 1.6);
        return x < limit && y > r.top + r.height * 0.15;
    };

    UI.prototype.hasStick = function () {
        for (var id in this.contacts) {
            if (this.contacts[id].kind === 'stick') return true;
        }
        return false;
    };

    UI.prototype.latch = function (k) {
        if (!k) return;
        this.latched[k] = true;
        if (navigator.vibrate) { try { navigator.vibrate(8); } catch (er) {} }
    };

    UI.prototype.onDown = function (e) {
        if (!this.padVisible()) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        var t = e.target;
        if (t && t.closest && (t.closest('.cl-sheet') || t.closest('.cl-pad-editbar') ||
            t.closest('.cl-top') || t.closest('.cl-hud') || t.closest('.cl-over'))) return;

        if (this.editing) {
            var el = t && t.closest && (t.closest('.cl-stick') || t.closest('.cl-pad-btn'));
            if (el) { e.preventDefault(); this.startDrag(e, el); }
            return;
        }

        e.preventDefault();                       /* 挡掉滚动 / 双击缩放 / 选择 */
        this.invalidateGeom();
        var g = this.geom();
        if (!g) return;

        var key = this.hitButton(g, e.clientX, e.clientY);
        var kind = 'ignore';
        if (key) kind = 'button';
        else if (!this.hasStick() && this.inStickZone(g, e.clientX, e.clientY)) kind = 'stick';

        var c = this.contacts[e.pointerId] = { x: e.clientX, y: e.clientY, kind: kind, key: key };

        if (kind === 'button') {
            this.latch(key);
        } else if (kind === 'stick') {
            var st = Celeste.settings.pad.stick || {};
            this.dir = null;
            this.stickOrigin = (st.dynamic === false)
                ? { x: g.stick ? g.stick.x : c.x, y: g.stick ? g.stick.y : c.y }
                : { x: c.x, y: c.y };
            if (st.dynamic !== false) this.placeStick(this.stickOrigin.x, this.stickOrigin.y);
            this.updateDir();
            if (navigator.vibrate) { try { navigator.vibrate(6); } catch (er) {} }
        }
        this.refreshTouch();
    };

    UI.prototype.onMove = function (e) {
        var c = this.contacts[e.pointerId];
        if (!c) return;
        e.preventDefault();
        c.x = e.clientX; c.y = e.clientY;

        if (c.kind === 'stick') {
            var g = this.geom();
            var sr = g && g.stick ? g.stick.r : 60;
            var o = this.stickOrigin;
            if (o) {
                var need = Math.max(18, sr * 0.6);     /* 划出 0.6R 底座跟着走 */
                var dx = c.x - o.x, dy = c.y - o.y;
                var d = Math.sqrt(dx * dx + dy * dy);
                if (d > need) {
                    o.x = c.x - dx / d * need;
                    o.y = c.y - dy / d * need;
                    this.placeStick(o.x, o.y);
                }
            }
            this.updateDir();
        } else if (c.kind === 'button') {
            var k = this.hitButton(this.geom(), c.x, c.y);
            if (k !== c.key) {
                c.key = k;
                if (k) this.latch(k);                 /* 滑过就换键，不用抬手 */
            }
        }
        this.refreshTouch();
    };

    UI.prototype.onUp = function (e) {
        var c = this.contacts[e.pointerId];
        if (!c) return;
        delete this.contacts[e.pointerId];
        if (c.kind === 'stick') {
            this.stickOrigin = null;
            this.dir = null;
            this.parkStick();
        }
        this.refreshTouch();
    };

    UI.prototype.clearTouch = function () {
        this.contacts = {};
        this.stickOrigin = null;
        this.dir = null;
        this.latched = {};
        this.parkStick();
        this.refreshTouch();
    };

    /* 浮动底座：跟到指尖 */
    UI.prototype.placeStick = function (x, y) {
        var el = this.stickEl;
        var g = this.geom();
        if (!el || !g || !g.stick) return;
        el.style.left = (x - g.rect.left - g.stick.r) + 'px';
        el.style.top = (y - g.rect.top - g.stick.r) + 'px';
        el.classList.add('float');
    };

    /* 松手弹回布局位置 */
    UI.prototype.parkStick = function () {
        var el = this.stickEl;
        if (!el) return;
        var st = Celeste.settings.pad.stick || {};
        el.classList.remove('float', 'hot');
        if (st.x !== undefined) {
            el.style.left = (st.x * 100) + '%';
            el.style.top = (st.y * 100) + '%';
        }
        var knob = el.querySelector('.cl-stick-knob');
        if (knob) knob.style.transform = '';
        this.stickVec = { x: 0, y: 0, len: 0 };
    };

    /* 摇杆原始向量（已归一到 1） */
    UI.prototype.stickRaw = function () {
        if (!this.stickOrigin) return { x: 0, y: 0, len: 0 };
        var c = null, id;
        for (id in this.contacts) {
            if (this.contacts[id].kind === 'stick') { c = this.contacts[id]; break; }
        }
        if (!c) return { x: 0, y: 0, len: 0 };
        var g = this.geom();
        var r = Math.max(14, (g && g.stick ? g.stick.r : 60) * 0.6);
        var dx = (c.x - this.stickOrigin.x) / r;
        var dy = (c.y - this.stickOrigin.y) / r;
        var len = Math.sqrt(dx * dx + dy * dy);
        if (len > 1) { dx /= len; dy /= len; len = 1; }
        return { x: dx, y: dy, len: len };
    };

    /* 8 向锁定 + 迟滞 + 分区宽容 */
    UI.prototype.updateDir = function () {
        var v = this.stickRaw();
        var st = Celeste.settings.pad.stick || {};
        var enter = clamp((st.dead === undefined ? 0.2 : st.dead) + 0.08, 0.2, 0.9);
        var hold = Math.max(0.1, enter * 0.66);
        if (v.len < (this.dir === null ? enter : hold)) { this.dir = null; return; }
        var a = Math.atan2(v.y, v.x);
        var n = snap8(a);
        if (this.dir === null || n === this.dir) { this.dir = n; return; }
        /* 已经在某个方向里，只有明确越过 ±10° 才换，拇指在 45° 边界抖动不会乱跳 */
        if (snap8(a - SNAP_SLACK) === this.dir || snap8(a + SNAP_SLACK) === this.dir) return;
        this.dir = n;
    };

    UI.prototype.applyForce = function () {
        if (!this.padEl) return;
        var S = Celeste.settings;
        this.padEl.setAttribute('data-force', (S.padOn || 'auto'));
        this.invalidateGeom();
    };

    UI.prototype.renderPad = function () {
        var pad = this.padEl;
        if (!pad) return;
        var S = Celeste.settings;
        pad.innerHTML = '';
        this.stickEl = null;

        /* 摇杆 */
        var stick = S.pad.stick;
        if (stick && stick.on !== false) {
            var st = document.createElement('div');
            st.className = 'cl-stick';
            st.style.left = (stick.x * 100) + '%';
            st.style.top = (stick.y * 100) + '%';
            st.style.width = 'calc(' + (stick.w * 100) + 'vmin)';
            st.innerHTML = '<i class="cl-stick-cross v"></i><i class="cl-stick-cross h"></i>' +
                '<span class="cl-stick-ring"></span><span class="cl-stick-knob"></span>';
            st.__data = stick;
            var hd = document.createElement('span');
            hd.className = 'cl-handle';
            st.appendChild(hd);
            pad.appendChild(st);
            st.__stickRoot = true;
            this.stickEl = st;
        }

        (S.pad.buttons || []).forEach(function (b) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cl-pad-btn';
            btn.setAttribute('data-k', b.k);
            btn.textContent = b.label || (S.label && S.label[b.k]) || b.k;
            btn.style.left = (b.x * 100) + '%';
            btn.style.top = (b.y * 100) + '%';
            btn.style.width = (b.w * 100) + '%';
            btn.style.height = (b.h * 100) + '%';
            btn.__data = b;

            var hd2 = document.createElement('span');
            hd2.className = 'cl-handle';
            btn.appendChild(hd2);

            pad.appendChild(btn);
        });
        if (this.editing) pad.classList.add('editing');
        this.invalidateGeom();
        this.contacts = {};                       /* 重建 DOM 后旧触点作废，避免粘键 */
        this.stickOrigin = null;
        this.dir = null;
        this.recalcHeld();
    };

    /* 拖动改位置 / 右下角把手改尺寸（按钮按宽高比，摇杆按短边 vmin） */
    UI.prototype.startDrag = function (e, el) {
        e.preventDefault();
        var b = el.__data;
        if (!b) return;
        var isStick = !!el.__stickRoot;
        var rect = this.padEl.getBoundingClientRect();
        var short = Math.min(rect.width, rect.height);
        var sizing = e.target.classList && e.target.classList.contains('cl-handle');
        var sx = e.clientX, sy = e.clientY;
        var ox = b.x, oy = b.y, ow = b.w, oh = b.h;

        function move(ev) {
            var dx = (ev.clientX - sx) / rect.width;
            var dy = (ev.clientY - sy) / rect.height;
            if (sizing) {
                if (isStick) {
                    var dpx = Math.max(ev.clientX - sx, ev.clientY - sy) * 2;
                    b.w = clamp(ow + dpx / short, 0.12, 0.7);
                    el.style.width = 'calc(' + (b.w * 100) + 'vmin)';
                } else {
                    b.w = clamp(ow + dx, 0.05, 1 - b.x);
                    b.h = clamp(oh + dy, 0.05, 1 - b.y);
                    el.style.width = (b.w * 100) + '%';
                    el.style.height = (b.h * 100) + '%';
                }
            } else if (isStick) {
                b.x = clamp(ox + dx, 0, 0.9);
                b.y = clamp(oy + dy, 0, 0.9);
                el.style.left = (b.x * 100) + '%';
                el.style.top = (b.y * 100) + '%';
            } else {
                b.x = clamp(ox + dx, 0, 1 - b.w);
                b.y = clamp(oy + dy, 0, 1 - b.h);
                el.style.left = (b.x * 100) + '%';
                el.style.top = (b.y * 100) + '%';
            }
        }
        function up() {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up, true);
            window.removeEventListener('pointercancel', up, true);
        }
        window.addEventListener('pointermove', move, { passive: false });
        window.addEventListener('pointerup', up, true);
        window.addEventListener('pointercancel', up, true);
    };

    UI.prototype.press = function (k) {
        this.appEl._press = this.appEl._press || {};
        this.appEl._press[k] = true;
    };

    UI.prototype.axisOf = function (v, dead) {
        var a = Math.abs(v);
        if (a <= dead) return 0;
        return (v < 0 ? -1 : 1) * clamp((a - dead) / Math.max(0.01, 1 - dead), 0, 1);
    };

    /* 从指针表重算哪些动作被按住 */
    UI.prototype.recalcHeld = function () {
        var h = {};
        for (var id in this.contacts) {
            if (!Object.prototype.hasOwnProperty.call(this.contacts, id)) continue;
            var c = this.contacts[id];
            if (c.kind === 'button' && c.key) h[c.key] = true;
        }
        this.held = h;
        var pad = this.padEl;
        if (pad) {
            Array.prototype.forEach.call(pad.querySelectorAll('.cl-pad-btn'), function (b) {
                b.classList.toggle('hot', !!h[b.getAttribute('data-k')]);
            });
        }
        if (this.stickEl) {
            var v = this.stickRaw();
            var hot = !!(this.stickOrigin);
            this.stickEl.classList.toggle('hot', hot);
            var knob = this.stickEl.querySelector('.cl-stick-knob');
            var g = this.geom();
            var r = g && g.stick ? g.stick.r : 0;
            if (knob && r) {
                /* 帽子半径是 0.42R，满舵最多挪 0.58R 才不会探出底座 */
                var kx = Math.round(v.x * r * 0.58), ky = Math.round(v.y * r * 0.58);
                knob.style.transform = (kx || ky) ? 'translate(' + kx + 'px,' + ky + 'px)' : '';
            }
        }
        return h;
    };

    UI.prototype.refreshTouch = function () {
        var p = this.appEl._press || {};
        this.appEl._press = {};
        /* 上一帧的“按下”如果还没被主循环消费（boot 会把它置 false），必须留住：
           轻点往往在 16ms 内就抬起，抬指时重建 _touch 会把刚按下的信号吃掉 */
        var prev = this.appEl._touch || {};
        var S = Celeste.settings;
        var latched = this.latched;
        this.latched = {};
        var h = this.recalcHeld();

        /* 方向：dpad 按键 + 摇杆（8 向锁定，可选模拟） */
        var kx = (h.right ? 1 : 0) - (h.left ? 1 : 0);
        var ky = (h.down ? 1 : 0) - (h.up ? 1 : 0);
        var st = S.pad.stick || {};
        var sv;
        if (st.analog) {
            var raw = this.stickRaw();
            var dead = (st.dead === undefined ? 0.2 : st.dead);
            sv = { x: this.axisOf(raw.x, dead), y: this.axisOf(raw.y, dead) };
        } else {
            sv = this.dir === null ? { x: 0, y: 0 } : DIR8[this.dir];
        }
        this.stickVec = { x: sv.x, y: sv.y, len: Math.sqrt(sv.x * sv.x + sv.y * sv.y) };
        var tx = clamp(kx + sv.x, -1, 1), ty = clamp(ky + sv.y, -1, 1);
        var tl = Math.sqrt(tx * tx + ty * ty); if (tl > 1) { tx /= tl; ty /= tl; }

        this.appEl._touch = {
            x: tx,
            y: ty,
            jump: !!h.jump,
            grab: !!h.grab,
            jumpPressed: !!latched.jump || !!p.jump || !!prev.jumpPressed,
            dashPressed: !!latched.dash || !!p.dash || !!prev.dashPressed,
            demoPressed: !!latched.demo || !!p.demo || !!prev.demoPressed
        };
    };

    UI.prototype.enterEdit = function () {
        this.editing = true;
        this.renderPad();
        this.padEl.classList.add('editing');
        var bar = document.createElement('div');
        bar.className = 'cl-pad-editbar';
        bar.innerHTML = '<button type="button" class="cl-btn">完成</button>' +
            '<button type="button" class="cl-btn">取消</button>' +
            '<button type="button" class="cl-btn">清空</button>';
        var self = this;
        bar.children[0].addEventListener('click', function () {
            Celeste.settings.save(); self.exitEdit(true);
            self.app.log('CELESTE · 触屏布局已保存');
        });
        bar.children[1].addEventListener('click', function () {
            self.exitEdit(false);
        });
        bar.children[2].addEventListener('click', function () {
            Celeste.settings.pad.buttons = [];
            self.renderPad();
        });
        this.padEl.appendChild(bar);
        this.editBar = bar;
        if (this.sheet) this.sheet.hidden = true;
        this.app.paused = false;                    /* 面板藏起来了，别把游戏冻在暂停里 */
        this.showPause(false);
        this.app.log('CELESTE · 布局编辑：拖动方块改位置，右下角改大小');
    };

    UI.prototype.exitEdit = function (save) {
        this.editing = false;
        if (!save && this.padSnapshot) Celeste.settings.pad = this.padSnapshot;
        if (this.editBar && this.editBar.parentNode) this.editBar.parentNode.removeChild(this.editBar);
        this.editBar = null;
        if (this.padEl) this.padEl.classList.remove('editing');
        this.renderPad();
        /* 编辑结束：如果设置面板还开着就继续暂停，否则交还给玩家 */
        var sheetOpen = this.sheet && !this.sheet.hidden;
        this.app.paused = sheetOpen ? true : !!this.sheetWasPaused;
        this.showPause(false);
    };

    /* ---------------- 设置面板 ---------------- */
    UI.prototype.buildLevelPane = function () {
        var self = this;
        var box = document.getElementById('cl-level-list');
        var nameOfLevel = function () {
            var a = self.app, lv = a && a.level;
            return (lv && lv.data && lv.data.name) || '—';
        };
        function refresh() {
            if (!box) return;
            var pbs = Celeste.pbAll ? Celeste.pbAll() : {};
            var built = Celeste.LEVELS || [];
            var custom = null;
            try {
                var raw = window.localStorage.getItem('celeste.custom.v1');
                if (raw) custom = window.__clUnpackToLevel ? null : null;
                /* 只取名字，不解析整图 */
                var o = raw ? JSON.parse(raw) : null;
                if (o && o.name) custom = { name: o.name, kind: '自定义' };
            } catch (e) {}
            var cur = nameOfLevel();
            var rows = built.map(function (lv) {
                var pb = pbs[lv.name];
                return '<button type="button" class="cl-row cl-lv-row' + (lv.name === cur ? ' on' : '') +
                    '" data-lv="' + esc(lv.id) + '"><span>' + esc(lv.name) + ' <i>内置</i></span><b>' +
                    (pb ? fmtTime(pb.t) : '—') + '</b></button>';
            });
            if (custom) rows.push('<div class="cl-row"><span>' + esc(custom.name) + ' <i>自定义</i></span><b>' +
                (pbs[custom.name] ? fmtTime(pbs[custom.name].t) : '—') + '</b></div>');
            rows.push('<div class="cl-row cl-lv-tip"><span>点一下内置关卡名即可直接载入</span><b></b></div>');
            box.innerHTML = rows.join('');
            Array.prototype.forEach.call(box.querySelectorAll('[data-lv]'), function (btn) {
                btn.addEventListener('click', function () {
                    var id = btn.getAttribute('data-lv');
                    var it = (Celeste.LEVELS || []).filter(function (x) { return x.id === id; })[0];
                    if (!it) return;
                    self.sheet.hidden = true;
                    self.app.paused = false;
                    self.app.loadLevel(it.data);
                    self.app.start();
                    refresh();
                });
            });
        }
        self.refreshLevelPane = refresh;

        var edit = document.getElementById('cl-level-edit');
        if (edit) edit.addEventListener('click', function () {
            self.sheet.hidden = true;
            self.app.paused = false;
            if (Celeste.Editor) Celeste.Editor.open();
            refresh();
        });
        var oneA = document.getElementById('cl-level-1a');
        if (oneA) oneA.addEventListener('click', function () {
            self.sheet.hidden = true;
            self.app.loadLevel(Celeste.LEVEL);
            self.app.start();
        });
        var custom = document.getElementById('cl-level-custom');
        if (custom) custom.addEventListener('click', function () {
            var raw = null;
            try { raw = window.localStorage.getItem('celeste.custom.v1'); } catch (e) {}
            if (!raw) { window.alert ? window.alert('还没有保存过自定义图') : 0; return; }
            try {
                var o = JSON.parse(raw);
                var jsonLevel = window.__clUnpackToLevel ? window.__clUnpackToLevel(o) : null;
                if (!jsonLevel) return;
                self.sheet.hidden = true;
                self.app.loadLevel(jsonLevel);
                self.app.start();
            } catch (e) {}
        });
        var clear = document.getElementById('cl-level-clear');
        if (clear) clear.addEventListener('click', function () {
            try { window.localStorage.removeItem('celeste.custom.v1'); } catch (e) {}
            refresh();
        });
        refresh();
    };

    UI.prototype.buildSettings = function () {
        var self = this;
        var S = Celeste.settings;
        this.buildLevelPane();

        var open = document.getElementById('cl-set');
        if (open) open.addEventListener('click', function () {
            self.sheet.hidden = false;
            self.sheetWasPaused = self.app.paused;
            self.app.paused = true;                       /* 设置时冻结 */
            self.renderKeys();
        });
        var close = document.getElementById('cl-sheet-close');
        if (close) close.addEventListener('click', function () {
            self.sheet.hidden = true;
            self.app.paused = self.sheetWasPaused || false;
        });
        if (this.sheet) this.sheet.addEventListener('click', function (e) {
            if (e.target === self.sheet) {
                self.sheet.hidden = true;
                self.app.paused = self.sheetWasPaused || false;
            }
        });

        /* tab */
        var tabs = this.sheet ? this.sheet.querySelectorAll('.cl-sheet-tabs button') : [];
        Array.prototype.forEach.call(tabs, function (btn) {
            btn.addEventListener('click', function () {
                Array.prototype.forEach.call(tabs, function (b) { b.classList.remove('on'); });
                btn.classList.add('on');
                var name = btn.getAttribute('data-tab');
                Array.prototype.forEach.call(self.sheet.querySelectorAll('.cl-pane'), function (p) {
                    p.hidden = p.getAttribute('data-pane') !== name;
                });
            });
        });

        /* 触屏布局工具 */
        var padOn = document.getElementById('cl-pad-on');
        if (padOn) {
            padOn.value = S.padOn || 'auto';
            padOn.addEventListener('change', function () {
                S.padOn = padOn.value; S.save(); self.applyForce();
            });
        }
        var stickOn = document.getElementById('cl-pad-stick');
        if (stickOn) {
            stickOn.checked = !(S.pad.stick && S.pad.stick.on === false);
            stickOn.addEventListener('change', function () {
                if (!S.pad.stick) S.pad.stick = { x: 0.05, y: 0.50, w: 0.28, dead: 0.26, on: true };
                S.pad.stick.on = stickOn.checked;
                S.save(); self.renderPad();
            });
        }
        var deadR = document.getElementById('cl-pad-dead');
        var deadV = document.getElementById('cl-pad-dead-v');
        if (deadR) {
            deadR.value = (S.pad.stick && S.pad.stick.dead) || 0.26;
            if (deadV) deadV.textContent = (+deadR.value).toFixed(2);
            deadR.addEventListener('input', function () {
                if (!S.pad.stick) S.pad.stick = { x: 0.05, y: 0.50, w: 0.28, dead: 0.26, on: true };
                S.pad.stick.dead = +deadR.value;
                if (deadV) deadV.textContent = (+deadR.value).toFixed(2);
                S.save(); self.refreshTouch();
            });
        }
        var dirSel = document.getElementById('cl-pad-dir');
        if (dirSel) {
            dirSel.value = (S.pad.stick && S.pad.stick.analog) ? 'analog' : '8';
            dirSel.addEventListener('change', function () {
                if (!S.pad.stick) S.pad.stick = { x: 0.055, y: 0.56, w: 0.30, dead: 0.20, on: true };
                S.pad.stick.analog = dirSel.value === 'analog';
                S.save(); self.dir = null; self.refreshTouch();
            });
        }
        var dynBox = document.getElementById('cl-pad-dyn');
        if (dynBox) {
            dynBox.checked = !(S.pad.stick && S.pad.stick.dynamic === false);
            dynBox.addEventListener('change', function () {
                if (!S.pad.stick) S.pad.stick = { x: 0.055, y: 0.56, w: 0.30, dead: 0.20, on: true };
                S.pad.stick.dynamic = dynBox.checked;
                S.save();
            });
        }
        var landBox = document.getElementById('cl-pad-land');
        if (landBox && window.MobileLandscape) {
            landBox.checked = window.MobileLandscape.isEnabled();
            landBox.addEventListener('change', function () {
                window.MobileLandscape.setEnabled(landBox.checked);
            });
        }
        var edit = document.getElementById('cl-pad-edit');
        if (edit) edit.addEventListener('click', function () {
            self.padSnapshot = JSON.parse(JSON.stringify(S.pad));
            self.enterEdit();
        });
        var addBtn = document.getElementById('cl-pad-add-btn');
        if (addBtn) addBtn.addEventListener('click', function () {
            var sel = document.getElementById('cl-pad-add');
            var k = sel ? sel.value : 'jump';
            S.pad.buttons.push({
                k: k, label: (S.label && S.label[k]) || k,
                x: 0.4, y: 0.4, w: 0.14, h: 0.11
            });
            self.renderPad(); S.save();
        });
        var savePad = document.getElementById('cl-pad-save');
        if (savePad) savePad.addEventListener('click', function () { S.save(); self.app.log('CELESTE · 布局已保存'); });
        var resetPad = document.getElementById('cl-pad-reset');
        if (resetPad) resetPad.addEventListener('click', function () { S.resetPad(); self.renderPad(); });
        var exportPad = document.getElementById('cl-pad-export');
        if (exportPad) exportPad.addEventListener('click', function () { S.exportPad(); });
        var importInput = document.getElementById('cl-pad-import');
        if (importInput) importInput.addEventListener('change', function () {
            var f = importInput.files && importInput.files[0];
            if (!f) return;
            var rd = new FileReader();
            rd.onload = function () {
                S.importPad(String(rd.result), function (ok) {
                    self.app.log(ok ? 'CELESTE · 布局已导入' : 'CELESTE · 导入失败：不是有效布局');
                    if (ok) self.renderPad();
                });
            };
            rd.readAsText(f);
            importInput.value = '';
        });

        /* MOD */
        var bindCheck = function (id, key, after) {
            var el = document.getElementById(id);
            if (!el) return;
            el.checked = !!S.mods[key];
            el.addEventListener('change', function () {
                S.mods[key] = el.checked; S.save();
                if (after) after(el.checked);
            });
        };
        bindCheck('cl-mod-speedX', 'speedX');
        bindCheck('cl-mod-speedY', 'speedY');
        bindCheck('cl-mod-stamina', 'stamina');
        bindCheck('cl-mod-infDash', 'infDash');
        bindCheck('cl-mod-invincible', 'invincible');
        bindCheck('cl-mod-ice', 'ice');
        bindCheck('cl-mod-springy', 'springy');
        bindCheck('cl-mod-keyOverlay', 'keyOverlay');
        bindCheck('cl-mod-debugHit', 'debugHit');

        var bindRange = function (id, key, out) {
            var el = document.getElementById(id);
            var lb = document.getElementById(out);
            if (!el) return;
            el.value = S.mods[key];
            if (lb) lb.textContent = Number(S.mods[key]).toFixed(2);
            el.addEventListener('input', function () {
                S.mods[key] = +el.value; S.save();
                if (lb) lb.textContent = (+el.value).toFixed(2);
            });
        };
        bindRange('cl-mod-gravity', 'gravity', 'cl-mod-gravity-v');
        bindRange('cl-mod-runMult', 'runMult', 'cl-mod-run-v');

        var resetMods = document.getElementById('cl-mod-reset');
        if (resetMods) resetMods.addEventListener('click', function () {
            S.resetMods();
            ['speedX', 'speedY', 'infDash', 'invincible', 'ice', 'springy'].forEach(function (k) {
                var el = document.getElementById('cl-mod-' + k);
                if (el) el.checked = false;
            });
            var st = document.getElementById('cl-mod-stamina');
            if (st) st.checked = true;
            var g = document.getElementById('cl-mod-gravity'), r = document.getElementById('cl-mod-runMult');
            var gv = document.getElementById('cl-mod-gravity-v'), rv = document.getElementById('cl-mod-run-v');
            if (g) g.value = 1; if (gv) gv.textContent = '1.00';
            if (r) r.value = 1; if (rv) rv.textContent = '1.00';
            self.app.log('CELESTE · MOD 已重置（原版手感）');
        });
    };

    UI.prototype.renderKeys = function () {
        var self = this;
        var S = Celeste.settings;
        var list = document.getElementById('cl-keys-list');
        if (!list) return;
        list.innerHTML = '';
        Object.keys(S.keys).forEach(function (a) {
            var row = document.createElement('div');
            row.className = 'cl-kv-row';
            var nm = document.createElement('span');
            nm.textContent = (S.label && S.label[a]) || a;
            var k1 = document.createElement('b');
            k1.textContent = S.keyLabel(S.keys[a][0]);
            var k2 = document.createElement('b');
            k2.textContent = S.keyLabel(S.keys[a][1]);
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cl-btn';
            btn.textContent = '绑定';
            btn.addEventListener('click', function () { self.captureKey(a, btn); });
            row.appendChild(nm); row.appendChild(k1); row.appendChild(k2); row.appendChild(btn);
            list.appendChild(row);
        });
    };

    UI.prototype.captureKey = function (action, btn) {
        var self = this;
        var S = Celeste.settings;
        var old = btn.textContent;
        btn.textContent = '按下按键…';
        var handler = function (e) {
            e.preventDefault();
            e.stopPropagation();
            document.removeEventListener('keydown', handler, true);
            if (e.code === 'Escape') { btn.textContent = old; return; }
            var code = e.code;
            /* 从其它动作里摘掉同一个键，避免一键多义 */
            Object.keys(S.keys).forEach(function (k) {
                if (k === action) return;
                var rest = S.keys[k].filter(function (c) { return c !== code; });
                if (!rest.length) return;           /* 别把别的动作抢成空，那它就永久失灵了 */
                S.keys[k] = rest;
            });
            S.keys[action] = [code];
            S.save();
            self.renderKeys();
            self.updateHint();
            self.app.log('CELESTE · ' + ((S.label && S.label[action]) || action) + ' → ' + S.keyLabel(code));
        };
        document.addEventListener('keydown', handler, true);
    };

    /* 画面左下角的键位提示随自定义键位更新 */
    UI.prototype.updateHint = function () {
        var el = document.getElementById('cl-keys-hint');
        var S = Celeste.settings;
        if (!el || !S) return;
        var k = function (a) { return S.keyLabel(S.keys[a][0]) + (S.keys[a][1] ? '/' + S.keyLabel(S.keys[a][1]) : ''); };
        el.innerHTML = '<span><b>' + k('left') + ' ' + k('right') + '</b> 移动</span>' +
            '<span><b>' + k('jump') + '</b> 跳</span>' +
            '<span><b>' + k('dash') + '</b> 冲刺</span>' +
            '<span><b>' + k('grab') + '</b> 抓墙</span>' +
            '<span><b>' + k('demo') + '</b> 蹲冲</span>';
    };

    UI.prototype.update = function (level, player) {
        var t = level.time, d = level.deaths, b = level.berriesGot, dash = player.dashes;
        /* 时间只按 10ms 刷新，60fps 下 DOM 写入从每秒 60 次降到 10 次 */
        var tt = Math.floor(t * 100) / 100;
        if (tt !== this.last.t) { this.timeEl.textContent = fmtTime(t); this.last.t = tt; }
        if (d !== this.last.d) { this.deathEl.textContent = d; this.last.d = d; }
        if (b !== this.last.b) { this.berryEl.textContent = b + '/3'; this.last.b = b; }
        if (dash !== this.last.dash) {
            var html = '';
            for (var i = 0; i < player.maxDashes; i++) {
                html += '<span class="cl-dash-dot' + (i < dash ? ' on' : '') + '"></span>';
            }
            this.dashEl.innerHTML = html;
            this.last.dash = dash;
        }

        /* 按键显示叠层（速通用，设置里开） */
        if (this.keyEl) {
            var mods = (Celeste.settings && Celeste.settings.mods) || {};
            var show = !!mods.keyOverlay;
            this.keyEl.classList.toggle('show', show);
            if (show) {
                var inp = this.app.input || {};
                var st = {
                    left: inp.x < -0.3, right: inp.x > 0.3,
                    up: inp.y < -0.3, down: inp.y > 0.3,
                    jump: !!inp.jump, dash: !!inp.dashPressed,
                    grab: !!inp.grab, demo: !!inp.demoPressed
                };
                Array.prototype.forEach.call(this.keyEl.children, function (b) {
                    b.classList.toggle('on', !!st[b.getAttribute('data-k')]);
                });
            }
        }
    };

    UI.prototype.showPause = function (on) {
        if (this.pauseEl) this.pauseEl.hidden = !on;
    };

    UI.prototype.showOver = function (level, best, isPB, splits) {
        this.overTime.textContent = fmtTime(level.time);
        this.overDeaths.textContent = level.deaths;
        this.overBerries.textContent = level.berriesGot + '/3';
        if (this.overPB) {
            this.overPB.textContent = best ? fmtTime(best) : '—';
            this.overPB.parentNode.classList.toggle('new', !!isPB);
        }
        if (this.overSplits) {
            var list = (splits && splits.length) ? splits : [];
            if (!list.length) {
                this.overSplits.innerHTML = '';
                this.overSplits.hidden = true;
            } else {
                this.overSplits.hidden = false;
                var prevT = 0;
                this.overSplits.innerHTML = '<span class="cl-sp-head">SPLITS · ' + list.length + ' CP</span>' +
                    list.map(function (c, i) {
                        var seg = c.t - prevT;
                        prevT = c.t;
                        return '<div class="cl-sp-row"><em>CP' + (i + 1) + '</em><b>' + fmtTime(c.t) +
                            '</b><i>+' + fmtTime(seg) + '</i></div>';
                    }).join('') +
                    '<div class="cl-sp-row cl-sp-last"><em>FINISH</em><b>' + fmtTime(level.time) +
                    '</b><i>+' + fmtTime(level.time - prevT) + '</i></div>';
            }
        }
        this.overEl.hidden = false;
    };

    /* ---------------- 迷你音效（WebAudio 合成，无外部资源） ---------------- */
    function Sfx() {
        this.ctx = null;
        this.on = true;
    }
    Sfx.prototype.ensure = function () {
        if (!this.ctx) {
            try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.on = false; }
        }
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
        return this.ctx;
    };
    Sfx.prototype.blip = function (freq, dur, type, gain) {
        if (!this.on) return;
        var ctx = this.ensure();
        if (!ctx) return;
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type || 'square';
        o.frequency.value = freq;
        g.gain.value = gain == null ? 0.06 : gain;
        o.connect(g); g.connect(ctx.destination);
        var t0 = ctx.currentTime;
        g.gain.setValueAtTime(g.gain.value, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.start(t0); o.stop(t0 + dur);
    };
    Sfx.prototype.play = function (name) {
        switch (name) {
            case 'jump': this.blip(420, 0.09, 'triangle', 0.05); break;
            case 'doublejump': this.blip(520, 0.1, 'triangle', 0.05); break;
            case 'walljump': this.blip(300, 0.1, 'square', 0.05); break;
            case 'dash': this.blip(700, 0.14, 'sawtooth', 0.04); break;
            case 'land': this.blip(120, 0.06, 'sine', 0.05); break;
            case 'death': this.blip(180, 0.25, 'sawtooth', 0.05); break;
            case 'crystal': this.blip(880, 0.12, 'triangle', 0.05); break;
            case 'berry': this.blip(1100, 0.16, 'sine', 0.06); break;
            case 'finish': this.blip(760, 0.4, 'triangle', 0.05); break;
        }
    };
    Celeste.Sfx = Sfx;
    Celeste.UI = UI;
})();
