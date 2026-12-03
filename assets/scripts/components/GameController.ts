// 游戏主控制器（Cocos Creator 3.x 组件）
// 核心循环（策划书 §2）：observe → plan → charge → sprint → resolve
// 表现层是 3D 斜俯视；物理层是 core/ 里的 2D 侧视平面，数值共用。
// 物理只有一份：SprintStepper（2.5D 方案 §3.4）。GameController 不再算物理，
// 只负责收触摸 → 算蓄力 → 起 stepper → 每帧把 stepper 的位置/事件翻译成
// 节点位置、羊动作、特效、HUD。
// 触摸方向走 screen-mapping.ts 的相机反投影（2.5D 方案 §2.5），
// 不再把屏幕像素向量直接当逻辑方向用。

import { _decorator, CCFloat, Component, Node, input, Input, EventTouch, Vec2, Vec3, view } from 'cc';
import { getLevel, validateLevels } from '../core/levels';
import { FIRST_LEVEL } from '../core/first-level';
import { chargeFeedback, computeReleaseInput } from '../core/game-state';
import { SprintStepper, StepOutcome } from '../core/sprint-stepper';
import { FixedStepRunner } from '../core/fixed-timestep';
import { screenDragToLogicVector, ScreenSize, DEFAULT_SCREEN_SIZE } from '../core/screen-mapping';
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

    @property({ type: CCFloat, tooltip: '最大拖动距离（逻辑单位），对应蓄力 1.0' })
    public maxPull = 260;

    @property({ tooltip: '第一关专用场景：勾上后加载 FIRST_LEVEL（任务书 V1.0），不加载 levels.ts 的 L1' })
    public useFirstLevel = false;

    private phase: GamePhase = 'observe';
    private level: LevelDef = getLevel(1);
    private sheepType: SheepType = 'fluffy'; // 首发主角：蓬松羊（策划书 §6）
    private wool: WoolForm = 'fluffy';
    private launches = 0;

    // 冲刺状态（物理在 SprintStepper 里，这里只留镜像和流程状态）
    private stepper: SprintStepper | null = null;
    // 固定步进器：真实游戏的 update(dt) 不直接调 stepper.step(dt)，
    // 而是把 dt 喂给它，由它按固定 1/60 步进（第二轮审查任务一）。
    // 模拟（simulateSprint）和真实游戏调的是同一个 SprintStepper。
    private runner: FixedStepRunner | null = null;
    private pos: CoreVec2 = { x: 120, y: 60 };
    private riskWarned = false;
    // 运行时真实可见尺寸（点坐标），每次触摸开始时从 view.getVisibleSize() 刷新；
    // 不同长宽比的手机可见区域不一样，不能写死 720×1280（第二轮审查任务三）
    private screenSize: ScreenSize = { ...DEFAULT_SCREEN_SIZE };

    private dragStart = new Vec2(0, 0);
    private dragging = false;
    private power = 0;
    private sprintTime = 0;

    onLoad(): void {
        validateLevels();
        this.refreshScreenSize();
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
        this.runner = null;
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

    /** 读运行时真实可见尺寸（点坐标，与 getLocation() 同一坐标系）。
     * 读不到或读到 0 就保留默认值 720×1280，不让一次异常读数把换算打坏。 */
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
        if (this.phase !== 'observe' && this.phase !== 'plan') return;
        this.refreshScreenSize(); // 旋转/分屏后可见尺寸可能变了，每次按住都重读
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
        const drag = screenDragToLogicVector(this.dragStart.x, this.dragStart.y, loc.x, loc.y, this.currentCameraX(), this.screenSize);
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
        // 松手蓄力按最终触摸坐标重算（第二轮审查任务二）：不用最后一次
        // TOUCH_MOVE 留下的旧 power。快甩时可能根本没有 MOVE，旧 power 是 0；
        // 松手位置变化时 MOVE 的落点和 END 的落点不一样，旧 power 是错的。
        const release = computeReleaseInput(
            this.dragStart.x, this.dragStart.y, loc.x, loc.y,
            this.currentCameraX(), this.screenSize, this.maxPull,
        );
        if (!release || release.launch.pullLength < 24 || release.feedback.power < 0.05) {
            // 拉得太轻：不发射，回待机（24 是逻辑单位，约等于原来 24 屏幕像素的量级）
            this.phase = 'plan';
            this.power = 0;
            this.sheepNode?.getComponent(SheepController)?.applyCharge(chargeFeedback(0));
            this.hud?.showCharge(chargeFeedback(0));
            return;
        }
        // 先把最终蓄力刷到表现层和 HUD 上，再发射——玩家看到的蓄力条
        // 和实际飞出去的力度是同一份数据
        this.power = release.feedback.power;
        this.sheepNode?.getComponent(SheepController)?.applyCharge(release.feedback);
        this.hud?.showCharge(release.feedback);
        // 冲刺方向 = 屏幕拖动方向取反再换算到逻辑空间（screen-mapping.ts 里已取反）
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
        this.sheepNode?.getComponent(SheepController)?.onLaunch();
        this.hud?.showSprint();
    }

    private onTouchCancel(): void {
        // 触摸取消 = 不发射：手指被系统打断（来电、切后台、手势冲突）时走这里，
        // 直接回待机，不建 stepper、不计数。取消后 power 清零，下次按住重新蓄力。
        // 第三轮补：取消也要把蓄力表现和 HUD 清零，否则羊还歪着、蓄力条还满着
        // （之前只清了 this.power，表现层没复位）。
        this.dragging = false;
        if (this.phase === 'charge') {
            this.phase = 'plan';
            this.power = 0;
            this.sheepNode?.getComponent(SheepController)?.applyCharge(chargeFeedback(0));
            this.hud?.showCharge(chargeFeedback(0));
        }
    }

    update(dt: number): void {
        if (this.phase !== 'sprint' || !this.sheepNode || !this.stepper || !this.runner) return;
        // 固定 60Hz 步进：这一帧的真实 dt 只决定补几步，物理每次只走 FIXED_DT。
        // 帧率 120Hz 时一帧可能 0 步（时间攒着），30Hz 时一帧 2 步，卡顿一帧最多 5 步。
        for (const out of this.runner.frame(dt)) {
            this.handleStepOutcome(out);
            if (out.done) break;
        }
    }

    /** 一步物理结果 → 表现层：位置、速度线、落地、机关事件、羊毛形态、分出胜负 */
    private handleStepOutcome(out: StepOutcome): void {
        if (!this.sheepNode) return;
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

    /** 重试：重新加载第一关（第四轮修正）。
     * 之前只复位了位置/power/phase，没有重建关卡——上一局撞碎的木箱
     * 不会恢复，launches 也不清零（下一局赢了星数会被上一局拖低）。
     * 现在直接走 loadLevel(1)：LevelLoader.build 会先 destroy 上一局的
     * 全部几何体再重建，木箱/弹簧/旗子全部恢复；launches、power、
     * riskWarned、phase、相机、HUD 一并回到初始状态。羊毛形态保留
     * （loadLevel 不碰 wool），dragging 与 sprintTime 也清掉，避免
     * 蓄力中途点重试后旧触摸事件还残留。 */
    public retry(): void {
        this.dragging = false;
        this.sprintTime = 0;
        this.loadLevel(1);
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
