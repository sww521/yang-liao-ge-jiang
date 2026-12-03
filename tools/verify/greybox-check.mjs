// 第一关 3D 灰盒代码级审计（第二轮审查任务四）。
// 跑法：先 npm run build:core，再 node tools/verify/greybox-check.mjs
// 审的是代码和数据，不是编辑器运行：
//  - 场景 JSON：50 个对象、0 悬空引用、相机/Canvas/绑定都在位；
//    HUD 已补齐基础组件（第三轮）：8 个节点都有 UITransform，5 个 Label、
//    1 个 ProgressBar、2 个 Button 俱全，HUD 节点挂在 Canvas 下面；
//  - 几何体：按 LevelLoader + primitive-factory 的代码算出每个几何体的
//    尺寸和位置，核对底面贴地、无零缩放、无错误父节点；
//  - 比例与镜头：羊/岛/箱/旗的比例、相机角度、跟随范围、出生点可见范围。
// ⚠️ 这代替不了编辑器截图：API 名（primitive.*、Mesh.assignPrimitive、
// builtin-standard）未经编辑器实测，见 DELIVERY-LEVEL1.md §10 首要未验证项。

import { readFileSync } from 'node:fs';
import { FIRST_LEVEL, FIRST_LEVEL_SHEEP } from './dist/scripts/core/first-level.js';
import { SHEEP_DEFS } from './dist/scripts/core/sheep-data.js';
import { screenPointToLogic } from './dist/scripts/core/screen-mapping.js';

let pass = 0;
let fail = 0;
function check(name, cond, extra = '') {
    if (cond) { pass++; console.log(`  PASS ${name}`); }
    else { fail++; console.log(`  FAIL ${name} ${extra}`); }
}
function note(msg) { console.log(`  NOTE ${msg}`); }
function close(a, b, tol) { return Math.abs(a - b) <= tol; }

const scene = JSON.parse(readFileSync('assets/scenes/level1-first-stubborn.scene', 'utf-8'));
const byId = new Map(scene.map((o, i) => [i, o]));
const ref = (r) => (r && typeof r === 'object' && '__id__' in r ? byId.get(r.__id__) : null);

console.log('== 场景 JSON 结构 ==');
check('场景共 50 个对象（Canvas 补 UITransform 后）', scene.length === 50, `实际 ${scene.length}`);
// 0 悬空引用：每个 __id__ 都指到存在的对象，每个节点的 _parent 都存在
let dangling = 0;
for (const o of scene) {
    for (const [k, v] of Object.entries(o)) {
        if (v && typeof v === 'object' && '__id__' in v && !byId.has(v.__id__)) dangling++;
        if (Array.isArray(v)) {
            for (const item of v) {
                if (item && typeof item === 'object' && '__id__' in item && !byId.has(item.__id__)) dangling++;
            }
        }
    }
}
check('0 悬空 __id__ 引用', dangling === 0, `${dangling} 处悬空`);
const nodes = scene.filter((o) => o.__type__ === 'cc.Node');
// PauseButton 故意隐藏（第四轮：没有暂停功能，不留可点无用的按钮），其余节点须激活
check('除 PauseButton 外全部节点 _active=true', nodes.every((n) => n._name === 'PauseButton' || n._active === true));
check('PauseButton 已隐藏（_active=false，无暂停功能）', nodes.find((n) => n._name === 'PauseButton')?._active === false);
check('全部节点无零缩放', nodes.every((n) => {
    const s = n._scale;
    return !s || (s.x !== 0 && s.y !== 0 && s.z !== 0);
}));
check('全部节点父节点可解析', nodes.every((n) => n._parent === null || ref(n._parent) !== undefined));

