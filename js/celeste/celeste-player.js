/* celeste-player.js —— 玩家（Madeline）
   按 Celeste Source/Player/Player.cs 逐段重写：常量、变量、状态机分支顺序与算式一一对应。
   NormalUpdate / ClimbUpdate / DashUpdate / Jump / SuperJump / WallJump / SuperWallJump /
   ClimbJump / StartDash / OnCollideH / OnCollideV 的运算次序与原文件相同。

   本轮（对齐 Player.cs 第二批）修掉的偏差：
   1. 冲刺速度只在起手设一次，撞墙会真的停下，不再每帧硬顶 240 顶着墙
   2. WallBoost：贴墙爬跳后朝墙推，0.2s 内补回 130 水平速度 + 27.5 体力（原先只写了计时器没生效）
   3. 墙面滑降计时只在真正贴墙滑的那一帧递减，滑降上限按 wallSlideTimer/1.2 插值 160→20
   4. 蹲下起身失败时会左右挪 4px 找空位（DuckCorrect），钻不出低洞不再卡死
   5. 空中下落且不在落地缓冲内会自动起身（原版 Speed.Y>0 && jumpGraceTimer<=0）
   6. 撞天花板：横移 ≤4px（上冲 5px）钻角，varJumpTimer<0.15 才清零；不再无条件清
   7. 水平冲刺贴地 3px 内自动吸地（DashVFloorSnapDist），不会冲出台阶边悬空
   8. 空中起手的冲刺落地时左右挪 ≤4px 找地面（不再半只脚卡台阶边）
   9. 斜下冲落地触发滑铲（DashDir.Y→0、Speed.X×1.2、蹲姿），wavedash 手感对齐
   10. ClimbHop：爬到墙顶继续按上会自动翻上平台；滑手判定改用 SlipCheck 两点采样
   11. 冲刺中跳：只有 |DashDir.Y|<0.1 且在地面缓冲内才是 SuperJump；
       纯上冲用 |DashDir.X|<=0.2 && DashDir.Y<=-0.75 判 SuperWallJump，检测距离 5px
   12. 跳跃改为原版的按下边沿 + 0.1s 落地缓冲（去掉自造的 0.15s 预输入缓冲）
   13. 弹簧走 Player.Bounce 语义：补满冲刺与体力、AutoJump、-140/-330 起跳

   第二批（v7.16）：Water(游泳 3) / DreamBlock(梦境冲刺 9) / StarFly(羽毛 19) / Holding(搬箱子 8)
   已实现；LiftBoost、WallBooster、Conveyor、Wind 在 update 里按物件给速度。
   物件本身的运动与绘制在 celeste-entities.js。 */
