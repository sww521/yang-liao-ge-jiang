// 游戏流程状态机（策划书 §2 核心循环）
// observe → plan → charge → sprint → resolve（win / lose → 复盘重试）
// 冲刺模拟是确定性的（无随机数），方便关卡扫测：给定关卡 + 羊 + 蓄力，就能算出赢还是输。

import { LevelDef, SheepType, SprintResult, Vec2, WoolForm } from './types';
import { chargePower, chargeStage, isRiskZone, starsForLaunches } from './physics';
import { SprintStepper } from './sprint-stepper';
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
 * 实现已合并到 SprintStepper（2.5D 方案 §3.4）——这里只建一个 stepper、
 * 循环调 step(1/60) 直到分出胜负，再把轨迹/事件/落地冲击翻译成特效。
 * 数值、判定、事件顺序与合并前完全一致，扫测窗口一档都不能变。
 */
export function simulateSprint(opts: SprintSimOptions): SprintSimResult {
    const stepper = new SprintStepper({
        level: opts.level,
        sheep: opts.sheep,
        wool: opts.wool,
        dir: opts.dir,
        power: opts.power,
        maxTime: opts.maxTime,
    });
    const dt = 1 / 60;
    let result: SprintResult = { kind: 'running' };
    // 防呆上限：stepper 在 maxTime 内一定分出胜负；10000 帧是纯保护，不应触发
    for (let i = 0; i < 10000; i++) {
        const out = stepper.step(dt);
        if (out.done) {
            result = out.result;
            break;
        }
    }
    const time = stepper.currentTime;
    const trail = [...stepper.trail];
    const events = [...stepper.events];
    const landings = stepper.currentLandings;
    return {
        result,
        time,
        trail,
        events,
        effects: [
            ...effectsFromSimEvents(events, time),
            ...speedLinesFromTrail(trail, time),
            ...landings.flatMap((l) => landEffects(l.x, l.impact, time)),
        ],
    };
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
