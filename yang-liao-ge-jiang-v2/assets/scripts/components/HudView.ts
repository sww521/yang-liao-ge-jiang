// HUD 表现组件（由 GameBootstrap 挂到 HUD 根节点上）
// 策划书 §8 UI：左上关卡与暂停；顶部目标；底部蓄力反馈、羊毛状态与执行按钮。
// 子节点按名字找，不用 @property 一个个拖：HUD 根节点下须有
// LevelLabel / TeachingLabel / ChargeBar / ChargeLabel / WoolLabel /
// ResultLabel / RetryButton / PauseButton（名字见 EDITOR-SETUP.md）。
// 缺哪个就在控制台报出来，不静默少一块 HUD。

import { _decorator, Component, Label, Node, ProgressBar, Button, resources, SpriteFrame } from 'cc';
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
    }

    public showLose(reason: string): void {
        this.clearChargeDisplay();
        if (this.resultLabel) this.resultLabel.string = `翻车啦！${reason}`;
    }
}
