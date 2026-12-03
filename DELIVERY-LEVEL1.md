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
| 第一关场景（独立） | `assets/scenes/level1-first-stubborn.scene`（27 个对象；MainCamera 上挂 `CameraFollow`，跟随羊节点） |
| 第一关数据 | `assets/scripts/core/first-level.ts`（FIRST_LEVEL：草原浮岛、蓬松羊、木箱×1、弹簧×1、终点旗在小土坡上） |
| 第一关扫测 | `tools/verify/sweep-level1.mjs`（**24/24 通过**：12 项结构/冲刺/机关 + 12 项触摸方向换算，2026-12-03 落地后新增） |
| 主场景（旧，10 关用） | `assets/scenes/main.scene`（不动，第一关不用它） |
| 10 关数据（保留，未删） | `assets/scripts/core/levels.ts`（L1–L10 原样保留） |

第一关只保留：草原浮岛、蓬松羊、木箱、弹簧、终点旗帜、摄像机、基础 UI。
没有第二只羊，没有石柱/盐块/剪毛站/压力板，没有第 2–10 关。

## 3. 代码和资源目录

| 目录 | 内容 |
|---|---|
| `assets/scripts/core/` | 纯 TS 核心（不依赖引擎）：`types`、`sheep-data`、`physics`、`levels`（10 关数据，保留）、`first-level`（第一关数据）、`game-state`（状态机 + 驱动 `SprintStepper` 的确定性冲刺模拟）、`effects`、`sprint-stepper`（唯一一份冲刺物理实现，2026-12-03 新建）、`screen-mapping`（触摸方向相机反投影换算，2026-12-03 新建） |
| `assets/scripts/components/` | Cocos 组件：`GameController`（主流程+触摸牵引；新增 `useFirstLevel` 开关；2026-12-03 改成驱动 `SprintStepper`）、`SheepController`（表现反馈；无立绘时挂 3D 球体骨架）、`LevelLoader`（按数据生成关卡节点；2026-12-03 改成 3D 几何体）、`HUDController`（蓄力条/结果）、`EffectsController`（占位特效）、`CameraFollow`（相机跟随羊，2026-12-03 新建）、`primitive-factory`（3D 几何体生成，2026-12-03 新建） |
| `assets/textures/` | 蓬松羊三视图参考（`fluffy-sheep-turnaround-front/side/back.webp`，设计参考，不是模型）；三只羊立绘（第一关场景**不用**，只保留在工程里）；主界面图 |
| `assets/models/` | **不存在**——真实 3D 模型还没做，模型到位后放 `assets/models/fluffy-sheep/` |
| `assets/docs/` | `character-design.md`（三只羊定稿）、`fluffy-sheep-3d-model-spec.md`（蓬松羊建模规格）、`windows-setup.md`（Windows 操作指南） |
| `build-templates/wechatgame/` | 微信小游戏构建模板（`game.json` 竖屏 + `project.config.json`，AppID 是占位符 `wx0000000000000000`，**不能用于正式构建**，须换成你自己的真实 AppID） |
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
4. 菜单 → 项目 → 构建发布 → 平台选微信小游戏 → AppID 填你自己的真实 AppID（仓库里是占位符 `wx0000000000000000`，不能用）→ 构建。
5. 微信开发者工具导入构建产物 `build/wechatgame/`（不是 Cocos 工程文件夹），编译、真机试玩。

> **2026-12-03 新增：2.5D 实施方案见 `assets/docs/2.5d-plan.md`**——场景可打开性审计（本轮重做）、
> 坐标换算、物理决策（**保留自定义模拟，不改 Cocos 3D 刚体**，理由见该文件 §3）、第一关 6 项 3D 资源清单、
> 绑定缺口、Windows 第一步。§6、§7 已按本轮状态更新。

## 6. 运行条件审计（2026-12-03 实测结果，不是猜的）