(function () {
    'use strict';
    var Celeste = window.Celeste;
    var C = Celeste.C;
    var app = Celeste.approach;
    /* 物件查询：没加载 celeste-entities.js 时退化为「什么也没有」 */
    function entAt(list, x, y, w, h, type) {
        return (Celeste.entityAt && list && list.length) ? Celeste.entityAt(list, x, y, w, h, type) : null;
    }

    var StNormal = 0, StClimb = 1, StDash = 2, StSwim = 3, StHold = 8, StDream = 9, StFly = 19, STAND_H = 11, DEFAULTS = { infDash: false, gravity: 1, runMult: 1, ice: false, springy: false };

    /* MOD / 异变模式参数；未开启时全部取原版常量，运动逻辑不变 */
    function MOD(k) {
        var m = window.Celeste.mods;
        if (!m || m[k] === undefined) return DEFAULTS[k];
        return m[k];
    }
    var STATE_NAMES = [];
    STATE_NAMES[0] = 'normal'; STATE_NAMES[1] = 'climb'; STATE_NAMES[2] = 'dash';
    STATE_NAMES[3] = 'swim'; STATE_NAMES[8] = 'hold'; STATE_NAMES[9] = 'dream';
    STATE_NAMES[19] = 'fly';

    function Player(map, particles) {
        this.map = map;
        this.particles = particles;
        this.w = 8; this.h = 11;          /* 站立 hitbox 8×11，蹲下 8×6 */
        this.duckH = 6;
        this.respawnAt = { x: map.spawn.x, y: map.spawn.y };
        this.hair = [];
        for (var i = 0; i < 5; i++) this.hair.push({ x: 0, y: 0 });
        this.reset();

        /* 兼容旧字段（渲染 / 关卡 / UI 仍在用 vx vy facing state stamina dashes spawnAt） */
        var self = this;
        function alias(name, get, set) {
            Object.defineProperty(self, name, { get: get, set: set, configurable: true });
        }
        alias('vx', function () { return self.Speed.x; }, function (v) { self.Speed.x = v; });
        alias('vy', function () { return self.Speed.y; }, function (v) { self.Speed.y = v; });
        alias('facing', function () { return self.Facing; }, function (v) { self.Facing = v; });
        alias('state', function () { return STATE_NAMES[self.State]; }, function (v) { self.State = Math.max(0, STATE_NAMES.indexOf(v)); });
        alias('stamina', function () { return self.Stamina; }, function (v) { self.Stamina = v; });
        alias('dashes', function () { return self.Dashes; }, function (v) { self.Dashes = v; });
        alias('spawnAt', function () { return self.respawnAt; }, function (v) { self.respawnAt = v; });
        alias('spawnX', function () { return self.respawnAt.x; }, function (v) { self.respawnAt.x = v; });
        alias('spawnY', function () { return self.respawnAt.y; }, function (v) { self.respawnAt.y = v; });
    }
    Celeste.Player = Player;

    Player.prototype.reset = function () {
        this.x = this.respawnAt.x; this.y = this.respawnAt.y;
        this.Speed = { x: 0, y: 0 };
        this.Facing = 1;
        this.State = StNormal;
        this.Ducking = false;
        this.h = STAND_H;
        this.onGround = true;
        this.wallSlideDir = 0;
        this.maxFall = C.MaxFall;
        this.Stamina = C.ClimbMaxStamina;
        this.Dashes = 1; this.maxDashes = 1;
        this.dashCooldownTimer = 0;
        this.dashRefillCooldownTimer = 0;
        this.dashTimer = 0;
        this.dashStartedOnGround = true;
        this.DashDir = { x: 0, y: 0 };
        this.dashAttackTimer = 0;
        this.beforeDashSpeed = { x: 0, y: 0 };
        this.varJumpTimer = 0; this.varJumpSpeed = 0;
        this.jumpGraceTimer = 0;
        this.wallSlideTimer = C.WallSlideTime;
        this.wallSpeedRetentionTimer = 0; this.wallSpeedRetained = 0;
        this.wallBoostTimer = 0; this.wallBoostDir = 0;
        this.forceMoveX = 0; this.forceMoveXTimer = 0;
        this.climbNoMoveTimer = 0; this.lastClimbMove = 0;
        this.autoJump = false; this.autoJumpTimer = 0;
        this.moveX = 0;
        this.dead = false; this.deadTimer = 0; this.deadReason = '';
        this.runTimer = 0;
        this.trail = [];
        this.squish = 1;
        this.landedThisFrame = false;
        this.liftSpeed = { x: 0, y: 0 };
        this.onLift = null;
        this.wind = { x: 0, y: 0 };
        this.holding = null;
        this.dreamTimer = 0;
        this.dreamDir = { x: 0, y: 0 };
        this.starFlyTimer = 0;
        this.starFlySpeed = 0;
        this.events = [];
        this.input = null;
        for (var i = 0; i < this.hair.length; i++) {
            this.hair[i].x = this.x + 4; this.hair[i].y = this.y + 2;
        }
    };

    /* ---------------- 地形查询 ---------------- */
    Player.prototype.climbBoundsCheck = function (dir) {
        return this.x + dir * C.ClimbCheckDist >= 0 && this.x + this.w + dir * C.ClimbCheckDist < this.map.pw;
    };
    /* 朝 dir 方向 2px 处是否有实心（ClimbCheck） */
    Player.prototype.climbCheck = function (dir, yAdd) {
        if (!this.climbBoundsCheck(dir)) return false;
        var px = this.x + (dir > 0 ? this.w + C.ClimbCheckDist - 1 : -C.ClimbCheckDist);
        return this.map.overlaps(px, this.y + (yAdd || 0), 1, this.h - 1);
    };
    /* WallJumpCheck(dir)：原版上冲撞墙时判定距离放宽到 5px */
    Player.prototype.wallJumpCheck = function (dir) {
        if (!this.climbBoundsCheck(dir)) return false;
        var dist = (this.dashAttackTimer > 0 && this.DashDir.x === 0 && this.DashDir.y === -1)
            ? C.SuperWallJumpCheckDist : C.WallJumpCheckDist;
        var px = this.x + (dir > 0 ? this.w + dist - 1 : -dist);
        return this.map.overlaps(px, this.y + 1, 1, this.h - 2);
    };
    Player.prototype.touchWall = function (dir) {
        var px = this.x + (dir > 0 ? this.w : -1);
        return this.map.overlaps(px, this.y + 1, 1, this.h - 2);
    };
    /* SlipCheck：手部两点都悬空 = 打滑（原版取 TopRight/TopLeft + 4px 与 + 0px） */
    Player.prototype.slipCheck = function (addY) {
        var ay = addY || 0;
        var px = this.Facing > 0 ? this.x + this.w : this.x - 1;
        return !this.map.solidAt(px, this.y + 4 + ay) && !this.map.solidAt(px, this.y + ay);
    };

    /* 能否起身：脚底不动，头顶多占 (11 - 当前高度) */
    Player.prototype.canUnDuck = function () {
        if (this.h === STAND_H) return true;
        return !this.map.overlaps(this.x, this.y - (STAND_H - this.h), this.w, STAND_H - this.h);
    };
    Player.prototype.canUnDuckAt = function (xx) {
        if (this.h === STAND_H) return true;
        return !this.map.overlaps(xx, this.y - (STAND_H - this.h), this.w, STAND_H - this.h);
    };
    Player.prototype.isTired = function () { return this.Stamina <= 0; };

    /* 统一地形查询：静态瓦片 + 动态物件（平台 / 开关块 / 梦境块） */
    Player.prototype.solid = function (x, y, w, h) {
        if (this.map.overlaps(x, y, w, h)) return true;
        if (!Celeste.entitySolid) return false;
        var list = this.map.entities || [];
        return !!Celeste.entitySolid(list, x, y, w, h, this.State === StDream ? 'dream' : 'normal');
    };
    /* 仅静态地形（给需要排除物件的判定用） */
    Player.prototype.solidMap = function (x, y, w, h) { return this.map.overlaps(x, y, w, h); };

    /* 单向薄板（jumpThru）：落下来时才挡，往上跳穿过去 */
    Player.prototype.onewayTop = function (fromBottom, toBottom) {
        var ow = this.map.oneway;
        if (!ow || !ow.length) return null;
        for (var i = 0; i < ow.length; i++) {
            var o = ow[i];
            if (this.x + this.w <= o.x + 0.01 || this.x >= o.x + o.w - 0.01) continue;
            if (toBottom >= o.y && fromBottom <= o.y + 0.01) return o.y;
        }
        return null;
    };
    /* 正踩在单向板上（脚底贴合板面） */
    Player.prototype.onewayGround = function () {
        var ow = this.map.oneway;
        if (!ow || !ow.length) return false;
        var b = this.y + this.h;
        for (var i = 0; i < ow.length; i++) {
            var o = ow[i];
            if (this.x + this.w <= o.x + 0.01 || this.x >= o.x + o.w - 0.01) continue;
            if (Math.abs(b - o.y) <= 0.6) return true;
        }
        return false;
    };

    /* ---------------- LiftBoost（Player.cs 的同名属性） ---------------- */
    Player.prototype.liftBoost = function () {
        var l = this.liftSpeed || { x: 0, y: 0 };
        var x = l.x, y = l.y;
        if (Math.abs(x) > C.LiftXCap) x = C.LiftXCap * Math.sign(x);
        if (y > 0) y = 0;
        else if (y < C.LiftYCap) y = C.LiftYCap;
        return { x: x, y: y };
    };
    Player.prototype.addLift = function () {
        var b = this.liftBoost();
        this.Speed.x += b.x; this.Speed.y += b.y;
    };

    /* ---------------- 位移 + 碰撞回调（Actor.MoveH / MoveV） ---------------- */
    Player.prototype.moveH = function (amount) {
        if (!amount) return false;
        var sign = amount > 0 ? 1 : -1;
        var step = Math.abs(amount);
        while (step > 0) {
            var m = Math.min(1, step);
            this.x += sign * m; step -= m;
            if (this.solid(this.x, this.y, this.w, this.h)) {
                this.x -= sign * m;
                /* UpwardCornerCorrection：撞墙时若向上抬 ≤4px 可过，就抬过去 */
                if (this.Speed.y <= 0 && this.State !== StDash) {
                    for (var i = 1; i <= C.UpwardCornerCorrection; i++) {
                        if (!this.solid(this.x + sign, this.y - i, this.w, this.h)) {
                            this.y -= i; this.x += sign;
                            return true;
                        }
                    }
                }
                this.onCollideH();
                return true;
            }
        }
        return false;
    };

    Player.prototype.moveV = function (amount) {
        if (!amount) return false;
        var sign = amount > 0 ? 1 : -1;
        var step = Math.abs(amount);
        while (step > 0) {
            var m = Math.min(1, step);
            this.y += sign * m; step -= m;
            if (sign > 0) {
                var ot = this.onewayTop(this.y + this.h - m, this.y + this.h);
                if (ot !== null) { this.y = ot - this.h; this.onCollideV(sign); return true; }
            }
            if (this.solid(this.x, this.y, this.w, this.h)) {
                this.y -= sign * m;
                this.onCollideV(sign);
                return true;
            }
        }
        return false;
    };

    /* ---------------- OnCollideV ---------------- */
    Player.prototype.onCollideV = function (sign) {
        if (sign < 0) {
            /* 撞天花板：先横移钻角（上冲时 5px，普通 4px），钻过去就保留上升速度 */
            if (this.Speed.y < 0) {
                var nudge = (this.State === StDash && this.dashAttackTimer > 0 && Math.abs(this.Speed.x) < 0.01)
                    ? C.DashingUpwardCornerCorrection : C.UpwardCornerCorrection;
                var k;
                if (this.Speed.x <= 0.01) {
                    for (k = 1; k <= nudge; k++) {
                        if (!this.map.overlaps(this.x - k, this.y - 1, this.w, this.h)) {
                            this.x -= k; this.y -= 1; return;
                        }
                    }
                }
                if (this.Speed.x >= -0.01) {
                    for (k = 1; k <= nudge; k++) {
                        if (!this.map.overlaps(this.x + k, this.y - 1, this.w, this.h)) {
                            this.x += k; this.y -= 1; return;
                        }
                    }
                }
                if (this.varJumpTimer < 0.15) this.varJumpTimer = 0;
            }
            this.Speed.y = 0;
            this.dashAttackTimer = 0;
            this.autoJump = false;
            return;
        }

        /* 落地 */
        if (this.Speed.y > 0) {
            /* 空中起手的冲刺落地：左右挪 ≤4px 找地面，别半只脚卡在台阶边 */
            if (this.State === StDash && !this.dashStartedOnGround) {
                var i;
                if (this.Speed.x <= 0.01) {
                    for (i = -1; i >= -4; i--) {
                        if (!this.map.overlaps(this.x + i, this.y + this.h, this.w, 1)) {
                            this.x += i; this.y += 1; this.events.push('land'); return;
                        }
                    }
                }
                if (this.Speed.x >= -0.01) {
                    for (i = 1; i <= 4; i++) {
                        if (!this.map.overlaps(this.x + i, this.y + this.h, this.w, 1)) {
                            this.x += i; this.y += 1; this.events.push('land'); return;
                        }
                    }
                }
            }
            /* 斜下冲落地 → 滑铲 */
            if (this.DashDir.x !== 0 && this.DashDir.y > 0 && this.Speed.y > 0) {
                this.DashDir.x = Math.sign(this.DashDir.x);
                this.DashDir.y = 0;
                this.Speed.y = 0;
                this.Speed.x *= C.DodgeSlideSpeedMult;
                this.Ducking = true; this.setDuck();
            }
        }
        this.Speed.y = 0;
        this.dashAttackTimer = 0;
        if (!this.onGround) this.events.push('land');
    };

    /* ---------------- OnCollideH ---------------- */
    Player.prototype.onCollideH = function () {
        /* Dash 撞墙：前方若蹲着能过就蹲下滑进去；否则 4px 角修正 */
        if (this.State === StDash) {
            if (this.onGround && this.Speed.x !== 0) {
                var sx0 = Math.sign(this.Speed.x);
                if (this.canUnDuckAt(this.x + sx0) || this.h === this.duckH) {
                    this.Ducking = true; this.setDuck();
                    return;
                }
            }
            if (this.Speed.y === 0 && this.Speed.x !== 0) {
                var sx = Math.sign(this.Speed.x);
                for (var i = 1; i <= C.DashCornerCorrection; i++) {
                    for (var j = 1; j >= -1; j -= 2) {
                        if (!this.map.overlaps(this.x + sx, this.y + i * j, this.w, this.h) &&
                            !this.map.overlaps(this.x + sx, this.y + i * j - j, this.w, this.h)) {
                            this.y += i * j; this.x += sx;
                            return;
                        }
                    }
                }
            }
        }
        /* 墙速保留（WallSpeedRetention）：贴墙 0.06s 内记住撞墙前速度，方便墙跳 */
        if (this.wallSpeedRetentionTimer <= 0) {
            this.wallSpeedRetained = this.Speed.x;
            this.wallSpeedRetentionTimer = C.WallSpeedRetentionTime;
        }
        this.Speed.x = 0;
        this.dashAttackTimer = 0;
    };

    /* 蹲下 / 站起时改 hitbox，脚底位置不动 */
    Player.prototype.setDuck = function () {
        if (this.Ducking) {
            if (this.h === this.duckH) return;
            this.y += this.h - this.duckH;
            this.h = this.duckH;
        } else {
            if (this.h === STAND_H) return;
            var grow = STAND_H - this.h;
            if (this.map.overlaps(this.x, this.y - grow, this.w, grow)) {
                this.Ducking = true;              /* 头顶有东西，钻不出来 */
                return;
            }
            this.y -= grow;
            this.h = STAND_H;
        }
    };

    /* ---------------- 每帧更新（顺序对齐 Player.Update） ---------------- */
    Player.prototype.update = function (dt, input) {
        if (this.dead) { this.deadTimer -= dt; return; }
        this.input = input;
        dt = Math.min(dt, 1 / 30);
        this.events.length = 0;
        this.dashJustStarted = false;
        this.wallBoost = null;

        var inp = input;
        var moveY = inp.y;

        /* forceMove：墙跳后的短暂锁向（原版在状态机之前先算 moveX） */
        if (this.forceMoveXTimer > 0) {
            this.forceMoveXTimer -= dt;
            this.moveX = this.forceMoveX;
        } else {
            this.moveX = inp.x;
        }
        var moveX = this.moveX;

        /* 地面判定：原版在状态机之前用「脚下 1px 有实心 && Speed.Y>=0」 */
        this.onGround = (this.Speed.y >= 0) && (this.solid(this.x, this.y + this.h, this.w, 1) || this.onewayGround());

        /* ---- 计时器 ---- */
        if (this.dashCooldownTimer > 0) this.dashCooldownTimer -= dt;
        if (this.dashRefillCooldownTimer > 0) this.dashRefillCooldownTimer -= dt;
        if (this.dashAttackTimer > 0) this.dashAttackTimer -= dt;
        if (this.varJumpTimer > 0) this.varJumpTimer -= dt;
        if (this.autoJumpTimer > 0) {
            if (this.autoJump) {
                this.autoJumpTimer -= dt;
                if (this.autoJumpTimer <= 0) this.autoJump = false;
            } else {
                this.autoJumpTimer = 0;
            }
        }

        /* 墙面滑降计时：只在「上一帧真的在滑」时递减 */
        if (this.wallSlideDir !== 0) {
            this.wallSlideTimer = Math.max(0, this.wallSlideTimer - dt);
            this.wallSlideDir = 0;
        }

        /* WallBoost：爬跳后 0.2s 内朝墙推，补 130 水平速度 + 27.5 体力 */
        if (this.wallBoostTimer > 0) {
            this.wallBoostTimer -= dt;
            if (moveX === this.wallBoostDir) {
                this.Speed.x = 130 * moveX;
                this.Stamina += C.ClimbJumpCost;
                this.wallBoostTimer = 0;
            }
        }

        /* 落地回体力 / 重置滑降（爬墙状态除外） */
        if (this.onGround && this.State !== StClimb) {
            this.autoJump = false;
            this.Stamina = C.ClimbMaxStamina;
            this.wallSlideTimer = C.WallSlideTime;
        }

        /* 落地缓冲 0.1s；离地后开始倒数 */
        if (this.onGround) this.jumpGraceTimer = C.JumpGraceTime;
        else if (this.jumpGraceTimer > 0) this.jumpGraceTimer -= dt;

        /* 冲刺补满 */
        if (this.dashRefillCooldownTimer <= 0 && this.onGround && this.Dashes < this.maxDashes) {
            this.Dashes = this.maxDashes;
        }

        /* Facing 必须在状态机之前按输入更新 */
        if (moveX !== 0 && this.State !== StClimb) this.Facing = moveX;

        /* ---- 风区 / 传送带 / 水：先按物件拿环境量 ---- */
        var ents = this.map.entities || [];
        var windBox = entAt(ents, this.x, this.y, this.w, this.h, 'wind');
        this.wind = windBox ? { x: windBox.fx, y: windBox.fy } : { x: 0, y: 0 };
        if (windBox) {
            /* 风区：把速度往「风的目标漂移速度」拉（fx/fy 单位 = 100px/s 的倍数） */
            var wm = C.WindMultiplier;
            this.Speed.x = app(this.Speed.x, this.wind.x * 100 * wm, 1200 * dt);
            this.Speed.y = app(this.Speed.y, this.wind.y * 100 * wm, 1200 * dt);
        }
        var conv = entAt(ents, this.x + 1, this.y + this.h - 3, this.w - 2, 4, 'conveyor');
        if (conv && this.onGround) {
            this.x += conv.dir * conv.speed * dt;
        }
        var inWater = entAt(ents, this.x, this.y, this.w, this.h, 'water');
        if (inWater && this.State !== StSwim && this.State !== StDream && this.State !== StFly) this.swimBegin();

        /* 抓着的箱子跟着动 / 松手丢出去 */
        this.updateHeld(dt);

        /* ---- 状态机：只算 Speed ---- */
        if (this.State === StDash) this.DashUpdate(dt, moveX, moveY, !!inp.jumpPressed);
        else if (this.State === StClimb) this.ClimbUpdate(dt, moveX, moveY, !!inp.jumpPressed);
        else if (this.State === StSwim) this.swimUpdate(dt, moveX, moveY, !!inp.jumpPressed);
        else if (this.State === StDream) this.dreamUpdate(dt);
        else if (this.State === StFly) this.starFlyUpdate(dt, moveX, moveY, !!inp.jumpPressed);
        else this.NormalUpdate(dt, moveX, moveY, !!inp.jumpPressed);

        /* 水平冲刺贴地 3px 内吸地（DashVFloorSnapDist） */
        if (!this.onGround && this.State === StDash && this.DashDir.y === 0 &&
            this.map.overlaps(this.x, this.y + C.DashVFloorSnapDist, this.w, this.h)) {
            this.moveV(C.DashVFloorSnapDist);
        }

        /* ---- 位移 ---- */
        this.moveH(this.Speed.x * dt);
        this.moveV(this.Speed.y * dt);

        /* 游泳时不许自己“浮出水面”，想出去必须按跳（原版水里也出不去） */
        if (this.State === StSwim) {
            var wtr = entAt(this.map.entities || [], this.x, this.y + 2, this.w, 4, 'water');
            if (wtr && this.y < wtr.y) { this.y = wtr.y; if (this.Speed.y < 0) this.Speed.y = 0; }
        }

        /* 下落中自动起身（原版：Speed.Y>0 && !onGround && jumpGraceTimer<=0） */
        if (this.Speed.y > 0 && !this.onGround && this.jumpGraceTimer <= 0 && this.Ducking && this.canUnDuck()) {
            this.Ducking = false;
            this.setDuck();
        }

        /* 帧末刷新地面状态 + 落地事件 */
        var nowGround = this.solid(this.x, this.y + this.h, this.w, 1) || this.onewayGround();
        this.landedThisFrame = nowGround && !this.onGround;
        this.onGround = nowGround;

        /* 爬墙时贴住墙（原版 ClimbBegin 里那段 Position += Facing） */
        if (this.State === StClimb) this.snapToWall();

        /* Wall Speed Retention：反向即取消；前方无墙则把速度还回去后立刻结束 */
        if (this.wallSpeedRetentionTimer > 0) {
            if (Math.sign(this.Speed.x) === -Math.sign(this.wallSpeedRetained)) {
                this.wallSpeedRetentionTimer = 0;
            } else if (!this.touchWall(Math.sign(this.wallSpeedRetained) || 1)) {
                this.Speed.x = this.wallSpeedRetained;
                this.wallSpeedRetentionTimer = 0;
            } else {
                this.wallSpeedRetentionTimer -= dt;
            }
        }

        /* 掉出世界底面即死 */
        if (this.y > this.map.ph - 8) this.kill('fall');

        for (var t = 0; t < this.trail.length; t++) this.trail[t].a -= dt * 3.6;
        if (this.trail.length > 7) this.trail.splice(0, this.trail.length - 7);
        this.updateHair(dt);
        this.squish += (1 - this.squish) * Math.min(1, dt * 14);
    };

    Player.prototype.snapToWall = function () {
        if (!this.touchWall(this.Facing)) {
            this.x += this.Facing;
            if (this.map.overlaps(this.x, this.y, this.w, this.h)) this.x -= this.Facing;
        }
    };

    /* ---------------- NormalUpdate（对齐 Player.cs 2830 起） ---------------- */
    Player.prototype.NormalUpdate = function (dt, moveX, moveY, jumpPressed) {
        var inp = this.input;
        this.State = StNormal;

        /* 抓墙 → Climb */
        if (inp.grab && !this.Ducking && !this.isTired()) {
            if (this.Speed.y >= 0 && Math.sign(this.Speed.x) !== -this.Facing) {
                if (this.climbCheck(this.Facing)) {
                    this.Ducking = false;
                    this.State = StClimb; this.climbBegin();
                    return;
                }
                if (moveY < 1) {
                    for (var i = 1; i <= C.ClimbUpCheckDist; i++) {
                        if (!this.map.overlaps(this.x, this.y - i, this.w, this.h) && this.climbCheck(this.Facing, -i)) {
                            this.y -= i;
                            this.Ducking = false;
                            this.State = StClimb; this.climbBegin();
                            return;
                        }
                    }
                }
            }
        }

        /* 蹲冲（自定义键，默认 X） */
        if (inp.demoPressed && this.Dashes > 0 && this.dashCooldownTimer <= 0) {
            this.demoDash();
            return;
        }

        /* 冲刺 */
        if (this.Dashes > 0 && this.dashCooldownTimer <= 0 && inp.dashPressed) {
            this.dashAttackTimer = 0;
            this.StartDash(moveX, moveY);
            return;
        }

        /* 蹲下 / 起身 */
        if (this.Ducking) {
            if (this.onGround && moveY !== 1) {
                if (this.canUnDuck()) {
                    this.Ducking = false;
                    this.setDuck();
                    this.squish = 1.2;
                } else if (this.Speed.x === 0) {
                    /* DuckCorrect：头顶卡住时左右挪 ≤4px 找空位站起来 */
                    for (var j = 4; j > 0; j--) {
                        if (this.canUnDuckAt(this.x + j)) {
                            this.moveH(C.DuckCorrectSlide * dt);
                            if (this.canUnDuck()) { this.Ducking = false; this.setDuck(); }
                            break;
                        }
                        if (this.canUnDuckAt(this.x - j)) {
                            this.moveH(-C.DuckCorrectSlide * dt);
                            if (this.canUnDuck()) { this.Ducking = false; this.setDuck(); }
                            break;
                        }
                    }
                }
            }
        } else if (this.onGround && moveY === 1 && this.Speed.y >= 0) {
            this.Ducking = true; this.setDuck();
            this.squish = 0.7;
        }

        /* 水平 */
        if (this.Ducking && this.onGround) {
            this.Speed.x = app(this.Speed.x, 0, C.DuckFriction * (MOD('ice') ? 0.25 : 1) * dt);
        } else {
            var mult = this.onGround ? 1 : C.AirMult;
            var max = (this.holding ? C.HoldingMaxRun : C.MaxRun) * MOD('runMult');
            if (Math.abs(this.Speed.x) > max && Math.sign(this.Speed.x) === moveX) {
                this.Speed.x = app(this.Speed.x, max * moveX, C.RunReduce * mult * dt);
            } else {
                this.Speed.x = app(this.Speed.x, max * moveX, C.RunAccel * (MOD('ice') ? 0.3 : 1) * mult * dt);
            }
        }

        /* 垂直 */
        {
            /* 下坠上限（Fast Fall） */
            if (moveY === 1 && this.Speed.y >= this.maxFall) {
                this.maxFall = app(this.maxFall, C.FastMaxFall, C.FastMaxAccel * dt);
            } else {
                this.maxFall = app(this.maxFall, C.MaxFall, C.FastMaxAccel * dt);
            }

            if (!this.onGround) {
                var target = this.maxFall;

                /* 贴墙滑降：上限按 wallSlideTimer/1.2 从 160 插值到 20 */
                if ((moveX === this.Facing || (moveX === 0 && inp.grab)) && moveY !== 1) {
                    if (this.Speed.y >= 0 && this.wallSlideTimer > 0 &&
                        this.climbBoundsCheck(this.Facing) && this.touchWall(this.Facing) && this.canUnDuck()) {
                        this.Ducking = false; this.setDuck();
                        this.wallSlideDir = this.Facing;
                    }
                    if (this.wallSlideDir !== 0) {
                        target = C.MaxFall + (C.WallSlideStartMax - C.MaxFall) * (this.wallSlideTimer / C.WallSlideTime);
                        if (this.wallSlideTimer / C.WallSlideTime > 0.65) {
                            this.particles.spawn(
                                this.x + (this.Facing > 0 ? this.w : 0), this.y + 3,
                                -this.Facing * 8, 8, 0.22, C.PAL.dust, 1);
                        }
                    }
                }

                var gravMult = (Math.abs(this.Speed.y) < C.HalfGravThreshold && (inp.jump || this.autoJump)) ? 0.5 : 1;
                this.Speed.y = app(this.Speed.y, target, C.Gravity * MOD('gravity') * gravMult * dt);
            }

            /* 变量跳跃：按住跳就把上升速度钳回 varJumpSpeed */
            if (this.varJumpTimer > 0) {
                if (this.autoJump || inp.jump) this.Speed.y = Math.min(this.Speed.y, this.varJumpSpeed);
                else this.varJumpTimer = 0;
            }

            /* 起跳：按下边沿 + 0.1s 落地缓冲 */
            if (jumpPressed) {
                if (this.jumpGraceTimer > 0) {
                    this.Jump();
                } else if (this.canUnDuck()) {
                    if (this.wallJumpCheck(1)) {
                        if (this.Facing === 1 && inp.grab && this.Stamina > 0) this.ClimbJump();
                        else if (this.dashAttackTimer > 0 && this.DashDir.x === 0 && this.DashDir.y === -1) this.SuperWallJump(-1);
                        else this.WallJump(-1);
                    } else if (this.wallJumpCheck(-1)) {
                        if (this.Facing === -1 && inp.grab && this.Stamina > 0) this.ClimbJump();
                        else if (this.dashAttackTimer > 0 && this.DashDir.x === 0 && this.DashDir.y === -1) this.SuperWallJump(1);
                        else this.WallJump(1);
                    }
                }
            }
        }

        /* 跑动扬尘 */
        if (this.onGround && Math.abs(this.Speed.x) > 60) {
            this.runTimer += dt;
            if (this.runTimer > 0.16) {
                this.runTimer = 0;
                this.particles.spawn(this.x + 4, this.y + this.h - 1, -this.Speed.x * 0.15, -10, 0.28, C.PAL.dust, 1);
            }
        }
    };

    /* ---------------- Jump 系列 ---------------- */
    Player.prototype.Jump = function () {
        this.jumpGraceTimer = 0;
        this.varJumpTimer = C.VarJumpTime;
        this.autoJump = false;
        this.dashAttackTimer = 0;
        this.wallSlideTimer = C.WallSlideTime;
        this.wallBoostTimer = 0;
        this.Speed.x += C.JumpHBoost * this.moveX;
        this.Speed.y = C.JumpSpeed * (MOD('springy') ? 1.35 : 1);
        this.addLift();
        this.varJumpSpeed = this.Speed.y;
        this.squish = 1.4;
        this.particles.burst(this.x + 4, this.y + this.h, 5, 20, C.PAL.dust);
        this.events.push('jump');
    };

    Player.prototype.SuperJump = function () {
        this.jumpGraceTimer = 0;
        this.varJumpTimer = C.VarJumpTime;
        this.autoJump = false;
        this.dashAttackTimer = 0;
        this.wallSlideTimer = C.WallSlideTime;
        this.wallBoostTimer = 0;
        this.Speed.x = C.SuperJumpH * this.Facing;
        this.Speed.y = C.SuperJumpSpeed;
        this.addLift();
        if (this.Ducking) {
            this.Ducking = false; this.setDuck();
            this.Speed.x *= C.DuckSuperJumpXMult;
            this.Speed.y *= C.DuckSuperJumpYMult;
        }
        this.varJumpSpeed = this.Speed.y;
        this.squish = 1.4;
        this.particles.burst(this.x + 4, this.y + this.h, 9, 30, C.PAL.crystal);
        this.events.push('super');
    };

    Player.prototype.WallJump = function (dir) {
        this.Ducking = false; this.setDuck();
        this.jumpGraceTimer = 0;
        this.varJumpTimer = C.VarJumpTime;
        this.autoJump = false;
        this.dashAttackTimer = 0;
        this.wallSlideTimer = C.WallSlideTime;
        this.wallBoostTimer = 0;
        if (this.moveX !== 0) {
            this.forceMoveX = dir;
            this.forceMoveXTimer = C.WallJumpForceTime;
        }
        this.Speed.x = C.WallJumpHSpeed * dir;
        this.Speed.y = C.JumpSpeed;
        this.addLift();
        this.varJumpSpeed = this.Speed.y;
        this.squish = 1.35;
        this.particles.burst(this.x + (dir > 0 ? 0 : 8), this.y + this.h / 2, 6, 26, C.PAL.dust);
        this.events.push('walljump');
    };

    Player.prototype.SuperWallJump = function (dir) {
        this.Ducking = false; this.setDuck();
        this.jumpGraceTimer = 0;
        this.varJumpTimer = C.SuperWallJumpVarTime;
        this.autoJump = false;
        this.dashAttackTimer = 0;
        this.wallSlideTimer = C.WallSlideTime;
        this.wallBoostTimer = 0;
        this.Speed.x = C.SuperWallJumpH * dir;
        this.Speed.y = C.SuperWallJumpSpeed;
        this.addLift();
        this.varJumpSpeed = this.Speed.y;
        this.squish = 1.35;
        this.particles.burst(this.x + (dir > 0 ? 0 : 8), this.y + this.h / 2, 9, 30, C.PAL.crystal);
        this.events.push('superwall');
    };

    Player.prototype.ClimbJump = function () {
        if (!this.onGround) this.Stamina -= C.ClimbJumpCost;
        this.Jump();
        if (this.moveX === 0) {
            this.wallBoostDir = -this.Facing;
            this.wallBoostTimer = C.ClimbJumpBoostTime;
        }
        this.events.push('climbjump');
    };

    /* 蹲冲（duck dash）：蹲下 hitbox 6 高，朝面向冲 0.15s / 240，用来钻一格高的缝 */
    Player.prototype.demoDash = function () {
        if (this.Dashes <= 0 || this.dashCooldownTimer > 0) return false;
        if (!this.onGround && this.Ducking && this.canUnDuck()) { this.Ducking = false; this.setDuck(); }
        this.StartDash(this.Facing, 0, true);
        this.events.push('demodash');
        return true;
    };

    /* ---------------- StartDash（DashBegin + DashCoroutine 起手部分） ---------------- */
    Player.prototype.StartDash = function (moveX, moveY, demo) {
        var dirX = moveX, dirY = moveY;
        if (!dirX && !dirY) dirX = this.Facing;

        this.dashStartedOnGround = this.onGround;
        this.dashCooldownTimer = C.DashCooldown;
        this.dashRefillCooldownTimer = C.DashRefillCooldown;
        this.wallSlideTimer = C.WallSlideTime;
        this.dashAttackTimer = C.DashAttackTime;
        this.beforeDashSpeed = { x: this.Speed.x, y: this.Speed.y };
        if (!MOD('infDash')) this.Dashes--;

        /* DashBegin：空中蹲着且能起身就起身，否则下按 / 蹲冲就蹲下（hitbox 变 6 高） */
        if (!this.onGround && this.Ducking && this.canUnDuck()) {
            this.Ducking = false; this.setDuck();
        } else if (!this.Ducking && (demo || moveY === 1)) {
            this.Ducking = true; this.setDuck();
        }

        this.State = StDash;
        this.dashJustStarted = true;
        this.dashTimer = C.DashTime;
        this.trail = [];

        /* 速度只在起手设一次；之后撞墙会归零，不会每帧硬顶 */
        var nx = dirX * C.DashSpeed, ny = dirY * C.DashSpeed;
        if (Math.sign(this.beforeDashSpeed.x) === Math.sign(nx) && Math.abs(this.beforeDashSpeed.x) > Math.abs(nx)) {
            nx = this.beforeDashSpeed.x;
        }
        this.Speed.x = nx; this.Speed.y = ny;
        this.DashDir = { x: dirX, y: dirY };
        if (dirX !== 0) this.Facing = Math.sign(dirX);

        /* Dash Slide：地面 + 斜下 → 蹲着滑，速度 ×1.2 */
        if (this.onGround && this.DashDir.x !== 0 && this.DashDir.y > 0 && this.Speed.y > 0) {
            this.DashDir.x = Math.sign(this.DashDir.x);
            this.DashDir.y = 0;
            this.Speed.y = 0;
            this.Speed.x *= C.DodgeSlideSpeedMult;
            this.Ducking = true; this.setDuck();
        }

        /* 冲刺方向前方是梦境块 → 直接进 DreamDash（穿过并补满） */
        var dream = this.dreamAhead(dirX, dirY);
        if (dream) {
            this.startDreamDash(dirX, dirY, dream);
            return;
        }

        this.squish = 0.65;
        this.particles.burst(this.x + 4, this.y + this.h / 2, 14, 55, C.PAL.crystal);
        this.events.push('dash');
    };

    Player.prototype.DashUpdate = function (dt, moveX, moveY, jumpPressed) {
        var inp = this.input;
        var straightUp = Math.abs(this.DashDir.x) <= 0.2 && this.DashDir.y <= -0.75;
        var flat = Math.abs(this.DashDir.y) < 0.1;

        /* 冲刺中按跳（原版顺序）：纯上冲 → 超级墙跳；水平冲刺贴地 → 超级跳；其余 → 墙跳 */
        if (straightUp) {
            if (jumpPressed && this.canUnDuck()) {
                if (this.wallJumpCheck(1)) {
                    this.SuperWallJump(-1);
                    this.State = StNormal; return;
                }
                if (this.wallJumpCheck(-1)) {
                    this.SuperWallJump(1);
                    this.State = StNormal; return;
                }
            }
        } else if (jumpPressed) {
            if (flat && this.canUnDuck() && this.jumpGraceTimer > 0) {
                this.SuperJump();
                this.State = StNormal; return;
            }
            if (this.canUnDuck()) {
                if (this.wallJumpCheck(1)) {
                    if (this.Facing === 1 && inp.grab && this.Stamina > 0) this.ClimbJump();
                    else this.WallJump(-1);
                    this.State = StNormal; return;
                }
                if (this.wallJumpCheck(-1)) {
                    if (this.Facing === -1 && inp.grab && this.Stamina > 0) this.ClimbJump();
                    else this.WallJump(1);
                    this.State = StNormal; return;
                }
            }
        }

        /* 冲刺期间不再重设速度：撞墙归零就停，滑下就滑下 */
        this.trail.push({ x: this.x, y: this.y, a: 1 });

        this.dashTimer -= dt;
        if (this.dashTimer <= 0) {
            this.trail.push({ x: this.x, y: this.y, a: 1 });
            this.autoJump = true; this.autoJumpTimer = 0;
            if (this.DashDir.y <= 0) {
                this.Speed.x = this.DashDir.x * C.EndDashSpeed;
                this.Speed.y = this.DashDir.y * C.EndDashSpeed;
            }
            if (this.Speed.y < 0) this.Speed.y *= C.EndDashUpMult;
            this.State = StNormal;
            this.events.push('dashend');
        }
    };

    /* ---------------- ClimbUpdate（对齐 Player.cs 3238 起） ---------------- */
    Player.prototype.climbBegin = function () {
        this.autoJump = false;
        this.Speed.x = 0;
        this.Speed.y *= C.ClimbGrabYMult;
        this.wallSlideTimer = C.WallSlideTime;
        this.climbNoMoveTimer = C.ClimbNoMoveTime;
        this.wallBoostTimer = 0;
        this.lastClimbMove = 0;
        this.events.push('grab');
    };

    /* 爬到墙顶继续按上：自动翻上平台 */
    Player.prototype.climbHop = function () {
        this.Speed.x = this.Facing * C.ClimbHopX;
        this.Speed.y = Math.min(this.Speed.y, C.ClimbHopY);
        this.forceMoveX = 0;
        this.forceMoveXTimer = C.ClimbHopForceTime;
        this.events.push('climbhop');
    };

    Player.prototype.climbUpdate = function (dt, moveX, moveY, jumpPressed) {
        this.climbNoMoveTimer -= dt;
        var inp = this.input;

        if (this.onGround) this.Stamina = C.ClimbMaxStamina;

        /* 墙跳 / 攀爬跳 */
        if (jumpPressed && (!this.Ducking || this.canUnDuck())) {
            if (moveX === -this.Facing) this.WallJump(-this.Facing);
            else this.ClimbJump();
            this.State = StNormal;
            return;
        }

        /* 冲刺 */
        if (this.Dashes > 0 && this.dashCooldownTimer <= 0 && inp.dashPressed) {
            this.dashAttackTimer = 0;
            this.StartDash(moveX, moveY);
            return;
        }

        /* 松手脱墙 */
        if (!inp.grab) { this.State = StNormal; this.events.push('letgo'); return; }

        /* 墙没了（爬过边缘）：还在上升就翻上去 */
        if (!this.touchWall(this.Facing)) {
            this.State = StNormal;
            if (this.Speed.y < 0) this.climbHop();
            return;
        }

        /* 攀爬速度 */
        var target = 0, trySlip = false;
        if (this.climbNoMoveTimer <= 0) {
            if (moveY === -1) {
                target = C.ClimbUpSpeed;
                if (this.map.overlaps(this.x, this.y - 1, this.w, this.h)) {
                    if (this.Speed.y < 0) this.Speed.y = 0;
                    target = 0; trySlip = true;
                } else if (this.slipCheck(0)) {
                    /* 手已高过墙顶：直接翻上去，而不是原地打滑 */
                    this.climbHop();
                    this.State = StNormal;
                    return;
                }
            } else if (moveY === 1) {
                target = C.ClimbDownSpeed;
                if (this.onGround) { if (this.Speed.y > 0) this.Speed.y = 0; target = 0; }
                else this.particles.spawn(this.x + (this.Facing > 0 ? 8 : 0), this.y + 4, -this.Facing * 6, 6, 0.25, C.PAL.dust, 1);
            } else {
                trySlip = true;
            }
        } else {
            trySlip = true;
        }
        this.lastClimbMove = Math.sign(target);

        /* 手在边缘之上又没有下按 → 打滑 */
        if (trySlip && this.slipCheck(0)) target = C.ClimbSlipSpeed;

        this.Speed.y = app(this.Speed.y, target, C.ClimbAccel * dt);

        /* 向下限位 */
        if (moveY !== 1 && this.Speed.y > 0 &&
            !this.map.overlaps(this.x + this.Facing, this.y + this.h, 1, 1)) {
            this.Speed.y = 0;
        }

        /* 体力 */
        if (this.climbNoMoveTimer <= 0) {
            if (this.lastClimbMove === -1) this.Stamina -= C.ClimbUpCost * dt;
            else if (this.lastClimbMove === 0) this.Stamina -= C.ClimbStillCost * dt;
        }
        if (this.Stamina <= 0) { this.State = StNormal; this.events.push('tired'); }

        this.Speed.x = 0;
    };
    Player.prototype.ClimbUpdate = function (dt, moveX, moveY, jumpPressed) {
        return this.climbUpdate(dt, moveX, moveY, jumpPressed);
    };

    /* ---------------- 弹簧（Player.Bounce 语义） ---------------- */
    Player.prototype.bounce = function (speed) {
        this.State = StNormal;
        this.jumpGraceTimer = 0;
        this.varJumpTimer = C.SpringVarJumpTime;
        this.autoJump = true;
        this.autoJumpTimer = C.BounceAutoJumpTime;
        this.dashAttackTimer = 0;
        this.wallSlideTimer = C.WallSlideTime;
        this.wallBoostTimer = 0;
        this.Dashes = this.maxDashes;
        this.Stamina = C.ClimbMaxStamina;
        this.Speed.y = speed;
        this.varJumpSpeed = speed;
        this.squish = 1.5;
        this.events.push('bounce');
    };

    /* ---------------- 死亡 / 重生 ---------------- */
    Player.prototype.kill = function (reason) {
        if (this.dead) return;
        this.dead = true;
        this.deadTimer = 0.55;
        this.deadReason = reason || 'spike';
        this.particles.burst(this.x + 4, this.y + 4, 22, 70, C.PAL.hair);
        this.events.push('death');
    };

    Player.prototype.respawn = function () {
        this.dead = false;
        this.reset();
    };

    /* 头发：发根在头顶，后 4 段用固定段长跟随 */
    Player.prototype.updateHair = function (dt) {
        var headX = this.x + (this.Facing > 0 ? 5.5 : 2.5);
        var headY = this.y + 1.5;
        this.hair[0].x = headX; this.hair[0].y = headY;
        for (var i = 1; i < this.hair.length; i++) {
            var prev = this.hair[i - 1], cur = this.hair[i];
            cur.x += (-this.Facing * 18 + this.Speed.x * 0.06) * dt;
            cur.y += (12 + this.Speed.y * 0.05) * dt;
            var dx = prev.x - cur.x, dy = prev.y - cur.y;
            var d = Math.sqrt(dx * dx + dy * dy) || 1;
            var maxD = 2.2;
            if (d > maxD) {
                cur.x = prev.x - (dx / d) * maxD;
                cur.y = prev.y - (dy / d) * maxD;
            }
        }
    };


    /* ---------------- DreamBlock（Player.cs 状态 9） ---------------- */
    Player.prototype.dreamAhead = function (dirX, dirY) {
        var ents = this.map.entities || [];
        if (!Celeste.entityAt) return null;
        var px = this.x + dirX * 3, py = this.y + dirY * 3;
        return entAt(ents, px, py, this.w, this.h, 'dream');
    };
    Player.prototype.inDreamBlock = function () {
        var ents = this.map.entities || [];
        return Celeste.entityAt && entAt(ents, this.x + 1, this.y + 1, this.w - 2, this.h - 2, 'dream');
    };
    Player.prototype.startDreamDash = function (dirX, dirY, block) {
        var dx = dirX, dy = dirY;
        if (!dx && !dy) dx = this.Facing;
        this.State = StDream;
        this.dreamDir = { x: dx, y: dy };
        this.dreamTimer = 0;
        this.dashAttackTimer = C.DashAttackTime;
        this.dashCooldownTimer = C.DashCooldown;
        this.dashRefillCooldownTimer = C.DashRefillCooldown;
        this.wallSlideTimer = C.WallSlideTime;
        this.Speed.x = dx * C.DreamDashSpeed;
        this.Speed.y = dy * C.DreamDashSpeed;
        if (dx !== 0) this.Facing = Math.sign(dx);
        if (block) block.wiggle = 1;
        this.trail = [];
        this.events.push('dreamstart');
    };
    Player.prototype.dreamUpdate = function (dt) {
        this.dreamTimer += dt;
        this.Speed.x = this.dreamDir.x * C.DreamDashSpeed;
        this.Speed.y = this.dreamDir.y * C.DreamDashSpeed;
        this.trail.push({ x: this.x, y: this.y, a: 1 });

        /* 完全离开梦境块且已过最短时长 → 结束，补满冲刺与体力 */
        if (this.dreamTimer > 0.05) {
            var inside = this.inDreamBlock();
            var near = this.dreamAhead(this.dreamDir.x, this.dreamDir.y);
            if (!inside && !near) {
                this.State = StNormal;
                this.Dashes = this.maxDashes;
                this.Stamina = C.ClimbMaxStamina;
                this.dashRefillCooldownTimer = C.DashRefillCooldown;
                this.Speed.x = this.dreamDir.x * C.EndDashSpeed;
                this.Speed.y = this.dreamDir.y * C.EndDashSpeed;
                if (this.Speed.y < 0) this.Speed.y *= C.EndDashUpMult;
                this.autoJump = true;
                this.events.push('dreamend');
            }
        }
    };

    /* ---------------- Water（Player.cs 状态 3） ---------------- */
    Player.prototype.swimBegin = function () {
        this.State = StSwim;
        if (this.Speed.y > 0) this.Speed.y *= 0.5;
        this.Stamina = C.ClimbMaxStamina;
        this.Ducking = false;
        this.setDuck();
        this.events.push('water');
    };
    Player.prototype.swimUpdate = function (dt, moveX, moveY, jumpPressed) {
        var ents = this.map.entities || [];
        var w = Celeste.entityAt && entAt(ents, this.x, this.y, this.w, this.h, 'water');
        if (!w) { this.State = StNormal; return; }

        if (this.canUnDuck()) { this.Ducking = false; this.setDuck(); }

        /* 水里也能冲刺 / 抓墙 */
        if (this.Dashes > 0 && this.dashCooldownTimer <= 0 && this.input.dashPressed) {
            this.StartDash(moveX, moveY);
            return;
        }
        if (jumpPressed && this.jumpGraceTimer > 0) this.Jump();

        var vx = moveX, vy = moveY;
        var maxH = C.WaterSpeedUnder;
        if (Math.abs(this.Speed.x) > maxH && Math.sign(this.Speed.x) === moveX) {
            this.Speed.x = app(this.Speed.x, maxH * vx, 400 * dt);
        } else {
            this.Speed.x = app(this.Speed.x, maxH * vx, 600 * dt);
        }
        /* 无纵向输入时自动上浮（原版水里会慢慢浮到水面），有输入按方向划水 */
        if (vy === 0) {
            this.Speed.y = app(this.Speed.y, -C.WaterSpeed, 300 * dt);
        } else {
            this.Speed.y = app(this.Speed.y, C.WaterSpeedUnder * vy, 500 * dt);
        }
        /* 快到水面时减速上浮并允许跳出水面 */
        var surf = w.surface != null ? w.surface : w.y;
        if (this.y + 4 < surf + 6) {
            this.Speed.y = app(this.Speed.y, -20, 400 * dt);
            if (jumpPressed) {
                this.Speed.y = C.WaterSurfaceJump;
                this.varJumpSpeed = this.Speed.y;
                this.varJumpTimer = C.VarJumpTime;
                this.autoJump = true; this.autoJumpTimer = 0.2;
            }
        }
    };

    /* ---------------- StarFly（Player.cs 状态 19） ---------------- */
    Player.prototype.startStarFly = function () {
        if (this.State === StFly) return false;
        this.State = StFly;
        this.starFlyTimer = C.StarFlyTimer;
        this.starFlySpeed = 0;
        this.jumpGraceTimer = 0;
        this.Dashes = this.maxDashes;
        this.Stamina = C.ClimbMaxStamina;
        this.events.push('fly');
        return true;
    };
    Player.prototype.starFlyUpdate = function (dt, moveX, moveY, jumpPressed) {
        this.starFlyTimer -= dt;
        if (this.starFlyTimer <= 0 || this.onGround) {
            this.State = StNormal;
            this.events.push('flyend');
            return;
        }
        var dx = moveX, dy = moveY;
        if (!dx && !dy) { dx = this.Facing; dy = 0; }
        this.starFlySpeed = app(this.starFlySpeed, C.StarFlySpeed, C.StarFlySpeed * 4 * dt);
        this.Speed.x = app(this.Speed.x, dx * this.starFlySpeed, 1400 * dt);
        this.Speed.y = app(this.Speed.y, dy * this.starFlySpeed, 1400 * dt);
        if (this.Speed.x !== 0) this.Facing = Math.sign(this.Speed.x);
        this.trail.push({ x: this.x, y: this.y, a: 1 });
    };

    /* ---------------- Holding（Player.cs 状态 8 的简化：搬箱子） ---------------- */
    Player.prototype.tryPickup = function (box) {
        if (this.holding) return false;
        box.held = true; box.vx = 0; box.vy = 0;
        this.holding = box;
        this.events.push('pickup');
        return true;
    };
    Player.prototype.updateHeld = function (dt) {
        var h = this.holding;
        if (!h) return;
        if (!this.input || !this.input.grab) {
            /* 松手：朝面向扔出去 */
            h.held = false;
            h.vx = this.Facing * 120 + this.Speed.x * 0.4;
            h.vy = -80;
            this.holding = null;
            this.events.push('throw');
            return;
        }
        h.x = this.x + (this.w - h.w) / 2;
        h.y = this.y - h.h + (this.Ducking ? 0 : -1);
        if (this.Speed.y < 0) h.y -= 1;
        h.rest = false;
    };

    Player.prototype.rect = function () { return { x: this.x, y: this.y, w: this.w, h: this.h }; };

})();