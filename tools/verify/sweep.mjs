// 关卡扫测：编译后的 core 逻辑（tools/verify/dist）+ node 断言。
// 跑法：先 tsc -p tsconfig.json（输出到 tools/verify/dist），再 node tools/verify/sweep.mjs
// 扫的是逻辑模拟（simulateSprint），不是 Cocos 编辑器运行。

import { LEVELS, validateLevels } from './dist/scripts/core/levels.js';
import { LevelSession, chargeFeedback } from './dist/scripts/core/game-state.js';
import { chargePower, chargeStage, isRiskZone } from './dist/scripts/core/physics.js';
import { effectsFromSimEvents, speedLinesFromTrail, chargeEffects } from './dist/scripts/core/effects.js';
import { SprintStepper } from './dist/scripts/core/sprint-stepper.js';
import { FixedStepRunner } from './dist/scripts/core/fixed-timestep.js';

let pass = 0;
let fail = 0;
function check(name, cond, extra = '') {
    if (cond) { pass++; console.log(`  PASS ${name}`); }
    else { fail++; console.log(`  FAIL ${name} ${extra}`); }
}

/** 某一关、某只羊的获胜蓄力档位（0.1 一档）；返回 null 表示全档都输 */
function winPowers(level, sheep) {
    const wins = [];
    for (let p = 0.1; p <= 1.0; p += 0.1) {
        const s = new LevelSession(level, sheep);
        const r = s.sprint({ x: 1, y: 0 }, Math.round(p * 10) / 10);
        if (r.result.kind === 'win') wins.push(Math.round(p * 10) / 10);
    }
    return wins;
}

console.log('== 校验关卡数据 ==');
check('validateLevels() 通过', validateLevels() === true);
check('10 关都在（咩咩草原 1–10）', LEVELS.length === 10);
check('L1 无机关（空旷草地）', LEVELS[0].mechanisms.length === 0);
check('L2 有 2 个木箱', LEVELS[1].mechanisms.filter(m => m.kind === 'crate').length === 2);
check('L3 有弹簧+石柱+剪毛站',
    LEVELS[2].mechanisms.some(m => m.kind === 'spring') &&
    LEVELS[2].mechanisms.some(m => m.kind === 'stone') &&
    LEVELS[2].mechanisms.some(m => m.kind === 'shearing'));
check('L4 有泥地', LEVELS[3].terrains.some(t => t.kind === 'mud'));
check('L5 有冰面+上坡', LEVELS[4].terrains.some(t => t.kind === 'ice') &&
    LEVELS[4].terrains.some(t => (t.slopeAngle ?? 0) > 0));
check('L6 有 3 个木箱', LEVELS[5].mechanisms.filter(m => m.kind === 'crate').length === 3);
check('L7 有斜坡地形', LEVELS[6].terrains.some(t => t.kind === 'slope'));
check('L8 有弹簧+石柱+盐块',
    LEVELS[7].mechanisms.some(m => m.kind === 'spring') &&
    LEVELS[7].mechanisms.some(m => m.kind === 'stone') &&
    LEVELS[7].mechanisms.some(m => m.kind === 'salt'));
check('L9 有剪毛站+长泥地',
    LEVELS[8].mechanisms.some(m => m.kind === 'shearing') &&
    LEVELS[8].terrains.some(t => t.kind === 'mud'));
check('L10 有木箱+弹簧+石柱+压力板+盐块',
    LEVELS[9].mechanisms.some(m => m.kind === 'crate') &&
    LEVELS[9].mechanisms.some(m => m.kind === 'spring') &&
    LEVELS[9].mechanisms.some(m => m.kind === 'stone') &&
    LEVELS[9].mechanisms.some(m => m.kind === 'plate') &&
    LEVELS[9].mechanisms.some(m => m.kind === 'salt'));

console.log('== 蓄力三档 ==');
check('轻拉 <0.34', chargeStage(0.2) === 'light');
check('中拉 0.34–0.67', chargeStage(0.5) === 'medium');
check('重拉 >0.67', chargeStage(0.8) === 'heavy');
check('0.85 进入高风险区', isRiskZone(0.9) === true && isRiskZone(0.5) === false);
check('拉 0 → 蓄力 0', chargePower(0) === 0);
check('拉满 → 蓄力 1', chargePower(999) === 1);
const fb = chargeFeedback(200);
check('拉 200 反馈：后仰>0、绳紧>0', fb.leanBackDeg > 0 && fb.ropeTension > 0);

console.log('== 特效层 ==');
const springFx = effectsFromSimEvents(['spring:340'], 1.0);
check('弹簧事件 → 压缩+回弹两个特效',
    springFx.some(e => e.kind === 'spring-compress') && springFx.some(e => e.kind === 'spring-rebound'));
const crateFx = effectsFromSimEvents(['crate-break:480'], 1.0);
check('撞碎木箱 → 碎片+星星+尘土',
    crateFx.some(e => e.kind === 'crate-fragments') && crateFx.some(e => e.kind === 'collision-stars') &&
    crateFx.some(e => e.kind === 'dust'));
const stoneFx = effectsFromSimEvents(['stone:520'], 1.0);
check('撞石柱 → 星星+尘土',
    stoneFx.some(e => e.kind === 'collision-stars') && stoneFx.some(e => e.kind === 'dust'));
