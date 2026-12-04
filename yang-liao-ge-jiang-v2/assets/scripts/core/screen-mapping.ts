// 屏幕拖动 → 逻辑方向换算（2.5D 方案 §2.5，落地版）
// 纯 TypeScript，不依赖 Cocos；GameController 和扫测共用这一份。
//
// 为什么不能直接拿屏幕像素向量当逻辑方向：
//  玩家在 720×1280 的屏幕上拖动，看到的是斜俯视相机拍到的 z=0 玩法平面。
//  相机是透视相机、俯角约 42°，屏幕到玩法平面的映射是一个透视单应，
//  不是均匀缩放。2.5D 方案 §2.5 初版写的“X 约 1.33、Y 约 0.5”是错的——
//  那是把整关 960×640 直接铺满屏幕算出来的，但相机跟随时一屏只看得到
//  约 395×1142 个逻辑单位。正确做法是相机反投影：把屏幕上的两个点
//  各自沿视线反推到 z=0 平面上，再相减得到逻辑位移。
//  在羊附近（屏幕中央附近）局部比例约为：X 方向 0.55 逻辑单位/像素，
//  Y 方向 0.74 逻辑单位/像素——所以屏幕上 45° 的斜拖，到逻辑里约 51°，
//  不是 45°。水平拖在任何位置都是纯 X 方向；竖直拖只有在屏幕正中那一列
//  才是纯 Y 方向，偏离正中时透视会带一点 X 分量（实测：x=100 处竖直拖
//  偏 7.2°，越靠边缘越大；第三轮更正了旧注释里的“边缘约 4.5°”），
//  这是透视单应的真实几何，不是误差，扫测里有断言。
//
// 坐标约定（第二轮审查任务三，按 Cocos Creator 官方 API 文档核对；
//  第三轮又查了一遍官方文档 docs.cocos.com：Touch.getLocation() 返回
//  “OpenGL 坐标”，getLocationInView() 返回的才是屏幕像素坐标。
//  所以 GameController 拿 getLocation() 是对的，不要换成 getLocationInView()。
//  但官方文档没有写明 getLocation() 的原点是可见区域左下还是设计分辨率左下：
//  fitHeight/fitWidth 下可见原点 view.getVisibleOrigin() 可能不为 (0,0)，
//  这一点仍须真机核对（DELIVERY-LEVEL1.md §10 真机清单），不要把理论当实测。
//  - 但“设计分辨率 720×1280”不等于“可见区域 720×1280”：本场景 Canvas 的
//    fitHeight 和 fitWidth 都打勾，不同长宽比的手机上可见区域会小于设计分辨率
//    （例如 1080×2400 的高屏手机，可见宽度可能只有约 576 点，屏幕中心 x 也不是 360）。
//    所以换算不能写死 720×1280，必须用运行时真实可见尺寸 view.getVisibleSize()，
//    由 GameController 在触摸时读出来传进来；这里的 DEFAULT_SCREEN_SIZE 只在
//    扫测（没有 view）时用。可见原点 view.getVisibleOrigin() 在真机上也要核对，
//    见 2.5d-plan.md §2.5 与 DELIVERY-LEVEL1.md §10 的真机核对清单 ——
//    这一点未经真机验证，不要把理论计算当成手机测试。
//  - 相机参数与第一关场景 MainCamera 的实际参数一致：位置 (camX, 560, 560)，
//    视线目标 (camX, 57.6, 0)，FOV 50°。camX 由相机跟随决定（197–763）。
//  - 逻辑坐标就是 physics.ts / game-state.ts 用的那套：x 向右，y 向上，地面 y=60。

import { Vec2 } from './types';

/** 运行时可见尺寸（点坐标，与 getLocation() 同一坐标系），由 GameController 从 view.getVisibleSize() 读 */
export interface ScreenSize {
    width: number;
    height: number;
}

/** 默认可见尺寸 = 设计分辨率 720×1280；仅扫测用，真机上 GameController 会传真实值 */
export const DEFAULT_SCREEN_SIZE: ScreenSize = { width: 720, height: 1280 };

/** 相机与屏幕参数（与第一关场景 MainCamera 一致，见 2.5d-plan.md §2.4） */
export const SCREEN_MAPPING = {
    cameraY: 560,
    cameraZ: 560,
    /** 视线与 z=0 平面的交点高度（相机位置 480 时算得 57.6，见 2.5d-plan.md §2.4） */
    lookY: 57.6,
    fovDeg: 50,
} as const;

/** 拖动换算用的相机参数（Y/Z/lookY）。
 * 跟随镜头时用 SCREEN_MAPPING 的值；全景总览时由 GameFlow 从 CameraRig 传入
 * 实际值（CameraRig.cameraY / cameraZ / lookY），否则换算会用错相机位置、
 * 拖动方向和蓄力长度全错。cameraX 仍由各函数原有的 cameraX 参数传入。 */
export interface CameraParams {
    y: number;
    z: number;
    lookY: number;
}

interface CameraBasis {
    /** 相机位置 */
    cx: number;
    cy: number;
    cz: number;
    /** 视线方向（单位向量） */
    fx: number;
    fy: number;
    fz: number;
    /** 屏幕右方向（单位向量） */
    rx: number;
    ry: number;
    rz: number;
    /** 屏幕上方向（单位向量） */
    ux: number;
    uy: number;
    uz: number;
    tanV: number;
    tanH: number;
}

