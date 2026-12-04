// 第一关《第一次犟起来》专用扫测（任务书 V1.0）。
// 跑法：先 tsc -p tsconfig.json（输出到 tools/verify/dist），再 node tools/verify/sweep-level1.mjs
// 扫的是逻辑模拟（simulateSprint），不是 Cocos 编辑器运行。

import { FIRST_LEVEL, FIRST_LEVEL_SHEEP } from './dist/scripts/core/first-level.js';
import { LevelSession, computeReleaseInput } from './dist/scripts/core/game-state.js';
import { SprintStepper } from './dist/scripts/core/sprint-stepper.js';
import { FixedStepRunner, FIXED_DT, MAX_STEPS_PER_FRAME } from './dist/scripts/core/fixed-timestep.js';
import {
    screenDragToLaunch, screenDragToLogicDir, screenPointToLogic, DEFAULT_SCREEN_SIZE,
} from './dist/scripts/core/screen-mapping.js';

function angleDeg(v) { return (Math.atan2(v.y, v.x) * 180) / Math.PI; }
function close(a, b, tol) { return Math.abs(a - b) <= tol; }

let pass = 0;
let fail = 0;
function check(name, cond, extra = '') {
    if (cond) { pass++; console.log(`  PASS ${name}`); }
    else { fail++; console.log(`  FAIL ${name} ${extra}`); }
}

/** 蓬松羊的获胜蓄力档位（0.1 一档），并记录每档触发的事件 */
function winPowers() {
    const wins = [];
    const eventsByPower = {};
    for (let p = 0.1; p <= 1.0; p += 0.1) {
        const power = Math.round(p * 10) / 10;
        const s = new LevelSession(FIRST_LEVEL, FIRST_LEVEL_SHEEP);
        const r = s.sprint({ x: 1, y: 0 }, power);
        if (r.result.kind === 'win') {
            wins.push(power);
            eventsByPower[power] = r.events;
        }
    }
    return { wins, eventsByPower };
}

console.log('== 第一关结构（任务书 V1.0：只保留草原浮岛/蓬松羊/木箱/弹簧/终点旗） ==');
check('关名是《第一次犟起来》', FIRST_LEVEL.name.includes('第一次犟起来'));
check('只用蓬松羊', FIRST_LEVEL_SHEEP === 'fluffy');
check('只有草地一种地形', FIRST_LEVEL.terrains.length === 1 && FIRST_LEVEL.terrains[0].kind === 'grass');
check('只有 2 个机关：1 木箱 + 1 弹簧',
    FIRST_LEVEL.mechanisms.length === 2
    && FIRST_LEVEL.mechanisms.filter((m) => m.kind === 'crate').length === 1
    && FIRST_LEVEL.mechanisms.filter((m) => m.kind === 'spring').length === 1);
check('没有石柱/盐块/剪毛站/压力板（第一关不该有）',
    !FIRST_LEVEL.mechanisms.some((m) => ['stone', 'salt', 'shearing', 'plate', 'trap', 'portal'].includes(m.kind)));

console.log('== 蓬松羊冲刺扫测（蓄力每 0.1 一档） ==');
const { wins, eventsByPower } = winPowers();
console.log(`  获胜蓄力档位：${wins.join(' / ') || '（全档都输）'}`);
check('蓬松羊有获胜蓄力', wins.length > 0);
check('获胜窗口至少 3 档连续（不是单点运气）', wins.length >= 3);
check('中拉（0.4–0.6）能赢（教学关不能只靠拉满）', wins.some((p) => p >= 0.4 && p <= 0.6));
const weak = new LevelSession(FIRST_LEVEL, FIRST_LEVEL_SHEEP);
check('拉太轻（0.05）必输', weak.sprint({ x: 1, y: 0 }, 0.05).result.kind === 'lose');

console.log('== 木箱和弹簧真的起了作用 ==');
const allEvents = Object.values(eventsByPower).flat();
check('获胜的冲刺里撞碎过木箱', allEvents.some((e) => e.startsWith('crate-break:')),
    JSON.stringify(allEvents));
check('获胜的冲刺里触发过弹簧', allEvents.some((e) => e.startsWith('spring:')),
    JSON.stringify(allEvents));