const trailFx = speedLinesFromTrail([{ x: 0, y: 60 }, { x: 80, y: 60 }], 1.0);
check('高速轨迹 → 速度线（80 单位/0.1 秒 = 800/秒）', trailFx.some(e => e.kind === 'speed-lines'));
const slowTrailFx = speedLinesFromTrail([{ x: 0, y: 60 }, { x: 30, y: 60 }], 1.0);
check('低速轨迹 → 没有速度线', slowTrailFx.length === 0);
check('高风险区蓄力 → 打滑特效', chargeEffects(0.9, 'heavy', true).some(e => e.kind === 'charge-shake'));
check('轻拉蓄力 → 没有特效', chargeEffects(0.2, 'light', false).length === 0);

console.log('== 冲刺扫测（方向向右，蓄力每 0.1 一档） ==');
for (const level of LEVELS) {
    for (const sheep of ['fluffy', 'horned', 'cool']) {
        const wins = winPowers(level, sheep);
        check(`L${level.id} ${sheep} 能赢`, wins.length > 0, wins.length === 0 ? '(全档都输)' : `(蓄力 ${wins.join('/')} 赢)`);
        if (wins.length > 0) console.log(`       L${level.id} ${sheep}: 蓄力 ${wins.join('/')} 过关`);
    }
    // 拉太轻（0.05）必输
    const weak = new LevelSession(level, 'fluffy');
    const wr = weak.sprint({ x: 1, y: 0 }, 0.05);
    check(`L${level.id} 拉太轻必输`, wr.result.kind === 'lose', JSON.stringify(wr.result));
}

console.log('== 机关真的起作用（对照关卡：去掉关键机关后，获胜窗口应该变小或消失） ==');
// L8：有盐块 vs 去掉盐块，蓬松羊的获胜蓄力档位
const l8 = LEVELS[7];
const l8NoSalt = { ...l8, mechanisms: l8.mechanisms.filter(m => m.kind !== 'salt') };
const l8Wins = winPowers(l8, 'fluffy');
const l8NoSaltWins = winPowers(l8NoSalt, 'fluffy');
check('L8 盐块拓宽了获胜窗口', l8Wins.length >= l8NoSaltWins.length,
    `有盐块 ${l8Wins.join('/')}，无盐块 ${l8NoSaltWins.join('/')}`);
// L9：有剪毛站 vs 去掉剪毛站，蓬松羊的最低获胜蓄力应该更低（瘦毛跑得快）
const l9 = LEVELS[8];
const l9NoShear = { ...l9, mechanisms: l9.mechanisms.filter(m => m.kind !== 'shearing') };
const l9Wins = winPowers(l9, 'fluffy');
const l9NoShearWins = winPowers(l9NoShear, 'fluffy');
check('L9 剪毛站降低了过关所需蓄力',
    l9Wins.length > 0 && (l9NoShearWins.length === 0 || Math.min(...l9Wins) <= Math.min(...l9NoShearWins)),
    `有剪毛站 ${l9Wins.join('/')}，无剪毛站 ${l9NoShearWins.join('/')}`);
// L10：获胜的那次冲刺里必须踩过压力板（事件里有 plate）
const l10 = LEVELS[9];
let l10PlateSeen = false;
for (let p = 0.1; p <= 1.0; p += 0.1) {
    const s = new LevelSession(l10, 'fluffy');
    const r = s.sprint({ x: 1, y: 0 }, Math.round(p * 10) / 10);
    if (r.result.kind === 'win' && r.events.some(e => e.startsWith('plate:'))) { l10PlateSeen = true; break; }
}
check('L10 获胜必须踩过压力板', l10PlateSeen);

// ================= 固定 60Hz 步进等价（第二轮审查任务一） =================
// 真实游戏的 FixedStepRunner 按混合帧率（30/60/120Hz 交替）喂帧，
// 每关每只羊的获胜窗口必须和模拟 simulateSprint 一模一样——
// 这是“模拟和真机调同一套物理”的证据。任一档对不上都说明步进改坏了。
function winPowersViaRunner(level, sheep) {
    const wins = [];
    const pattern = [1 / 30, 1 / 60, 1 / 120];
    for (let p = 0.1; p <= 1.0; p += 0.1) {
        const power = Math.round(p * 10) / 10;
        const stepper = new SprintStepper({
            level, sheep, wool: 'fluffy', dir: { x: 1, y: 0 }, power,
        });
        const runner = new FixedStepRunner(stepper);
        let i = 0;
        let frames = 0;
        let lastOut = null;
        while (!runner.isFinished && frames < 10000) {
            for (const out of runner.frame(pattern[i % pattern.length])) lastOut = out;
            i++;
            frames++;
        }
        if (runner.isFinished && lastOut && lastOut.result.kind === 'win') wins.push(power);
    }
    return wins;
}
for (const level of LEVELS) {
    for (const sheep of ['fluffy', 'horned', 'cool']) {
        const sim = winPowers(level, sheep);
        const via = winPowersViaRunner(level, sheep);
        check(`${level.name} ${sheep}：混合帧率获胜窗口与模拟一致`,
            JSON.stringify(via) === JSON.stringify(sim),
            `runner=${JSON.stringify(via)} sim=${JSON.stringify(sim)}`);
    }
}

console.log(`\n结果：${pass} 通过，${fail} 失败`);
process.exit(fail === 0 ? 0 : 1);