| 检查项 | 结果 |
|---|---|
| `project.json` | 合法，`creator.version 3.8.6`；`settings/v2`、`profiles/v2` 存在但内容极简（只有 id/version） |
| 场景 JSON | `level1-first-stubborn.scene` 和 `main.scene` 都是合法 JSON，无悬空引用（`__id__` 全部能对上） |
| 相机 / 灯光 | **已补齐（本轮）**：`main.scene` 也补了 MainCamera + MainLight，与第一关场景同一规格（480/560/560、俯角约 42°、FOV 50；平行光亮度 1.1）。都是手写的，编辑器第一次打开必须重存一次才算数。**2026-12-03 落地**：新建 `CameraFollow.ts`（相机 X 跟着羊走，夹在 197–763，Y/Z 固定 560，平滑插值），已挂到第一关场景 MainCamera 节点上（场景对象 26→27 个，0 悬空引用），`GameController.cameraFollow` 已指向它 |
| 3D 物理组件 | **一个都没有**（本轮重查确认）：全工程搜不到 `RigidBody3D` / `Collider3D` / `PhysicsSystem`。**决策已定：保留自定义模拟，不改 3D 刚体**（理由见 `2.5d-plan.md` §3：规则不是真实物理、确定性扫测、运动本就在一个平面上、迁移成本大于收益）。**2026-12-03 落地已做**：`simulateSprint()` 和 `GameController.update()` 两份重复实现已合并成一个 `SprintStepper`（`assets/scripts/core/sprint-stepper.ts`），合并后扫测 69/69、第一关 24/24，获胜窗口一档不差 |
| 羊的 2D 立绘 | 第一关场景已去掉：`Sheep` 节点上没有 Sprite 组件，取而代之的是空子节点 `ModelSlot_FluffySheep_3D_PENDING`。但 `SheepController` 的 `sprite` / 三张立绘属性还在代码里（默认空），正式版要换成模型引用。**本轮没在 JSON 里绑立绘**：图片 `.meta` 里没有 `subMetas`，SpriteFrame 真实 UUID 拿不到，编一个就是悬空引用，等编辑器导入图片后按 `2.5d-plan.md` §5.3 绑定。**2026-12-03 落地**：`SheepController.onLoad()` 在没有立绘时给羊挂一个奶白球体子节点 `Sheep3DBody`（半径 = 羊逻辑半径，球底贴地面），正式模型到了整段删掉；蓄力抖动累加漂移 bug 已修（改成基准位置 + 偏移） |
| HUD 绑定 | **部分修复（本轮）**：第一关场景 HUD 节点下新建 8 个空占位节点（LevelLabel / TeachingLabel / ChargeBar / ChargeLabel / WoolLabel / ResultLabel / RetryButton / PauseButton），尚无任何组件；`HUDController` 8 个属性仍全空。加 Label / ProgressBar / Button 组件和绑定必须在编辑器里做（步骤见 `2.5d-plan.md` §5.3）。`main.scene` 的 GameController.hud 本轮由 `null` 改为指向 HUDController |
| 特效 | `EffectsController` 是文字节点占位（💨/⭐/🪵），正式 3D 粒子还没做 |
| 关卡元素生成 | **2026-12-03 落地已改成 3D 几何体**：`LevelLoader` 在运行时按数据生成几何体（每段地形一块浮岛盒子、终点旗高于地面时加土坡、木箱 68³ 立方体、弹簧底座+弹簧圈圆柱、旗杆圆柱+旗面方块、石柱/压力板/盐块/剪毛站/陷阱/传送门也都备好了），不再是文字标签占位。⚠️ 生成用的 `primitive` / `Mesh.assignPrimitive` / `builtin-standard` API 名字未经编辑器实测，只集中在 `primitive-factory.ts` 一个文件里，第一次打开报错只改它 |
| 触摸方向换算 | **2026-12-03 落地已修**：原来直接拿屏幕像素拖动向量当逻辑方向（单位混用 bug，满蓄力只拖 260 像素）；现在走相机反投影换算（`screen-mapping.ts`），蓄力长度按逻辑单位算。注意：2.5D 方案初版的“X 1.33、Y 0.5”是错的，实测羊附近 X 约 0.55、Y 约 0.74 逻辑单位/像素，45° 斜拖到逻辑里约 51.2°；满蓄力约需拖 283–474 屏幕像素（看角度），真机上要重新验手感 |
| 微信构建 | 没构建过；构建模板在 `build-templates/wechatgame/`，AppID 已填 |

## 7. 还没完成的功能清单

- [ ] 真实 3D 蓬松羊模型（FBX/GLB）+ 9 个动画
- [x] ~~3D 刚体与碰撞系统~~——**已决定不做**：保留自定义模拟（见 `2.5d-plan.md` §3）；**2026-12-03 落地已做**：两份重复实现合并成 `SprintStepper` + 触摸方向换算已修（`screen-mapping.ts`，45° 斜拖→约 51.2°）
- [x] ~~新建 `CameraFollow.ts`（相机 X 跟随羊，见 `2.5d-plan.md` §2.4）~~——**2026-12-03 落地已做**：已挂到第一关场景 MainCamera 节点，X 夹 197–763
- [x] ~~3D 草原浮岛、木箱、弹簧、终点旗、背景装饰模型/预制件（替换 LevelLoader 的文字占位；共 6 项，规格见 `2.5d-plan.md` §4）~~——**2026-12-03 落地已做简易几何体骨架**：浮岛/木箱/弹簧/终点旗都用 3D 几何体生成（`primitive-factory.ts`）；**正式美术模型仍缺**（6 项清单规格见 `2.5d-plan.md` §4，羊的正式模型见 §4）
- [ ] 在 Cocos Creator 3.8 编辑器里打开工程、重存场景、绑定 HUD 子节点和模型槽位
- [ ] 编辑器里跑通第一关（拖拽、冲刺、撞箱、弹簧、胜负、重试）
- [ ] 构建微信小游戏并在微信开发者工具里编译通过
- [ ] 真机测试（安卓 + iPhone）：手感、分辨率、帧率、内存、包体
- [ ] 音效
- [ ] 第 2 关及以后（按任务书：第一关完成后再开发后续关卡）