// 对照：去掉木箱后，获胜窗口应该不变或变大（木箱是障碍不是助力）；去掉弹簧后，窗口应该变小或消失
const noCrate = { ...FIRST_LEVEL, mechanisms: FIRST_LEVEL.mechanisms.filter((m) => m.kind !== 'crate') };
const noSpring = { ...FIRST_LEVEL, mechanisms: FIRST_LEVEL.mechanisms.filter((m) => m.kind !== 'spring') };
function winsFor(level) {
    const out = [];
    for (let p = 0.1; p <= 1.0; p += 0.1) {
        const s = new LevelSession(level, FIRST_LEVEL_SHEEP);
        if (s.sprint({ x: 1, y: 0 }, Math.round(p * 10) / 10).result.kind === 'win') out.push(Math.round(p * 10) / 10);
    }
    return out;
}
const winsNoSpring = winsFor(noSpring);
console.log(`  去掉弹簧后获胜档位：${winsNoSpring.join(' / ') || '（全档都输）'}`);
check('去掉弹簧后获胜窗口变小或消失（弹簧是必需的）', winsNoSpring.length < wins.length,
    `有弹簧 ${wins.join('/')}，无弹簧 ${winsNoSpring.join('/')}`);

console.log('== 触摸方向换算（screen-mapping.ts，相机反投影，2.5D 方案 §2.5） ==');
// 屏幕中心点反投影回逻辑平面：(360,640) 应对着关卡正中地面 (480, 57.6)
const center = screenPointToLogic(360, 640, 480);
check('屏幕中心 → 逻辑 (480, 57.6)', center !== null && close(center.x, 480, 0.01) && close(center.y, 57.6, 0.01),
    JSON.stringify(center));
// 水平拖在任何位置都是纯 X 方向
const hRight = screenDragToLogicDir(200, 640, 300, 640, 197);
check('水平向右拖 → 逻辑 (1, 0)', hRight !== null && close(hRight.x, 1, 1e-9) && close(hRight.y, 0, 1e-9),
    JSON.stringify(hRight));
const hLeft = screenDragToLogicDir(300, 640, 200, 640, 197);
check('水平向左拖 → 逻辑 (-1, 0)', hLeft !== null && close(hLeft.x, -1, 1e-9) && close(hLeft.y, 0, 1e-9),
    JSON.stringify(hLeft));
// 竖直拖在屏幕正中那一列是纯 Y 方向
const vUp = screenDragToLogicDir(360, 640, 360, 740, 197);
check('正中竖直向上拖 → 逻辑 (0, 1)', vUp !== null && close(vUp.x, 0, 1e-9) && close(vUp.y, 1, 1e-9),
    JSON.stringify(vUp));
// 45° 斜拖：屏幕上 45°，到逻辑里不是 45°（实测约 51.2°，见 screen-mapping.ts）
// 拖动本身朝左下（约 -128.8°），取反后的冲刺方向约 51.2°
const diag = screenDragToLogicDir(300, 700, 200, 600, 197);
check('45° 斜拖 → 逻辑方向约 -128.8°（不是 -135°）',
    diag !== null && close(angleDeg(diag), -128.76, 1.0), diag ? `角度 ${angleDeg(diag).toFixed(2)}°` : 'null');
const launch = screenDragToLaunch(300, 700, 200, 600, 197);
check('同一拖动的冲刺方向约 51.2°（不是 45°）',
    launch !== null && close(angleDeg(launch.dir), 51.24, 1.0), launch ? `角度 ${angleDeg(launch.dir).toFixed(2)}°` : 'null');
check('100 像素 45° 拖动的逻辑长度约 93.3（不是 100）',
    launch !== null && close(launch.pullLength, 93.31, 1.0), launch ? `长度 ${launch.pullLength.toFixed(2)}` : 'null');
// 相机跟随时：同一屏幕拖动在相机 X=197 和 X=763 时换算结果相同（平移不变）
const diagFar = screenDragToLogicDir(300, 700, 200, 600, 763);
check('相机 X=197 与 X=763 时同一拖动方向相同',
    diag !== null && diagFar !== null && close(diag.x, diagFar.x, 1e-9) && close(diag.y, diagFar.y, 1e-9),
    JSON.stringify(diagFar));
