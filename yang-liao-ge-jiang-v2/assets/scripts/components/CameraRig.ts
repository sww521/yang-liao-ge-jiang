// 相机跟随组件（由 GameBootstrap 挂到 MainCamera 节点上）
// 两种模式（二选一，由 overview 开关控制）：
//  - 跟随模式（overview = false，正式玩法用）：竖屏手机一屏只看得到约 395 个
//    逻辑单位宽，整关 960 塞不进一屏，所以相机 X 跟着羊走，不拉远拍全景
//    （羊会变得很小）。目标 X 夹在 197–763 之间（197 = 可见宽度 395 的一半），
//    Y/Z 不动；用指数平滑插值，不直接赋值，不会抖。
//  - 全景总览模式（overview = true，临时验收用）：相机固定在关卡中心、拉远到
//    能框住整关（960 宽），小羊、草地、木箱、弹簧、终点旗一次全进画面。
//    验收完把 overview 改回 false 就恢复跟随镜头，不用改别的代码。
//    总览时羊会变小（竖屏下约 51 像素宽），拖动瞄准会难一点，这是“一屏看全关”
//    和“羊够大够好拖”之间的取舍，正式玩法仍用跟随。

import { _decorator, CCBoolean, CCFloat, Camera, Color, Component, Node, Vec3 } from 'cc';

const { ccclass, property } = _decorator;

/** 相机 X 夹取范围（2.5D 方案 §2.4：可见宽度 395 的一半是 197；960 - 197 = 763） */
export const CAMERA_X_MIN = 197;
export const CAMERA_X_MAX = 763;

/** 全景总览时的相机位置（关卡中心 x=480；Y/Z 拉远到能框住 960 宽）。
 * 竖屏 720×1280、FOV 50、俯角约 -42° 时，可见宽约 988（960 + 两边各 14 余量），
 * 视线中心约在 y=134，旗顶（y=320）和地面（y=60）都进画面。 */
export const OVERVIEW_X = 480;
export const OVERVIEW_Y = 1390;
export const OVERVIEW_Z = 1400;

/** 俯角因子：视线与 z=0 平面交点高度 lookY = cameraY - cameraZ * k。
 * k = tan(约 41.9°) ≈ 0.8971，与 screen-mapping.ts 的 SCREEN_MAPPING 一致
 *（跟随镜头 (560,560) 时 lookY = 57.6）。总览镜头用同一 k。 */
const LOOK_K = 0.8971;

/** 背景天蓝色（浅天蓝；MainCamera 的 Clear Color，运行时由本组件设置）。 */
export const SKY_BLUE = { r: 135, g: 206, b: 235 } as const;

@ccclass('CameraRig')
export class CameraRig extends Component {
    @property({ type: Node, tooltip: '跟随目标（羊节点）' })
    public target: Node | null = null;

    /** 全景总览开关（临时验收用）：true = 固定在关卡中心、拉远框住整关；
     * false = 恢复跟随小羊。正式玩法请设为 false。 */
    @property({ type: CCBoolean, tooltip: '全景总览（临时验收用；正式玩法请关掉，恢复跟随）' })
    public overview = true;

    /** 全景总览时的相机 X（关卡中心） */
    @property({ type: CCFloat, tooltip: '全景总览相机 X' })
    public overviewX = OVERVIEW_X;

    /** 全景总览时的相机 Y（拉远） */
    @property({ type: CCFloat, tooltip: '全景总览相机 Y' })
    public overviewY = OVERVIEW_Y;

    /** 全景总览时的相机 Z（拉远） */
    @property({ type: CCFloat, tooltip: '全景总览相机 Z' })
    public overviewZ = OVERVIEW_Z;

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

    /** 当前相机 Y（触摸换算用；总览模式为 overviewY，跟随模式为 fixedY） */
    public get cameraY(): number {
        return this.node.position.y;
    }

    /** 当前相机 Z（触摸换算用；总览模式为 overviewZ，跟随模式为 fixedZ） */
    public get cameraZ(): number {
        return this.node.position.z;
    }

    /** 视线与 z=0 平面的交点高度（触摸换算用；由相机实际 Y/Z 与固定俯角算出）。
     * 跟随模式 (560,560) 时为 57.6，与 screen-mapping.ts 的 SCREEN_MAPPING 一致；
     * 总览模式 (1390,1400) 时约 134。 */
    public get lookY(): number {
        return this.node.position.y - this.node.position.z * LOOK_K;
    }

    onLoad(): void {
        // 背景改成浅天蓝（MainCamera 的 Clear Color）。编辑器里 Clear Flags 须为
        // Solid Color（EDITOR-SETUP.md 已是如此），这个颜色才生效。
        // 这里在运行时设置，保证预览一定是天蓝底，不依赖编辑器里的颜色值；
        // 以后想换底色，改 SKY_BLUE 或在编辑器里改 Clear Color 均可。
        const camera = this.getComponent(Camera);
        if (camera) {
            camera.clearColor = new Color(SKY_BLUE.r, SKY_BLUE.g, SKY_BLUE.b, 255);
        } else {
            console.warn('[CameraRig] MainCamera 节点上没有 Camera 组件，未设置背景色；请确认 MainCamera 挂了 Camera 组件。');
        }
        // 总览模式下启动时直接站到总览位置，避免开局从跟随位置滑过去。
        if (this.overview) this.snap();
    }

    /** 目标的相机 X（夹取后，羊在出生点时为 197，冲到旗子附近时为 763） */
    public targetCameraX(): number {
        if (!this.target) return this.node.position.x;
        return Math.max(this.minX, Math.min(this.maxX, this.target.position.x));
    }

    /** 立即贴到目标位置（换关 / 重试时调一次，避免开局从 480 滑过来） */
    public snap(): void {
        if (this.overview) {
            // 总览模式：固定在关卡中心、拉远框住整关，不跟随。
            this.node.setPosition(new Vec3(this.overviewX, this.overviewY, this.overviewZ));
            return;
        }
        const tx = this.targetCameraX();
        this.node.setPosition(new Vec3(tx, this.fixedY, this.fixedZ));
    }

    update(dt: number): void {
        if (this.overview) {
            // 总览模式：相机固定不动（snap 已站好位，这里不再跟随）。
            return;
        }
        if (!this.target) return;
        const tx = this.targetCameraX();
        // 指数平滑：与帧率无关，dt 再大也不会一步跳过去
        const k = 1 - Math.exp(-this.smooth * dt);
        const p = this.node.position;
        this.node.setPosition(new Vec3(p.x + (tx - p.x) * k, this.fixedY, this.fixedZ));
    }
}