## 8. 已验证（本机实测）

- `tsc -p tsconfig.json --noEmit` 通过（TypeScript 5.6.3，严格模式）。
- `node tools/verify/sweep-level1.mjs`：**24/24 通过**——第一关结构（只有木箱+弹簧）、蓬松羊获胜窗口 0.3–1.0（中拉 0.4–0.6 能赢）、拉太轻 0.05 必输、获胜冲刺里撞碎过木箱且触发过弹簧、去掉弹簧后全档都输（弹簧是必需的）；**2026-12-03 落地新增 12 项触摸方向换算测试**：屏幕中心 → 逻辑 (480, 57.6)、水平拖 → 精确 (±1, 0)、正中竖直拖 → 精确 (0, 1)、45° 斜拖 → 逻辑约 -128.8°（冲刺方向约 51.2°，不是 45°）、100 像素 45° 拖动逻辑长度约 93.3、相机 X=197 与 763 时方向相同、零拖动返回 null、羊附近局部比例 X 0.55 / Y 0.74 逻辑单位/像素。
- `node tools/verify/sweep.mjs`（10 关）：**69/69 通过**（改动没把旧工程改坏）。
- 备份验证：189 个文件、26,071,930 字节，`diff -r` 为空。
- 调参记录：弹簧 500/80° 时去掉弹簧也能赢（弹簧是摆设），改成旗子抬高到 y=200 + 弹簧 700/80° 后弹簧成为必需品；弹簧 780 时飞过头。
- **未验证**：编辑器打开、微信构建、模拟器、真机。以上“已验证”只是 Node 逻辑模拟和文件校验，不是实际运行测试。
- 2026-12-03 2.5D 轮：场景 JSON 重校验（两场景 0 悬空引用、父子一致、`.meta` UUID 0 重复）、`first-level.ts.meta` 新建、HUD 8 个空占位节点、主场景补相机/灯光与 hud 绑定；改后 `tsc` 通过，扫测 69/69、12/12 与改前一致。详见 `assets/docs/2.5d-plan.md`。
- 2026-12-03 核心技术落地轮：`SprintStepper` 合并（获胜窗口逐项比对一档不差）、`screen-mapping.ts` 触摸换算（12 项新测试全过）、`CameraFollow` 已接进第一关场景（27 个对象，0 悬空引用）、`LevelLoader` 与 `SheepController` 改成 3D 几何体骨架、新建 4 个 `.ts` 的 `.meta`（UUID 0 重复，全工程 33 个 `.meta`）；改后 `tsc` 通过，扫测 69/69、24/24。**没有向 GitHub 推送**，公开仓库现落后于本地工程；公开版里占位 AppID 的表述已修（3 个文件 6 处，见 `assets/docs/2.5d-plan.md` §9）。详见 `assets/docs/2.5d-plan.md` §9。

## 9. Windows 电脑上下一步（落地后，编辑器里做）

1. 装 Cocos Creator **3.8.6**，打开工程文件夹 `yang-liao-ge-jiang/`，等编辑器重存场景。
2. 双击 `assets/scenes/level1-first-stubborn.scene`（不要点 `main.scene`），看控制台有无红字：
   - 若 `primitive-factory.ts` / `CameraFollow.ts` 报错（API 名字未经实测），只改 `primitive-factory.ts` 一个文件，见 `2.5d-plan.md` §9。
3. 按 `2.5d-plan.md` §5.3 补 HUD 绑定（8 个占位节点加 Label / ProgressBar / Button 组件）和羊的模型槽位。
4. 点运行看第一关：浮岛、羊球体、木箱立方体、弹簧、终点旗都看得到；相机跟着羊走；拖动蓄力、松手冲刺、撞箱、弹簧、胜负、重试都正常。
5. 真机上手感重点验：满蓄力现在要拖 283–474 屏幕像素（看角度），比原来长，觉得太长再调 `maxPull`。
