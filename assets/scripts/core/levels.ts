// 前三关教学设计（策划书 §7）+ 首发 MVP 地形/机关（§6）
// 数据驱动：关卡只写数据，逻辑在 physics.ts / game-state.ts，表现层在 components/
// 注意：机关是关卡预置的（她的设计），玩家不摆放 —— 先摆已按她的路线去掉，见 README。

import { LevelDef } from './types';

/** 逻辑坐标系：宽 960，高 640（侧视物理平面）；表现层按斜俯视 3D 映射。 */
export const LEVELS: LevelDef[] = [
    {
        id: 1,
        name: '第 1 关 · 第一次犟起来',
        world: '咩咩草原',
        teaching: '只教拖动蓄力与松手冲刺：按住羊往左拖，松手冲到终点旗子。',
        start: { x: 120, y: 60 },
        flag: { x: 830, y: 60 },
        flagRadius: 55,
        terrains: [{ kind: 'grass', x0: 0, x1: 960 }],
        mechanisms: [],
        killY: -80,
        parLaunches: 1,
    },
    {
        id: 2,
        name: '第 2 关 · 木箱挡路',
        world: '咩咩草原',
        teaching: '撞木箱：轻撞推动它让路，重撞直接撞碎；犟角羊撞箱最有优势。',
        start: { x: 120, y: 60 },
        flag: { x: 840, y: 60 },
        flagRadius: 55,
        terrains: [{ kind: 'grass', x0: 0, x1: 960 }],
        mechanisms: [
            { kind: 'crate', x: 480, y: 60, hp: 1 },
            { kind: 'crate', x: 560, y: 60, hp: 2 },
        ],
        killY: -80,
        parLaunches: 1,
    },
    {
        id: 3,
        name: '第 3 关 · 借力弹射',
        world: '咩咩草原',
        teaching: '踩弹簧垫弹起来，越过中间的石柱，落到终点旗子；蓬松羊弹得最高。',
        start: { x: 120, y: 60 },
        flag: { x: 850, y: 60 },
        flagRadius: 55,
        terrains: [
            { kind: 'grass', x0: 0, x1: 420 },
            { kind: 'grass', x0: 620, x1: 960 },
        ],
        mechanisms: [
            { kind: 'spring', x: 340, y: 40, angle: 75, power: 780 },
            { kind: 'stone', x: 520, y: 60 },
            { kind: 'shearing', x: 700, y: 60 },
        ],
        killY: -80,
        parLaunches: 1,
    },
    {
        id: 4,
        name: '第 4 关 · 泥地刹车',
        world: '咩咩草原',
        teaching: '泥地很粘：轻拉冲进泥地就停住了，拉到中拉以上才能冲过泥地到旗子。',
        start: { x: 120, y: 60 },
        flag: { x: 860, y: 60 },
        flagRadius: 55,
        terrains: [
            { kind: 'grass', x0: 0, x1: 400 },
            { kind: 'mud', x0: 400, x1: 680 },
            { kind: 'grass', x0: 680, x1: 960 },
        ],
        mechanisms: [],
        killY: -80,
        parLaunches: 1,
    },
    {
        id: 5,
        name: '第 5 关 · 冰面滑行',
        world: '咩咩草原',
        teaching: '冰面几乎不减速：轻拉就能滑很远，但上坡会把速度吃掉，拉到中拉才稳。',
        start: { x: 120, y: 60 },
        flag: { x: 880, y: 60 },
        flagRadius: 55,
        terrains: [
            { kind: 'grass', x0: 0, x1: 300 },
            { kind: 'ice', x0: 300, x1: 620 },
            { kind: 'grass', x0: 620, x1: 960, slopeAngle: 18 },
        ],
        mechanisms: [],
        killY: -80,
        parLaunches: 1,
    },
    {
        id: 6,
        name: '第 6 关 · 木箱巷',
        world: '咩咩草原',
        teaching: '三个木箱排成巷：1 血的撞碎，2 血的撞不碎就推开；犟角羊撞箱最有优势。',
        start: { x: 120, y: 60 },
        flag: { x: 860, y: 60 },
        flagRadius: 55,
        terrains: [{ kind: 'grass', x0: 0, x1: 960 }],
        mechanisms: [
            { kind: 'crate', x: 420, y: 60, hp: 1 },
            { kind: 'crate', x: 500, y: 60, hp: 2 },
            { kind: 'crate', x: 580, y: 60, hp: 1 },
        ],
        killY: -80,
        parLaunches: 1,
    },
    {
        id: 7,
        name: '第 7 关 · 斜坡上冲',
        world: '咩咩草原',
        teaching: '上坡会吃速度：轻拉冲到半坡就滑回来，拉到重拉才能一口气冲上坡顶到旗子。',
        start: { x: 120, y: 60 },
        flag: { x: 880, y: 60 },
        flagRadius: 55,
        terrains: [
            { kind: 'grass', x0: 0, x1: 400 },
            { kind: 'slope', x0: 400, x1: 750, slopeAngle: 20 },
            { kind: 'grass', x0: 750, x1: 960 },
        ],
        mechanisms: [],
        killY: -80,
        parLaunches: 1,
    },
    {
        id: 8,
        name: '第 8 关 · 盐块引路',
        world: '咩咩草原',
        teaching: '弹簧把羊弹起来，空中的盐块会把羊轻轻往旗子那边拽，落点更稳；没盐块也能过，但要拉得更准。',
        start: { x: 120, y: 60 },
        flag: { x: 870, y: 60 },
        flagRadius: 55,
        terrains: [
            { kind: 'grass', x0: 0, x1: 420 },
            { kind: 'grass', x0: 620, x1: 960 },
        ],
        mechanisms: [
            { kind: 'spring', x: 380, y: 40, angle: 65, power: 650 },
            { kind: 'stone', x: 620, y: 60 },
            { kind: 'salt', x: 760, y: 150, radius: 200 },
        ],
        killY: -80,
        parLaunches: 1,
    },
    {
        id: 9,
        name: '第 9 关 · 剪毛钻泥',
        world: '咩咩草原',
        teaching: '先踩剪毛站变成瘦毛羊：体型小、跑得快，才能一口气冲过这片长泥地；蓬松羊拉满也很难过去。',
        start: { x: 120, y: 60 },
        flag: { x: 880, y: 60 },
        flagRadius: 55,
        terrains: [
            { kind: 'grass', x0: 0, x1: 380 },
            { kind: 'mud', x0: 380, x1: 760 },
            { kind: 'grass', x0: 760, x1: 960 },
        ],
        mechanisms: [
            { kind: 'shearing', x: 300, y: 60 },
        ],
        killY: -80,
        parLaunches: 1,
    },
    {
        id: 10,
        name: '第 10 关 · 草原综合考',
        world: '咩咩草原',
        teaching: '第一章毕业考：撞箱、弹簧越石柱、落地滚过压力板开门，再冲到旗子；弹簧力道是固定的，拉太轻弹不起来也过不了，拉太猛会飞过头。',
        start: { x: 120, y: 60 },
        flag: { x: 850, y: 60 },
        flagRadius: 55,
        terrains: [
            { kind: 'grass', x0: 0, x1: 460 },
            { kind: 'grass', x0: 640, x1: 960 },
        ],
        mechanisms: [
            { kind: 'crate', x: 360, y: 60, hp: 1 },
            // 弹簧陡而有力（80°、500）：把羊送上高弧线越过石柱，落点在石柱后，
            // 羊要自己滚过压力板（860）再到旗子（930）。
            // 注意：弹簧在 70 半径内就触发（约 x=336 起跳），石柱的碰撞是圆形判定，
            // 羊下落时会斜着擦过石柱右侧——落点离石柱太近就会撞上，
            // 所以弹簧和石柱要留够距离（弹簧 400、石柱 520），不能贴在一起。
            // 调参记录（2026-12-03）：650 时三只羊获胜窗口都是单点/碎档（蓬松 0.3/0.5、
            // 犟角 0.1/0.3、酷酷 0.2），拉多一点就飞过压力板；500 时三档连续
            // （蓬松 0.7/0.8、犟角 0.3/0.4/0.5、酷酷 0.4/0.5/0.6），仍能越过石柱、
            // 拉太轻（0.05）仍过不了。
            { kind: 'spring', x: 400, y: 40, angle: 80, power: 500 },
            { kind: 'stone', x: 520, y: 60 },
            // 压力板放在落点区（780）：飞得最快的酷酷羊也会落在这里附近再滚过去；
            // 放 860 时它总在空中飞过板子，门永远不开。旗子紧跟在板子后（850）。
            // 轻板（requiredMass 0.9）：三只羊都能压住——酷酷羊体重只有 0.9，
            // 默认 1.0 的板子它永远压不住，那关它就永远过不了；
            // 重板（只有蓬松羊压得住）留给后面的世界当新机制。
            { kind: 'plate', x: 780, y: 60, targetId: 'door', requiredMass: 0.9 },
            { kind: 'salt', x: 830, y: 120, radius: 150 },
        ],
        killY: -80,
        parLaunches: 1,
    },
];

