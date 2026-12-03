// 三只羊的数值定义
// 来源：用户海报（三种风格 + 属性）× 策划书 §3（蓬松羊 / 瘦毛羊形态定位）
// 映射（定死的角色立绘）：
//   蓬松羊 = 憨笑羊  yang-1-smile-transparent.png
//   犟角羊 = 犟羊    yang-2-stubborn-transparent.png
//   酷酷羊 = 酷羊    yang-3-cool-transparent.png

import { SheepType, WoolForm } from './types';

export interface SheepDef {
    type: SheepType;
    /** 海报上的名字 */
    displayName: string;
    /** 海报上的属性文案 */
    traits: string[];
    /** 适合打法（海报文案） */
    bestFor: string;
    /** 角色立绘（占位图，正式 3D 模型是阶段 A 待办） */
    sprite: string;
    /** 冲刺力量倍率（犟角羊最猛） */
    power: number;
    /** 体型半径（逻辑单位；蓬松羊最大） */
    radius: number;
    /** 质量（压压力板、撞木箱时用；蓬松羊最重） */
    mass: number;
    /** 弹性（碰石柱/地面反弹保留多少速度；蓬松羊最高） */
    restitution: number;
    /** 最高速度倍率（酷酷羊最快） */
    maxSpeed: number;
    /** 灵活：空中微调幅度（酷酷羊最高；注意：冲刺中不许直接转向，灵活只影响羊毛蓬一下的二段幅度） */
    agility: number;
}

export const SHEEP_DEFS: Record<SheepType, SheepDef> = {
    fluffy: {
        type: 'fluffy',
        displayName: '蓬松羊',
        traits: ['体型大', '弹性高', '缓冲强', '适合跳跃'],
        bestFor: '跳跃',
        sprite: 'textures/sheep-fluffy',
        power: 1.0,
        radius: 34,
        mass: 1.3,
        restitution: 0.78,
        maxSpeed: 0.95,
        agility: 0.5,
    },
    horned: {
        type: 'horned',
        displayName: '犟角羊',
        traits: ['力量强', '冲击高', '耐撞击', '适合突破'],
        bestFor: '突破',
        sprite: 'textures/sheep-horned',
        power: 1.3,
        radius: 30,
        mass: 1.1,
        restitution: 0.55,
        maxSpeed: 1.0,
        agility: 0.4,
    },
    cool: {
        type: 'cool',
        displayName: '酷酷羊',
        traits: ['速度快', '灵活高', '善躲避', '适合闯关'],
        bestFor: '闯关',
        sprite: 'textures/sheep-cool',
        power: 0.9,
        radius: 27,
        mass: 0.9,
        restitution: 0.65,
        maxSpeed: 1.2,
        agility: 1.0,
    },
};

/** 羊毛形态对数值的修正（策划书 §3：蓬松缓冲弹跳、瘦毛钻窄缝快） */
export const WOOL_MODIFIERS: Record<
    WoolForm,
    { radiusScale: number; restitutionBonus: number; speedBonus: number; slipBonus: number }
> = {
    // 蓬松：体型大、弹、落地缓冲好
    fluffy: { radiusScale: 1.0, restitutionBonus: 0.12, speedBonus: 0.0, slipBonus: 0.0 },
    // 瘦毛：体型小、钻窄缝、滑得快一点
    // slipBonus 0.35：实测 0.15 不够——瘦毛落地弹跳变小（restitution -0.08）后贴地滑行，
    // 泥地摩擦吃掉的比滑行加成多，剪毛反而害了蓬松羊；0.35 时剪毛才真正帮过泥地。
    slim: { radiusScale: 0.72, restitutionBonus: -0.08, speedBonus: 0.12, slipBonus: 0.35 },
};

/** 取某只羊在某种羊毛形态下的实际数值 */
export function effectiveStats(type: SheepType, wool: WoolForm) {
    const base = SHEEP_DEFS[type];
    const mod = WOOL_MODIFIERS[wool];
    return {
        radius: base.radius * mod.radiusScale,
        mass: base.mass,
        restitution: Math.max(0.1, Math.min(0.95, base.restitution + mod.restitutionBonus)),
        power: base.power,
        maxSpeed: base.maxSpeed * (1 + mod.speedBonus),
        agility: base.agility,
        /** 瘦毛滑得快：地面摩擦打折（之前定义了 slipBonus 但没有任何地方用，剪毛站等于摆设） */
        slip: mod.slipBonus,
    };
}
