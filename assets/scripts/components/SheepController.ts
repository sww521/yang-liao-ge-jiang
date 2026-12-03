// 羊的表现控制器（Cocos Creator 3.x 组件）
// 蓄力反馈（策划书 §2.3）：轻拉微仰 / 中拉绳紧毛抖 / 重拉蹄滑表情认真
// 3D 骨架：没有立绘时用一个奶白球体当羊身（primitive-factory），正式 3D 模型
// 到了就把球体换成模型；Sprite 路径只留作兼容，球体和立绘不同时出现。
// 动画分镜见策划书 §8。

import { _decorator, Component, Node, Sprite, SpriteFrame, Vec3, tween } from 'cc';
import { ChargeFeedback } from '../core/game-state';
import { EffectKind } from '../core/effects';
import { SheepType, WoolForm } from '../core/types';
import { SHEEP_DEFS } from '../core/sheep-data';
import { PRIMITIVE_COLORS, sphereNode } from './primitive-factory';

const { ccclass, property } = _decorator;

@ccclass('SheepController')
export class SheepController extends Component {
    @property({ type: Sprite, tooltip: '羊的立绘（占位；正式版换 3D 模型）' })
    public sprite: Sprite | null = null;

    @property({ type: SpriteFrame, tooltip: '蓬松羊立绘' })
    public fluffyFrame: SpriteFrame | null = null;

    @property({ type: SpriteFrame, tooltip: '犟角羊立绘' })
    public hornedFrame: SpriteFrame | null = null;

    @property({ type: SpriteFrame, tooltip: '酷酷羊立绘' })
    public coolFrame: SpriteFrame | null = null;

    private type: SheepType = 'fluffy';
    private wool: WoolForm = 'fluffy';
    private shakeTime = 0;
    /** 羊节点的基准位置（逻辑坐标，GameController.syncSheepNode 每帧同步）。
     * 蓄力抖动只在这个基准上加偏移，不直接改当前位置——旧代码每调一次就在
     * 当前坐标上累加 sin()*3，抖几十帧就漂走了（2.5D 方案 §3.4 发现的 bug）。 */
    private basePos = new Vec3(0, 0, 0);

    /** GameController 每帧调：同步基准位置（逻辑坐标 → 节点位置） */
    public setBasePosition(x: number, y: number): void {
        this.basePos.set(x, y, 0);
        this.node.setPosition(this.basePos);
    }

    onLoad(): void {
        this.ensure3DBody();
    }

    /** 3D 骨架：没有立绘时给羊挂一个奶白球体当身体（半径 = 羊的逻辑半径，
     * 球心在节点上方一个半径处，球底正好贴地面）。已有立绘时不建球体，
     * 正式 3D 模型到了把这个方法整段删掉，改挂模型。 */
    private ensure3DBody(): void {
        if (this.sprite && this.sprite.spriteFrame) return;
        if (this.node.getChildByName('Sheep3DBody')) return;
        const radius = SHEEP_DEFS[this.type].radius;
        const body = sphereNode('Sheep3DBody', radius, PRIMITIVE_COLORS.sheepCream, 0, radius, 0);
        body.parent = this.node;
    }

    /** 换羊 / 换羊毛形态：换立绘 + 体型缩放（瘦毛更窄） */
    public applySheep(type: SheepType, wool: WoolForm): void {
        this.type = type;
        this.wool = wool;
        const frame = type === 'fluffy' ? this.fluffyFrame : type === 'horned' ? this.hornedFrame : this.coolFrame;
        if (this.sprite && frame) this.sprite.spriteFrame = frame;
        const scale = wool === 'slim' ? 0.78 : 1.0;
        this.node.setScale(new Vec3(scale, scale, 1));
    }

    /** 蓄力反馈：后仰 + 羊毛抖动（缩放脉冲） */
    public applyCharge(fb: ChargeFeedback): void {
        this.node.angle = -fb.leanBackDeg; // 后仰
        const shake = 1 + fb.woolShake * 0.06 * Math.sin(this.shakeTime * 30);
        const base = this.wool === 'slim' ? 0.78 : 1.0;
        this.node.setScale(new Vec3(base * shake, base * (2 - shake), 1));
        if (fb.risk) {
            // 高风险区：蹄子打滑——在基准位置上左右小抖动，不累加
            this.node.setPosition(new Vec3(this.basePos.x + Math.sin(this.shakeTime * 40) * 3, this.basePos.y, 0));
        }
    }

    /** 松手冲刺：回正 + 拉伸 */
    public onLaunch(): void {
        this.node.angle = 0;
        tween(this.node)
            .to(0.12, { scale: new Vec3(1.15, 0.85, 1) })
            .to(0.18, { scale: new Vec3(1, 1, 1) })
            .start();
    }

    /** 落地：压扁回弹（策划书 §8：落地动画） */
    public onLand(): void {
        tween(this.node)
            .to(0.08, { scale: new Vec3(1.2, 0.75, 1) })
            .to(0.16, { scale: new Vec3(1, 1, 1) })
            .start();
    }

    /** 弹簧：先压扁（压缩），再拉长弹起（回弹）——表现层钩子，配 EffectsController 的弹簧特效 */
    public onSpring(): void {
        tween(this.node)
            .to(0.1, { scale: new Vec3(1.25, 0.6, 1) })
            .to(0.18, { scale: new Vec3(0.85, 1.25, 1) })
            .to(0.15, { scale: new Vec3(1, 1, 1) })
            .start();
    }

    /** 碰撞：撞晕一下（后仰 + 抖），配头顶冒星特效 */
    public onCollide(): void {
        this.node.angle = -14;
        tween(this.node)
            .to(0.2, { angle: 0 } as unknown as Record<string, unknown>)
            .start();
    }

    /** 羊毛蓬一下：剪毛切换 / 重拉蓄力时毛炸开一圈 */
    public onWoolPuff(): void {
        const base = this.wool === 'slim' ? 0.78 : 1.0;
        tween(this.node)
            .to(0.1, { scale: new Vec3(base * 1.18, base * 1.18, 1) })
            .to(0.2, { scale: new Vec3(base, base, 1) })
            .start();
    }

    /** 特效分发：GameController 把 core 层的 EffectEvent 按种类转给羊做动作 */
    public playEffect(kind: EffectKind): void {
        if (kind === 'spring-compress' || kind === 'spring-rebound') this.onSpring();
        else if (kind === 'collision-stars') this.onCollide();
        else if (kind === 'wool-puff') this.onWoolPuff();
        else if (kind === 'land-squash') this.onLand();
    }

    /** 胜利：跳一下 */
    public onWin(): void {
        tween(this.node)
            .by(0.25, { position: new Vec3(0, 60, 0) })
            .by(0.25, { position: new Vec3(0, -60, 0) })
            .start();
    }

    /** 失败：蔫了（缩小一点、倾斜） */
    public onLose(): void {
        this.node.angle = -12;
        tween(this.node).to(0.3, { scale: new Vec3(0.9, 0.9, 1) }).start();
    }

    update(dt: number): void {
        this.shakeTime += dt;
    }
}
