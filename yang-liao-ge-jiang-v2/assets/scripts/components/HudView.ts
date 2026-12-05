// HUD 表现组件（由 GameBootstrap 挂到 HUD 根节点上）
// 策划书 §8 UI：左上关卡与暂停；顶部目标；底部蓄力反馈、羊毛状态与执行按钮。
// 子节点按名字找，不用 @property 一个个拖：HUD 根节点下须有
// LevelLabel / TeachingLabel / ChargeBar / ChargeLabel / WoolLabel /
// ResultLabel / RetryButton / PauseButton（名字见 EDITOR-SETUP.md）。
// 缺哪个就在控制台报出来，不静默少一块 HUD。

import { _decorator, Component, Label, Node, ProgressBar, Button, resources, SpriteFrame, UITransform, view } from 'cc';
import { ChargeFeedback } from '../core/game-state';
import { LevelDef, SheepType, WoolForm } from '../core/types';
import { SHEEP_DEFS } from '../core/sheep-data';

const { ccclass } = _decorator;

@ccclass('HudView')
export class HudView extends Component {
    private levelLabel: Label | null = null;
    private teachingLabel: Label | null = null;
    private chargeBar: ProgressBar | null = null;
    private chargeLabel: Label | null = null;
    private woolLabel: Label | null = null;
    private resultLabel: Label | null = null;
    private retryButton: Node | null = null;
    private pauseButton: Node | null = null;

    private onRetry: (() => void) | null = null;

    onLoad(): void {
        this.levelLabel = this.findLabel('LevelLabel');
        this.teachingLabel = this.findLabel('TeachingLabel');
        this.chargeBar = this.findProgressBar('ChargeBar');
        this.chargeLabel = this.findLabel('ChargeLabel');
        this.woolLabel = this.findLabel('WoolLabel');
        this.resultLabel = this.findLabel('ResultLabel');
        this.retryButton = this.findNode('RetryButton');
        this.pauseButton = this.findNode('PauseButton');

        this.retryButton?.getComponent(Button)?.node.on(Button.EventType.CLICK, () => {
            this.onRetry?.();
        });
        // 蓄力条填充图：场景里 barSprite 是空的，进度值能跑但填充看不见。
        // 运行时动态加载 assets/resources/white.png（64×64 纯白图，编辑器导入时
        // 自动生成 SpriteFrame）。只在没图时补，编辑器里以后指了别的图就不再覆盖。
        // 加载失败也不报错阻断：最坏情况回到原来“进度跑、填充看不见”的状态。
        if (this.chargeBar && !this.chargeBar.barSprite) {
            resources.load('white', SpriteFrame, (err, frame) => {
                if (!err && frame && this.chargeBar) {
                    this.chargeBar.barSprite = frame as SpriteFrame;
                }
            });
        }
        // 诊断日志：证明 HudView.onLoad 是否执行、关键 3 个子节点是否找到。
        // 只打印，不吞异常；levelLabel 为 null 时 showLevel() 会静默跳过赋值。
        console.log('[DIAG] HudView.onLoad: levelLabel=%s teachingLabel=%s retryButton=%s',
            !!this.levelLabel, !!this.teachingLabel, !!this.retryButton);
        this.logHudLayout();
    }

    /** 布局诊断（临时，定位 HUD 文字重叠与顶部标题被裁的根因）：
     * 打印 Canvas/视图指标和每个 HUD 子节点的实际位置、尺寸、锚点、字体、文字、
     * 激活状态。编辑器里的实际值以这里打印的为准，不要只看指南里的“约”坐标——
     * 指南坐标和工程实际设置可能有差异。顶部标题只剩一点痕迹、最可能的两种情况：
     * ①某个 Label 的 y 超出设计分辨率上沿（720×1280 的上沿是 +640），
     * ②Canvas 的设计分辨率/适配模式不对，导致整个 HUD 被整体抬高或裁剪。
     * 预览后把这几行 [DIAG] HUD 日志原样发回，就能直接定是哪个节点、哪个属性。 */
    private logHudLayout(): void {
        try {
            const design = view.getDesignResolutionSize();
            const visible = view.getVisibleSize();
            const origin = view.getVisibleOrigin();
            console.log('[DIAG] HUD canvas: design=(%sx%s) visible=(%sx%s) origin=(%s,%s)',
                design.width, design.height, visible.width, visible.height, origin.x, origin.y);
        } catch {
            console.log('[DIAG] HUD canvas: view read failed');
        }
        const names = ['LevelLabel', 'TeachingLabel', 'ChargeBar', 'ChargeLabel', 'WoolLabel', 'ResultLabel', 'RetryButton', 'PauseButton'];
        for (const name of names) {
            const n = this.node.getChildByName(name);
            if (!n) {
                console.log('[DIAG] HUD %s: MISSING', name);
                continue;
            }
            const ut = n.getComponent(UITransform);
            const label = n.getComponent(Label);
            const pos = n.position;
            const size = ut ? ut.contentSize : null;
            const anchor = ut ? ut.anchorPoint : null;
            console.log('[DIAG] HUD %s: active=%s pos=(%s,%s) size=(%sx%s) anchor=(%s,%s)%s',
                name, n.active, pos.x.toFixed(1), pos.y.toFixed(1),
                size ? size.width.toFixed(0) : '?', size ? size.height.toFixed(0) : '?',
                anchor ? anchor.x.toFixed(2) : '?', anchor ? anchor.y.toFixed(2) : '?',
                label ? ` font=${label.fontSize} string=${JSON.stringify(label.string)}` : '');
        }
    }

