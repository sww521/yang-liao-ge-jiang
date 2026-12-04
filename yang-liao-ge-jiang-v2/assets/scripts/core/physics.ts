// 物理核心（纯函数，可独立测试）
// 依据：策划书 §2.1/§2.2/§2.3、§4
// 规则：
//  - 牵引方向 = 冲刺方向的反方向；松手按蓄力方向和当前物理状态冲刺
//  - 冲刺期间不允许直接瞬时转向；盐块只能逐渐改变轨迹
//  - 蓄力越大不必然越好：进高风险区后蹄子打滑，方向会偏、有效速度会回落
//  - 地形摩擦：泥地大、冰面小、草地中等；斜坡改变速度分量

import { ChargeStage, SheepType, TerrainKind, Vec2, WoolForm } from './types';
import { effectiveStats } from './sheep-data';

/** 蓄力档位分界（策划书 §2.3 三档反馈） */
export const CHARGE_THRESHOLDS = { medium: 0.34, heavy: 0.67, risk: 0.85 };

export function chargeStage(power: number): ChargeStage {
    if (power < CHARGE_THRESHOLDS.medium) return 'light';
    if (power < CHARGE_THRESHOLDS.heavy) return 'medium';
    return 'heavy';
}

/** 是否进入高风险区（蓄力条变红、蹄子打滑） */
export function isRiskZone(power: number): boolean {
    return power >= CHARGE_THRESHOLDS.risk;
}

/**
 * 拖动距离 → 蓄力 0..1（线性，maxPull 之外钳制）。
 * pullLength：手指从按住点向反方向拖了多远（逻辑单位）。
 */
export function chargePower(pullLength: number, maxPull = 260): number {
    if (pullLength <= 0) return 0;
    return Math.min(1, pullLength / maxPull);
}

/** 冲刺初速度（逻辑单位/秒）。返回速度向量，方向 = 拖动的反方向。 */
export function launchVelocity(
    power: number,
    /** 冲刺方向（单位向量，= 拖动方向取反） */
    dir: Vec2,
    type: SheepType,
    wool: WoolForm,
): Vec2 {
    const stats = effectiveStats(type, wool);
    const MIN_SPEED = 260;
    const MAX_SPEED = 980;
    // 高风险区：蹄子打滑，有效速度回落，方向偏离 0..10 度（确定性，不用随机数，方便测试）
    let effective = power;
    let deviationDeg = 0;
    if (power >= CHARGE_THRESHOLDS.risk) {
        const over = (power - CHARGE_THRESHOLDS.risk) / (1 - CHARGE_THRESHOLDS.risk);
        effective = power - over * 0.18;
        deviationDeg = over * 10;
    }
    const speed = (MIN_SPEED + effective * (MAX_SPEED - MIN_SPEED)) * stats.power * stats.maxSpeed;
    const rad = (deviationDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    return {
        x: (dir.x * cos - dir.y * sin) * speed,
        y: (dir.x * sin + dir.y * cos) * speed,
    };
}

/** 地形摩擦系数（每秒速度衰减比例的底数；数值越大越粘） */
export function terrainFriction(kind: TerrainKind): number {
    switch (kind) {
        case 'grass': return 0.8;
        case 'mud': return 1.9;   // 泥地：阻力大，滑行短
        case 'ice': return 0.12;  // 冰面：摩擦小，滑得远
        case 'slope': return 0.45;
    }
}

/** 一步物理积分：重力 + 地面摩擦 + 斜坡分量。返回新速度。 */
export function stepVelocity(
    vel: Vec2,
    dt: number,
    terrain: TerrainKind,
    slopeAngleDeg = 0,
    airborne = false,
    /** 地面摩擦倍率：瘦毛羊 0.85（滑得快），蓬松羊 1.0 */
    frictionScale = 1,
): Vec2 {
    const GRAVITY = 1400; // 逻辑单位/秒²
    let { x, y } = vel;
    if (airborne) {
        y -= GRAVITY * dt;
    } else {
        // 地面：摩擦衰减 + 斜坡沿坡分量（上坡减速、下坡加速）
        const friction = terrainFriction(terrain) * frictionScale;
        const decay = Math.max(0, 1 - friction * dt);
        x *= decay;
        if (slopeAngleDeg !== 0) {
            const along = (GRAVITY * 0.55 * Math.sin((slopeAngleDeg * Math.PI) / 180)) * dt;
            x -= along; // 坡度角为正 = 上坡（向右上），减速
        }
    }
    return { x, y };
}

/** 撞石柱/墙：按法线反弹，保留 restitution 比例的速度（蓬松羊弹得远） */
export function bounceVelocity(vel: Vec2, normal: Vec2, restitution: number): Vec2 {
    const dot = vel.x * normal.x + vel.y * normal.y;
    if (dot >= 0) return vel; // 已在远离，不处理
    return {
        x: vel.x - (1 + restitution) * dot * normal.x,
        y: vel.y - (1 + restitution) * dot * normal.y,
    };
}

/** 弹簧垫弹射：按机关角度和力度给冲量（策划书 §4：需明确弹射方向与力度反馈） */
export function springImpulse(angleDeg: number, power: number): Vec2 {
    const rad = (angleDeg * Math.PI) / 180;
    return { x: Math.cos(rad) * power, y: Math.sin(rad) * power };
}

/**
 * 盐块吸引：每步把速度向盐块方向偏转一点点。
 * 冲刺中的羊不能瞬时转向（策划书 §4），所以只做小角度修正。
 */
export function saltAttraction(vel: Vec2, toSalt: Vec2, distance: number, radius: number, dt: number): Vec2 {
    if (distance <= 0 || distance > radius) return vel;
    const strength = 260 * (1 - distance / radius) * dt;
    const len = Math.hypot(toSalt.x, toSalt.y) || 1;
    return {
        x: vel.x + (toSalt.x / len) * strength,
        y: vel.y + (toSalt.y / len) * strength,
    };
}

/** 木箱：撞击速度超过阈值才碎（按质量加权）；否则只是被推动/挡住 */
export function crateBreaks(impactSpeed: number, mass: number, hp: number): boolean {
    return impactSpeed * mass >= 420 * hp;
}

/** 压力板：压住需要体重 ≥ 阈值（蓬松羊最重，最容易压住） */
export function platePressed(mass: number, requiredMass = 1.0): boolean {
    return mass >= requiredMass;
}

/** 终点判定：羊中心进入旗子半径 */
export function reachedFlag(sheepPos: Vec2, flag: Vec2, flagRadius: number): boolean {
    return Math.hypot(sheepPos.x - flag.x, sheepPos.y - flag.y) <= flagRadius;
}

/** 评星：1 次冲刺过关 3 星，2 次 2 星，3 次及以上 1 星 */
export function starsForLaunches(launches: number): number {
    if (launches <= 1) return 3;
    if (launches === 2) return 2;
    return 1;
}
