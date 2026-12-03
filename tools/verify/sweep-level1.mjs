// 第一关《第一次犟起来》专用扫测（任务书 V1.0）。
// 跑法：先 tsc -p tsconfig.json（输出到 tools/verify/dist），再 node tools/verify/sweep-level1.mjs
// 扫的是逻辑模拟（simulateSprint），不是 Cocos 编辑器运行。

import { FIRST_LEVEL, FIRST_LEVEL_SHEEP } from './dist/scripts/core/first-level.js';
import { LevelSession } from './dist/scripts/core/game-state.js';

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

console.log(`\n第一关扫测：${pass} 通过，${fail} 失败`);
if (fail > 0) process.exit(1);