    private findNode(name: string): Node | null {
        const n = this.node.getChildByName(name);
        if (!n) console.warn(`[HudView] HUD 下缺子节点 ${name}：请在编辑器里按 EDITOR-SETUP.md 补上`);
        return n;
    }

    private findLabel(name: string): Label | null {
        const n = this.findNode(name);
        const c = n?.getComponent(Label) ?? null;
        if (n && !c) console.warn(`[HudView] ${name} 上缺 Label 组件`);
        return c;
    }

    private findProgressBar(name: string): ProgressBar | null {
        const n = this.findNode(name);
        const c = n?.getComponent(ProgressBar) ?? null;
        if (n && !c) console.warn(`[HudView] ${name} 上缺 ProgressBar 组件`);
        return c;
    }

    /** GameFlow 注入重试回调 */
    public bindRetry(cb: () => void): void {
        this.onRetry = cb;
    }

    public showLevel(level: LevelDef): void {
        if (this.levelLabel) this.levelLabel.string = `${level.name} · ${level.world}`;
        if (this.teachingLabel) this.teachingLabel.string = level.teaching;
        if (this.resultLabel) this.resultLabel.string = '';
        this.showCharge({ power: 0, stage: 'light', risk: false, leanBackDeg: 0, ropeTension: 0, woolShake: 0 });
    }

    public showSheep(type: SheepType): void {
        if (this.teachingLabel) {
            const def = SHEEP_DEFS[type];
            this.teachingLabel.string = `${def.displayName}：${def.traits.join(' / ')}，适合${def.bestFor}`;
        }
    }

    public showWool(wool: WoolForm): void {
        if (this.woolLabel) this.woolLabel.string = wool === 'fluffy' ? '羊毛：蓬松' : '羊毛：瘦毛';
    }

    /** 蓄力条 + 档位文字；高风险区变红（策划书 §2.3） */
    public showCharge(fb: ChargeFeedback): void {
        if (this.chargeBar) this.chargeBar.progress = fb.power;
        if (this.chargeLabel) {
            const stageText = fb.stage === 'light' ? '轻拉' : fb.stage === 'medium' ? '中拉' : '重拉';
            this.chargeLabel.string = fb.risk ? `${stageText}！高风险区` : stageText;
        }
        // 诊断日志（临时，定位拖动蓄力失效）：确认 HUD 是否收到蓄力数值、条和文字是否被赋值。
        console.log('[DIAG] showCharge power=%s stage=%s risk=%s bar=%s label=%s',
            fb.power.toFixed(3), fb.stage, fb.risk,
            this.chargeBar ? this.chargeBar.progress.toFixed(3) : 'null',
            this.chargeLabel ? JSON.stringify(this.chargeLabel.string) : 'null');
    }

    /** 清空蓄力显示（冲刺/胜负时调）：蓄力阶段已结束，旧的档位文字（“中拉”“重拉”）
     * 不能留在屏幕上和结果文字（“冲啊！”“过关啦！”）同时出现——松手后文字重叠
     * 的根因之一就是这里没清。蓄力条一并归零。 */
    private clearChargeDisplay(): void {
        if (this.chargeBar) this.chargeBar.progress = 0;
        if (this.chargeLabel) this.chargeLabel.string = '';
    }

    public showSprint(): void {
        this.clearChargeDisplay();
        if (this.resultLabel) this.resultLabel.string = '冲啊！';
    }

    public showWin(stars: number): void {
        this.clearChargeDisplay();
        if (this.resultLabel) this.resultLabel.string = `过关啦！${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
        this.logHudStrings('win');
    }

    public showLose(reason: string): void {
        this.clearChargeDisplay();
        if (this.resultLabel) this.resultLabel.string = `翻车啦！${reason}`;
        this.logHudStrings('lose');
    }

    /** 诊断日志（临时）：过关/失败时打印 5 个 Label 各自实际显示的文字，
     * 直接回答“过关后哪几个 Label 同时显示、各自显示什么”。 */
    private logHudStrings(state: string): void {
        const s = (l: Label | null): string => (l ? JSON.stringify(l.string) : 'null');
        console.log('[DIAG] HUD strings@%s level=%s teaching=%s charge=%s wool=%s result=%s',
            state, s(this.levelLabel), s(this.teachingLabel), s(this.chargeLabel), s(this.woolLabel), s(this.resultLabel));
    }
}
