// 游戏主控制器（Cocos Creator 3.x 组件）
// 核心循环（策划书 §2）：observe → plan → charge → sprint → resolve
// 表现层是 3D 斜俯视；物理层是 core/ 里的 2D 侧视平面，数值共用。
// 注意：正式 3D 角色/场景模型是阶段 A 待办，这里先用锁定立绘 + 占位节点跑通流程。

import { _decorator, Component, Node, input, Input, EventTouch, Vec2, Vec3 } from 'cc';
import { getLevel, validateLevels } from '../core/levels';
import { FIRST_LEVEL } from '../core/first-level';
import { chargeFeedback } from '../core/game-state';
import {
    bounceVelocity, crateBreaks, launchVelocity, platePressed,
    saltAttraction, springImpulse, stepVelocity, terrainFriction,
} from '../core/physics';
import { effectiveStats } from '../core/sheep-data';
import { LevelDef, SheepType, WoolForm, GamePhase, Vec2 as CoreVec2 } from '../core/types';
import { SheepController } from './SheepController';
import { LevelLoader } from './LevelLoader';
import { HUDController } from './HUDController';
import { EffectsController } from './EffectsController';

const { ccclass, property } = _decorator;

@ccclass('GameController')
export class GameController extends Component {
    @property({ type: Node, tooltip: '羊节点（挂 SheepController）' })
    public sheepNode: Node | null = null;

    @property({ type: Node, tooltip: '关卡容器（挂 LevelLoader）' })
    public levelRoot: Node | null = null;

    @property({ type: HUDController, tooltip: 'HUD 控制器' })
    public hud: HUDController | null = null;

    @property({ type: EffectsController, tooltip: '特效控制器（不填就不播占位特效）' })
    public fx: EffectsController | null = null;

    @property({ type: Number, tooltip: '最大拖动距离（逻辑单位），对应蓄力 1.0' })
    public maxPull = 260;

    @property({ type: Boolean, tooltip: '第一关专用场景：勾上后加载 FIRST_LEVEL（任务书 V1.0），不加载 levels.ts 的 L1' })
    public useFirstLevel = false;

    private phase: GamePhase = 'observe';
    private level: LevelDef = getLevel(1);
    private sheepType: SheepType = 'fluffy'; // 首发主角：蓬松羊（策划书 §6）
    private wool: WoolForm = 'fluffy';
    private launches = 0;

    // 本次冲刺里已触发过的机关（与 core/game-state.ts 的 simulateSprint 同一套“只触发一次”规则）
    private usedSprings = new Set<number>();
    private usedCrates = new Set<number>();
    private usedShearing = new Set<number>();
    private plateHit = false;
    private riskWarned = false;

    // 冲刺实时状态
    private vel: CoreVec2 = { x: 0, y: 0 };
    private pos: CoreVec2 = { x: 120, y: 60 };
    private airborne = false;
    private dragStart = new Vec2(0, 0);
    private dragging = false;
    private power = 0;
    private sprintTime = 0;