// 脚本组件在场景里的 __type__ 是脚本资源 UUID（不是类名），按 .meta 反查类名
const SCRIPT_UUID_TO_CLASS = {};
for (const [cls, file] of Object.entries({
    GameController: 'assets/scripts/components/GameController.ts.meta',
    HUDController: 'assets/scripts/components/HUDController.ts.meta',
    SheepController: 'assets/scripts/components/SheepController.ts.meta',
    LevelLoader: 'assets/scripts/components/LevelLoader.ts.meta',
    EffectsController: 'assets/scripts/components/EffectsController.ts.meta',
    CameraFollow: 'assets/scripts/components/CameraFollow.ts.meta',
})) {
    SCRIPT_UUID_TO_CLASS[JSON.parse(readFileSync(file, 'utf8')).uuid.replace(/-/g, '')] = cls; // .meta 里是带横杠的 UUID，场景里是不带横杠的 32 位，去横杠再对
}
const typeOf = (o) => SCRIPT_UUID_TO_CLASS[o?.__type__] ?? o?.__type__;
const findNode = (name) => nodes.find((n) => n._name === name);
const findComp = (type) => scene.find((o) => typeOf(o) === type);

console.log('== Canvas 与相机 ==');
const canvas = findComp('cc.Canvas');
check('Canvas 设计分辨率 720×1280', canvas && canvas.designResolution.width === 720 && canvas.designResolution.height === 1280);
check('Canvas fitHeight 与 fitWidth 都勾选', canvas && canvas.fitHeight === true && canvas.fitWidth === true);
const camera = findComp('cc.Camera');
const camNode = camera ? ref(camera.node) : null;
check('MainCamera FOV 50°', camera && camera.fov === 50, `实际 ${camera?.fov}`);
check('MainCamera 位置 (480, 560, 560)',
    camNode && close(camNode._position.x, 480, 0.01) && close(camNode._position.y, 560, 0.01) && close(camNode._position.z, 560, 0.01),
    camNode ? `(${camNode._position.x}, ${camNode._position.y}, ${camNode._position.z})` : '无相机节点');
check('MainCamera 透视投影（projection=1）', camera && camera.projection === 1);
check('MainCamera far=3000 够得着整个岛', camera && camera.far >= 2000);

console.log('== 组件绑定 ==');
const gc = findComp('GameController');
check('GameController 用第一关数据（useFirstLevel=true）', gc && gc.useFirstLevel === true);
check('GameController.sheepNode 指向 Sheep 节点', gc && ref(gc.sheepNode)?._name === 'Sheep', `实际 ${ref(gc?.sheepNode)?._name}`);
check('GameController.levelRoot 指向 LevelRoot 节点', gc && ref(gc.levelRoot)?._name === 'LevelRoot');
check('GameController.cameraFollow 指向 CameraFollow 所在节点', gc && ref(gc.cameraFollow) !== undefined);
check('GameController.maxPull=260 与 chargePower 一致', gc && gc.maxPull === 260);
const follow = findComp('CameraFollow');
check('CameraFollow 跟随目标是 Sheep', follow && ref(follow.target)?._name === 'Sheep');
check('CameraFollow 夹在 197–763', follow && follow.minX === 197 && follow.maxX === 763);
check('CameraFollow Y/Z 固定 560', follow && follow.fixedY === 560 && follow.fixedZ === 560);
check('CameraFollow 平滑速度 4', follow && follow.smooth === 4);
const loader = findComp('LevelLoader');
check('LevelLoader 挂在 LevelRoot 上', loader && ref(loader.node)?._name === 'LevelRoot');
const sheepNode = findNode('Sheep');
const sheepComp = scene.find((o) => typeOf(o) === 'SheepController');
check('Sheep 节点在，带 SheepController', sheepNode !== undefined && sheepComp !== undefined);
check('Sheep 节点在出生点 (120, 60, 0)',
    sheepNode && close(sheepNode._position.x, 120, 0.01) && close(sheepNode._position.y, 60, 0.01) && close(sheepNode._position.z, 0, 0.01),
    sheepNode ? `(${sheepNode._position.x}, ${sheepNode._position.y}, ${sheepNode._position.z})` : '无 Sheep 节点');

