// 特效控制器（Cocos Creator 3.x 组件）
// 按 core/effects.ts 产出的 EffectEvent 播特效。
// 正式版说明：这里先用运行时创建的文字节点（💨/⭐/🪵 等）做占位粒子，
// 正式 3D 粒子（尘土、速度线、碎片）到位后，把 spawnText 换成粒子预制件，
// 调用方（GameController / SheepController）不用改——接口就是 playEffect。

import { _decorator, Component, Node, Label, Color, Vec3, tween } from 'cc';
import { EffectEvent, EffectKind } from '../core/effects';

const { ccclass, property } = _decorator;

const EFFECT_TEXT: Record<EffectKind, string> = {
    dust: '💨',
    'speed-lines': '—',
    'collision-stars': '⭐',
    'crate-fragments': '🪵',
    'spring-compress': '⬇️',
    'spring-rebound': '⬆️',
    'wool-puff': '☁️',
    'land-squash': '💥',
    'charge-shake': '⚡',
};

@ccclass('EffectsController')
export class EffectsController extends Component {
    @property({ type: Node, tooltip: '特效挂载根节点（不填就挂自己身上）' })
    public fxRoot: Node | null = null;

    private lastSpeedLineAt = -1;

    /** 播一个特效事件（core 层算好的位置和强度） */
    public playEffect(e: EffectEvent): void {
        // 速度线太密会刷屏：0.15 秒内只播一条
        if (e.kind === 'speed-lines') {
            if (this.lastSpeedLineAt >= 0 && e.at - this.lastSpeedLineAt < 0.15) return;
            this.lastSpeedLineAt = e.at;
        }
        this.spawnText(e);
    }

    /** 一次播一批（冲刺结束复盘时用） */
    public playEffects(effects: EffectEvent[]): void {
        for (const e of effects) this.playEffect(e);
    }

    /** 尘土：起跑/落地/推箱时在脚下扬起 */
    public dust(x: number, y: number, intensity = 0.7): void {
        this.playEffect({ kind: 'dust', x, y, intensity, at: 0 });
    }

    /** 碰撞星星：撞石柱/撞箱时头顶冒星 */
    public stars(x: number, y: number, intensity = 0.9): void {
        this.playEffect({ kind: 'collision-stars', x, y, intensity, at: 0 });
    }

    /** 弹簧：压扁再弹起（两个事件连着播） */
    public spring(x: number, y: number): void {
        this.playEffect({ kind: 'spring-compress', x, y, intensity: 0.8, at: 0 });
        this.playEffect({ kind: 'spring-rebound', x, y, intensity: 1.0, at: 0 });
    }

    private spawnText(e: EffectEvent): void {
        const root = this.fxRoot ?? this.node;
        const node = new Node(`fx-${e.kind}`);
        node.setPosition(new Vec3(e.x, e.y, 0));
        const label = node.addComponent(Label);
        label.string = EFFECT_TEXT[e.kind] ?? '✦';
        label.fontSize = Math.round(28 + e.intensity * 28);
        label.color = new Color(255, 255, 255, 255);
        node.parent = root;
        // 飘起来后销毁（占位动画，正式粒子直接替换这里）
        tween(node)
            .by(0.45, { position: new Vec3(0, 50 + e.intensity * 40, 0) })
            .start();
        setTimeout(() => node.destroy(), 480);
    }
}
