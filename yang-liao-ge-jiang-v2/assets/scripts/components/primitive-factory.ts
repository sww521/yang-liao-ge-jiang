// 3D 几何体骨架工厂（第一关可视化验证用，非正式美术模型）
// 用 Cocos Creator 3.8 内置 primitive 生成简单几何体 + 标准材质上色，
// 让第一关在编辑器里打开就能看到：浮岛、羊、木箱、弹簧、旗子。
// 正式模型到了就把这里的调用换成模型预制件，调用方（LevelView / SheepView）
// 的接口不用变。
//
// API 依据（Cocos Creator 3.8.6 引擎源码，cocos-engine v3.8.6，2026-12-04 核查，
// 2026-12-04 晚按 Windows 预览真实报错修正）：
//  - 几何体命名空间叫 primitives（复数），从 'cc' 导入：
//    import { primitives } from 'cc'。
//    依据：exports/primitive.ts 只有 export { primitives }（和 legacyCC.primitives），
//    没有名叫 primitive（单数）的导出；cocos/primitive/index.ts 把 box/sphere/cylinder
//    等作为具名导出，组成 primitives 命名空间；cocos/primitive/primitive.ts 导出的是
//    Primitive 类（大写，Mesh 子类），不是命名空间。
//    教训：2026-12-04 第一轮审查只核对了函数签名，没核对导出链，写成了 import { primitive }
//    ——本地 cc.d.ts 和 cc-mock.cjs 照抄了这个错误名字，tsc 和 Node 测试都没拦住，
//    真机预览才报 TypeError: Cannot read properties of undefined (reading 'sphere')。
//    以后核查 API 必须同时核对“函数签名”和“从 'cc' 导出时的名字”。
//  - primitives.box/sphere/cylinder 返回 IGeometry（cocos/primitive/{box,sphere,cylinder}.ts）。
//    注意签名不是全对象：box({ width, height, length }) 是对象；
//    sphere(radius, { segments })、cylinder(radiusTop, radiusBottom, height, { radialSegments })
//    的尺寸是位置参数，圆柱的段数叫 radialSegments。
//  - Mesh 没有 assignPrimitive()（cocos/3d/assets/mesh.ts 只有
//    assign(struct: IStruct, data: Uint8Array)）。正确做法是
//    utils.MeshUtils.createMesh(geometry)（cocos/3d/misc/create-mesh.ts；
//    官方 3.8 手册《Programmatically Create Meshes》亦如此；
//    引擎自己的 Primitive 类也是调 createMesh）。
//    utils 命名空间本身真实存在：cocos/3d/index.ts 里 import * as utils from './misc'
//    再 export { utils }，经 exports/3d.ts 进 'cc'；misc/index.ts 导出 createMesh 与 MeshUtils。
//  - MeshRenderer.mesh 与 .material 均有 getter/setter（cocos/3d/framework/mesh-renderer.ts
//    与 cocos/misc/renderer.ts）；Material.initialize(info: IMaterialInfo) 接受
//    { effectName }（cocos/asset/assets/material.ts）；
//    builtin-standard effect 存在且定义了 mainColor（editor/assets/effects/builtin-standard.effect）。
//  - 本次修正由 Windows 预览真实报错驱动（primitive 未定义），改后仍须在编辑器里重预览确认。

import { Color, Material, MeshRenderer, Node, Vec3, primitives, utils } from 'cc';

/** 几何体颜色（RGB 0–255） */
export interface Rgb { r: number; g: number; b: number; }

function makeMaterial(c: Rgb): Material {
    const mat = new Material();
    mat.initialize({ effectName: 'builtin-standard' });
    mat.setProperty('mainColor', new Color(c.r, c.g, c.b, 255));
    return mat;
}

function meshNode(name: string, geo: Parameters<typeof utils.MeshUtils.createMesh>[0], color: Rgb): Node {
    const node = new Node(name);
    const mesh = utils.MeshUtils.createMesh(geo);
    const renderer = node.addComponent(MeshRenderer);
    renderer.mesh = mesh;
    renderer.material = makeMaterial(color);
    return node;
}

/** 立方体（长/高/深，中心在节点原点） */
export function boxNode(name: string, width: number, height: number, length: number, color: Rgb, x: number, y: number, z = 0): Node {
    const node = meshNode(name, primitives.box({ width, height, length }), color);
    node.setPosition(new Vec3(x, y, z));
    return node;
}

/** 球体（半径，中心在节点原点） */
export function sphereNode(name: string, radius: number, color: Rgb, x: number, y: number, z = 0): Node {
    const node = meshNode(name, primitives.sphere(radius, { segments: 24 }), color);
    node.setPosition(new Vec3(x, y, z));
    return node;
}

/** 圆柱体（上/下半径、高，中心在节点原点，轴沿 Y） */
export function cylinderNode(
    name: string, radiusTop: number, radiusBottom: number, height: number, color: Rgb, x: number, y: number, z = 0,
): Node {
    const node = meshNode(name, primitives.cylinder(radiusTop, radiusBottom, height, { radialSegments: 24 }), color);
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
