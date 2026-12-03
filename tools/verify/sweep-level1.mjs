// 第一关《第一次犟起来》专用扫测（任务书 V1.0）。
// 跑法：先 tsc -p tsconfig.json（输出到 tools/verify/dist），再 node tools/verify/sweep-level1.mjs
// 扫的是逻辑模拟（simulateSprint），不是 Cocos 编辑器运行。

import { FIRST_LEVEL, FIRST_LEVEL_SHEEP } from './dist/scripts/core/first-level.js';
import { LevelSession } from './dist/scripts/core/game-state.js';
import {
    screenDragToLaunch, screenDragToLogicDir, screenPointToLogic,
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

console.log(`\n第一关扫测：${pass} 通过，${fail} 失败`);
if (fail > 0) process.exit(1);
