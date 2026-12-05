// 游戏流程控制器（纯类，不是 Cocos 组件）
// 核心循环：observe → plan → charge → sprint → resolve
// 物理只有一份：SprintStepper（core/）。GameFlow 不算物理，只负责
// 收触摸 → 算蓄力 → 起 stepper → 每帧把 stepper 的位置/事件翻译成
// 表现层调用（羊动作、特效、HUD、相机）。
// 由 GameBootstrap 创建并驱动（start / update / destroy），
// 不挂在场景里、不靠 @property 拿引用——引用由 Bootstrap 在构造时注入，
// 场景文件里不再有 7 处交叉引用，从根上避开 UUID/引用手写错误的土壤。

import { EventTouch, Input, Vec2, input, view } from 'cc';
import { getLevel, validateLevels } from '../core/levels';
import { FIRST_LEVEL } from '../core/first-level';
import { chargeFeedback, computeReleaseInput } from '../core/game-state';
import { SprintStepper, StepOutcome } from '../core/sprint-stepper';
import { FixedStepRunner } from '../core/fixed-timestep';
import { screenDragToLogicVector, ScreenSize, DEFAULT_SCREEN_SIZE, CameraParams, SCREEN_MAPPING } from '../core/screen-mapping';
import { LevelDef, SheepType, WoolForm, GamePhase, Vec2 as CoreVec2 } from '../core/types';
import { SheepView } from '../components/SheepView';
import { LevelView } from '../components/LevelView';
import { HudView } from '../components/HudView';
import { EffectsView } from '../components/EffectsView';
import { CameraRig, CAMERA_X_MIN, CAMERA_X_MAX } from '../components/CameraRig';

/** GameFlow 的依赖：全部由 GameBootstrap 注入，不经过场景 @property */
export interface GameFlowDeps {
    sheep: SheepView;
    level: LevelView;
    hud: HudView;
    /** 特效可空：不填就不播占位特效 */
    fx: EffectsView | null;
    /** 相机可空：不填就按羊位置估算相机 X */
    camera: CameraRig | null;
}

export class GameFlow {
    private readonly sheep: SheepView;
    private readonly levelView: LevelView;
    private readonly hud: HudView;
    private readonly fx: EffectsView | null;
    private readonly camera: CameraRig | null;

    /** 最大拖动距离（逻辑单位），对应蓄力 1.0 */
    public maxPull = 260;
    /** 第一关专用场景：用 FIRST_LEVEL，不加载 levels.ts 的 L1 */
    public useFirstLevel = true;

    private phase: GamePhase = 'observe';
    private level: LevelDef = FIRST_LEVEL;
    private sheepType: SheepType = 'fluffy'; // 首发主角：蓬松羊
    private wool: WoolForm = 'fluffy';
    private launches = 0;

    private stepper: SprintStepper | null = null;
    private runner: FixedStepRunner | null = null;
    private pos: CoreVec2 = { x: 120, y: 60 };
    private riskWarned = false;
    private screenSize: ScreenSize = { ...DEFAULT_SCREEN_SIZE };

    private dragStart = new Vec2(0, 0);
    private dragging = false;
    private power = 0;
    private sprintTime = 0;
    private started = false;

    constructor(deps: GameFlowDeps) {
        this.sheep = deps.sheep;
        this.levelView = deps.level;
        this.hud = deps.hud;
        this.fx = deps.fx;
        this.camera = deps.camera;
    }

