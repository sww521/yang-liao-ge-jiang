// 游戏主控制器（Cocos Creator 3.x 组件）
// 核心循环（策划书 §2）：observe → plan → charge → sprint → resolve
// 表现层是 3D 斜俯视；物理层是 core/ 里的 2D 侧视平面，数值共用。
// 物理只有一份：SprintStepper（2.5D 方案 §3.4）。GameController 不再算物理，
// 只负责收触摸 → 算蓄力 → 起 stepper → 每帧把 stepper 的位置/事件翻译成
// 节点位置、羊动作、特效、HUD。
// 触摸方向走 screen-mapping.ts 的相机反投影（2.5D 方案 §2.5），
// 不再把屏幕像素向量直接当逻辑方向用。

import { _decorator, Component, Node, input, Input, EventTouch, Vec2, Vec3 } from 'cc';
import { getLevel, validateLevels } from '../core/levels';
import { FIRST_LEVEL } from '../core/first-level';
import { chargeFeedback } from '../core/game-state';
import { SprintStepper } from '../core/sprint-stepper';
import { screenDragToLaunch, screenDragToLogicVector } from '../core/screen-mapping';
import { LevelDef, SheepType, WoolForm, GamePhase, Vec2 as CoreVec2 } from '../core/types';
import { SheepController } from './SheepController';
import { LevelLoader } from './LevelLoader';
import { HUDController } from './HUDController';
import { EffectsController } from './EffectsController';
import { CameraFollow, CAMERA_X_MIN, CAMERA_X_MAX } from './CameraFollow';

const { ccclass, property } = _decorator;

@ccclass('GameController')
export class GameController extends Component {
    @property({ type: Node, tooltip: '羊节点（挂 SheepController）' })
    public sheepNode: Node | null = null;

    @property({ type: Node, tooltip: '关卡容器（挂 LevelLoader）' })
    public levelRoot: Node | null = null;

    @property({ type: HUDController, tooltip: 'HUD 控制器' })
    public hud: HUDController | null = null;

    @property({ type: EffectsController, tooltip: '特效控制器（不填就不播占位特效）' })
    public fx: EffectsController | null = null;

    @property({ type: CameraFollow, tooltip: '相机跟随（不填就用羊位置估算相机 X）' })
    public cameraFollow: CameraFollow | null = null;

    @property({ type: Number, tooltip: '最大拖动距离（逻辑单位），对应蓄力 1.0' })
    public maxPull = 260;

    @property({ type: Boolean, tooltip: '第一关专用场景：勾上后加载 FIRST_LEVEL（任务书 V1.0），不加载 levels.ts 的 L1' })
    public useFirstLevel = false;

    private phase: GamePhase = 'observe';
    private level: LevelDef = getLevel(1);
    private sheepType: SheepType = 'fluffy'; // 首发主角：蓬松羊（策划书 §6）
    private wool: WoolForm = 'fluffy';
    private launches = 0;

    // 冲刺状态（物理在 SprintStepper 里，这里只留镜像和流程状态）
    private stepper: SprintStepper | null = null;
    private pos: CoreVec2 = { x: 120, y: 60 };
    private riskWarned = false;

    private dragStart = new Vec2(0, 0);
    private dragging = false;
    private power = 0;
    private sprintTime = 0;