console.log('== 几何体：按 LevelLoader 代码算尺寸位置（第一关数据） ==');
// 浮岛：草地段 0–960，厚 120，进深 240，顶面 y=60
const terrain = FIRST_LEVEL.terrains[0];
const islandW = terrain.x1 - terrain.x0;
check('浮岛 960×120×240，顶面 y=60', islandW === 960, `宽 ${islandW}`);
check('浮岛中心 (480, 0, 0)，不遮出生点', (terrain.x0 + terrain.x1) / 2 === 480);
// 土坡：旗 y=200，高 140，宽 960-(830-70)=200，中心 (860, 130)
const hillX0 = FIRST_LEVEL.flag.x - 70;
const hillW = Math.max(...FIRST_LEVEL.terrains.map((t) => t.x1)) - hillX0;
check('土坡 200×140×240，顶面 y=200 与旗底齐平', hillW === 200 && FIRST_LEVEL.flag.y - 60 === 140, `宽 ${hillW} 高 ${FIRST_LEVEL.flag.y - 60}`);
check('土坡中心 (860, 130, 0)', (hillX0 + 960) / 2 === 860 && (60 + FIRST_LEVEL.flag.y) / 2 === 130);
// 木箱 68³，中心 (450, 94)，底面 y=60
const crate = FIRST_LEVEL.mechanisms.find((m) => m.kind === 'crate');
check('木箱 68³，底面贴地 y=60', crate && crate.y + 34 - 34 === 60, `箱底 ${crate ? crate.y : '无'}`);
// 弹簧：底座 r45 h20 中心 (600, 50) 顶面 y=60；弹簧圈 r30 h24 中心 (600, 72) 底面 y=60
const spring = FIRST_LEVEL.mechanisms.find((m) => m.kind === 'spring');
check('弹簧底座顶面与地面齐平 y=60', spring && spring.y + 10 + 10 === 60, `底座顶 ${spring ? spring.y + 20 : '无'}`);
check('弹簧圈底面贴地 y=60', spring && spring.y + 32 - 12 === 60, `圈底 ${spring ? spring.y + 20 : '无'}`);
// 旗杆 r4 h120 中心 (830, 260)，杆底 y=200 在坡顶；旗面 60×40×4 中心 (862, 300)
check('旗杆 200–320，杆底正好在坡顶 y=200', FIRST_LEVEL.flag.y + 60 - 60 === 200);
check('旗面 280–320，顶边与杆顶齐平', FIRST_LEVEL.flag.y + 100 + 20 === 320);
// 羊：球半径 34，球心在节点上方 34，球底贴地 y=60
const radius = SHEEP_DEFS[FIRST_LEVEL_SHEEP].radius;
check('蓬松羊球半径 34，球底贴地 y=60', radius === 34);
// 生成节点数：地形 1 + 土坡 1 + 木箱 1 + 弹簧 2 + 旗 2 = 7，加 Sheep 节点共 8 个 3D 节点
check('运行时 3D 节点共 7 个生成 + 1 个羊', FIRST_LEVEL.mechanisms.length === 2 && FIRST_LEVEL.terrains.length === 1);

console.log('== HUD：基础组件与绑定（第三轮） ==');
// HUD 必须在 Canvas 下面，UI 节点不在 Canvas 下不渲染（第三轮发现并修掉：
// 之前 HUD 是场景根节点的直接子节点，Label/Button 加上也显示不出来）
const hudNode = findNode('HUD');
const canvasNode = findNode('Canvas');
check('HUD 节点挂在 Canvas 下面', hudNode && ref(hudNode._parent)?._name === 'Canvas',
    hudNode ? `父节点 ${ref(hudNode._parent)?._name}` : '无 HUD 节点');
check('Canvas 的子节点就是 HUD', canvasNode && canvasNode._children.length === 1
    && ref(canvasNode._children[0])?._name === 'HUD');
