// HUD 控制器（Cocos Creator 3.x 组件）
// 策划书 §8 UI：左上关卡与暂停；顶部目标；底部蓄力反馈、羊毛状态与执行按钮。

import { _decorator, Component, Label, Node, ProgressBar, Button, resources, SpriteFrame } from 'cc';
import { ChargeFeedback } from '../core/game-state';
import { LevelDef, SheepType, WoolForm } from '../core/types';
import { SHEEP_DEFS } from '../core/sheep-data';

const { ccclass, property } = _decorator;

@ccclass('HUDController')
export class HUDController extends Component {
    @property({ type: Label, tooltip: '关卡名' })
    public levelLabel: Label | null = null;

    @property({ type: Label, tooltip: '本关教学提示' })
    public teachingLabel: Label | null = null;

    @property({ type: ProgressBar, tooltip: '蓄力条' })
    public chargeBar: ProgressBar | null = null;

    @property({ type: Label, tooltip: '蓄力档位文字（轻拉/中拉/重拉）' })
    public chargeLabel: Label | null = null;

    @property({ type: Label, tooltip: '羊毛形态（蓬松/瘦毛）' })
    public woolLabel: Label | null = null;

    @property({ type: Label, tooltip: '结果文字（胜利/失败）' })
    public resultLabel: Label | null = null;

    @property({ type: Node, tooltip: '重试按钮节点' })
    public retryButton: Node | null = null;

    @property({ type: Node, tooltip: '暂停按钮节点' })
    public pauseButton: Node | null = null;

    private onRetry: (() => void) | null = null;

    onLoad(): void {
        this.retryButton?.getComponent(Button)?.node.on(Button.EventType.CLICK, () => {
            this.onRetry?.();
        });
        // 蓄力条填充图（第四轮）：场景里 barSprite 是空的，进度值能跑但填充看不见。
        // 不在场景 JSON 里编 SpriteFrame UUID（编一个就是悬空引用），改在运行时
        // 动态加载 assets/resources/white.png（64×64 纯白图，编辑器导入时自动生成
        // SpriteFrame）。只在没图时补，编辑器里以后指了别的图就不再覆盖。
        // 加载失败也不报错阻断：最坏情况回到原来“进度跑、填充看不见”的状态。
        if (this.chargeBar && !this.chargeBar.barSprite) {
            resources.load('white', SpriteFrame, (err, frame) => {
                if (!err && frame && this.chargeBar) {
                    this.chargeBar.barSprite = frame as SpriteFrame;
                }
            });
        }
    }

    /** GameController 注入重试回调 */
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
    }

    public showSprint(): void {
        if (this.resultLabel) this.resultLabel.string = '冲啊！';
    }

    public showWin(stars: number): void {
        if (this.resultLabel) this.resultLabel.string = `过关啦！${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
    }

    public showLose(reason: string): void {
        if (this.resultLabel) this.resultLabel.string = `翻车啦！${reason}`;
    }
}