    onLoad(): void {
        validateLevels();
        // 重试按钮回调：之前 HUDController.bindRetry 定义了但没有任何地方调用，
        // 重试按钮就算建出来也点不动（2026-12-03 审计发现）。这里接上。
        this.hud?.bindRetry(() => this.retry());
        this.loadLevel(1);
        input.on(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.on(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
        input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
        input.on(Input.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
    }

    onDestroy(): void {
        input.off(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.off(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
        input.off(Input.EventType.TOUCH_END, this.onTouchEnd, this);
        input.off(Input.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
    }

    /** 换关（教学前三关，策划书 §7）；第一关专用场景用 FIRST_LEVEL，不走 levels.ts */
    public loadLevel(id: number): void {
        this.level = this.useFirstLevel ? FIRST_LEVEL : getLevel(id);
        this.phase = 'observe';
        this.launches = 0;
        this.stepper = null;
        this.pos = { x: this.level.start.x, y: this.level.start.y };
        this.power = 0;
        this.riskWarned = false;
        this.levelRoot?.getComponent(LevelLoader)?.build(this.level);
        this.hud?.showLevel(this.level);
        this.syncSheepNode();
        // 相机立即贴到出生点，不从 480 滑过来
        this.cameraFollow?.snap();
    }

    /** 选羊（三只都有功能：蓬松跳跃 / 犟角突破 / 酷酷闯关） */
    public selectSheep(type: SheepType): void {
        this.sheepType = type;
        this.wool = 'fluffy';
        this.sheepNode?.getComponent(SheepController)?.applySheep(type, this.wool);
        this.hud?.showSheep(type);
    }

    /** 剪毛站切换羊毛形态（策划书 §4：只能在指定位置切换，不能随时无限切） */
    public switchWool(wool: WoolForm): void {
        this.wool = wool;
        this.sheepNode?.getComponent(SheepController)?.applySheep(this.sheepType, wool);
        this.hud?.showWool(wool);
    }

    /** 触摸换算用的相机 X：有 CameraFollow 就读它实际的位置，没有就按羊位置估算 */
    private currentCameraX(): number {
        if (this.cameraFollow) return this.cameraFollow.cameraX;
        return Math.max(CAMERA_X_MIN, Math.min(CAMERA_X_MAX, this.pos.x));
    }

    private onTouchStart(event: EventTouch): void {
        if (this.phase !== 'observe' && this.phase !== 'plan') return;
        const loc = event.getLocation();
        this.dragStart.set(loc.x, loc.y);
        this.dragging = true;
        this.phase = 'charge';
    }

    private onTouchMove(event: EventTouch): void {
        if (!this.dragging || this.phase !== 'charge') return;
        const loc = event.getLocation();
        // 拖动长度走相机换算（逻辑单位），与 chargePower 的 maxPull 同单位；
        // 旧代码直接拿屏幕像素当逻辑单位，方向和长度都对不上（2.5D 方案 §2.5）。
        const drag = screenDragToLogicVector(this.dragStart.x, this.dragStart.y, loc.x, loc.y, this.currentCameraX());
        const pull = drag ? Math.hypot(drag.x, drag.y) : 0;
        const fb = chargeFeedback(pull, this.maxPull);
        this.power = fb.power;
        this.sheepNode?.getComponent(SheepController)?.applyCharge(fb);
        this.hud?.showCharge(fb);
        // 高风险区第一次进：羊毛蓬一下 + 打滑特效（每拉一次只播一次）
        if (fb.risk && !this.riskWarned) {
            this.riskWarned = true;
            this.sheepNode?.getComponent(SheepController)?.onWoolPuff();
            this.fx?.playEffect({ kind: 'charge-shake', x: this.pos.x, y: this.pos.y, intensity: 1, at: 0 });
        }
    }

    private onTouchEnd(event: EventTouch): void {
        if (!this.dragging || this.phase !== 'charge') return;
        this.dragging = false;
        const loc = event.getLocation();
        const launch = screenDragToLaunch(this.dragStart.x, this.dragStart.y, loc.x, loc.y, this.currentCameraX());
        if (!launch || launch.pullLength < 24 || this.power < 0.05) {
            // 拉得太轻：不发射，回待机（24 是逻辑单位，约等于原来 24 屏幕像素的量级）
            this.phase = 'plan';
            this.power = 0;
            this.sheepNode?.getComponent(SheepController)?.applyCharge(chargeFeedback(0));
            this.hud?.showCharge(chargeFeedback(0));
            return;
        }
        // 冲刺方向 = 屏幕拖动方向取反再换算到逻辑空间（screen-mapping.ts 里已取反）
        this.stepper = new SprintStepper({
            level: this.level,
            sheep: this.sheepType,
            wool: this.wool,
            dir: launch.dir,
            power: this.power,
        });
        this.launches += 1;
        this.phase = 'sprint';
        this.sprintTime = 0;
        this.sheepNode?.getComponent(SheepController)?.onLaunch();
        this.hud?.showSprint();
    }

    private onTouchCancel(): void {
        this.dragging = false;
        if (this.phase === 'charge') {
            this.phase = 'plan';
            this.power = 0;
        }
    }

    update(dt: number): void {
        if (this.phase !== 'sprint' || !this.sheepNode || !this.stepper) return;
        const out = this.stepper.step(dt);
        this.pos = { ...out.pos };
        this.sprintTime = out.time;
        this.syncSheepNode();

        // 速度线：冲得够快才画（特效层自己节流）
        if (out.speed > 650) {
            this.fx?.playEffect({ kind: 'speed-lines', x: out.pos.x, y: out.pos.y, intensity: Math.min(1, out.speed / 900), at: out.time });
        }
        // 落地
        if (out.landImpact > 0) {
            this.sheepNode.getComponent(SheepController)?.onLand();
            if (out.landImpact >= 120) this.fx?.dust(out.pos.x, 60, Math.min(1, out.landImpact / 800));
        }
        // 机关事件 → 羊动作 + 特效（stepper 的事件格式与合并前 simulateSprint 一致）
        for (const e of out.events) {
            const [kind, arg] = e.split(':');
            const x = Number(arg) || 0;
            if (kind === 'spring') {
                this.sheepNode.getComponent(SheepController)?.onSpring();
                this.fx?.spring(x, 60);
            } else if (kind === 'stone') {
                this.sheepNode.getComponent(SheepController)?.onCollide();
                this.fx?.stars(x, 110);
            } else if (kind === 'crate-break') {
                this.fx?.playEffect({ kind: 'crate-fragments', x, y: 80, intensity: 1, at: out.time });
                this.fx?.stars(x, 110, 0.6);
            } else if (kind === 'crate-push') {
                this.fx?.dust(x, 60, 0.8);
            } else if (kind === 'shearing') {
                this.sheepNode.getComponent(SheepController)?.onWoolPuff();
            } else if (kind === 'plate') {
                // 踩板时羊就在板子上，用羊的位置播特效
                this.fx?.stars(out.pos.x, 90, 0.5);
            }
        }
        // 剪毛站可能在半路改了羊毛形态：同步给表现层和 HUD
        if (out.wool !== this.wool) this.switchWool(out.wool);

        if (out.done) {
            if (out.result.kind === 'win') {
                this.resolve(true);
            } else if (out.result.kind === 'lose') {
                const reason =
                    out.result.reason === 'plate-missed' ? '门没开！先踩一下压力板' :
                    out.result.reason === 'fell' ? '掉下去了！' :
                    out.result.reason === 'timeout' ? '超时了！' :
                    '没冲到终点，再拉一次！';
                this.resolve(false, reason);
            }
        }
    }

    private resolve(win: boolean, reason?: string): void {
        this.phase = 'resolve';
        if (win) {
            const stars = this.launches <= 1 ? 3 : this.launches === 2 ? 2 : 1;
            this.hud?.showWin(stars);
            this.sheepNode?.getComponent(SheepController)?.onWin();
        } else {
            this.hud?.showLose(reason ?? '没冲到终点，再拉一次！');
            this.sheepNode?.getComponent(SheepController)?.onLose();
        }
    }

    /** 重试：回出生点，羊毛形态保留（剪毛站的切换不重置），机关状态重置 */
    public retry(): void {
        this.stepper = null;
        this.pos = { x: this.level.start.x, y: this.level.start.y };
        this.power = 0;
        this.riskWarned = false;
        this.phase = 'plan';
        this.syncSheepNode();
        this.hud?.showLevel(this.level);
        this.cameraFollow?.snap();
    }

    private syncSheepNode(): void {
        if (!this.sheepNode) return;
        // 逻辑坐标 → 3D 斜俯视表现坐标：(x, y, 0)，见 2.5D 方案 §2.2。
        // 经 SheepController.setBasePosition 同步基准位置，蓄力抖动不再累加偏移。
        const sheep = this.sheepNode.getComponent(SheepController);
        if (sheep) sheep.setBasePosition(this.pos.x, this.pos.y);
        else this.sheepNode.setPosition(new Vec3(this.pos.x, this.pos.y, 0));
    }
}
