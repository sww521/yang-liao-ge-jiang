// RetryButton 点击 → retry() 的 Node 级测试（第四轮）。
// 跑法：node tools/verify/retry-check.mjs（脚本开头先 tsc 编译，读 tools/verify/dist）。
// 做法：用 cc-mock.cjs 把编译后的 GameController / HUDController / SheepController /
// LevelLoader / CameraFollow 在 Node 里跑起来，模拟一次真实冲刺后点重试，
// 断言位置、蓄力、次数、机关重建、相机、HUD 全部回到初始状态。
// 测的是组件逻辑，不是编辑器运行：编辑器里按钮能不能点中、点下去有没有反应，
// 仍须真机/编辑器验证（DELIVERY §13，未验证）。

import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import Module from 'node:module';

// 先编译，保证 dist 是最新代码
execSync('npx tsc -p tools/typecheck/tsconfig.json', { stdio: 'ignore' });

// 把 dist 里对 'cc' 的 require 劫持到桩上
const require = createRequire(import.meta.url);
const mockPath = require.resolve('./cc-mock.cjs');
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...args) {
    if (request === 'cc') return mockPath;
    return origResolve.call(this, request, ...args);
};
const cc = require('./cc-mock.cjs');
const { GameController } = require('./dist/scripts/components/GameController.js');
const { HUDController } = require('./dist/scripts/components/HUDController.js');
const { SheepController } = require('./dist/scripts/components/SheepController.js');
const { LevelLoader } = require('./dist/scripts/components/LevelLoader.js');
const { CameraFollow } = require('./dist/scripts/components/CameraFollow.js');
const { FIRST_LEVEL } = require('./dist/scripts/core/first-level.js');

let pass = 0;
let fail = 0;
function check(name, cond, extra = '') {
    if (cond) { pass++; console.log(`  PASS ${name}`); }
    else { fail++; console.log(`  FAIL ${name} ${extra}`); }
}
const close = (a, b) => Math.abs(a - b) < 1e-9;

// ---- 搭一个最小场景 ----
const sheepNode = new cc.Node('Sheep');
const sheep = sheepNode.addComponent(SheepController);
const levelRoot = new cc.Node('LevelRoot');
const loader = levelRoot.addComponent(LevelLoader);
let buildCount = 0;
const origBuild = loader.build.bind(loader);
loader.build = (level) => { buildCount++; return origBuild(level); };
const cameraNode = new cc.Node('MainCamera');
const cam = cameraNode.addComponent(CameraFollow);
cam.target = sheepNode;
let snapCount = 0;
const origSnap = cam.snap.bind(cam);
cam.snap = () => { snapCount++; return origSnap(); };

const hudNode = new cc.Node('HUD');
const hud = hudNode.addComponent(HUDController);
hud.chargeBar = new cc.ProgressBar();
hud.chargeLabel = new cc.Label();
hud.levelLabel = new cc.Label();
hud.teachingLabel = new cc.Label();
hud.woolLabel = new cc.Label();
hud.resultLabel = new cc.Label();
const retryBtnNode = new cc.Node('RetryButton');
const retryBtn = retryBtnNode.addComponent(cc.Button);
hud.retryButton = retryBtnNode;

const gameNode = new cc.Node('Game');
const gc = gameNode.addComponent(GameController);
gc.sheepNode = sheepNode;
gc.levelRoot = levelRoot;
gc.hud = hud;
gc.cameraFollow = cam;
gc.useFirstLevel = true;

const touch = (x, y) => new cc.EventTouch({ x, y });
const fire = (type, event) => {
    const h = cc.input._handlers[type];
    if (h) h.cb.call(h.target, event);
};
const clickRetry = () => {
    const handler = retryBtnNode._handlers[cc.Button.EventType.CLICK];
    if (!handler) throw new Error('重试按钮没有注册 CLICK 回调');
    handler();
};