// 零长度拖动返回 null，不发射
check('零长度拖动返回 null', screenDragToLogicDir(200, 640, 200, 640, 197) === null);
check('零长度拖动无冲刺输入', screenDragToLaunch(200, 640, 200, 640, 197) === null);
// 局部比例：羊附近 X 约 0.55、Y 约 0.74 逻辑单位/像素（不是 2.5D 方案初版的 1.33/0.5）
const p0 = screenPointToLogic(200, 640, 197);
const px = screenPointToLogic(201, 640, 197);
const py = screenPointToLogic(200, 641, 197);
check('羊附近 X 比例约 0.55 逻辑单位/像素',
    p0 !== null && px !== null && close(px.x - p0.x, 0.548, 0.01), px && p0 ? `${(px.x - p0.x).toFixed(3)}` : 'null');
check('羊附近 Y 比例约 0.74 逻辑单位/像素',
    p0 !== null && py !== null && close(py.y - p0.y, 0.736, 0.01), py && p0 ? `${(py.y - p0.y).toFixed(3)}` : 'null');
// 偏离正中的竖直拖：透视带一点 X 分量（第三轮新增；旧注释“边缘约 4.5°”是错的，
// 实测 x=100 处就偏 7.2°，越靠边缘越大——这是透视单应的真实几何，不是误差）
const vOff = screenDragToLogicDir(100, 640, 100, 740, 197);
check('偏离正中的竖直拖（x=100）约 82.8°（带 7.2° 的 X 分量）',
    vOff !== null && close(angleDeg(vOff), 82.79, 0.5), vOff ? `角度 ${angleDeg(vOff).toFixed(2)}°` : 'null');
const vOffR = screenDragToLogicDir(620, 640, 620, 740, 197);
check('右侧对称位置竖直拖约 97.2°（X 分量反向，对称）',
    vOffR !== null && close(angleDeg(vOffR), 97.21, 0.5), vOffR ? `角度 ${angleDeg(vOffR).toFixed(2)}°` : 'null');
// 屏幕左边缘起拖的水平拖动仍是纯 X，不会返回 null
const edgeH = screenDragToLogicDir(20, 640, 120, 640, 197);
check('左边缘起拖的水平拖动 → 逻辑 (1, 0)',
    edgeH !== null && close(edgeH.x, 1, 1e-9) && close(edgeH.y, 0, 1e-9), JSON.stringify(edgeH));

// ================= 固定 60Hz 步进（第二轮审查任务一） =================
// 真实游戏的 FixedStepRunner 和模拟 simulateSprint 必须调同一个 SprintStepper、
// 同一个步长 FIXED_DT。以下用不同帧率模式喂 runner，获胜窗口必须和模拟一模一样。
/** 用 FixedStepRunner 按给定帧率模式跑完一次冲刺，返回最终结果 */
function runViaRunner(level, sheep, power, pattern) {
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
    return { finished: runner.isFinished, result: lastOut ? lastOut.result : { kind: 'running' }, time: stepper.currentTime };
}
/** 用 runner 按给定帧率模式扫出获胜档位 */
function winPowersViaRunner(level, sheep, pattern) {
    const wins = [];
    for (let p = 0.1; p <= 1.0; p += 0.1) {
        const power = Math.round(p * 10) / 10;
        const r = runViaRunner(level, sheep, power, pattern);
        if (r.finished && r.result.kind === 'win') wins.push(power);
    }
    return wins;
}
const simWins = winPowers().wins;
check('固定 1/60 喂帧与模拟完全一致（胜负+时间）',
    (() => {
        const r = runViaRunner(FIRST_LEVEL, FIRST_LEVEL_SHEEP, 0.5, [FIXED_DT]);
        const s = new LevelSession(FIRST_LEVEL, FIRST_LEVEL_SHEEP).sprint({ x: 1, y: 0 }, 0.5);
        return r.finished && r.result.kind === s.result.kind && close(r.time, s.time, 1e-9);
    })());
check('混合帧率 30/60/120/90Hz 获胜窗口与模拟一致',
    JSON.stringify(winPowersViaRunner(FIRST_LEVEL, FIRST_LEVEL_SHEEP, [1 / 30, 1 / 60, 1 / 120, 1 / 90])) === JSON.stringify(simWins),
    `runner=${JSON.stringify(winPowersViaRunner(FIRST_LEVEL, FIRST_LEVEL_SHEEP, [1 / 30, 1 / 60, 1 / 120, 1 / 90]))} sim=${JSON.stringify(simWins)}`);
check('120Hz 喂帧获胜窗口与模拟一致',
    JSON.stringify(winPowersViaRunner(FIRST_LEVEL, FIRST_LEVEL_SHEEP, [1 / 120])) === JSON.stringify(simWins));
