// GameBootstrap 启动接线 + GameFlow 重试的 Node 级测试（第一阶段新增）。
// 跑法：node tools/verify/bootstrap-check.mjs（脚本开头先 tsc 编译，读 tools/verify/dist）。
// 做法：用 cc-mock.cjs（带真实子节点树、addComponent 调 onLoad）把编译后的
// GameBootstrap 跑起来，断言：
//   1. 只挂 GameBootstrap 一个组件，就能把 5 个表现层组件挂齐、GameFlow 启动；
//   2. 第一关几何体按 FIRST_LEVEL 建出来（浮岛/木箱/弹簧/旗子都在 LevelRoot 下）；
//   3. HUD 文案正确（关卡名、教学提示）；
//   4. 模拟一次拖动+松手冲刺，跑满 700 帧后点重试，关卡重建、羊回出生点、不崩。
// 测的是启动接线与流程逻辑，不是编辑器运行：编辑器里节点名字、相机角度、
// HUD 排版能不能对上，仍须编辑器实际验证（第二阶段）。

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
const { GameBootstrap } = require('./dist/scripts/components/GameBootstrap.js');
const { SheepView } = require('./dist/scripts/components/SheepView.js');
const { LevelView } = require('./dist/scripts/components/LevelView.js');
const { HudView } = require('./dist/scripts/components/HudView.js');
const { CameraRig } = require('./dist/scripts/components/CameraRig.js');
const { EffectsView } = require('./dist/scripts/components/EffectsView.js');
const { FIRST_LEVEL } = require('./dist/scripts/core/first-level.js');

let pass = 0;
let fail = 0;
function check(name, cond, extra = '') {
    if (cond) { pass++; console.log(`  PASS ${name}`); }
    else { fail++; console.log(`  FAIL ${name} ${extra}`); }
}

// ---- 搭一个最小“编辑器场景”：节点名字按 EDITOR-SETUP.md ----
const gameNode = new cc.Node('Game');
const sheepNode = new cc.Node('Sheep');
const levelRoot = new cc.Node('LevelRoot');
const mainCamera = new cc.Node('MainCamera');
// 真实场景里 MainCamera 节点上有 Camera 组件（CameraRig.onLoad 读它设背景色）；
// 测试里也要挂上，否则 onLoad 的 clearColor 路径测不到。
mainCamera.addComponent(cc.Camera);
const canvas = new cc.Node('Canvas');
const hudRoot = new cc.Node('HUD');
hudRoot.parent = canvas;
function labelNode(name) {
    const n = new cc.Node(name);
    n.addComponent(cc.Label);
    n.parent = hudRoot;
    return n;
}
function barNode(name) {
    const n = new cc.Node(name);
    n.addComponent(cc.ProgressBar);
    n.parent = hudRoot;
    return n;
}
function buttonNode(name) {
    const n = new cc.Node(name);
    n.addComponent(cc.Button);
    n.parent = hudRoot;
    return n;
}
const levelLabel = labelNode('LevelLabel');
const teachingLabel = labelNode('TeachingLabel');
const chargeBar = barNode('ChargeBar');
const chargeLabel = labelNode('ChargeLabel');
const woolLabel = labelNode('WoolLabel');
const resultLabel = labelNode('ResultLabel');
const retryBtn = buttonNode('RetryButton');
const pauseBtn = buttonNode('PauseButton');

// ---- 只挂 GameBootstrap 一个组件，启动 ----
// 注意：不用 addComponent 建它——真实引擎里编辑器是先把 @property 从场景文件
// 反序列化好、再调 onLoad；桩的 addComponent 会同步调 onLoad，
// 那时 @property 还没填，会先报一次缺节点。直接 new + 填好属性 + 调 onLoad，
// 才是编辑器的真实顺序。
const bootstrap = new GameBootstrap();
bootstrap.node = gameNode;
bootstrap.sheepNode = sheepNode;
bootstrap.levelRoot = levelRoot;
bootstrap.mainCamera = mainCamera;
bootstrap.hudRoot = hudRoot;
bootstrap.onLoad();

console.log('== 启动接线 ==');
check('SheepView 挂到 Sheep 上', sheepNode.getComponent(SheepView) !== null);
check('LevelView 挂到 LevelRoot 上', levelRoot.getComponent(LevelView) !== null);
check('HudView 挂到 HUD 上', hudRoot.getComponent(HudView) !== null);
check('EffectsView 挂到 Game 上', gameNode.getComponent(EffectsView) !== null);
check('CameraRig 挂到 MainCamera 上', mainCamera.getComponent(CameraRig) !== null);
check('CameraRig.target 是 Sheep', mainCamera.getComponent(CameraRig)?.target === sheepNode);
check('Sheep 有 3D 身体（Sheep3DBody）', sheepNode.getChildByName('Sheep3DBody') !== null);
// 全景总览（临时验收）：相机应固定在关卡中心、拉远框住整关，背景为浅天蓝。
const rig = mainCamera.getComponent(CameraRig);
check('总览模式默认开启', rig?.overview === true);
check('总览相机在 (480,1390,1400)', mainCamera.position.x === 480 && mainCamera.position.y === 1390 && mainCamera.position.z === 1400,
    `pos=(${mainCamera.position.x},${mainCamera.position.y},${mainCamera.position.z})`);