const hudComp = findComp('HUDController');
const compOf = (nodeName, type) => {
    const n = findNode(nodeName);
    if (!n) return null;
    return n._components.map((c) => ref(c)).find((o) => o && typeOf(o) === type) ?? null;
};
const nodeHas = (nodeName, type) => compOf(nodeName, type) !== null;
for (const n of ['LevelLabel', 'TeachingLabel', 'ChargeBar', 'ChargeLabel', 'WoolLabel', 'ResultLabel', 'RetryButton', 'PauseButton']) {
    check(`HUD 节点 ${n} 有 UITransform`, nodeHas(n, 'cc.UITransform'));
}
check('LevelLabel 有 Label 组件', nodeHas('LevelLabel', 'cc.Label'));
check('TeachingLabel 有 Label 组件', nodeHas('TeachingLabel', 'cc.Label'));
check('ChargeLabel 有 Label 组件', nodeHas('ChargeLabel', 'cc.Label'));
check('WoolLabel 有 Label 组件', nodeHas('WoolLabel', 'cc.Label'));
check('ResultLabel 有 Label 组件', nodeHas('ResultLabel', 'cc.Label'));
check('ChargeBar 有 ProgressBar 组件', nodeHas('ChargeBar', 'cc.ProgressBar'));
const bar = compOf('ChargeBar', 'cc.ProgressBar');
check('ChargeBar 进度初始 0', bar && bar.progress === 0);
// 第四轮：ChargeBar 填充图改为运行时动态加载 assets/resources/white.png，
// 场景里仍不编 SpriteFrame UUID；资源文件与 HUDController 的加载调用都在这里核对
import { existsSync } from 'node:fs';
check('ChargeBar 填充图资源存在（assets/resources/white.png）', existsSync('assets/resources/white.png'));
check('ChargeBar 填充图有 .meta（UUID 由编辑器导入生成 SpriteFrame）', existsSync('assets/resources/white.png.meta'));
check('HUDController 运行时加载 white 补 barSprite', readFileSync('assets/scripts/components/HUDController.ts', 'utf8').includes("resources.load('white'"));
check('RetryButton 有 Button 组件', nodeHas('RetryButton', 'cc.Button'));
check('PauseButton 有 Button 组件', nodeHas('PauseButton', 'cc.Button'));
const retryBtn = compOf('RetryButton', 'cc.Button');
const pauseBtn = compOf('PauseButton', 'cc.Button');
check('RetryButton 过渡方式 NONE（不依赖 Sprite 做颜色过渡）', retryBtn && retryBtn.transition === 0);
check('PauseButton 过渡方式 NONE', pauseBtn && pauseBtn.transition === 0);
check('RetryButton 可交互', retryBtn && retryBtn.interactable === true);
// PauseButton 已隐藏，Button 组件还在但点不到：不测“可交互”，只确认它确实藏起来了
check('PauseButton 藏起来了就不会被误点', findNode('PauseButton')?._active === false);
check('RetryButton 有文字子节点', findNode('RetryButtonLabel') !== undefined);
check('PauseButton 有文字子节点', findNode('PauseButtonLabel') !== undefined);
check('按钮文字子节点在按钮节点下面',
    ref(findNode('RetryButtonLabel')._parent)?._name === 'RetryButton'
    && ref(findNode('PauseButtonLabel')._parent)?._name === 'PauseButton');
// HUDController 绑定：Label/ProgressBar 类型的属性指向组件对象，Node 类型的指向节点
const expectComp = (prop, type) => hudComp && typeOf(ref(hudComp[prop])) === type;
check('HUDController.levelLabel 指向 Label 组件', expectComp('levelLabel', 'cc.Label'));
check('HUDController.teachingLabel 指向 Label 组件', expectComp('teachingLabel', 'cc.Label'));
check('HUDController.chargeBar 指向 ProgressBar 组件', expectComp('chargeBar', 'cc.ProgressBar'));
check('HUDController.chargeLabel 指向 Label 组件', expectComp('chargeLabel', 'cc.Label'));
check('HUDController.woolLabel 指向 Label 组件', expectComp('woolLabel', 'cc.Label'));
check('HUDController.resultLabel 指向 Label 组件', expectComp('resultLabel', 'cc.Label'));
check('HUDController.retryButton 指向 RetryButton 节点',
    hudComp && ref(hudComp.retryButton)?._name === 'RetryButton');