    onLoad(): void {
        validateLevels();
        // 重试按钮回调：之前 HUDController.bindRetry 定义了但没有任何地方调用，
        // 重试按钮就算建出来也点不动（2026-12-03 审计发现）。这里接上。
        this.hud?.bindRetry(() => this.retry());
        this.loadLevel(1);
        input.on(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.on(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
        input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
        input.on(Input.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
    }

    onDestroy(): void {
        input.off(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.off(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
        input.off(Input.EventType.TOUCH_END, this.onTouchEnd, this);
        input.off(Input.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
    }

    /** 换关（教学前三关，策划书 §7）；第一关专用场景用 FIRST_LEVEL，不走 levels.ts */
    public loadLevel(id: number): void {
        this.level = this.useFirstLevel ? FIRST_LEVEL : getLevel(id);
        this.phase = 'observe';
        this.launches = 0;
        this.pos = { x: this.level.start.x, y: this.level.start.y };
        this.vel = { x: 0, y: 0 };
        this.power = 0;
        this.usedSprings.clear();
        this.usedCrates.clear();
        this.usedShearing.clear();
        this.plateHit = false;
        this.riskWarned = false;
        this.levelRoot?.getComponent(LevelLoader)?.build(this.level);
        this.hud?.showLevel(this.level);
        this.syncSheepNode();
    }

    /** 选羊（三只都有功能：蓬松跳跃 / 犟角突破 / 酷酷闯关） */
    public selectSheep(type: SheepType): void {
        this.sheepType = type;
        this.wool = 'fluffy';
        this.sheepNode?.getComponent(SheepController)?.applySheep(type, this.wool);
        this.hud?.showSheep(type);
    }

    /** 剪毛站切换羊毛形态（策划书 §4：只能在指定位置切换，不能随时无限切） */
    public switchWool(wool: WoolForm): void {
        this.wool = wool;
        this.sheepNode?.getComponent(SheepController)?.applySheep(this.sheepType, wool);
        this.hud?.showWool(wool);
    }

    private onTouchStart(event: EventTouch): void {
        if (this.phase !== 'observe' && this.phase !== 'plan') return;
        const loc = event.getLocation();
        this.dragStart.set(loc.x, loc.y);
        this.dragging = true;
        this.phase = 'charge';
    }

    private onTouchMove(event: EventTouch): void {
        if (!this.dragging || this.phase !== 'charge') return;
        const loc = event.getLocation();
        // 拖动方向是冲刺方向的反方向；拉得越远蓄力越大
        const pull = Math.hypot(loc.x - this.dragStart.x, loc.y - this.dragStart.y);
        const fb = chargeFeedback(pull, this.maxPull);
        this.power = fb.power;
        this.sheepNode?.getComponent(SheepController)?.applyCharge(fb);
        this.hud?.showCharge(fb);
        // 高风险区第一次进：羊毛蓬一下 + 打滑特效（每拉一次只播一次）
        if (fb.risk && !this.riskWarned) {
            this.riskWarned = true;
            this.sheepNode?.getComponent(SheepController)?.onWoolPuff();
            this.fx?.playEffect({ kind: 'charge-shake', x: this.pos.x, y: this.pos.y, intensity: 1, at: 0 });
        }
    }

    private onTouchEnd(event: EventTouch): void {
        if (!this.dragging || this.phase !== 'charge') return;
        this.dragging = false;
        const loc = event.getLocation();
        const pullVec = new Vec2(this.dragStart.x - loc.x, this.dragStart.y - loc.y);
        const len = pullVec.length();
        if (len < 24 || this.power < 0.05) {
            // 拉得太轻：不发射，回待机
            this.phase = 'plan';
            this.power = 0;
            this.sheepNode?.getComponent(SheepController)?.applyCharge(chargeFeedback(0));
            this.hud?.showCharge(chargeFeedback(0));
            return;
        }
        // 冲刺方向 = 拖动方向取反（策划书 §2.1）
        const dir = pullVec.normalize();
        this.vel = launchVelocity(this.power, { x: dir.x, y: dir.y }, this.sheepType, this.wool);
        this.launches += 1;
        this.phase = 'sprint';
        this.sprintTime = 0;
        this.sheepNode?.getComponent(SheepController)?.onLaunch();
        this.hud?.showSprint();
    }

    private onTouchCancel(): void {
        this.dragging = false;
        if (this.phase === 'charge') {
            this.phase = 'plan';
            this.power = 0;
        }
    }

    update(dt: number): void {
        if (this.phase !== 'sprint' || !this.sheepNode) return;
        this.sprintTime += dt;
        const stats = effectiveStats(this.sheepType, this.wool);
        const terrain = this.terrainAt(this.pos.x);
        this.airborne = this.pos.y > 60;
        this.vel = stepVelocity(
            { x: this.vel.x, y: this.vel.y },
            dt,
            terrain.kind,
            terrain.slopeAngle ?? 0,
            this.airborne,
            1 - stats.slip,
        );
        this.pos.x += this.vel.x * dt;
        this.pos.y += this.vel.y * dt;
        // 速度线：冲得够快才画（特效层自己节流）
        const speed = Math.hypot(this.vel.x, this.vel.y);
        if (speed > 650) {
            this.fx?.playEffect({ kind: 'speed-lines', x: this.pos.x, y: this.pos.y, intensity: Math.min(1, speed / 900), at: this.sprintTime });
        }
        // 落地
        if (this.pos.y <= 60 && this.vel.y < 0) {
            const impact = -this.vel.y;
            this.pos.y = 60;
            this.vel.y = -this.vel.y * stats.restitution;
            if (Math.abs(this.vel.y) < 60) this.vel.y = 0;
            this.vel.x *= Math.max(0, 1 - terrainFriction(terrain.kind) * (1 - stats.slip) * dt * 4);
            this.sheepNode.getComponent(SheepController)?.onLand();
            if (impact >= 120) this.fx?.dust(this.pos.x, 60, Math.min(1, impact / 800));
            if (Math.abs(this.vel.x) < 20 && this.vel.y === 0) {
                const atFlag = Math.hypot(this.pos.x - this.level.flag.x, this.pos.y - this.level.flag.y) <= this.level.flagRadius;
                if (atFlag && this.plateOk()) { this.resolve(true); return; }
                if (atFlag) { this.resolve(false, '门没开！先踩一下压力板'); return; }
                this.resolve(false);
                return;
            }
        }
        // 机关（与 core/game-state.ts 的 simulateSprint 同一套规则，表现层同步播特效）
        for (let i = 0; i < this.level.mechanisms.length; i++) {
            const m = this.level.mechanisms[i];
            const dx = this.pos.x - m.x;
            const dy = this.pos.y - m.y;
            const dist = Math.hypot(dx, dy);
            if (m.kind === 'spring' && !this.usedSprings.has(i) && dist < 70 && this.vel.y <= 0) {
                this.usedSprings.add(i);
                const imp = springImpulse(m.angle ?? 90, m.power ?? 700);
                this.vel.x += imp.x;
                this.vel.y = Math.max(this.vel.y, imp.y);
                this.sheepNode.getComponent(SheepController)?.onSpring();
                this.fx?.spring(m.x, 60);
            } else if (m.kind === 'stone' && dist < stats.radius + 30 && this.vel.x > 0) {
                this.vel = bounceVelocity(this.vel, { x: -1, y: 0 }, stats.restitution);
                this.pos.x = m.x - stats.radius - 30;
                this.sheepNode.getComponent(SheepController)?.onCollide();
                this.fx?.stars(m.x, 110);
            } else if (m.kind === 'crate' && !this.usedCrates.has(i) && dist < stats.radius + 34) {
                this.usedCrates.add(i);
                const impact = Math.hypot(this.vel.x, this.vel.y);
                if (crateBreaks(impact, stats.mass, m.hp ?? 1)) {
                    this.fx?.playEffect({ kind: 'crate-fragments', x: m.x, y: 80, intensity: 1, at: this.sprintTime });
                    this.fx?.stars(m.x, 110, 0.6);
                } else {
                    this.vel.x *= 0.7;
                    this.vel.y *= 0.7;
                    this.fx?.dust(m.x, 60, 0.8);
                }
            } else if (m.kind === 'salt' && dist < (m.radius ?? 160)) {
                this.vel = saltAttraction(this.vel, { x: m.x - this.pos.x, y: m.y - this.pos.y }, dist, m.radius ?? 160, dt);
            } else if (m.kind === 'shearing' && !this.usedShearing.has(i) && dist < 60) {
                this.usedShearing.add(i);
                this.switchWool(this.wool === 'fluffy' ? 'slim' : 'fluffy');
                this.sheepNode.getComponent(SheepController)?.onWoolPuff();
            } else if (m.kind === 'plate' && dist < 70 && this.pos.y <= 70) {
                if (platePressed(stats.mass, m.requiredMass ?? 1.0) && !this.plateHit) {
                    this.plateHit = true;
                    this.fx?.stars(m.x, 90, 0.5);
                }
            }
        }
        // 终点 / 掉落 / 超时（有压力板的关卡：没踩板，旗子不算数）
        if (Math.hypot(this.pos.x - this.level.flag.x, this.pos.y - this.level.flag.y) <= this.level.flagRadius && this.plateOk()) {
            this.resolve(true);
            return;
        }
        if (this.pos.y < this.level.killY || this.pos.x > 1000 || this.pos.x < -60 || this.sprintTime > 6) {
            this.resolve(false);
            return;
        }
        this.syncSheepNode();
    }

    /** 有压力板的关卡是否已踩板（没板子的关卡永远算通过） */
    private plateOk(): boolean {
        if (!this.level.mechanisms.some((m) => m.kind === 'plate')) return true;
        return this.plateHit;
    }

    private terrainAt(x: number) {
        for (const t of this.level.terrains) {
            if (x >= t.x0 && x <= t.x1) return t;
        }
        return this.level.terrains[0];
    }

    private resolve(win: boolean, reason?: string): void {
        this.phase = 'resolve';
        this.vel = { x: 0, y: 0 };
        if (win) {
            const stars = this.launches <= 1 ? 3 : this.launches === 2 ? 2 : 1;
            this.hud?.showWin(stars);
            this.sheepNode?.getComponent(SheepController)?.onWin();
        } else {
            this.hud?.showLose(reason ?? '没冲到终点，再拉一次！');
            this.sheepNode?.getComponent(SheepController)?.onLose();
        }
    }

    /** 重试：回出生点，羊毛形态保留（剪毛站的切换不重置），机关状态重置 */
    public retry(): void {
        this.pos = { x: this.level.start.x, y: this.level.start.y };
        this.vel = { x: 0, y: 0 };
        this.power = 0;
        this.usedSprings.clear();
        this.usedCrates.clear();
        this.usedShearing.clear();
        this.plateHit = false;
        this.riskWarned = false;
        this.phase = 'plan';
        this.syncSheepNode();
        this.hud?.showLevel(this.level);
    }

    private syncSheepNode(): void {
        if (!this.sheepNode) return;
        // 逻辑坐标 → 3D 斜俯视表现坐标：这里先做等比映射，正式 3D 场景按相机标定
        this.sheepNode.setPosition(new Vec3(this.pos.x, this.pos.y, 0));
    }
}