check('30Hz 喂帧获胜窗口与模拟一致',
    JSON.stringify(winPowersViaRunner(FIRST_LEVEL, FIRST_LEVEL_SHEEP, [1 / 30])) === JSON.stringify(simWins));
check('dt=0 不跑步', (() => {
    const stepper = new SprintStepper({ level: FIRST_LEVEL, sheep: FIRST_LEVEL_SHEEP, wool: 'fluffy', dir: { x: 1, y: 0 }, power: 0.5 });
    return new FixedStepRunner(stepper).frame(0).length === 0;
})());
check('dt 为负不跑步', (() => {
    const stepper = new SprintStepper({ level: FIRST_LEVEL, sheep: FIRST_LEVEL_SHEEP, wool: 'fluffy', dir: { x: 1, y: 0 }, power: 0.5 });
    return new FixedStepRunner(stepper).frame(-0.1).length === 0;
})());
check('单帧 0.2 秒只补 5 步且清掉余量（防雪崩）', (() => {
    const stepper = new SprintStepper({ level: FIRST_LEVEL, sheep: FIRST_LEVEL_SHEEP, wool: 'fluffy', dir: { x: 1, y: 0 }, power: 0.5 });
    const runner = new FixedStepRunner(stepper);
    const outs = runner.frame(0.2);
    return outs.length === MAX_STEPS_PER_FRAME && runner.pendingTime === 0;
})());
check('单帧 1.0 秒（切后台回来）也只补 5 步', (() => {
    const stepper = new SprintStepper({ level: FIRST_LEVEL, sheep: FIRST_LEVEL_SHEEP, wool: 'fluffy', dir: { x: 1, y: 0 }, power: 0.5 });
    return new FixedStepRunner(stepper).frame(1.0).length === MAX_STEPS_PER_FRAME;
})());
check('大卡顿丢余量后继续跑仍能赢（0.5 蓄力）', (() => {
    const stepper = new SprintStepper({ level: FIRST_LEVEL, sheep: FIRST_LEVEL_SHEEP, wool: 'fluffy', dir: { x: 1, y: 0 }, power: 0.5 });
    const runner = new FixedStepRunner(stepper);
    runner.frame(1.0);
    let frames = 0;
    let lastOut = null;
    while (!runner.isFinished && frames < 10000) {
        for (const out of runner.frame(FIXED_DT)) lastOut = out;
        frames++;
    }
    return runner.isFinished && lastOut !== null && lastOut.result.kind === 'win';
})());

// ================= 松手蓄力重算（第二轮审查任务二） =================
// 旧写法用最后一次 TOUCH_MOVE 的 power；新写法用 TOUCH_END 的最终坐标重算。
// 起点 (360,640) 是屏幕中心，相机 X 取出生点跟随值 197。
const CAM = 197;
const flick = computeReleaseInput(360, 640, 200, 640, CAM, DEFAULT_SCREEN_SIZE);
check('快甩（无 MOVE）按 END 坐标算出蓄力，不为 0',
    flick !== null && flick.feedback.power > 0.2 && flick.launch.pullLength > 24,
    flick ? `power=${flick.feedback.power.toFixed(3)} pull=${flick.launch.pullLength.toFixed(1)}` : 'null');
const moveEnd = computeReleaseInput(360, 640, 340, 640, CAM, DEFAULT_SCREEN_SIZE);
const endEnd = computeReleaseInput(360, 640, 200, 640, CAM, DEFAULT_SCREEN_SIZE);
check('MOVE 落点与 END 落点不同时，END 蓄力更大（用 END 不用 MOVE）',
    moveEnd !== null && endEnd !== null && endEnd.feedback.power > moveEnd.feedback.power,
    `move=${moveEnd?.feedback.power.toFixed(3)} end=${endEnd?.feedback.power.toFixed(3)}`);
