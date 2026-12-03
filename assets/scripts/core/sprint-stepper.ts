// 冲刺步进器：唯一一份冲刺物理实现（2.5D 方案 §3.4）
// simulateSprint()（扫测用）和 GameController.update()（实时跑的）都调它，
// 不再各自实现一遍。纯 TypeScript，不依赖 Cocos，可独立测试。
// 数值、判定阈值、事件顺序与合并前完全一致 —— 合并只动结构，不动玩法。

import { LevelDef, SheepType, SprintResult, Vec2, WoolForm } from './types';
import { effectiveStats } from './sheep-data';
import {
    bounceVelocity, crateBreaks, launchVelocity, platePressed, reachedFlag,
    saltAttraction, springImpulse, starsForLaunches, stepVelocity, terrainFriction,
} from './physics';

export interface StepperOptions {
    level: LevelDef;
    sheep: SheepType;
    wool: WoolForm;
    /** 冲刺方向（单位向量，= 拖动方向取反） */
    dir: Vec2;
    /** 蓄力 0..1 */
    power: number;
    /** 最大模拟时长（秒），超时判负；默认 6 */
    maxTime?: number;
}

/** 一帧步进的结果 */
export interface StepOutcome {
    /** 本帧是否分出胜负（win / lose）；否则 result.kind 为 'running' */
    done: boolean;
    result: SprintResult;
    pos: Vec2;
    vel: Vec2;
    /** 本帧累计时间（秒） */
    time: number;
    /** 当前羊毛形态（剪毛站可能在半路改过） */
    wool: WoolForm;
    /** 本帧新触发的事件，格式与合并前 simulateSprint 的 events 一致：
     *  spring:<x> / stone:<x> / crate-break:<x> / crate-push:<x> /
     *  shearing:<fluffy|slim> / plate:<targetId> */
    events: string[];
    /** 本帧落地冲击（|vy|）；本帧没落地为 0 */
    landImpact: number;
    /** 本帧速度大小（表现层画速度线用） */
    speed: number;
}

/**
 * 确定性冲刺步进器：2D 侧视物理平面，无随机数。
 * 每帧顺序（与合并前的 simulateSprint 循环体完全一致）：
 *  速度积分（重力/摩擦/斜坡）→ 移位 → 落地 → 机关 → 终点 → 掉落/超时。
 */
export class SprintStepper {
    private readonly level: LevelDef;
    private readonly sheep: SheepType;
    private readonly maxTime: number;
    private readonly platesRequired: boolean;

    private pos: Vec2;
    private vel: Vec2;
    private stats: ReturnType<typeof effectiveStats>;
    private wool: WoolForm;
    private time = 0;
    private sampleTimer = 0;
    private finished: SprintResult | null = null;

    private readonly brokenCrates = new Set<number>();
    private readonly pushedCrates = new Set<number>();
    private readonly usedSprings = new Set<number>();
    private readonly usedShearing = new Set<number>();
    private readonly pressedPlates = new Set<number>();
    private readonly landings: { x: number; impact: number }[] = [];

    /** 轨迹采样点（每 0.1 秒一个，simulateSprint 用它算速度线） */
    public readonly trail: Vec2[] = [];
    /** 全部事件（按触发顺序，simulateSprint 用它翻译特效） */
    public readonly events: string[] = [];

    constructor(opts: StepperOptions) {
        this.level = opts.level;
        this.sheep = opts.sheep;
        this.wool = opts.wool;
        this.maxTime = opts.maxTime ?? 6;
        this.platesRequired = opts.level.mechanisms.some((m) => m.kind === 'plate');
        this.pos = { ...opts.level.start };
        this.vel = launchVelocity(opts.power, opts.dir, opts.sheep, opts.wool);
        this.stats = effectiveStats(opts.sheep, opts.wool);
        this.trail.push({ ...this.pos });
    }

    public get currentPos(): Vec2 { return { ...this.pos }; }
    public get currentVel(): Vec2 { return { ...this.vel }; }
    public get currentWool(): WoolForm { return this.wool; }
    public get currentTime(): number { return this.time; }
    public get currentLandings(): { x: number; impact: number }[] { return [...this.landings]; }
    public get isFinished(): boolean { return this.finished !== null; }

    private terrainAt(x: number) {
        for (const t of this.level.terrains) {
            if (x >= t.x0 && x <= t.x1) return t;
        }
        return this.level.terrains[0];
    }

    private plateOk(): boolean {
        return !this.platesRequired || this.pressedPlates.size > 0;
    }

    private finish(result: SprintResult, frameEvents: string[], landImpact = 0): StepOutcome {
        this.finished = result;
        return {
            done: true,
            result,
            pos: { ...this.pos },
            vel: { ...this.vel },
            time: this.time,
            wool: this.wool,
            events: [...frameEvents],
            landImpact,
            speed: Math.hypot(this.vel.x, this.vel.y),
        };
    }