    /** 启动：订阅输入、加载第一关。由 GameBootstrap.onLoad 调一次。 */
    public start(): void {
        // 诊断日志：证明 start() 是否被调用（即 onLoad 走完了 addComponent 链）。
        console.log('[DIAG] GameFlow.start enter');
        if (this.started) return;
        this.started = true;
        validateLevels();
        this.refreshScreenSize();
        this.hud.bindRetry(() => this.retry());
        this.loadLevel(1);
        input.on(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.on(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
        input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
        input.on(Input.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
        // 诊断日志（临时，定位拖动蓄力失效）：确认输入订阅已挂上、相机参数正确。
        const cp0 = this.currentCameraParams();
        console.log('[DIAG] GameFlow.start: input subscribed, phase=%s cameraX=%s cameraY=%s cameraZ=%s lookY=%s overview=%s',
            this.phase, this.currentCameraX(), cp0.y, cp0.z, cp0.lookY, this.camera ? this.camera.overview : 'null');
    }

    /** 停止：取消输入订阅。由 GameBootstrap.onDestroy 调。 */
    public destroy(): void {
        if (!this.started) return;
        this.started = false;
        input.off(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.off(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
        input.off(Input.EventType.TOUCH_END, this.onTouchEnd, this);
        input.off(Input.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
    }

    /** 换关；第一关专用场景用 FIRST_LEVEL，不走 levels.ts */
    public loadLevel(id: number): void {
        this.level = this.useFirstLevel ? FIRST_LEVEL : getLevel(id);
        this.phase = 'observe';
        this.launches = 0;
        this.stepper = null;
        this.runner = null;
        this.pos = { x: this.level.start.x, y: this.level.start.y };
        this.power = 0;
        this.riskWarned = false;
        this.levelView.build(this.level);
        this.hud.showLevel(this.level);
        // 羊毛状态也要同步：之前只在换毛时才写 WoolLabel，开局和重试后它一直显示
        // 编辑器里的占位文字（或空）。开局羊毛恒为当前 this.wool（默认蓬松）。
        this.hud.showWool(this.wool);
        this.syncSheepNode();
        this.camera?.snap();
    }

    /** 选羊（三只都有功能：蓬松跳跃 / 犟角突破 / 酷酷闯关） */
    public selectSheep(type: SheepType): void {
        this.sheepType = type;
        this.wool = 'fluffy';
        this.sheep.applySheep(type, this.wool);
        this.hud.showSheep(type);
    }

    /** 剪毛站切换羊毛形态（只能在指定位置切换，不能随时无限切） */
    public switchWool(wool: WoolForm): void {
        this.wool = wool;
        this.sheep.applySheep(this.sheepType, wool);
        this.hud.showWool(wool);
    }

    /** 触摸换算用的相机 X：有 CameraRig 就读它实际的位置，没有就按羊位置估算 */
    private currentCameraX(): number {
        if (this.camera) return this.camera.cameraX;
        return Math.max(CAMERA_X_MIN, Math.min(CAMERA_X_MAX, this.pos.x));
    }

    /** 拖动换算用的相机参数（Y/Z/lookY）：有 CameraRig 就读它实际的位置，
     * 总览/跟随两种模式都对；没有就用跟随镜头的默认值（与 SCREEN_MAPPING 一致）。
     * 相机拉远到总览后必须传实际值，否则换算仍按 (560,560) 算，拖动方向和蓄力全错。 */
    private currentCameraParams(): CameraParams {
        if (this.camera) {
            return { y: this.camera.cameraY, z: this.camera.cameraZ, lookY: this.camera.lookY };
        }
        return { y: SCREEN_MAPPING.cameraY, z: SCREEN_MAPPING.cameraZ, lookY: SCREEN_MAPPING.lookY };
    }

    /** 读运行时真实可见尺寸（点坐标，与 getLocation() 同一坐标系） */
    private refreshScreenSize(): void {
        try {
            const vs = view.getVisibleSize();
            if (vs && vs.width > 0 && vs.height > 0) {
                this.screenSize = { width: vs.width, height: vs.height };
            }
        } catch (e) {
            // view 在编辑器预览里一定存在；这里只防万一，失败就用默认值
        }
    }

    private onTouchStart(event: EventTouch): void {
        if (this.phase !== 'observe' && this.phase !== 'plan') {
            console.log('[DIAG] touch-start ignored: phase=%s (need observe/plan)', this.phase);
            return;
        }
        this.refreshScreenSize();
        const loc = event.getLocation();
        this.dragStart.set(loc.x, loc.y);
        this.dragging = true;
        this.phase = 'charge';
        const cp = this.currentCameraParams();
        console.log('[DIAG] touch-start loc=(%s,%s) screen=(%sx%s) cameraX=%s cameraY=%s cameraZ=%s lookY=%s -> phase=charge',
            loc.x.toFixed(1), loc.y.toFixed(1), this.screenSize.width, this.screenSize.height,
            this.currentCameraX(), cp.y, cp.z, cp.lookY);
    }

    private onTouchMove(event: EventTouch): void {
        if (!this.dragging || this.phase !== 'charge') {
            console.log('[DIAG] touch-move ignored: dragging=%s phase=%s', this.dragging, this.phase);
            return;
        }
        const loc = event.getLocation();
        const drag = screenDragToLogicVector(this.dragStart.x, this.dragStart.y, loc.x, loc.y, this.currentCameraX(), this.screenSize, this.currentCameraParams());
        const pull = drag ? Math.hypot(drag.x, drag.y) : 0;
        const fb = chargeFeedback(pull, this.maxPull);
        this.power = fb.power;
        this.sheep.applyCharge(fb);
        this.hud.showCharge(fb);
        console.log('[DIAG] touch-move loc=(%s,%s) drag=%s pull=%s power=%s stage=%s',
            loc.x.toFixed(1), loc.y.toFixed(1),
            drag ? `(${drag.x.toFixed(1)},${drag.y.toFixed(1)})` : 'null',
            pull.toFixed(1), fb.power.toFixed(3), fb.stage);
        if (fb.risk && !this.riskWarned) {
            this.riskWarned = true;
            this.sheep.onWoolPuff();
            this.fx?.playEffect({ kind: 'charge-shake', x: this.pos.x, y: this.pos.y, intensity: 1, at: 0 });
        }
    }

    private onTouchEnd(event: EventTouch): void {
        if (!this.dragging || this.phase !== 'charge') {
            console.log('[DIAG] touch-end ignored: dragging=%s phase=%s', this.dragging, this.phase);
            return;
        }
        this.dragging = false;
        const loc = event.getLocation();
        // 松手蓄力按最终触摸坐标重算，不用最后一次 TOUCH_MOVE 留下的旧 power
        const release = computeReleaseInput(
            this.dragStart.x, this.dragStart.y, loc.x, loc.y,
            this.currentCameraX(), this.screenSize, this.maxPull, this.currentCameraParams(),
        );
        console.log('[DIAG] touch-end loc=(%s,%s) release=%s',
            loc.x.toFixed(1), loc.y.toFixed(1),
            release ? `pull=${release.launch.pullLength.toFixed(1)} power=${release.feedback.power.toFixed(3)} stage=${release.feedback.stage}` : 'null');
        if (!release || release.launch.pullLength < 24 || release.feedback.power < 0.05) {
            this.phase = 'plan';
            this.power = 0;
            this.sheep.applyCharge(chargeFeedback(0));
            this.hud.showCharge(chargeFeedback(0));
            return;
        }
        this.power = release.feedback.power;
        this.sheep.applyCharge(release.feedback);
        this.hud.showCharge(release.feedback);
        this.stepper = new SprintStepper({
            level: this.level,
            sheep: this.sheepType,
            wool: this.wool,
            dir: release.launch.dir,
            power: release.feedback.power,
        });
        this.runner = new FixedStepRunner(this.stepper);
        this.launches += 1;
        this.phase = 'sprint';
        this.sprintTime = 0;
        this.sheep.onLaunch();
        this.hud.showSprint();
    }

    private onTouchCancel(): void {
        // 触摸取消 = 不发射：直接回待机，蓄力表现和 HUD 一并清零
        this.dragging = false;
        if (this.phase === 'charge') {
            this.phase = 'plan';
            this.power = 0;
            this.sheep.applyCharge(chargeFeedback(0));
            this.hud.showCharge(chargeFeedback(0));
        }
    }

    /** 每帧由 GameBootstrap.update 驱动；固定 60Hz 步进 */
    public update(dt: number): void {
        if (this.phase !== 'sprint' || !this.stepper || !this.runner) return;
        for (const out of this.runner.frame(dt)) {
            this.handleStepOutcome(out);
            if (out.done) break;
        }
    }

    /** 一步物理结果 → 表现层：位置、速度线、落地、机关事件、羊毛形态、分出胜负 */
    private handleStepOutcome(out: StepOutcome): void {
        this.pos = { ...out.pos };
        this.sprintTime = out.time;
        this.syncSheepNode();

        if (out.speed > 650) {
            this.fx?.playEffect({ kind: 'speed-lines', x: out.pos.x, y: out.pos.y, intensity: Math.min(1, out.speed / 900), at: out.time });
        }
        if (out.landImpact > 0) {
            this.sheep.onLand();
            if (out.landImpact >= 120) this.fx?.dust(out.pos.x, 60, Math.min(1, out.landImpact / 800));
        }
        for (const e of out.events) {
            const [kind, arg] = e.split(':');
            const x = Number(arg) || 0;
            if (kind === 'spring') {
                this.sheep.onSpring();
                this.fx?.spring(x, 60);
            } else if (kind === 'stone') {
                this.sheep.onCollide();
                this.fx?.stars(x, 110);
            } else if (kind === 'crate-break') {
                this.fx?.playEffect({ kind: 'crate-fragments', x, y: 80, intensity: 1, at: out.time });
                this.fx?.stars(x, 110, 0.6);
            } else if (kind === 'crate-push') {
                this.fx?.dust(x, 60, 0.8);
            } else if (kind === 'shearing') {
                this.sheep.onWoolPuff();
            } else if (kind === 'plate') {
                this.fx?.stars(out.pos.x, 90, 0.5);
            }
        }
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
            this.hud.showWin(stars);
            this.sheep.onWin();
        } else {
            this.hud.showLose(reason ?? '没冲到终点，再拉一次！');
            this.sheep.onLose();
        }
    }

    /** 重试：重新加载第一关，重建关卡、清零计数、复位相机与 HUD */
    public retry(): void {
        this.dragging = false;
        this.sprintTime = 0;
        this.loadLevel(1);
    }

    private syncSheepNode(): void {
        // 逻辑坐标 → 3D 斜俯视表现坐标：(x, y, 0)
        this.sheep.setBasePosition(this.pos.x, this.pos.y);
    }
}
