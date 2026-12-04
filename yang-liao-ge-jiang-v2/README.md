# 《羊了个犟》重建版（v2）

> 任务书：重新开发总任务书。引擎 Cocos Creator 3.8.6 + TypeScript。  
> 状态：第一阶段（工程底层重建）完成，待 ChatGPT 审查，再进第二阶段（编辑器建场景）。

## 目录

- `assets/scripts/core/` — 纯逻辑（不依赖 Cocos），原样保留：类型、物理、三只羊数值、10 关数据、第一关、唯一冲刺物理、60Hz 固定步进、状态机、触摸换算、特效数据。
- `assets/scripts/game/` — `GameFlow.ts`：游戏流程（纯类，不是组件），由 Bootstrap 驱动。
- `assets/scripts/components/` — 表现层：`GameBootstrap`（唯一需在编辑器挂载的组件）+ `SheepView` / `LevelView` / `HudView` / `CameraRig` / `EffectsView` / `primitive-factory`（灰盒几何体）。
- `assets/docs/` — `PHASE1-REPORT.md`（第一阶段报告）与 `EDITOR-SETUP.md`（第二阶段编辑器搭建指南）。
- `tools/typecheck/` — tsc 类型检查（`cc.d.ts` 为仅供 tsc 用的类型声明，编辑器会生成真正的）。
- `tools/verify/` — Node 自动化测试（sweep、sweep-level1、bootstrap-check）+ `cc-mock.cjs`。

## 快速验证（本机，无编辑器）

```bash
npm install          # 只装 typescript（或复用原工程的 node_modules）
npm run typecheck    # A. TS 静态检查
npm test             # B. Node 测试：sweep 99 + sweep-level1 46 + bootstrap-check 25
```

## 关键规则（任务书铁律）

- 不手写 `.scene`、不手改 `.meta`、不猜序列化字段。场景与组件挂载一律编辑器里做。
- 只挂一个启动组件 `GameBootstrap`（填 4 个 Node）；其余 View 由它在运行时 `addComponent`。
- 物理只有一份：`SprintStepper`。不要另写碰撞解析器。
- 只做第一关《第一次犟起来》，只用蓬松羊；10 关数据与三只羊设计原样保留。
- A、B 通过不等于 C、D、E 通过。编辑器打开、实际运行、微信开发者工具须分别实测。
