// 游戏流程状态机（策划书 §2 核心循环）
// observe → plan → charge → sprint → resolve（win / lose → 复盘重试）
// 冲刺模拟是确定性的（无随机数），方便关卡扫测：给定关卡 + 羊 + 蓄力，就能算出赢还是输。

import { LevelDef, SheepType, SprintResult, Vec2, WoolForm } from './types';
import { effectiveStats } from './sheep-data';
import {
    bounceVelocity, chargePower, chargeStage, crateBreaks, isRiskZone,
    launchVelocity, platePressed, reachedFlag, saltAttraction, springImpulse,
    starsForLaunches, stepVelocity, terrainFriction,
} from './physics';
import {
    EffectEvent, effectsFromSimEvents, landEffects, speedLinesFromTrail,
} from './effects';

export type { GamePhase } from './types';

export interface ChargeFeedback {
    power: number;
    stage: 'light' | 'medium' | 'heavy';
    risk: boolean;
    /** 表现层用：身体后仰角度（度）、绳索绷紧程度 0..1、羊毛抖动幅度 0..1 */
    leanBackDeg: number;
    ropeTension: number;
    woolShake: number;
}

/** 拖动 → 蓄力反馈（策划书 §2.3：轻拉微仰 / 中拉绳紧毛抖 / 重拉蹄滑表情认真） */
export function chargeFeedback(pullLength: number, maxPull = 260): ChargeFeedback {
    const power = chargePower(pullLength, maxPull);
    const stage = chargeStage(power);
    return {
        power,
        stage,
        risk: isRiskZone(power),
        leanBackDeg: power * 22,
        ropeTension: Math.min(1, power * 1.2),
        woolShake: stage === 'light' ? power * 0.3 : stage === 'medium' ? 0.6 : 1.0,
    };
}

export interface SprintSimOptions {
    level: LevelDef;
    sheep: SheepType;
    wool: WoolForm;
    /** 冲刺方向（单位向量） */
    dir: Vec2;
    power: number;
    /** 最大模拟时长（秒），超时判负 */
    maxTime?: number;
}

/** 一次冲刺的逐帧模拟结果（给扫测和表现层共用） */
export interface SprintSimResult {
    result: SprintResult;
    /** 模拟用时（秒） */
    time: number;
    /** 轨迹采样点（每 0.1 秒一个，表现层可画速度线） */
    trail: Vec2[];
    /** 沿途触发的事件（表现层播特效/音效用） */
    events: string[];
    /** 特效事件（由 events + 轨迹 + 落地冲击翻译而来，表现层按它播） */
    effects: EffectEvent[];
}

/**
 * 确定性冲刺模拟：2D 侧视物理平面。
 * 步骤：初速度 → 重力/摩擦/斜坡 → 盐块偏转 → 弹簧/石柱/木箱/压力板/剪毛站 → 终点/掉落/超时。
 * 注意：这是逻辑模拟，Cocos 表现层用同样的数值驱动 3D 斜俯视画面。
 */
