// 3D 几何体骨架工厂（第一关可视化验证用，非正式美术模型）
// 用 Cocos Creator 3.8 内置 primitive 生成简单几何体 + 标准材质上色，
// 让第一关在编辑器里打开就能看到：浮岛、羊、木箱、弹簧、旗子。
// 正式模型到了就把这里的调用换成模型预制件，调用方（LevelLoader / SheepController）
// 的接口不用变。
//
// ⚠️ 未经编辑器实测：primitive.box/sphere/cylinder/plane、Mesh.assignPrimitive、
// MeshRenderer.mesh/material、Material.initialize({ effectName: 'builtin-standard' })、
// builtin-standard 的 mainColor 属性名，都是按 Cocos Creator 3.8 的公开 API 写的，
// 本机没有编辑器，无法实测。第一次在编辑器里打开如果报某个 API 不存在，
// 只改这一个文件即可，不要动调用方。

import { Color, Material, Mesh, MeshRenderer, Node, Vec3, primitive } from 'cc';

/** 几何体颜色（RGB 0–255） */
export interface Rgb { r: number; g: number; b: number; }

function makeMaterial(c: Rgb): Material {
    const mat = new Material();
    mat.initialize({ effectName: 'builtin-standard' });
    mat.setProperty('mainColor', new Color(c.r, c.g, c.b, 255));
    return mat;
}

function meshNode(name: string, geo: unknown, color: Rgb): Node {
    const node = new Node(name);
    const mesh = new Mesh();
    mesh.assignPrimitive(geo);
    const renderer = node.addComponent(MeshRenderer);
    renderer.mesh = mesh;
    renderer.material = makeMaterial(color);
    return node;
}

/** 立方体（长/高/深，中心在节点原点） */
export function boxNode(name: string, width: number, height: number, length: number, color: Rgb, x: number, y: number, z = 0): Node {
    const node = meshNode(name, primitive.box({ width, height, length }), color);
    node.setPosition(new Vec3(x, y, z));
    return node;
}

/** 球体（半径，中心在节点原点） */
export function sphereNode(name: string, radius: number, color: Rgb, x: number, y: number, z = 0): Node {
    const node = meshNode(name, primitive.sphere({ radius, segments: 24 }), color);
    node.setPosition(new Vec3(x, y, z));
    return node;
}

/** 圆柱体（上/下半径、高，中心在节点原点，轴沿 Y） */
export function cylinderNode(
    name: string, radiusTop: number, radiusBottom: number, height: number, color: Rgb, x: number, y: number, z = 0,
): Node {
    const node = meshNode(name, primitive.cylinder({ radiusTop, radiusBottom, height, segments: 24 }), color);
    node.setPosition(new Vec3(x, y, z));
    return node;
}

/** 常用颜色 */
export const PRIMITIVE_COLORS = {
    grass: { r: 96, g: 184, b: 96 },       // 草地绿
    grassDark: { r: 74, g: 150, b: 74 },   // 土坡绿（稍深）
    mud: { r: 150, g: 110, b: 70 },        // 泥地棕
    ice: { r: 170, g: 220, b: 255 },       // 冰面浅蓝
    wood: { r: 176, g: 122, b: 62 },       // 木箱棕
    stone: { r: 138, g: 143, b: 152 },     // 石柱灰
    springRed: { r: 231, g: 76, b: 60 },   // 弹簧红
    springMetal: { r: 120, g: 125, b: 135 }, // 弹簧底座金属灰
    plate: { r: 245, g: 179, b: 1 },       // 压力板黄
    salt: { r: 255, g: 255, b: 255 },      // 盐块白
    shearing: { r: 88, g: 179, b: 104 },   // 剪毛站绿
    trap: { r: 60, g: 60, b: 60 },         // 陷阱深灰
    portal: { r: 150, g: 100, b: 220 },    // 传送门紫
    flagRed: { r: 220, g: 60, b: 50 },     // 旗面红
    sheepCream: { r: 250, g: 244, b: 230 }, // 蓬松羊奶白
} as const;
