// 特效层（纯数据/逻辑，不依赖 Cocos 引擎）
// 依据：策划书 §8（尘土、速度线、碰撞星星、弹簧压缩/回弹、木箱碎片）+ §2.3（三档蓄力反馈）
// 这一层只产出“在什么位置、什么时候、播什么特效”的数据；
// 表现层（components/EffectsController）按这些数据播粒子/动画，编辑器里绑定视觉资源。

import { Vec2 } from './types';
import { ChargeStage } from './types';

/** 特效种类（策划书 §8） */
export type EffectKind =
    | 'dust'            // 尘土：落地、起跑、推箱时扬起
    | 'speed-lines'     // 速度线：高速冲刺时轨迹旁的流线
    | 'collision-stars' // 碰撞星星：撞石柱/撞箱时头顶冒星
    | 'crate-fragments' // 木箱碎片：木箱撞碎时飞散
    | 'spring-compress' // 弹簧压缩：踩上弹簧垫瞬间压扁
    | 'spring-rebound'  // 弹簧回弹：弹簧把羊弹出去瞬间
    | 'wool-puff'       // 羊毛蓬一下：蓄力抖动、剪毛切换时毛炸开一圈
    | 'land-squash'     // 落地压扁：落地瞬间身体压扁再回弹
    | 'charge-shake';   // 蓄力抖动：高风险区蹄子打滑、绳索绷紧

/** 一个特效事件：表现层按 kind + 位置 + 强度播 */
export interface EffectEvent {
    kind: EffectKind;
    x: number;
    y: number;
    /** 0..1，强度（粒子数量/大小/时长都按它缩放） */
    intensity: number;
    /** 冲刺开始后的秒数 */
    at: number;
}

function ev(kind: EffectKind, x: number, y: number, intensity: number, at: number): EffectEvent {
    return { kind, x, y, intensity: Math.max(0, Math.min(1, intensity)), at };
}

/**
 * 把冲刺模拟的事件串（game-state.ts 的 events，如 `spring:340`）
 * 翻译成特效事件。位置从事件里的 x 取，y 用地面高度 60 近似
 * （弹簧/石柱在地面附近；盐块、剪毛站的 y 由调用方另外补）。
 */
export function effectsFromSimEvents(events: string[], time: number): EffectEvent[] {
    const out: EffectEvent[] = [];
    const seen = new Set<string>();
    for (const e of events) {
        if (seen.has(e)) continue; // 同一机关的重复事件只播一次特效
        seen.add(e);
        const [kind, xs] = e.split(':');
        const x = Number(xs) || 0;
        if (kind === 'spring') {
            out.push(ev('spring-compress', x, 60, 0.8, time));
            out.push(ev('spring-rebound', x, 60, 1.0, time));
        } else if (kind === 'stone') {
            out.push(ev('collision-stars', x, 110, 0.9, time));
            out.push(ev('dust', x, 60, 0.6, time));
        } else if (kind === 'crate-break') {
            out.push(ev('crate-fragments', x, 80, 1.0, time));
            out.push(ev('collision-stars', x, 110, 0.6, time));
            out.push(ev('dust', x, 60, 0.7, time));
        } else if (kind === 'crate-push') {
            out.push(ev('dust', x, 60, 0.8, time));
        } else if (kind === 'shearing') {
            out.push(ev('wool-puff', x, 90, 0.8, time));
        } else if (kind === 'plate') {
            out.push(ev('collision-stars', x, 90, 0.5, time));
        }
    }
    return out;
}

/**
 * 从轨迹采样点算速度线：相邻两点 0.1 秒，速度 > 550 才画线，
 * 速度越快线越密、强度越高。轨迹点由 game-state.ts 每 0.1 秒采一个。
 */
export function speedLinesFromTrail(trail: Vec2[], time: number): EffectEvent[] {
    const out: EffectEvent[] = [];
    for (let i = 1; i < trail.length; i++) {
        const dx = trail[i].x - trail[i - 1].x;
        const dy = trail[i].y - trail[i - 1].y;
        const speed = Math.hypot(dx, dy) / 0.1;
        if (speed > 550) {
            out.push(ev('speed-lines', trail[i].x, trail[i].y, Math.min(1, speed / 900), time));
        }
    }
    return out;
}

/** 落地特效：落地冲击越大，尘土越多、压扁越狠（impact 为落地瞬间的 |vy|） */
export function landEffects(x: number, impact: number, time: number): EffectEvent[] {
    if (impact < 120) return [];
    const intensity = Math.min(1, impact / 800);
    return [
        ev('land-squash', x, 60, intensity, time),
        ev('dust', x, 60, intensity, time),
    ];
}

/**
 * 蓄力反馈特效（策划书 §2.3）：
 * 轻拉：无特效；中拉：羊毛轻抖；重拉：羊毛大抖 + 尘土；
 * 高风险区：再加蹄子打滑抖动（charge-shake）。
 */
export function chargeEffects(power: number, stage: ChargeStage, risk: boolean): EffectEvent[] {
    const out: EffectEvent[] = [];
    if (stage === 'medium') out.push(ev('wool-puff', 0, 0, 0.4, 0));
    if (stage === 'heavy') {
        out.push(ev('wool-puff', 0, 0, 0.8, 0));
        out.push(ev('dust', 0, 0, 0.5, 0));
    }
    if (risk) out.push(ev('charge-shake', 0, 0, 1.0, 0));
    return out;
}
