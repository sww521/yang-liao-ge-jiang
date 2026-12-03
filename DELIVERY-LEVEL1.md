# 《羊了个犟》第一关交付清单（任务书 V1.0）

> 2026-12-03，用户拍板：**停止扩展 10 关和三只羊，集中做第一关《第一次犟起来》做成真正可运行的 3D 游戏。**
> 本文件只讲第一关的交付状态。10 关 / 三只羊的工程原样保留在备份里，没有删。

## 1. 完整备份（10 关 + 三只羊，改动前原样）

- 路径：`workspace/cocos/yang-liao-ge-jiang-backup-10levels-2026-12-03/`
- 验证：189 个文件、26,071,930 字节，与原工程完全一致（`diff -r` 为空，含 `node_modules`）。
- 备份里有：10 关关卡数据（`assets/scripts/core/levels.ts`）、三只羊、三张 turnaround 参考图、扫测脚本。
- **不要直接改备份里的东西**，要改就改主工程，备份是出问题时回滚用的。

## 2. 第一关（当前开发目标）

| 项目 | 位置 / 说明 |
|---|---|
| 第一关场景（独立） | `assets/scenes/level1-first-stubborn.scene` |
| 第一关数据 | `assets/scripts/core/first-level.ts`（FIRST_LEVEL：草原浮岛、蓬松羊、木箱×1、弹簧×1、终点旗在小土坡上） |
| 第一关扫测 | `tools/verify/sweep-level1.mjs`（12/12 通过） |
| 主场景（旧，10 关用） | `assets/scenes/main.scene`（不动，第一关不用它） |
| 10 关数据（保留，未删） | `assets/scripts/core/levels.ts`（L1–L10 原样保留） |

第一关只保留：草原浮岛、蓬松羊、木箱、弹簧、终点旗帜、摄像机、基础 UI。
没有第二只羊，没有石柱/盐块/剪毛站/压力板，没有第 2–10 关。

## 3. 代码和资源目录

| 目录 | 内容 |
|---|---|
| `assets/scripts/core/` | 纯 TS 核心（不依赖引擎）：`types`、`sheep-data`、`physics`、`levels`（10 关数据，保留）、`first-level`（第一关数据）、`game-state`（状态机 + 确定性冲刺模拟）、`effects` |
| `assets/scripts/components/` | Cocos 组件：`GameController`（主流程+触摸牵引；新增 `useFirstLevel` 开关）、`SheepController`（表现反馈）、`LevelLoader`（按数据生成关卡节点）、`HUDController`（蓄力条/结果）、`EffectsController`（占位特效） |
| `assets/textures/` | 蓬松羊三视图参考（`fluffy-sheep-turnaround-front/side/back.webp`，设计参考，不是模型）；三只羊立绘（第一关场景**不用**，只保留在工程里）；主界面图 |
| `assets/models/` | **不存在**——真实 3D 模型还没做，模型到位后放 `assets/models/fluffy-sheep/` |
| `assets/docs/` | `character-design.md`（三只羊定稿）、`fluffy-sheep-3d-model-spec.md`（蓬松羊建模规格）、`windows-setup.md`（Windows 操作指南） |
| `build-templates/wechatgame/` | 微信小游戏构建模板（`game.json` 竖屏 + `project.config.json`，AppID `wx0000000000000000`） |
| `tools/verify/` | `sweep.mjs`（10 关扫测，69/69）、`sweep-level1.mjs`（第一关扫测，12/12） |

## 4. 蓬松羊 3D 建模规格

- 文件：`assets/docs/fluffy-sheep-3d-model-spec.md`
- 要点：FBX 首选（GLB 也可），3k–6k 三角面，512×512 贴图，绒面材质 + 少量轮廓毛簇（不逐根建模），7 根骨骼，9 个动画（待机/拖拽后仰/蓄力抖动/冲刺/碰撞/弹跳/落地/失败/胜利），原点在蹄底地面，Y 轴向上。
- 三视图：`assets/textures/fluffy-sheep-turnaround-front/side/back.webp`（已逐张验过：正面、侧面、背面都对得上；正面图的羊毛“手臂”是 T 姿摆拍，建模时不要当成真手臂）。
- 外部方案（2026-12-03 查过，都只是方案，不是已完成的模型）：Meshy、Tripo Studio、Rodin/Hyper3D、Blender、AFK AI 插件、外包美术——各家费用、格式、骨骼支持和核实情况见规格文件 §9。
- **没有 3D 模型文件**：工程里没有任何 `.fbx` / `.glb` / `.gltf`。不要声称模型已完成。

## 5. Windows 电脑上要做的步骤

见 `assets/docs/windows-setup.md`，摘要：