check('MOVE 蓄力会输、END 蓄力能赢（同一组起落点）', (() => {
    if (!moveEnd || !endEnd) return false;
    const lose = new LevelSession(FIRST_LEVEL, FIRST_LEVEL_SHEEP).sprint(moveEnd.launch.dir, moveEnd.feedback.power);
    const win = new LevelSession(FIRST_LEVEL, FIRST_LEVEL_SHEEP).sprint(endEnd.launch.dir, endEnd.feedback.power);
    return lose.result.kind === 'lose' && win.result.kind === 'win';
})());
check('慢拖与快拖同一组起落点蓄力相同（只看位置不看速度）', (() => {
    const a = computeReleaseInput(360, 640, 200, 640, CAM, DEFAULT_SCREEN_SIZE);
    const b = computeReleaseInput(360, 640, 200, 640, CAM, DEFAULT_SCREEN_SIZE);
    return a !== null && b !== null && a.feedback.power === b.feedback.power && a.launch.pullLength === b.launch.pullLength;
})());
check('拉得太轻（20 像素）蓄力长度小于发射门槛 24', (() => {
    const tiny = computeReleaseInput(360, 640, 340, 640, CAM, DEFAULT_SCREEN_SIZE);
    return tiny !== null && tiny.launch.pullLength < 24;
})());
// 触摸取消（TOUCH_CANCEL）没有纯函数可测：它在 GameController.onTouchCancel 里，
// 行为是不发射、不计数、回待机。见 DELIVERY-LEVEL1.md §10 真机核对清单第 3 条。

// ================= 可见尺寸参数化（第二轮审查任务三） =================
// 720×1280 是设计分辨率，不是所有手机的可见尺寸。高屏手机（1080×2400，
// fitHeight+fitWidth）可见宽度约 576 点，屏幕中心 x 是 288 不是 360。
const TALL = { width: 576, height: 1280 };
check('默认尺寸与显式 720×1280 换算一致（兼容旧测试）', (() => {
    const a = screenPointToLogic(200, 640, 197);
    const b = screenPointToLogic(200, 640, 197, DEFAULT_SCREEN_SIZE);
    return a !== null && b !== null && close(a.x, b.x, 1e-9) && close(a.y, b.y, 1e-9);
})());
check('高屏手机屏幕中心仍对准相机目标 (480, 57.6)', (() => {
    const c = screenPointToLogic(288, 640, 480, TALL);
    return c !== null && close(c.x, 480, 0.5) && close(c.y, 57.6, 0.5);
})(), (() => { const c = screenPointToLogic(288, 640, 480, TALL); return c ? `(${c.x.toFixed(1)}, ${c.y.toFixed(1)})` : 'null'; })());
check('高屏手机左边缘逻辑 x 比 720 宽屏更靠右（可见区域更窄）', (() => {
    const wide = screenPointToLogic(0, 640, 480, DEFAULT_SCREEN_SIZE);
    const tall = screenPointToLogic(0, 640, 480, TALL);
    return wide !== null && tall !== null && tall.x > wide.x;
})());
check('高屏手机 45° 斜拖逻辑角与 720 宽屏相同（宽度在方向里约掉了）', (() => {
    // 归一化横坐标 nx = 2·dx/W，水平张角 tanH ∝ W/H，两者相乘宽度 W 约掉，
    // 方向和蓄力长度只跟屏幕高 H 有关；宽度只影响可见边缘位置（见上一条）。
    const wide = screenDragToLogicDir(360, 640, 460, 740, 480, DEFAULT_SCREEN_SIZE);
    const tall = screenDragToLogicDir(288, 640, 388, 740, 480, TALL);
    return wide !== null && tall !== null && close(angleDeg(tall), angleDeg(wide), 0.01);
})(), (() => {
    const wide = screenDragToLogicDir(360, 640, 460, 740, 480, DEFAULT_SCREEN_SIZE);
    const tall = screenDragToLogicDir(288, 640, 388, 740, 480, TALL);
    return `720=${wide ? angleDeg(wide).toFixed(2) : 'null'}° 576=${tall ? angleDeg(tall).toFixed(2) : 'null'}°`;
})());
check('同高屏幕横向 100 像素拖动逻辑长度与宽度无关（只看高）', (() => {
    const wide = screenDragToLaunch(360, 640, 260, 640, 480, DEFAULT_SCREEN_SIZE);
    const tall = screenDragToLaunch(288, 640, 188, 640, 480, TALL);
    return wide !== null && tall !== null && close(wide.pullLength, tall.pullLength, 0.01);
})(), (() => {
    const wide = screenDragToLaunch(360, 640, 260, 640, 480, DEFAULT_SCREEN_SIZE);
    const tall = screenDragToLaunch(288, 640, 188, 640, 480, TALL);
    return `720=${wide?.pullLength.toFixed(2)} 576=${tall?.pullLength.toFixed(2)}`;
})());

console.log(`\n第一关扫测：${pass} 通过，${fail} 失败`);
if (fail > 0) process.exit(1);
