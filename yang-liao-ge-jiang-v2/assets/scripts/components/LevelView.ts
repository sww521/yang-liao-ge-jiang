// 关卡表现组件（由 GameBootstrap 挂到 LevelRoot 节点上）
// 按 LevelDef 数据生成关卡节点：地形、机关、终点旗子。
// 3D 骨架版：地形/机关/旗子全部用 primitive-factory 的简单几何体，
// 不再用 Label 文字占位（第一关：浮岛、木箱、弹簧、旗子都能在编辑器里看见）。
// 正式模型到了就把这里的几何体调用换成模型预制件。
// 机关是关卡预置的（她的设计），玩家不摆放 —— 先摆已去掉，见 README。

import { _decorator, Component, Node } from 'cc';
import { LevelDef, MechanismDef, TerrainKind } from '../core/types';
import { PRIMITIVE_COLORS, boxNode, cylinderNode, sphereNode } from './primitive-factory';

const { ccclass } = _decorator;

/** 浮岛厚度（y 从 60 向下到 -60）与进深（z -120～+120），见 2.5D 方案 §2.2 */
const ISLAND_DEPTH = 240;
const ISLAND_THICKNESS = 120;

const TERRAIN_COLOR: Record<TerrainKind, { r: number; g: number; b: number }> = {
    grass: PRIMITIVE_COLORS.grass,
    mud: PRIMITIVE_COLORS.mud,
    ice: PRIMITIVE_COLORS.ice,
    slope: PRIMITIVE_COLORS.grassDark,
};

@ccclass('LevelView')
export class LevelView extends Component {
    private built: Node[] = [];

    /** 按关卡数据生成节点；重复调用先清掉上一关 */
    public build(level: LevelDef): void {
        for (const n of this.built) n.destroy();
        this.built = [];

        // 地形段：每段一块浮岛（顶面 y=60，厚 120，进深 240）；段与段之间的缺口留空，羊会掉下去
        for (const t of level.terrains) {
            const width = t.x1 - t.x0;
            const island = boxNode(
                `terrain-${t.kind}`,
                width, ISLAND_THICKNESS, ISLAND_DEPTH,
                TERRAIN_COLOR[t.kind],
                (t.x0 + t.x1) / 2, 60 - ISLAND_THICKNESS / 2, 0,
            );
            island.parent = this.node;
            this.built.push(island);
        }

        // 小土坡：终点旗高于地面时（第一关旗子在 y=200），坡是岛的一部分
        if (level.flag.y > 60) {
            const maxX = Math.max(...level.terrains.map((t) => t.x1));
            const hillX0 = level.flag.x - 70;
            const hill = boxNode(
                'terrain-hill',
                maxX - hillX0, level.flag.y - 60, ISLAND_DEPTH,
                PRIMITIVE_COLORS.grassDark,
                (hillX0 + maxX) / 2, (60 + level.flag.y) / 2, 0,
            );
            hill.parent = this.node;
            this.built.push(hill);
        }

        // 机关（3D 几何体；位置按 (m.x, m.y, 0) 的逻辑坐标换算，见 2.5D 方案 §2.2）
        for (const m of level.mechanisms) {
            for (const n of this.buildMechanism(m)) {
                n.parent = this.node;
                this.built.push(n);
            }
        }

        // 终点旗子：旗杆 + 旗面（杆底埋进坡面/地面 10）
        const pole = cylinderNode('flag-pole', 4, 4, 120, PRIMITIVE_COLORS.wood, level.flag.x, level.flag.y + 60, 0);
        pole.parent = this.node;
        this.built.push(pole);
        const cloth = boxNode('flag-cloth', 60, 40, 4, PRIMITIVE_COLORS.flagRed, level.flag.x + 32, level.flag.y + 100, 0);
        cloth.parent = this.node;
        this.built.push(cloth);
        // 诊断日志：证明 build() 跑完、节点确实挂到了 LevelRoot 下。
        // 只打印，不吞异常；若 build() 中途抛错，这行不会打印，去 DevTools 看异常原文。
        console.log('[DIAG] LevelView.build done: level=%d built=%d LevelRoot.children=%d',
            level.id, this.built.length, this.node.children.length);
    }

    /** 一个机关对应一个或多个几何体节点（弹簧是底座 + 弹簧圈两个） */
    private buildMechanism(m: MechanismDef): Node[] {
        switch (m.kind) {
            case 'crate':
                // 木箱 68³，底面贴地面（逻辑 y=60 是箱底，箱体中心在 y+34）
                return [boxNode('mechanism-crate', 68, 68, 68, PRIMITIVE_COLORS.wood, m.x, m.y + 34, 0)];
            case 'stone':
                // 石柱 60×120×60，底面贴地面
                return [boxNode('mechanism-stone', 60, 120, 60, PRIMITIVE_COLORS.stone, m.x, m.y + 60, 0)];
            case 'spring': {
                // 弹簧垫：金属底座（顶面与地面齐平）+ 红色弹簧圈
                const base = cylinderNode('mechanism-spring-base', 45, 45, 20, PRIMITIVE_COLORS.springMetal, m.x, m.y + 10, 0);
                const coil = cylinderNode('mechanism-spring-coil', 30, 30, 24, PRIMITIVE_COLORS.springRed, m.x, m.y + 32, 0);
                return [base, coil];
            }
            case 'plate':
                // 压力板：扁平黄板，顶面略高于地面
                return [boxNode('mechanism-plate', 80, 10, 80, PRIMITIVE_COLORS.plate, m.x, m.y + 5, 0)];
            case 'salt':
                // 盐块：白色小球
                return [sphereNode('mechanism-salt', 18, PRIMITIVE_COLORS.salt, m.x, m.y + 18, 0)];
            case 'shearing':
                // 剪毛站：绿色小屋体
                return [boxNode('mechanism-shearing', 50, 80, 50, PRIMITIVE_COLORS.shearing, m.x, m.y + 40, 0)];
            case 'trap':
                // 陷阱：深灰扁板
                return [boxNode('mechanism-trap', 70, 10, 70, PRIMITIVE_COLORS.trap, m.x, m.y + 5, 0)];
            case 'portal':
                // 传送门：紫色立柱（正式版换成环形门）
                return [cylinderNode('mechanism-portal', 40, 40, 120, PRIMITIVE_COLORS.portal, m.x, m.y + 60, 0)];
            default:
                return [];
        }
    }
}
