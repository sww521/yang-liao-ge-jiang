// 游戏启动组件（唯一需要在编辑器里挂载的自定义组件）
// 挂在一个 Game 节点上。编辑器里只需要做两件事：
//   1. 建好四个节点：Sheep（羊）、LevelRoot（关卡容器）、MainCamera（主相机）、HUD（HUD 根节点，Canvas 的子节点）；
//   2. 把这四个节点拖进下面四个 @property 框。
// 其余表现层组件（SheepView / LevelView / HudView / CameraRig / EffectsView）
// 由本组件在 onLoad 里用 addComponent 挂上并接线，不用在编辑器里一个个挂、
// 不用在场景文件里写交叉引用。GameFlow（流程）由本组件创建并驱动。
// 节点缺失时在控制台报出明确缺了哪个节点、去编辑器里补哪里，不静默失败。

import { _decorator, Component, Node } from 'cc';
import { GameFlow } from '../game/GameFlow';
import { SheepView } from './SheepView';
import { LevelView } from './LevelView';
import { HudView } from './HudView';
import { CameraRig } from './CameraRig';
import { EffectsView } from './EffectsView';

const { ccclass, property } = _decorator;

@ccclass('GameBootstrap')
export class GameBootstrap extends Component {
    @property({ type: Node, tooltip: '羊节点（挂 SheepView；位置由 GameFlow 每帧同步）' })
    public sheepNode: Node | null = null;

    @property({ type: Node, tooltip: '关卡容器（挂 LevelView；按关卡数据生成浮岛/机关/旗子）' })
    public levelRoot: Node | null = null;

    @property({ type: Node, tooltip: '主相机节点（挂 CameraRig；跟随羊）' })
    public mainCamera: Node | null = null;

    @property({ type: Node, tooltip: 'HUD 根节点（Canvas 的子节点，挂 HudView；其下须有 LevelLabel/TeachingLabel/ChargeBar/ChargeLabel/WoolLabel/ResultLabel/RetryButton/PauseButton）' })
    public hudRoot: Node | null = null;

    private flow: GameFlow | null = null;

    onLoad(): void {
        // 诊断日志：证明 onLoad 是否执行、4 个引用在运行时是否非空。
        // 只打印，不吞异常；成功路径此前没有任何日志，Console 干净不能证明 onLoad 跑过。
        console.log('[DIAG] GameBootstrap.onLoad enter: sheepNode=%s levelRoot=%s mainCamera=%s hudRoot=%s',
            !!this.sheepNode, !!this.levelRoot, !!this.mainCamera, !!this.hudRoot);
        // 四个节点都是必填：缺哪个就明说缺哪个，不静默跑一个半残的游戏。
        // mainCamera 必填（相机跟随与触摸换算都依赖它），与 EDITOR-SETUP.md 一致。
        if (!this.sheepNode) { console.error('[GameBootstrap] 缺 sheepNode：请在编辑器里把 Sheep 节点拖进 GameBootstrap.sheepNode'); return; }
        if (!this.levelRoot) { console.error('[GameBootstrap] 缺 levelRoot：请在编辑器里把 LevelRoot 节点拖进 GameBootstrap.levelRoot'); return; }
        if (!this.mainCamera) { console.error('[GameBootstrap] 缺 mainCamera：请在编辑器里把 MainCamera 节点拖进 GameBootstrap.mainCamera'); return; }
        if (!this.hudRoot) { console.error('[GameBootstrap] 缺 hudRoot：请在编辑器里把 HUD 节点拖进 GameBootstrap.hudRoot'); return; }

        // 表现层组件全部由这里挂上（运行时 addComponent），编辑器里不用再挂它们
        const sheep = this.sheepNode.addComponent(SheepView);
        const level = this.levelRoot.addComponent(LevelView);
        const hud = this.hudRoot.addComponent(HudView);
        const fx = this.node.addComponent(EffectsView);
        const camera = this.mainCamera.addComponent(CameraRig);
        camera.target = this.sheepNode;

        this.flow = new GameFlow({ sheep, level, hud, fx, camera });
        this.flow.start();
    }

    update(dt: number): void {
        this.flow?.update(dt);
    }

    onDestroy(): void {
        this.flow?.destroy();
        this.flow = null;
    }
}