    /** 推进一帧。已分出胜负后再次调用会直接返回上次的结果，不再推进。 */
    public step(dt: number): StepOutcome {
        if (this.finished) {
            return {
                done: true,
                result: this.finished,
                pos: { ...this.pos },
                vel: { ...this.vel },
                time: this.time,
                wool: this.wool,
                events: [],
                landImpact: 0,
                speed: Math.hypot(this.vel.x, this.vel.y),
            };
        }

        const events: string[] = [];
        let landImpact = 0;

        this.time += dt;
        this.sampleTimer += dt;
        const terrain = this.terrainAt(this.pos.x);
        const airborne = this.pos.y > 60;
        this.vel = stepVelocity(this.vel, dt, terrain.kind, terrain.slopeAngle ?? 0, airborne, 1 - this.stats.slip);
        this.pos.x += this.vel.x * dt;
        this.pos.y += this.vel.y * dt;
        if (this.sampleTimer >= 0.1) {
            this.sampleTimer = 0;
            this.trail.push({ ...this.pos });
        }

        // 地面：y = 60 为地面高度；落地反弹（按羊的弹性）
        if (this.pos.y <= 60 && this.vel.y < 0) {
            landImpact = -this.vel.y;
            if (landImpact >= 120) this.landings.push({ x: this.pos.x, impact: landImpact });
            this.pos.y = 60;
            this.vel.y = -this.vel.y * this.stats.restitution;
            if (Math.abs(this.vel.y) < 60) this.vel.y = 0;
            // 地面摩擦（瘦毛羊打折，和 stepVelocity 里同一套）
            this.vel.x *= Math.max(0, 1 - terrainFriction(terrain.kind) * (1 - this.stats.slip) * dt * 4);
            if (Math.abs(this.vel.x) < 20 && this.vel.y === 0) {
                // 停下来了：够得着旗子就赢，否则判负（拉太轻）
                if (reachedFlag(this.pos, this.level.flag, this.level.flagRadius)) {
                    if (this.plateOk()) {
                        return this.finish({ kind: 'win', stars: starsForLaunches(1) }, [], landImpact);
                    }
                    // 飞过了压力板没踩：门没开，旗子不算数
                    return this.finish({ kind: 'lose', reason: 'plate-missed' }, [], landImpact);
                }
                return this.finish({ kind: 'lose', reason: 'too-weak' }, [], landImpact);
            }
        }

        // 机关（顺序与合并前一致：弹簧 / 石柱 / 木箱 / 盐块 / 剪毛站 / 压力板）
        this.level.mechanisms.forEach((m, i) => {
            const dx = this.pos.x - m.x;
            const dy = this.pos.y - m.y;
            const dist = Math.hypot(dx, dy);
            if (m.kind === 'spring' && !this.usedSprings.has(i) && dist < 70 && this.vel.y <= 0) {
                this.usedSprings.add(i);
                const imp = springImpulse(m.angle ?? 90, m.power ?? 700);
                this.vel.x += imp.x;
                this.vel.y = Math.max(this.vel.y, imp.y);
                events.push(`spring:${m.x}`);
            } else if (m.kind === 'stone' && dist < this.stats.radius + 30 && this.vel.x > 0) {
                this.vel = bounceVelocity(this.vel, { x: -1, y: 0 }, this.stats.restitution);
                this.pos.x = m.x - this.stats.radius - 30;
                events.push(`stone:${m.x}`);
            } else if (m.kind === 'crate' && !this.brokenCrates.has(i) && !this.pushedCrates.has(i) && dist < this.stats.radius + 34) {
                const impact = Math.hypot(this.vel.x, this.vel.y);
                if (crateBreaks(impact, this.stats.mass, m.hp ?? 1)) {
                    this.brokenCrates.add(i);
                    events.push(`crate-break:${m.x}`);
                } else {
                    // 木箱可破坏“或推动”——撞不碎就把它推开，代价是损失 30% 速度
                    this.pushedCrates.add(i);
                    this.vel.x *= 0.7;
                    this.vel.y *= 0.7;
                    events.push(`crate-push:${m.x}`);
                }
            } else if (m.kind === 'salt' && dist < (m.radius ?? 160)) {
                this.vel = saltAttraction(this.vel, { x: m.x - this.pos.x, y: m.y - this.pos.y }, dist, m.radius ?? 160, dt);
            } else if (m.kind === 'shearing' && !this.usedShearing.has(i) && dist < 60) {
                this.usedShearing.add(i);
                // 剪毛站切形态后数值要跟着变（之前是 const，woolNow 变了 stats 还停在蓬松羊，
                // 瘦毛的速度/体型/滑行加成全没生效，L9“剪毛才能过”在模拟里是假的）。
                this.wool = this.wool === 'fluffy' ? 'slim' : 'fluffy';
                this.stats = effectiveStats(this.sheep, this.wool);
                events.push(`shearing:${this.wool}`);
            } else if (m.kind === 'plate' && !this.pressedPlates.has(i) && dist < 70 && this.pos.y <= 70) {
                if (platePressed(this.stats.mass, m.requiredMass ?? 1.0)) {
                    this.pressedPlates.add(i);
                    events.push(`plate:${m.targetId ?? ''}`);
                }
            }
        });
        this.events.push(...events);

        // 终点（有压力板的关卡：没踩板，旗子不算数）
        if (reachedFlag(this.pos, this.level.flag, this.level.flagRadius) && this.plateOk()) {
            return this.finish({ kind: 'win', stars: starsForLaunches(1) }, events);
        }
        if (this.pos.y < this.level.killY) {
            return this.finish({ kind: 'lose', reason: 'fell' }, events);
        }
        if (this.pos.x > 1000 || this.pos.x < -60) {
            return this.finish({ kind: 'lose', reason: 'fell' }, events);
        }
        if (this.time >= this.maxTime) {
            return this.finish({ kind: 'lose', reason: 'timeout' }, events);
        }

        return {
            done: false,
            result: { kind: 'running' },
            pos: { ...this.pos },
            vel: { ...this.vel },
            time: this.time,
            wool: this.wool,
            events,
            landImpact,
            speed: Math.hypot(this.vel.x, this.vel.y),
        };
    }
}