1. 装 Cocos Creator **3.8.x**（工程写的是 3.8.6）。
2. 打开工程文件夹 `yang-liao-ge-jiang/`，等编辑器重存场景。
3. 打开 `level1-first-stubborn.scene`，检查 GameController 的 `useFirstLevel` 已打勾，点运行试玩第一关。
4. 菜单 → 项目 → 构建发布 → 平台选微信小游戏 → AppID `wx0000000000000000` → 构建。
5. 微信开发者工具导入构建产物 `build/wechatgame/`（不是 Cocos 工程文件夹），编译、真机试玩。

## 6. 运行条件审计（2026-12-03 实测结果，不是猜的）

| 检查项 | 结果 |
|---|---|
| `project.json` | 合法，`creator.version 3.8.6`；`settings/v2`、`profiles/v2` 存在但内容极简（只有 id/version） |
| 场景 JSON | `level1-first-stubborn.scene` 和 `main.scene` 都是合法 JSON，无悬空引用（`__id__` 全部能对上） |
| 相机 / 灯光 | **主场景没有**：`main.scene` 里既没有 Camera 也没有灯光。第一关场景已补：`MainCamera`（斜俯视，位置 480/560/560、俯角约 42°）+ `MainLight`（平行光）——都是手写的，编辑器第一次打开必须重存一次才算数 |
| 3D 物理组件 | **一个都没有**：全工程搜不到 `RigidBody3D` / `Collider3D` / `PhysicsSystem`。物理是 `core/physics.ts` 里的自定义 2D 侧视模拟（重力+摩擦+反弹），`GameController.update()` 里又同步实现了一份。任务书要求“3D 刚体与碰撞系统”**尚未实现**，目前只是逻辑模拟 |
| 羊的 2D 立绘 | 第一关场景已去掉：`Sheep` 节点上没有 Sprite 组件，取而代之的是空子节点 `ModelSlot_FluffySheep_3D_PENDING`。但 `SheepController` 的 `sprite` / 三张立绘属性还在代码里（默认空），正式版要换成模型引用 |
| HUD 绑定 | **缺失**：两个场景里都没有 Label / ProgressBar / Button 子节点，`HUDController` 的关卡名、蓄力条、重试/暂停按钮属性全是空——编辑器里跑起来也看不到蓄力条和结果文字，必须在编辑器里建 HUD 子节点并绑定。本次已修好两处接线：第一关场景把 `GameController.hud` 指到 HUD 节点、`fx` 指到 EffectsController；代码里 `GameController.onLoad()` 接上了 `hud.bindRetry()`（之前定义了但没人调用，重试按钮点不动） |
| 特效 | `EffectsController` 是文字节点占位（💨/⭐/🪵），正式 3D 粒子还没做 |
| 关卡元素生成 | `LevelLoader` 在运行时按数据生成**文字标签占位节点**（“木箱”“弹簧垫”“🏁 终点”），不是 3D 预制件；正式版要换成 3D 场景预制件 |
| 微信构建 | 没构建过；构建模板在 `build-templates/wechatgame/`，AppID 已填 |

## 7. 还没完成的功能清单

- [ ] 真实 3D 蓬松羊模型（FBX/GLB）+ 9 个动画
- [ ] 3D 草原浮岛、木箱、弹簧、终点旗模型/预制件（替换 LevelLoader 的文字占位）
- [ ] 3D 刚体与碰撞系统（替换自定义 2D 模拟，或证明 2D 模拟已满足任务书要求）
- [ ] 在 Cocos Creator 3.8 编辑器里打开工程、重存场景、绑定 HUD 子节点和模型槽位
- [ ] 编辑器里跑通第一关（拖拽、冲刺、撞箱、弹簧、胜负、重试）
- [ ] 构建微信小游戏并在微信开发者工具里编译通过
- [ ] 真机测试（安卓 + iPhone）：手感、分辨率、帧率、内存、包体
- [ ] 音效
- [ ] 第 2 关及以后（按任务书：第一关完成后再开发后续关卡）

## 8. 已验证（本机实测）

- `tsc -p tsconfig.json --noEmit` 通过（TypeScript 5.6.3，严格模式）。
- `node tools/verify/sweep-level1.mjs`：**12/12 通过**——第一关结构（只有木箱+弹簧）、蓬松羊获胜窗口 0.3–1.0（中拉 0.4–0.6 能赢）、拉太轻 0.05 必输、获胜冲刺里撞碎过木箱且触发过弹簧、去掉弹簧后全档都输（弹簧是必需的）。
- `node tools/verify/sweep.mjs`（10 关）：**69/69 通过**（改动没把旧工程改坏）。
- 备份验证：189 个文件、26,071,930 字节，`diff -r` 为空。
- 调参记录：弹簧 500/80° 时去掉弹簧也能赢（弹簧是摆设），改成旗子抬高到 y=200 + 弹簧 700/80° 后弹簧成为必需品；弹簧 780 时飞过头。
- **未验证**：编辑器打开、微信构建、模拟器、真机。以上“已验证”只是 Node 逻辑模拟和文件校验，不是实际运行测试。