const cam = mainCamera.getComponent(cc.Camera);
check('背景为浅天蓝', cam && cam.clearColor.r === 135 && cam.clearColor.g === 206 && cam.clearColor.b === 235,
    `clearColor=(${cam?.clearColor.r},${cam?.clearColor.g},${cam?.clearColor.b})`);

console.log('== 第一关几何体（FIRST_LEVEL） ==');
const builtNames = levelRoot._children.map((c) => c.name);
check('浮岛建出来了', builtNames.some((n) => n.startsWith('terrain-grass')));
check('小土坡建出来了（旗子 y=200）', builtNames.some((n) => n === 'terrain-hill'));
check('木箱建出来了', builtNames.some((n) => n === 'mechanism-crate'));
check('弹簧建出来了（底座+弹簧圈）', builtNames.filter((n) => n.startsWith('mechanism-spring')).length === 2);
check('旗杆+旗面建出来了', builtNames.includes('flag-pole') && builtNames.includes('flag-cloth'));
check('羊在出生点 (120,60)', sheepNode.position.x === 120 && sheepNode.position.y === 60);

console.log('== HUD 文案 ==');
check('关卡名显示', levelLabel.getComponent(cc.Label).string.includes('第一次犟起来'));
check('教学提示显示', teachingLabel.getComponent(cc.Label).string.includes('按住蓬松羊'));
check('开局羊毛状态已同步', woolLabel.getComponent(cc.Label).string === '羊毛：蓬松', `wool=${woolLabel.getComponent(cc.Label).string}`);
check('蓄力条初始为 0', chargeBar.getComponent(cc.ProgressBar).progress === 0);

// ---- 模拟一次拖动 + 松手冲刺 ----
function fireTouch(type, x, y) {
    const h = cc.input._handlers[type];
    if (!h) throw new Error(`没有 ${type} 的订阅`);
    h.cb.call(h.target, new cc.EventTouch({ x, y }));
}
fireTouch('touch-start', 360, 640);
fireTouch('touch-move', 100, 640);
const powerAfterDrag = chargeBar.getComponent(cc.ProgressBar).progress;
check('拖动后蓄力条 > 0', powerAfterDrag > 0, `power=${powerAfterDrag}`);
fireTouch('touch-end', 100, 640);
// 松手后文字不重叠：冲刺开始时旧的蓄力档位文字应已清掉，只剩结果文字“冲啊！”
check('松手后蓄力文字已清掉', chargeLabel.getComponent(cc.Label).string === '', `charge=${chargeLabel.getComponent(cc.Label).string}`);
check('松手后结果显示“冲啊！”', resultLabel.getComponent(cc.Label).string === '冲啊！', `result=${resultLabel.getComponent(cc.Label).string}`);
// 跑满 700 帧（> 6 秒最大冲刺时长），冲刺一定分出胜负
for (let i = 0; i < 700; i++) bootstrap.update(1 / 60);
const resultAfterSprint = resultLabel.getComponent(cc.Label).string;
check('冲刺结束后有结果文案', resultAfterSprint !== '', `result=${resultAfterSprint}`);

// ---- 点重试：关卡重建、羊回出生点 ----
const oldTerrain = levelRoot._children.find((c) => c.name.startsWith('terrain-grass'));
const retryHandler = retryBtn._handlers['click'];
check('重试按钮已接回调', typeof retryHandler === 'function');
retryHandler();
const rebuiltNames = levelRoot._children.map((c) => c.name);
check('重试后旧浮岛被清掉', oldTerrain !== undefined && !levelRoot._children.includes(oldTerrain));
check('重试后浮岛重建', rebuiltNames.some((n) => n.startsWith('terrain-grass')));
check('重试后木箱重建', rebuiltNames.some((n) => n === 'mechanism-crate'));
check('重试后羊回出生点 (120,60)', sheepNode.position.x === 120 && sheepNode.position.y === 60);
check('重试后蓄力条清零', chargeBar.getComponent(cc.ProgressBar).progress === 0);
check('重试后结果文案清掉', resultLabel.getComponent(cc.Label).string === '');

console.log(`\nbootstrap-check: ${pass} 通过，${fail} 失败`);
process.exit(fail === 0 ? 0 : 1);