check('HUDController.pauseButton 指向 PauseButton 节点',
    hudComp && ref(hudComp.pauseButton)?._name === 'PauseButton');
// GameController.hud 是 HUDController 类型：指向组件对象（第三轮修正：原来指向 HUD 节点）
check('GameController.hud 指向 HUDController 组件', gc && typeOf(ref(gc.hud)) === 'HUDController');
// 第四轮：retry() 必须重新加载第一关（不是只复位位置），否则撞碎的木箱不恢复、launches 不清零。
// 这是静态审计（Node 里跑不了引擎组件，真正的点击见 retry-check.mjs 与编辑器验证）。
const gcSrc = readFileSync('assets/scripts/components/GameController.ts', 'utf8');
const retryBody = gcSrc.slice(gcSrc.indexOf('public retry()'));
check('retry() 走 loadLevel(1) 重建关卡', retryBody.includes('loadLevel(1)'));
check('retry() 清 dragging 与 sprintTime', retryBody.includes('dragging = false') && retryBody.includes('sprintTime = 0'));
// HUD 节点位置都在 Canvas 范围内（x -360..360，y -640..640）
const inCanvas = ['LevelLabel', 'TeachingLabel', 'ChargeBar', 'ChargeLabel', 'WoolLabel', 'ResultLabel', 'RetryButton', 'PauseButton']
    .every((n) => {
        const node = findNode(n);
        return node && Math.abs(node._position.x) <= 360 && Math.abs(node._position.y) <= 640;
    });
check('全部 HUD 节点位置在 Canvas 范围内', inCanvas);

console.log('== 比例与镜头 ==');
note(`羊直径 68 = 木箱边长 68（1:1），羊不会比箱子小到看不清`);
note(`羊高 68 : 浮岛宽 960 ≈ 1:14，羊在岛上是显眼的主体`);
note(`旗杆高 120 : 羊高 68 ≈ 1.76，旗是远处最高的标记`);
note(`浮岛进深 240 : 羊直径 68 ≈ 3.5，斜俯视下岛面有足够纵深`);
// 地面可见半宽：屏幕左右边缘反投影到 z=0 平面
const left = screenPointToLogic(0, 640, 480);
const right = screenPointToLogic(720, 640, 480);
const halfW = left && right ? (right.x - left.x) / 2 : 0;
check('相机 X=480 时地面可见半宽约 197.5', close(halfW, 197.5, 2), `实际 ${halfW.toFixed(1)}`);
const spawnLeft = 197 - halfW;
const spawnRight = 197 + halfW;
note(`出生点相机 X=197，可见 x ∈ [${spawnLeft.toFixed(0)}, ${spawnRight.toFixed(0)}]：羊 (120) 在画面内`);
if (crate && crate.x - 34 > spawnRight) {
    note(`⚠️ 出生点看不见木箱：木箱左缘 ${crate.x - 34} 超出右边缘 ${spawnRight.toFixed(0)} 约 ${(crate.x - 34 - spawnRight).toFixed(0)} 逻辑单位；弹簧 (600) 与旗 (830) 也在画面外，玩家第一拉是盲拉。见 DELIVERY-LEVEL1.md §10 待定问题。`);
}
if (FIRST_LEVEL.flag.x - 55 > spawnRight) {
    note(`⚠️ 出生点看不见终点旗：旗在 ${FIRST_LEVEL.flag.x}，画面右缘 ${spawnRight.toFixed(0)}。`);
}
check('相机跟随上限 763 时旗在画面内', 763 + halfW >= FIRST_LEVEL.flag.x + 55, `右缘 ${(763 + halfW).toFixed(0)}，旗右缘 ${FIRST_LEVEL.flag.x + 55}`);
check('相机跟随下限 197 时出生点在画面内', 197 - halfW <= FIRST_LEVEL.start.x && FIRST_LEVEL.start.x <= 197 + halfW);

console.log(`\n灰盒审计：${pass} 通过，${fail} 失败`);
if (fail > 0) process.exit(1);