console.log('== 初始加载 ==');
hud.onLoad();
gc.onLoad();
check('ChargeBar.barSprite 由 resources.load 补上', hud.chargeBar.barSprite instanceof cc.SpriteFrame);
check("resources.load 走 'white'（assets/resources/white.png）", cc.resources._loads.includes('white'));
check('onLoad 建了一次关卡（LevelLoader.build）', buildCount === 1, `实际 ${buildCount}`);
check('出生点 (120, 60)', close(gc.pos.x, FIRST_LEVEL.start.x) && close(gc.pos.y, FIRST_LEVEL.start.y),
    `实际 (${gc.pos.x}, ${gc.pos.y})`);
check('初始 phase=observe', gc.phase === 'observe', `实际 ${gc.phase}`);
check('相机 snap 到出生点 X=197', snapCount >= 1 && close(cameraNode.position.x, 197),
    `实际 x=${cameraNode.position.x}`);

console.log('== 冲刺中点重试 ==');
fire(cc.Input.EventType.TOUCH_START, touch(360, 640));
fire(cc.Input.EventType.TOUCH_MOVE, touch(200, 640));
fire(cc.Input.EventType.TOUCH_END, touch(200, 640));
check('松手后进入 sprint', gc.phase === 'sprint', `实际 ${gc.phase}`);
for (let i = 0; i < 5; i++) gc.update(1 / 60);
const movedX = gc.pos.x;
check('冲了 5 帧后位置已离开出生点', movedX !== FIRST_LEVEL.start.x, `实际 x=${movedX}`);
clickRetry();
check('重试后回到出生点', close(gc.pos.x, FIRST_LEVEL.start.x) && close(gc.pos.y, FIRST_LEVEL.start.y),
    `实际 (${gc.pos.x}, ${gc.pos.y})`);
check('重试后 power 清零', gc.power === 0, `实际 ${gc.power}`);
check('重试后 launches 清零（下一局星数不受上一局拖累）', gc.launches === 0, `实际 ${gc.launches}`);
check('重试后 phase 回 observe', gc.phase === 'observe', `实际 ${gc.phase}`);
check('重试后 stepper 已清（旧冲刺不再跑）', gc.stepper === null);
check('重试重建了关卡（木箱等机关恢复，build+1）', buildCount === 2, `实际 ${buildCount}`);
check('重试后相机 snap 回出生点', close(cameraNode.position.x, 197), `实际 x=${cameraNode.position.x}`);
check('重试后蓄力条归零', hud.chargeBar.progress === 0, `实际 ${hud.chargeBar.progress}`);

console.log('== 结算后点重试（launches 不清零的回归） ==');
gc.launches = 2;
gc.power = 0.6;
gc.phase = 'resolve';
clickRetry();
check('结算后重试 launches 清零', gc.launches === 0, `实际 ${gc.launches}`);
check('结算后重试 power 清零', gc.power === 0);
check('结算后重试关卡又重建一次', buildCount === 3, `实际 ${buildCount}`);

console.log('== 蓄力中途点重试（旧触摸不残留） ==');
fire(cc.Input.EventType.TOUCH_START, touch(360, 640));
fire(cc.Input.EventType.TOUCH_MOVE, touch(300, 640));
check('蓄力中 phase=charge', gc.phase === 'charge', `实际 ${gc.phase}`);
clickRetry();
check('蓄力中重试后 dragging 清掉', gc.dragging === false);
check('蓄力中重试后 phase 回 observe', gc.phase === 'observe', `实际 ${gc.phase}`);
fire(cc.Input.EventType.TOUCH_END, touch(300, 640));
check('残留的 TOUCH_END 不再起新冲刺', gc.phase === 'observe' && gc.stepper === null,
    `实际 phase=${gc.phase}`);

console.log(`\n重试检查：${pass} 通过，${fail} 失败`);
process.exit(fail === 0 ? 0 : 1);
