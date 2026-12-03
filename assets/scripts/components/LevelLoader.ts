// 关卡加载器（Cocos Creator 3.x 组件）
// 按 LevelDef 数据生成关卡节点：地形、机关、终点旗子。
// 当前是占位实现（用 Label/色块节点标出位置和类型）；正式版换成 3D 场景预制件。
// 机关是关卡预置的（她的设计），玩家不摆放 —— 先摆已去掉，见 README。

import { _decorator, Component, Node, Label, Color } from 'cc';
import { LevelDef, MechanismDef } from '../core/types';

const { ccclass } = _decorator;

const MECHANISM_LABEL: Record<string, string> = {
    crate: '木箱',
    stone: '石柱',
    spring: '弹簧垫',
    plate: '压力板',
    salt: '盐块',
    shearing: '剪毛站',
    trap: '陷阱',
    portal: '传送门',
};

const MECHANISM_COLOR: Record<string, Color> = {
    crate: new Color(176, 122, 62, 255),
    stone: new Color(138, 143, 152, 255),
    spring: new Color(231, 76, 60, 255),
    plate: new Color(245, 179, 1, 255),
    salt: new Color(255, 255, 255, 255),
    shearing: new Color(88, 179, 104, 255),
    trap: new Color(60, 60, 60, 255),
    portal: new Color(150, 100, 220, 255),
};

@ccclass('LevelLoader')
export class LevelLoader extends Component {
    private built: Node[] = [];

    /** 按关卡数据生成节点；重复调用先清掉上一关 */
    public build(level: LevelDef): void {
        for (const n of this.built) n.destroy();
        this.built = [];

        // 地形段（占位：色块条；正式版换 3D 地面网格）
        for (const t of level.terrains) {
            const node = new Node(`terrain-${t.kind}`);
            node.setPosition((t.x0 + t.x1) / 2, 20, 0);
            const label = node.addComponent(Label);
            label.string = t.kind === 'grass' ? '草地' : t.kind === 'mud' ? '泥地' : t.kind === 'ice' ? '冰面' : '斜坡';
            label.fontSize = 24;
            node.parent = this.node;
            this.built.push(node);
        }

        // 机关（占位：带名字和颜色的节点；正式版换 3D 预制件）
        for (const m of level.mechanisms) {
            this.built.push(this.buildMechanism(m));
        }

        // 终点旗子
        const flag = new Node('flag');
        flag.setPosition(level.flag.x, level.flag.y, 0);
        const flagLabel = flag.addComponent(Label);
        flagLabel.string = '🏁 终点';
        flagLabel.fontSize = 30;
        flag.parent = this.node;
        this.built.push(flag);
    }

    private buildMechanism(m: MechanismDef): Node {
        const node = new Node(`mechanism-${m.kind}`);
        node.setPosition(m.x, m.y, 0);
        const label = node.addComponent(Label);
        label.string = MECHANISM_LABEL[m.kind] ?? m.kind;
        label.fontSize = 26;
        label.color = MECHANISM_COLOR[m.kind] ?? new Color(255, 255, 255, 255);
        node.parent = this.node;
        return node;
    }
}