function cameraBasis(cameraX: number, screen: ScreenSize, camera?: CameraParams): CameraBasis {
    // 相机 Y/Z/lookY：不传 camera 时用跟随镜头的 SCREEN_MAPPING（向后兼容，
    // 扫测直接调映射函数时不传 camera，走的仍是跟随镜头的值）；GameFlow 会从
    // CameraRig 传入实际值，总览/跟随两种模式都对。
    const cameraY = camera?.y ?? SCREEN_MAPPING.cameraY;
    const cameraZ = camera?.z ?? SCREEN_MAPPING.cameraZ;
    const lookY = camera?.lookY ?? SCREEN_MAPPING.lookY;
    const fovDeg = SCREEN_MAPPING.fovDeg;
    const { width: designWidth, height: designHeight } = screen;
    // 视线方向 = 目标 - 位置，再归一化（目标与相机同 X，视线方向与 camX 无关）
    const dx = 0;
    const dy = lookY - cameraY;
    const dz = -cameraZ;
    const len = Math.hypot(dx, dy, dz);
    const fx = dx / len;
    const fy = dy / len;
    const fz = dz / len;
    // 右方向 = 视线 × 世界上方向 (0,1,0)，归一化后就是 (1,0,0)
    const rx = -fz;
    const ry = 0;
    const rz = fx;
    const rLen = Math.hypot(rx, ry, rz);
    const nrx = rx / rLen;
    const nry = ry / rLen;
    const nrz = rz / rLen;
    // 上方向 = 右方向 × 视线方向
    const ux = nry * fz - nrz * fy;
    const uy = nrz * fx - nrx * fz;
    const uz = nrx * fy - nry * fx;
    const tanV = Math.tan((fovDeg * Math.PI) / 360);
    const tanH = tanV * (designWidth / designHeight);
    return { cx: cameraX, cy: cameraY, cz: cameraZ, fx, fy, fz, rx: nrx, ry: nry, rz: nrz, ux, uy, uz, tanV, tanH };
}

/**
 * 屏幕上一个点反投影到 z=0 玩法平面，返回逻辑坐标。
 * screen 不传时默认 720×1280（扫测用）；真机上 GameController 传
 * view.getVisibleSize() 的真实值。射线与平面平行或背向时返回 null
 * （屏幕上的点在相机后面，正常触摸不会出现）。
 */
export function screenPointToLogic(screenX: number, screenY: number, cameraX: number, screen: ScreenSize = DEFAULT_SCREEN_SIZE, camera?: CameraParams): Vec2 | null {
    const b = cameraBasis(cameraX, screen, camera);
    const nx = (screenX / screen.width) * 2 - 1; // -1（左）.. 1（右）
    const ny = (screenY / screen.height) * 2 - 1; // -1（下）.. 1（上）
    // 射线方向 = 视线 + 右*tanH*nx + 上*tanV*ny（未归一化也没关系，求交点时约掉）
    const dx = b.fx + b.rx * (nx * b.tanH) + b.ux * (ny * b.tanV);
    const dy = b.fy + b.ry * (nx * b.tanH) + b.uy * (ny * b.tanV);
    const dz = b.fz + b.rz * (nx * b.tanH) + b.uz * (ny * b.tanV);
    if (dz >= 0) return null; // 射线不朝向玩法平面
    const t = -b.cz / dz; // 相机 z=560，平面 z=0
    return { x: b.cx + dx * t, y: b.cy + dy * t };
}

/** 屏幕拖动的逻辑位移（未归一化）；太短（< 1e-6）返回 null。 */
export function screenDragToLogicVector(
    startX: number, startY: number, endX: number, endY: number, cameraX: number,
    screen: ScreenSize = DEFAULT_SCREEN_SIZE, camera?: CameraParams,
): Vec2 | null {
    const p0 = screenPointToLogic(startX, startY, cameraX, screen, camera);
    const p1 = screenPointToLogic(endX, endY, cameraX, screen, camera);
    if (!p0 || !p1) return null;
    const v = { x: p1.x - p0.x, y: p1.y - p0.y };
    if (Math.hypot(v.x, v.y) < 1e-6) return null;
    return v;
}

/**
 * 屏幕拖动 → 逻辑空间的拖动方向（单位向量）。
 * 注意：返回的是“拖动本身”的方向；冲刺方向是它的反方向，调用方取反。
 */
export function screenDragToLogicDir(
    startX: number, startY: number, endX: number, endY: number, cameraX: number,
    screen: ScreenSize = DEFAULT_SCREEN_SIZE, camera?: CameraParams,
): Vec2 | null {
    const v = screenDragToLogicVector(startX, startY, endX, endY, cameraX, screen, camera);
    if (!v) return null;
    const len = Math.hypot(v.x, v.y);
    return { x: v.x / len, y: v.y / len };
}

export interface LaunchInput {
    /** 冲刺方向（单位向量，= 屏幕拖动方向取反再换算到逻辑空间） */
    dir: Vec2;
    /** 蓄力用的拖动长度（逻辑单位，与 chargePower 的 maxPull 同单位） */
    pullLength: number;
}

/**
 * 一次触摸拖动 → 冲刺输入：方向 + 蓄力长度。
 * 方向和长度都走同一条相机换算，不再出现“方向用逻辑、长度用屏幕像素”
 * 的单位混用（旧代码把屏幕像素直接传给按逻辑单位定义的 chargePower）。
 */
export function screenDragToLaunch(
    startX: number, startY: number, endX: number, endY: number, cameraX: number,
    screen: ScreenSize = DEFAULT_SCREEN_SIZE, camera?: CameraParams,
): LaunchInput | null {
    const v = screenDragToLogicVector(startX, startY, endX, endY, cameraX, screen, camera);
    if (!v) return null;
    const len = Math.hypot(v.x, v.y);
    return {
        dir: { x: -v.x / len, y: -v.y / len },
        pullLength: len,
    };
}