/** 首发 MVP 之后的关卡占位（策划书 §5/§6：先做 10–20 关高质量的，不铺满 120 关） */
export const MVP_PLAN = {
    worlds: [
        { name: '咩咩草原', levels: '1–20', mechanics: '牵引、蓄力、冲刺、木箱、基础碰撞' },
        { name: '泥潭牧场', levels: '21–40', mechanics: '泥地、冰面、摩擦差异、木桥、滑行' },
        { name: '羊毛山谷', levels: '41–60', mechanics: '羊毛形态、剪毛站、弹跳、高低落差' },
        { name: '盐晶洞窟', levels: '61–80', mechanics: '盐块诱导、特殊地面、多目标、机关组合' },
        { name: '羊群峡谷', levels: '81–100', mechanics: '跟随、群体惯性、救援、多羊压力机关' },
        { name: '绝壁之巅', levels: '101–120', mechanics: '综合：牵引、羊毛、盐块、弹跳、复杂路线' },
    ],
    firstRelease: '先做 10–20 关高质量关卡，120 关是规划目标，不是首发承诺。',
    notInMvp: ['多人联机', '大规模羊群', '复杂攀岩', '开放世界', '复杂角色养成', '大量实时毛发'],
} as const;

export function getLevel(id: number): LevelDef {
    const level = LEVELS.find((l) => l.id === id);
    if (!level) throw new Error(`关卡不存在：第 ${id} 关`);
    return level;
}

/** 启动校验：关卡数据不合法就直接报错，别等玩家玩到一半才崩 */
export function validateLevels(): boolean {
    for (const lv of LEVELS) {
        if (!lv.flag || lv.flagRadius <= 0) throw new Error(`第 ${lv.id} 关没有有效终点`);
        if (lv.start.x >= lv.flag.x) throw new Error(`第 ${lv.id} 关出生点在终点之后`);
        for (const m of lv.mechanisms) {
            if (m.kind === 'spring' && (m.angle === undefined || m.power === undefined)) {
                throw new Error(`第 ${lv.id} 关弹簧缺少角度或力度`);
            }
            if (m.kind === 'plate' && !m.targetId) {
                throw new Error(`第 ${lv.id} 关压力板缺少目标门 id`);
            }
        }
    }
    return true;
}