export function simulateSprint(opts: SprintSimOptions): SprintSimResult {
    const { level, sheep, wool } = opts;
    // 注意：剪毛站切形态后数值要跟着变（之前是 const，woolNow 变了 stats 还停在蓬松羊，
    // 瘦毛的速度/体型/滑行加成全没生效，L9“剪毛才能过”在模拟里是假的）。
    let stats = effectiveStats(sheep, wool);
    const dt = 1 / 60;
    const maxTime = opts.maxTime ?? 6;
    const pos: Vec2 = { ...level.start };
    let vel = launchVelocity(opts.power, opts.dir, sheep, wool);
    const trail: Vec2[] = [{ ...pos }];
    const events: string[] = [];
    const brokenCrates = new Set<number>();
    const pushedCrates = new Set<number>();
    const usedSprings = new Set<number>();
    const usedShearing = new Set<number>();
    const pressedPlates = new Set<number>();
    const landings: { x: number; impact: number }[] = [];
    // 有压力板的关卡：必须先踩板（开门），旗子才算数（第 10 关毕业考）
    const platesRequired = level.mechanisms.some((m) => m.kind === 'plate');
    const plateOk = () => !platesRequired || pressedPlates.size > 0;
    let woolNow: WoolForm = wool;
    let time = 0;
    let sampleTimer = 0;

    /** 收尾：把事件 + 轨迹 + 落地冲击翻译成特效事件，一次返回 */
    const finish = (result: SprintResult): SprintSimResult => ({
        result,
        time,
        trail,
        events,
        effects: [
            ...effectsFromSimEvents(events, time),
            ...speedLinesFromTrail(trail, time),
            ...landings.flatMap((l) => landEffects(l.x, l.impact, time)),
        ],
    });

    const terrainAt = (x: number) => {
        for (const t of level.terrains) {
            if (x >= t.x0 && x <= t.x1) return t;
        }
        return level.terrains[0];
    };

    while (time < maxTime) {
        time += dt;
        sampleTimer += dt;
        const terrain = terrainAt(pos.x);
        const airborne = pos.y > 60;
        vel = stepVelocity(vel, dt, terrain.kind, terrain.slopeAngle ?? 0, airborne, 1 - stats.slip);
        pos.x += vel.x * dt;
        pos.y += vel.y * dt;
        if (sampleTimer >= 0.1) {
            sampleTimer = 0;
            trail.push({ ...pos });
        }

        // 地面：y = 60 为地面高度；落地反弹（按羊的弹性）
        if (pos.y <= 60 && vel.y < 0) {
            const impact = -vel.y; // 落地冲击：越大尘土越多、压扁越狠（特效层用）
            if (impact >= 120) landings.push({ x: pos.x, impact });
            pos.y = 60;
            vel.y = -vel.y * stats.restitution;
            if (Math.abs(vel.y) < 60) vel.y = 0;
            // 地面摩擦（瘦毛羊打 0.85 折，和 stepVelocity 里同一套）
            vel.x *= Math.max(0, 1 - terrainFriction(terrain.kind) * (1 - stats.slip) * dt * 4);
            if (Math.abs(vel.x) < 20 && vel.y === 0) {
                // 停下来了：够得着旗子就赢，否则判负（拉太轻）
                if (reachedFlag(pos, level.flag, level.flagRadius)) {
                    if (plateOk()) return finish({ kind: 'win', stars: starsForLaunches(1) });
                    // 飞过了压力板没踩：门没开，旗子不算数
                    return finish({ kind: 'lose', reason: 'plate-missed' });
                }
                return finish({ kind: 'lose', reason: 'too-weak' });
            }
        }

        // 机关
        level.mechanisms.forEach((m, i) => {
            const dx = pos.x - m.x;
            const dy = pos.y - m.y;
            const dist = Math.hypot(dx, dy);
            if (m.kind === 'spring' && !usedSprings.has(i) && dist < 70 && vel.y <= 0) {
                usedSprings.add(i);
                const imp = springImpulse(m.angle ?? 90, m.power ?? 700);
                vel.x += imp.x;
                vel.y = Math.max(vel.y, imp.y);
                events.push(`spring:${m.x}`);
            } else if (m.kind === 'stone' && dist < stats.radius + 30 && vel.x > 0) {
                vel = bounceVelocity(vel, { x: -1, y: 0 }, stats.restitution);
                pos.x = m.x - stats.radius - 30;
                events.push(`stone:${m.x}`);
            } else if (m.kind === 'crate' && !brokenCrates.has(i) && !pushedCrates.has(i) && dist < stats.radius + 34) {
                const impact = Math.hypot(vel.x, vel.y);
                if (crateBreaks(impact, stats.mass, m.hp ?? 1)) {
                    brokenCrates.add(i);
                    events.push(`crate-break:${m.x}`);
                } else {
                    // 策划书 §2.2/§4：木箱可破坏“或推动”——撞不碎就把它推开，代价是损失 30% 速度
                    pushedCrates.add(i);
                    vel.x *= 0.7;
                    vel.y *= 0.7;
                    events.push(`crate-push:${m.x}`);
                }
            } else if (m.kind === 'salt' && dist < (m.radius ?? 160)) {
                vel = saltAttraction(vel, { x: m.x - pos.x, y: m.y - pos.y }, dist, m.radius ?? 160, dt);
            } else if (m.kind === 'shearing' && !usedShearing.has(i) && dist < 60) {
                usedShearing.add(i);
                woolNow = woolNow === 'fluffy' ? 'slim' : 'fluffy';
                stats = effectiveStats(sheep, woolNow);
                events.push(`shearing:${woolNow}`);
            } else if (m.kind === 'plate' && !pressedPlates.has(i) && dist < 70 && pos.y <= 70) {
                if (platePressed(stats.mass, m.requiredMass ?? 1.0)) {
                    pressedPlates.add(i);
                    events.push(`plate:${m.targetId ?? ''}`);
                }
            }
        });

        if (reachedFlag(pos, level.flag, level.flagRadius) && plateOk()) {
            return finish({ kind: 'win', stars: starsForLaunches(1) });
        }
        if (pos.y < level.killY) {
            return finish({ kind: 'lose', reason: 'fell' });
        }
        if (pos.x > 1000 || pos.x < -60) {
            return finish({ kind: 'lose', reason: 'fell' });
        }
    }
    return finish({ kind: 'lose', reason: 'timeout' });
}

/** 一关的游玩会话：记冲刺次数，评星按总次数算 */
export class LevelSession {
    launches = 0;
    constructor(
        public readonly level: LevelDef,
        public sheep: SheepType,
        public wool: WoolForm = 'fluffy',
    ) {}

    sprint(dir: Vec2, power: number): SprintSimResult {
        this.launches += 1;
        const sim = simulateSprint({ level: this.level, sheep: this.sheep, wool: this.wool, dir, power });
        if (sim.result.kind === 'win') {
            sim.result = { kind: 'win', stars: starsForLaunches(this.launches) };
        }
        return sim;
    }
}
