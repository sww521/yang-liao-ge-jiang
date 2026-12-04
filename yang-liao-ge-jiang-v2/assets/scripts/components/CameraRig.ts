// 相机跟随组件（由 GameBootstrap 挂到 MainCamera 节点上）
// 竖屏手机一屏只看得到约 395 个逻辑单位宽，整关 960 塞不进一屏，
// 所以相机 X 跟着羊走，不拉远拍全景（羊会变得很小）。
// 目标 X 夹在 197–763 之间（197 = 可见宽度 395 的一半），Y/Z 不动；
// 用指数平滑插值，不直接赋值，不会抖。

import { _decorator, CCFloat, Component, Node, Vec3 } from 'cc';

const { ccclass, property } = _decorator;

/** 相机 X 夹取范围（2.5D 方案 §2.4：可见宽度 395 的一半是 197；960 - 197 = 763） */
export const CAMERA_X_MIN = 197;
export const CAMERA_X_MAX = 763;

@ccclass('CameraRig')
export class CameraRig extends Component {
    @property({ type: Node, tooltip: '跟随目标（羊节点）' })
    public target: Node | null = null;

    /** 相机 X 下限（可见宽度 395 的一半） */
    @property({ type: CCFloat, tooltip: '相机 X 下限' })
    public minX = CAMERA_X_MIN;

    /** 相机 X 上限（960 - 197） */
    @property({ type: CCFloat, tooltip: '相机 X 上限' })
    public maxX = CAMERA_X_MAX;

    /** 相机 Y 固定（与场景 MainCamera 一致） */
    @property({ type: CCFloat, tooltip: '相机 Y（固定）' })
    public fixedY = 560;

    /** 相机 Z 固定（与场景 MainCamera 一致） */
    @property({ type: CCFloat, tooltip: '相机 Z（固定）' })
    public fixedZ = 560;

    /** 平滑速度（越大跟得越紧；4 约 0.25 秒贴近目标） */
    @property({ type: CCFloat, tooltip: '平滑速度' })
    public smooth = 4;

    /** 当前相机 X（触摸换算用：反投影要按相机实际位置算，不是按目标位置） */
    public get cameraX(): number {
        return this.node.position.x;
    }

    /** 目标的相机 X（夹取后，羊在出生点时为 197，冲到旗子附近时为 763） */
    public targetCameraX(): number {
        if (!this.target) return this.node.position.x;
        return Math.max(this.minX, Math.min(this.maxX, this.target.position.x));
    }

    /** 立即贴到目标位置（换关 / 重试时调一次，避免开局从 480 滑过来） */
    public snap(): void {
        const tx = this.targetCameraX();
        this.node.setPosition(new Vec3(tx, this.fixedY, this.fixedZ));
    }

    update(dt: number): void {
        if (!this.target) return;
        const tx = this.targetCameraX();
        // 指数平滑：与帧率无关，dt 再大也不会一步跳过去
        const k = 1 - Math.exp(-this.smooth * dt);
        const p = this.node.position;
        this.node.setPosition(new Vec3(p.x + (tx - p.x) * k, this.fixedY, this.fixedZ));
    }
}
