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
//  才是纯 Y 方向，偏离正中时透视会带一点 X 分量（边缘处约 4.5°），
//  这是透视单应的真实几何，不是误差，扫测里有断言。
//
// 坐标约定：
//  - 屏幕坐标用 Cocos EventTouch.getLocation() 的坐标系：设计分辨率 720×1280，
//    原点在左下角，y 向上（与 Cocos 触摸坐标一致）。
//  - 相机参数与第一关场景 MainCamera 的实际参数一致：位置 (camX, 560, 560)，
//    视线目标 (camX, 57.6, 0)，FOV 50°。camX 由相机跟随决定（197–763）。
//  - 逻辑坐标就是 physics.ts / game-state.ts 用的那套：x 向右，y 向上，地面 y=60。

import { Vec2 } from './types';

/** 相机与屏幕参数（与第一关场景 MainCamera 一致，见 2.5d-plan.md §2.4） */
export const SCREEN_MAPPING = {
    designWidth: 720,
    designHeight: 1280,
    cameraY: 560,
    cameraZ: 560,
    /** 视线与 z=0 平面的交点高度（相机位置 480 时算得 57.6，见 2.5d-plan.md §2.4） */
    lookY: 57.6,
    fovDeg: 50,
} as const;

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

function cameraBasis(cameraX: number): CameraBasis {
    const { cameraY, cameraZ, lookY, fovDeg, designWidth, designHeight } = SCREEN_MAPPING;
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
 * 射线与平面平行或背向时返回 null（屏幕上的点在相机后面，正常触摸不会出现）。
 */
export function screenPointToLogic(screenX: number, screenY: number, cameraX: number): Vec2 | null {
    const b = cameraBasis(cameraX);
    const nx = (screenX / SCREEN_MAPPING.designWidth) * 2 - 1; // -1（左）.. 1（右）
    const ny = (screenY / SCREEN_MAPPING.designHeight) * 2 - 1; // -1（下）.. 1（上）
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
): Vec2 | null {
    const p0 = screenPointToLogic(startX, startY, cameraX);
    const p1 = screenPointToLogic(endX, endY, cameraX);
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
): Vec2 | null {
    const v = screenDragToLogicVector(startX, startY, endX, endY, cameraX);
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
): LaunchInput | null {
    const v = screenDragToLogicVector(startX, startY, endX, endY, cameraX);
    if (!v) return null;
    const len = Math.hypot(v.x, v.y);
    return {
        dir: { x: -v.x / len, y: -v.y / len },
        pullLength: len,
    };
}
