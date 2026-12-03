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
| 第一关场景（独立） | `assets/scenes/level1-first-stubborn.scene`（49 个对象；MainCamera 上挂 `CameraFollow`，跟随羊节点；HUD 已补齐基础组件，见 §11.6） |
| 第一关数据 | `assets/scripts/core/first-level.ts`（FIRST_LEVEL：草原浮岛、蓬松羊、木箱×1、弹簧×1、终点旗在小土坡上） |
| 第一关扫测 | `tools/verify/sweep-level1.mjs`（**46/46 通过**：24 项原有 + 19 项第二轮新增 + 3 项第三轮新增偏离正中竖直拖；另有 `tools/verify/greybox-check.mjs` 灰盒审计 73/73，2026-12-03 第三轮新增 HUD 审计 36 项） |
| 主场景（旧，10 关用） | `assets/scenes/main.scene`（不动，第一关不用它） |
| 10 关数据（保留，未删） | `assets/scripts/core/levels.ts`（L1–L10 原样保留） |

第一关只保留：草原浮岛、蓬松羊、木箱、弹簧、终点旗帜、摄像机、基础 UI。
没有第二只羊，没有石柱/盐块/剪毛站/压力板，没有第 2–10 关。

## 3. 代码和资源目录

| 目录 | 内容 |
|---|---|
| `assets/scripts/core/` | 纯 TS 核心（不依赖引擎）：`types`、`sheep-data`、`physics`、`levels`（10 关数据，保留）、`first-level`（第一关数据）、`game-state`（状态机 + 驱动 `SprintStepper` 的确定性冲刺模拟；2026-12-03 第二轮：`simulateSprint` 改用 `FIXED_DT` 常量、新增松手蓄力纯函数 `computeReleaseInput`）、`effects`、`sprint-stepper`（唯一一份冲刺物理实现，2026-12-03 新建）、`screen-mapping`（触摸方向相机反投影换算，2026-12-03 新建；第二轮：可见尺寸参数化，默认 720×1280）、`fixed-timestep`（固定 60Hz 步进器 `FixedStepRunner`，2026-12-03 第二轮新建） |
| `assets/scripts/components/` | Cocos 组件：`GameController`（主流程+触摸牵引；新增 `useFirstLevel` 开关；2026-12-03 改成驱动 `SprintStepper`；第二轮：`update` 走 `FixedStepRunner` 固定 1/60 步进，`onTouchEnd` 按最终坐标重算蓄力，触摸换算用 `view.getVisibleSize()` 真实可见尺寸）、`SheepController`（表现反馈；无立绘时挂 3D 球体骨架）、`LevelLoader`（按数据生成关卡节点；2026-12-03 改成 3D 几何体）、`HUDController`（蓄力条/结果）、`EffectsController`（占位特效）、`CameraFollow`（相机跟随羊，2026-12-03 新建）、`primitive-factory`（3D 几何体生成，2026-12-03 新建） |
| `assets/textures/` | 蓬松羊三视图参考（`fluffy-sheep-turnaround-front/side/back.webp`，设计参考，不是模型）；三只羊立绘（第一关场景**不用**，只保留在工程里）；主界面图 |
| `assets/models/` | **不存在**——真实 3D 模型还没做，模型到位后放 `assets/models/fluffy-sheep/` |
| `assets/docs/` | `character-design.md`（三只羊定稿）、`fluffy-sheep-3d-model-spec.md`（蓬松羊建模规格）、`windows-setup.md`（Windows 操作指南） |
| `build-templates/wechatgame/` | 微信小游戏构建模板（`game.json` 竖屏 + `project.config.json`，AppID 是占位符 `wx0000000000000000`，**不能用于正式构建**，须换成你自己的真实 AppID） |
| `tools/verify/` | `sweep.mjs`（10 关扫测，99/99：69 原有 + 30 新增混合帧率等价）、`sweep-level1.mjs`（第一关扫测，46/46）、`greybox-check.mjs`（第一关灰盒审计，79/79，第三轮新增 HUD 审计、第四轮新增 PauseButton 隐藏与 retry 重建审计）、`retry-check.mjs`（重试按钮 Node 级检查，23/23，第四轮新增） |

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
| HUD 绑定 | **第三轮已补齐（场景里，代码级验证通过）**：HUD 节点已移到 Canvas 下面（之前挂在场景根节点下，UI 不渲染）；8 个节点都有 `cc.UITransform`，5 个 Label / 1 个 `cc.ProgressBar` / 2 个 `cc.Button`（过渡 NONE、可交互）俱全，按钮各有文字子节点；`HUDController` 8 个属性全绑上，`GameController.hud` 指 HUDController 组件。灰盒审计 HUD 部分 36/36。**未经编辑器验证**：HUD 显示是否正常、重试按钮是否点得动、ChargeBar 填充条无贴图（`barSprite` 为空，编辑器里指一张贴图即可）。详见 §11.6。 |
| 特效 | `EffectsController` 是文字节点占位（💨/⭐/🪵），正式 3D 粒子还没做 |
| 关卡元素生成 | **2026-12-03 落地已改成 3D 几何体**：`LevelLoader` 在运行时按数据生成几何体（每段地形一块浮岛盒子、终点旗高于地面时加土坡、木箱 68³ 立方体、弹簧底座+弹簧圈圆柱、旗杆圆柱+旗面方块、石柱/压力板/盐块/剪毛站/陷阱/传送门也都备好了），不再是文字标签占位。⚠️ 生成用的 `primitive` / `Mesh.assignPrimitive` / `builtin-standard` API 名字未经编辑器实测，只集中在 `primitive-factory.ts` 一个文件里，第一次打开报错只改它 |
| 触摸方向换算 | **2026-12-03 落地已修**：原来直接拿屏幕像素拖动向量当逻辑方向（单位混用 bug，满蓄力只拖 260 像素）；现在走相机反投影换算（`screen-mapping.ts`），蓄力长度按逻辑单位算。注意：2.5D 方案初版的“X 1.33、Y 0.5”是错的，实测羊附近 X 约 0.55、Y 约 0.74 逻辑单位/像素，45° 斜拖到逻辑里约 51.2°；满蓄力约需拖 283–474 屏幕像素（看角度），真机上要重新验手感。**2026-12-03 第二轮又改了两处**：① `GameController.onTouchEnd` 不再用最后一次 TOUCH_MOVE 的 power，改按松手最终坐标重算拖动长度和蓄力（`game-state.ts` 的 `computeReleaseInput`，快甩/松手位置变化时才对）；② 换算不再写死 720×1280，改用 `view.getVisibleSize()` 的真实可见尺寸（`screen-mapping.ts` 参数化，默认 720×1280 兼容旧测试）；`getLocation()` 返回的是 OpenGL 坐标（设计分辨率点坐标，原点左下），不是屏幕像素，已按 Cocos 官方 API 文档核对。真机核对清单见 §10，设备验证仍未做 |
| 微信构建 | 没构建过；构建模板在 `build-templates/wechatgame/`，AppID 已填（仅本地工程） |

## 7. 还没完成的功能清单

- [ ] 真实 3D 蓬松羊模型（FBX/GLB）+ 9 个动画
- [x] ~~3D 刚体与碰撞系统~~——**已决定不做**：保留自定义模拟（见 `2.5d-plan.md` §3）；**2026-12-03 落地已做**：两份重复实现合并成 `SprintStepper` + 触摸方向换算已修（`screen-mapping.ts`，45° 斜拖→约 51.2°）
- [x] ~~新建 `CameraFollow.ts`（相机 X 跟随羊，见 `2.5d-plan.md` §2.4）~~——**2026-12-03 落地已做**：已挂到第一关场景 MainCamera 节点，X 夹 197–763
- [x] ~~3D 草原浮岛、木箱、弹簧、终点旗、背景装饰模型/预制件（替换 LevelLoader 的文字占位；共 6 项，规格见 `2.5d-plan.md` §4）~~——**2026-12-03 落地已做简易几何体骨架**：浮岛/木箱/弹簧/终点旗都用 3D 几何体生成（`primitive-factory.ts`）；**正式美术模型仍缺**（6 项清单规格见 `2.5d-plan.md` §4，羊的正式模型见 §4）
- [x] ~~固定 60Hz 物理步进~~——**2026-12-03 第二轮已做**：新建 `core/fixed-timestep.ts`（`FixedStepRunner`，累积器 + 单帧最多 5 步 + dt 钳制 0.1 秒），`GameController.update` 改走它，`simulateSprint` 改用同一常量 `FIXED_DT`；改后 10 关 30 组获胜窗口与改前基线一档不差（见 §10）
- [x] ~~松手蓄力按最终坐标重算~~——**2026-12-03 第二轮已做**：`game-state.ts` 新增 `computeReleaseInput`，`GameController.onTouchEnd` 用它重算；快甩、慢拖、松手位置变化、触摸取消四种情况已覆盖（扫测 5 项 + 取消走 `onTouchCancel` 不发射，真机核对见 §10）
- [ ] 在 Cocos Creator 3.8 编辑器里打开工程、重存场景、验证 HUD 显示与重试按钮、绑定羊的模型槽位（HUD 组件与绑定第三轮已在场景里补齐，见 §11.6；只剩 ChargeBar 填充条贴图须在编辑器里指一张图）
- [ ] 编辑器里跑通第一关（拖拽、冲刺、撞箱、弹簧、胜负、重试）
- [ ] 构建微信小游戏并在微信开发者工具里编译通过
- [ ] 真机测试（安卓 + iPhone）：手感、分辨率、帧率、内存、包体
- [ ] 音效
- [ ] 第 2 关及以后（按任务书：第一关完成后再开发后续关卡）

## 8. 已验证（本机实测）

- `tsc -p tsconfig.json --noEmit` 通过（TypeScript 5.6.3，严格模式）。
- `node tools/verify/sweep-level1.mjs`：**46/46 通过**——第一关结构（只有木箱+弹簧）、蓬松羊获胜窗口 0.3–1.0（中拉 0.4–0.6 能赢）、拉太轻 0.05 必输、获胜冲刺里撞碎过木箱且触发过弹簧、去掉弹簧后全档都输（弹簧是必需的）；**2026-12-03 落地新增 12 项触摸方向换算测试**：屏幕中心 → 逻辑 (480, 57.6)、水平拖 → 精确 (±1, 0)、正中竖直拖 → 精确 (0, 1)、45° 斜拖 → 逻辑约 -128.8°（冲刺方向约 51.2°，不是 45°）、100 像素 45° 拖动逻辑长度约 93.3、相机 X=197 与 763 时方向相同、零拖动返回 null、羊附近局部比例 X 0.55 / Y 0.74 逻辑单位/像素；**2026-12-03 第二轮新增 19 项**：固定步进 9 项（1/60 喂帧与模拟完全一致、30/60/120/90Hz 混合帧率窗口一致、120Hz/30Hz 窗口一致、dt=0 与 dt 为负不跑步、单帧 0.2 秒与 1.0 秒只补 5 步且清余量、大卡顿后继续跑仍能赢）、松手重算 5 项（快甩按 END 坐标算出蓄力、MOVE 与 END 落点不同时用 END、MOVE 蓄力输而 END 蓄力赢、慢拖快拖同一落点蓄力相同、拉太轻小于发射门槛 24）、可见尺寸 5 项（默认与显式 720×1280 一致、高屏手机中心仍对 (480, 57.6)、左边缘更靠右、45° 角与宽度无关、横向拖动长度与宽度无关）；**2026-12-03 第三轮新增 3 项**：偏离正中竖直拖 x=100 处约 82.8°（带 7.2° X 分量）、右侧对称位置约 97.2°、左边缘起拖水平拖动仍是纯 X。详见 §11.5。
- `node tools/verify/sweep.mjs`（10 关）：**99/99 通过**（69 原有全部通过 + 30 新增：每关每只羊混合帧率 30/60/120Hz 获胜窗口与模拟一致）。
- `node tools/verify/greybox-check.mjs`（第一关灰盒审计，2026-12-03 第二轮新增，第三轮扩到 73 项）：**73/73 通过**——场景 49 个对象 0 悬空引用、Canvas 720×1280 fitHeight/fitWidth、相机 (480, 560, 560) FOV 50、GameController/CameraFollow/LevelLoader 绑定全在、浮岛 960×120×240 顶面 y=60、土坡 200×140×240 顶面 y=200、木箱 68³ 底面贴地、弹簧底座顶面 y=60、旗杆 200–320、羊球半径 34 底面贴地、比例与镜头（羊直径=箱边长、旗杆 1.76 倍羊高、地面可见半宽约 197.5）；**第三轮新增 HUD 审计 36 项**：HUD 挂在 Canvas 下面（之前是场景根节点的直接子节点，UI 不渲染）、8 个节点都有 UITransform、5 个 Label + 1 个 ProgressBar + 2 个 Button（过渡 NONE、可交互）俱全、按钮各有文字子节点、HUDController 8 个属性绑定全对（Label/ProgressBar 指组件对象、按钮指节点）、GameController.hud 指 HUDController 组件、全部 HUD 节点位置在 Canvas 范围内。详见 §11.6。
- 备份验证：189 个文件、26,071,930 字节，`diff -r` 为空。
- 调参记录：弹簧 500/80° 时去掉弹簧也能赢（弹簧是摆设），改成旗子抬高到 y=200 + 弹簧 700/80° 后弹簧成为必需品；弹簧 780 时飞过头。
- **未验证**：编辑器打开、微信构建、模拟器、真机。以上“已验证”只是 Node 逻辑模拟和文件校验，不是实际运行测试。
- 2026-12-03 2.5D 轮：场景 JSON 重校验（两场景 0 悬空引用、父子一致、`.meta` UUID 0 重复）、`first-level.ts.meta` 新建、HUD 8 个空占位节点、主场景补相机/灯光与 hud 绑定；改后 `tsc` 通过，扫测 69/69、12/12 与改前一致。详见 `assets/docs/2.5d-plan.md`。
- 2026-12-03 核心技术落地轮：`SprintStepper` 合并（获胜窗口逐项比对一档不差）、`screen-mapping.ts` 触摸换算（12 项新测试全过）、`CameraFollow` 已接进第一关场景（27 个对象，0 悬空引用）、`LevelLoader` 与 `SheepController` 改成 3D 几何体骨架、新建 4 个 `.ts` 的 `.meta`（UUID 0 重复，全工程 33 个 `.meta`）；改后 `tsc` 通过，扫测 69/69、24/24。**没有向 GitHub 推送**，公开仓库现落后于本地工程；公开版里占位 AppID 的表述已修（3 个文件 6 处，见 `assets/docs/2.5d-plan.md` §9）。详见 `assets/docs/2.5d-plan.md` §9。

## 9. Windows 电脑上下一步（落地后，编辑器里做）

1. 装 Cocos Creator **3.8.6**，打开工程文件夹 `yang-liao-ge-jiang/`，等编辑器重存场景。
2. 双击 `assets/scenes/level1-first-stubborn.scene`（不要点 `main.scene`），看控制台有无红字：
   - 若 `primitive-factory.ts` / `CameraFollow.ts` 报错（API 名字未经实测），只改 `primitive-factory.ts` 一个文件，见 `2.5d-plan.md` §9。
3. HUD 基础组件与绑定第三轮已在场景里补齐（见 §11.6），编辑器里只需验证显示与点击、给 ChargeBar 的 `barSprite` 指一张贴图；羊的模型槽位仍按 `2.5d-plan.md` §5.3 处理。
4. 点运行看第一关：浮岛、羊球体、木箱立方体、弹簧、终点旗都看得到；相机跟着羊走；拖动蓄力、松手冲刺、撞箱、弹簧、胜负、重试都正常。
5. 真机上手感重点验：满蓄力现在要拖 283–474 屏幕像素（看角度），比原来长，觉得太长再调 `maxPull`。

## 10. 第二轮审查与修复（2026-12-03 晚，本机 Node 校验，未上编辑器）

### 10.1 改了哪些文件

| 文件 | 改动 |
|---|---|
| `assets/scripts/core/fixed-timestep.ts`（新建 + `.meta`） | 固定 60Hz 步进：`FIXED_DT = 1/60`、`MAX_STEPS_PER_FRAME = 5`、`MAX_FRAME_DT = 0.1`、`FixedStepRunner`（累积器喂帧，单帧补算超上限丢余量防雪崩） |
| `assets/scripts/core/game-state.ts` | `simulateSprint` 改用 `FIXED_DT` 常量（数值不动）；新增 `computeReleaseInput`（松手最终坐标重算蓄力的纯函数） |
| `assets/scripts/core/screen-mapping.ts` | 换算参数化可见尺寸：新增 `ScreenSize` / `DEFAULT_SCREEN_SIZE`（720×1280），`screenPointToLogic` / `screenDragToLogicVector` / `screenDragToLogicDir` / `screenDragToLaunch` 都多一个可选 `screen` 参数；`SCREEN_MAPPING` 去掉写死的 `designWidth` / `designHeight` |
| `assets/scripts/components/GameController.ts` | `update` 改走 `FixedStepRunner`（一步结果抽成 `handleStepOutcome`，原逻辑一字不动）；`onTouchEnd` 用 `computeReleaseInput` 按最终坐标重算再发射；`onLoad` / `onTouchStart` 从 `view.getVisibleSize()` 读真实可见尺寸；`loadLevel` / `retry` 清掉 `runner`；`onTouchCancel` 注释说明不发射 |
| `tools/typecheck/cc.d.ts` | 补 `view` 单例声明（`getVisibleSize` / `getVisibleOrigin` / `getFrameSize`），标注未经编辑器实测 |
| `tools/verify/sweep.mjs` | 新增 30 项：每关每只羊混合帧率 30/60/120Hz 获胜窗口与模拟一致 |
| `tools/verify/sweep-level1.mjs` | 新增 19 项：固定步进 9、松手重算 5、可见尺寸 5（见 §8） |
| `tools/verify/greybox-check.mjs`（新建） | 第一关灰盒审计 37 项：场景 JSON、Canvas/相机、绑定、几何体尺寸位置、比例与镜头 |
| `README.md` / 本文件 / `assets/docs/2.5d-plan.md` | 计数统一为最新（见 §10.2），修掉把 Node 测试写成游戏运行的措辞，AppID 只保留本地配置说明 |

没有改：任何关卡数据、任何物理数值、任何场景 JSON、备份、公开仓库（**没有向 GitHub 推送**）。

### 10.2 物理测试结果（改前改后对比）

改前基线（2026-12-03 20:04 前实测）：`tsc` 通过、`npm test` 69/69、第一关扫测 24/24。
改后：`tsc --noEmit` 通过、`npm test` **99/99**、第一关扫测 **43/43**、灰盒审计 **37/37**。

获胜窗口改前改后对比（0.1 一档，模拟 `simulateSprint` vs 混合帧率 `FixedStepRunner`，30 组全对上；另用 `diff` 对过改前存档的 30 行窗口表，逐字一致）：

| 关 | 蓬松羊 | 犟角羊 | 酷酷羊 |
|---|---|---|---|
| L1 | 0.5–1 | 0.3–1 | 0.4–1 |
| L2 | 0.6–1 | 0.4–1 | 0.6–1 |
| L3 | 0.3/0.4 | 0.1 | 0.2/0.3 |
| L4 | 0.9/1 | 0.6–1 | 0.8–1 |
| L5 | 0.6–1 | 0.4–1 | 0.5–1 |
| L6 | 0.9/1 | 0.6–1 | 0.8–1 |
| L7 | 0.8–1 | 0.5–1 | 0.7–1 |
| L8 | 0.3/0.4/0.5 | 0.1/0.2/0.3 | 0.2/0.3/0.4 |
| L9 | 0.7–1 | 0.4–1 | 0.6–1 |
| L10 | 0.7/0.8 | 0.3/0.4/0.5 | 0.4/0.5/0.6 |
| 第一关（FIRST_LEVEL，蓬松羊） | 0.3–1.0（改前改后一致） | — | — |

**结论：无解释的变化为零。**固定步进没有改变任何玩法数值——`simulateSprint` 和真实游戏现在调同一个 `SprintStepper`、同一个步长 `FIXED_DT`；30/60/120/90Hz 混合喂帧、120Hz 单一喂帧、30Hz 单一喂帧的获胜窗口都与模拟完全一致；dt=0 与 dt 为负不跑步；单帧 0.2 秒与 1.0 秒（切后台回来）都只补 5 步且清掉余量；大卡顿丢余量后继续跑，0.5 蓄力仍能赢。

### 10.3 触摸换算测试结果

- **代码级核对（按 Cocos Creator 官方 API 文档）**：`EventTouch.getLocation()` 返回 OpenGL 坐标 = 设计分辨率点坐标、原点左下；`getLocationInView()` 返回的才是屏幕像素坐标；`getUILocation()` 是 UI 空间坐标。所以 `GameController` 拿 `getLocation()` 是对的，不要换成 `getLocationInView()`。`view.getVisibleSize()` 返回点坐标下的可见区域大小，与 `getLocation()` 同一坐标系。
- **修掉的隐患**：换算原来写死 720×1280，但 Canvas 的 fitHeight/fitWidth 都勾选时，不同长宽比手机的可见区域小于设计分辨率（例如 1080×2400 的高屏手机可见宽约 576 点）。现在 `GameController` 在 `onLoad` 与每次 `onTouchStart` 从 `view.getVisibleSize()` 读真实值传进来；`screen-mapping.ts` 的默认值只在扫测里用。
- **扫测验证出的性质**：高屏手机（576×1280）屏幕中心仍对准相机目标 (480, 57.6)；左边缘逻辑 x 比 720 宽屏更靠右（可见区域更窄）；**方向和蓄力长度与屏幕宽度无关**（归一化横坐标里的 W 与水平张角里的 W 约掉了，只跟屏幕高有关）——45° 斜拖在 576 与 720 宽屏下逻辑角都是 53.34°，100 像素横向拖动逻辑长度也相同。
- **松手重算**：快甩（无 MOVE）按 END 坐标算出蓄力（旧写法 power 是 0，会把这一甩吞掉）；MOVE 落点 (340, 640) 蓄力会输、END 落点 (200, 640) 蓄力能赢（同一组起落点，证明必须用 END）；慢拖快拖同一落点蓄力相同；拉太轻（20 像素）小于发射门槛 24。

### 10.4 真机核对清单（设备验证未做，必须在真机上跑）

以下每项都标注**未验证**，不要把上面的理论计算当成手机测试：

1. **可见尺寸与原点**：在真机上跑第一关，分别在 720×1280（16:9）和 1080×2400（约 20:9）两台手机上，点屏幕四角和中心，记录 `getLocation()`、`view.getVisibleSize()`、`view.getVisibleOrigin()` 的值。确认：四角坐标与可见尺寸对得上；`getVisibleOrigin()` 是 (0, 0) 还是有偏移（有偏移要再修换算）；画面没有被拉伸或裁掉关键元素。
2. **方向与蓄力**：两台手机上各拖一次 45° 斜线和一次水平线，确认冲刺方向与手指方向一致（屏幕 45° → 逻辑约 51.2°，感觉上是往右上方冲，不是正 45°）；满蓄力拖 283–474 屏幕像素，手感上不要觉得太长或太短。
3. **快甩与取消**：快速一甩就松手，确认羊按甩的方向飞出去（不是原地不动）；蓄力中来电/切后台再回来，确认没有误发射、蓄力条清零。
4. **帧率**：60Hz 与 120Hz 手机上各玩三把，确认同一蓄力飞出去的距离一样（固定步进的意义）；卡顿后不要出现羊瞬移或连续补算导致的跳帧。

### 10.5 截图状态（被堵，需用户在编辑器里操作）

**本机没有 Cocos Creator，产不出真实运行截图，也没有伪造。**这是首要未验证项。

编辑器截图精确步骤（Windows）：

1. 打开 Cocos Creator 3.8.6 → 打开工程 `yang-liao-ge-jiang/`，等编辑器重存场景。
2. 双击 `assets/scenes/level1-first-stubborn.scene`（不要点 `main.scene`）。
3. 选中场景里的 `MainCamera`，确认属性：位置 (480, 560, 560)，FOV 50。
4. 点顶部运行按钮（或 Ctrl/Cmd + P），在预览窗口里截图。截图必须同时看清以下几点才算确认斜俯视 3D 方向：
   - 浮岛能看到**顶面和正面侧面**（不是纯俯视的扁平面，也不是纯侧视的一条线）；
   - 羊是奶白球体，站在岛面上（球底贴地，不悬空、不陷进岛里）；
   - 木箱是立方体（能看到顶面和侧面），弹簧是底座+红色圈，终点旗在右边小土坡上；
   - 画面里能看到羊和一部分岛面，相机斜向下看，不是平视。
5. 拖动蓄力、松手冲刺一次，再截一张冲刺中的图：羊离地、相机跟着往右走。
6. 把两张图发回来，我对照灰盒审计（`tools/verify/greybox-check.mjs` 37 项）逐项核对。

### 10.6 尚未完成的问题

1. **首要未验证**：编辑器打开/重存、编辑器里运行第一关、微信构建、模拟器、真机手感/帧率/包体、音效、正式 3D 模型、第一关实际运行截图（见 §10.5）。（HUD 基础组件与绑定第三轮已在场景里补齐，见 §11.6；只剩编辑器里验证显示与点击、ChargeBar 填充条贴图。）
2. **灰盒审计发现的设计问题（代码没错，玩法待定）**：出生点相机 X=197 时画面可见 x ∈ [0, 394]，木箱左缘 416 超出右缘约 22 逻辑单位，弹簧 (600) 与终点旗 (830) 也在画面外——**玩家第一拉是盲拉，看不见要撞的箱子和要踩的弹簧**。可选方案：(a) 接受现状——重试一键，第一拉试出来就算教学；(b) 开局相机先往右探一下再回出生点；(c) 改跟随下限/视野。**没擅自改，等用户定。**
3. **`view` 与 `primitive` API 未经编辑器实测**：`cc.d.ts` 里补的 `view.getVisibleSize` 等三个方法、`primitive-factory.ts` 里的 `primitive.*` / `Mesh.assignPrimitive` / `builtin-standard`，都是按 Cocos Creator 3.8 公开 API 写的；编辑器第一次打开如果报某个 API 不存在，以编辑器报错为准，只改对应文件。
4. **触摸取消没有 Node 测试**：`onTouchCancel` 是组件层行为（不发射、不计数、回待机），Node 里测不到，已列进 §10.4 第 3 条真机核对。
5. **HUD 仍是空占位**：8 个节点无组件、`HUDController` 8 个属性全空，须在编辑器里补（见 `2.5d-plan.md` §5.3）。——**第三轮已改：场景里补齐了基础 HUD 组件与绑定（见 §11.6），本条作废；只剩 ChargeBar 可见填充条须在编辑器里指一张贴图。**
6. **正式 3D 模型仍缺**：工程里没有任何 `.fbx` / `.glb`；第一关现在是几何体原型（球体羊、立方体箱、圆柱弹簧、盒子岛、旗杆+旗面），不是正式模型。

### 10.7 Windows 下一步操作说明

1. 按 §9 的 5 步装 3.8.6、打开工程、验证 HUD 显示与重试按钮（HUD 组件与绑定第三轮已在场景里，见 §11.6）、运行第一关。
2. 先做 §10.5 的两张截图发回来（这是本轮最堵的一步，没有它灰盒审计只是代码级结论）。
3. 再做 §10.4 的真机核对清单，重点是第 1 条（两台不同比例手机的四角坐标）和第 4 条（60Hz vs 120Hz 同一蓄力距离一致）。
4. 对 §10.6 第 2 条（出生点看不见木箱）定一个方案：接受、开局探镜、还是改视野。
5. 以上都确认后，再走微信构建（§5 第 4–5 步）。

## 11. 第三轮审查与修复（2026-12-03 晚，本机 Node 校验，未上编辑器）

目标：完成第一关可运行技术原型。本轮先逐项核验了第二轮的交付物再动手——固定步进与松手重算两项第二轮已经做对了，本轮没有重写，只补了一个第二轮漏掉的真缺口（触摸取消不复位表现层，见 §11.2）。

### 11.1 第二轮交付核验（逐项对本轮任务书，带文件证据）

1. **固定时间步长——已满足，不改代码**：`GameController.update(dt)`（`assets/scripts/components/GameController.ts`）只调 `this.runner.frame(dt)`，不直接把 dt 传给 `SprintStepper`；`FixedStepRunner`（`assets/scripts/core/fixed-timestep.ts`）累积器按 `FIXED_DT = 1/60` 步进，单帧最多 5 步，dt 钳制 0.1 秒；`simulateSprint`（`game-state.ts:107-111`）循环调 `stepper.step(FIXED_DT)`，与真实游戏同一常量、同一个 `SprintStepper`。全工程 grep：`stepper.step(` 只出现在 `fixed-timestep.ts` 和 `game-state.ts` 两处，都是固定步长。
2. **松手蓄力——已满足，不改代码**：`onTouchEnd` 按最终触摸坐标调 `computeReleaseInput`（`game-state.ts:58-65`）重算 `launch.pullLength`，再调 `chargeFeedback(pullLength)` 重算蓄力；`this.power = release.feedback.power`，羊 `applyCharge(release.feedback)`、HUD `showCharge(release.feedback)` 先刷表现再发射；`SprintStepper` 用 `release.feedback.power` 启动；全程没用最后一次 TOUCH_MOVE 的旧 power。拉太轻（`pullLength < 24` 或 `power < 0.05`）不发射并把表现层和 HUD 清零。
3. **触摸换算——已满足，补 3 项测试 + 1 处注释更正**：`screen-mapping.ts` 经本轮复核，`getLocation()` = OpenGL 坐标（官方文档 docs.cocos.com 的 Touch 类原话）、`getLocationInView()` 才是屏幕像素坐标，用 `getLocation()` 是对的；但官方文档没写明原点是可见区域左下还是设计分辨率左下，`view.getVisibleOrigin()` 的偏移仍是未验证点（见 §11.5）。更正：旧注释“竖直拖边缘约 4.5°”是错的，实测 x=100 处偏 7.2°。
4. **第一关场景——几何体已满足，HUD 是真缺口，本轮补上**：浮岛/土坡/木箱/弹簧/旗/羊的尺寸位置与第二轮审计一致（灰盒审计全过）；HUD 8 个节点之前是空占位且挂在场景根节点下（UI 不在 Canvas 下不渲染），本轮全部补齐（见 §11.6）。
5. **文档——本轮统一**：README / DELIVERY-LEVEL1.md / PUBLIC-README-NOTE.md 的计数、AppID 占位说明、正式模型状态、Node 测试≠编辑器运行的表述已统一（见 §11.7）。

### 11.2 改了哪些文件

- `assets/scripts/components/GameController.ts`：**唯一一处逻辑修复**——`onTouchCancel` 原来只清 `this.power`，羊还歪着、蓄力条还满着；现在取消时也调 `applyCharge(chargeFeedback(0))` 和 `hud.showCharge(chargeFeedback(0))` 把表现层和 HUD 清零。固定步进与松手重算核验通过，不动。
- `assets/scripts/core/screen-mapping.ts`：注释更正（竖直拖边缘偏差 4.5°→实测 x=100 处 7.2°）+ 补充官方文档核对结论与可见原点未验证的说明。换算数学不动。
- `assets/scenes/level1-first-stubborn.scene`（27→49 个对象，0 悬空引用）：HUD 节点从场景根节点移到 Canvas 下面；8 个节点加 `cc.UITransform`；5 个 Label（关卡名/教学/蓄力档位/羊毛/结果）、`cc.ProgressBar`（蓄力条）、2 个 `cc.Button`（过渡 NONE、可交互）俱全；两个按钮各加文字子节点（“重试”/“暂停”）；`HUDController` 8 个属性全绑上（Label/ProgressBar 指组件对象，按钮指节点）；`GameController.hud` 由指向 HUD 节点改成指向 HUDController 组件（组件类型属性应指组件对象）；`cc.Canvas` 补 `node` 回指。场景备份在 `/tmp/level1-first-stubborn.scene.bak-round2`。
- `tools/verify/greybox-check.mjs`：场景对象数 27→49，新增 HUD 审计 36 项（见 §8）。
- `tools/verify/sweep-level1.mjs`：新增 3 项触摸换算测试（见 §11.5）。
- `README.md`、`DELIVERY-LEVEL1.md`（本节）、`assets/docs/2.5d-plan.md`（新增 §11）、公开版 `PUBLIC-README-NOTE.md`：计数与状态统一。

### 11.3 固定时间步长测试结果

本轮没有改步进代码，复跑第二轮的测试验证回归：`tsc --noEmit` 通过；`npm test` **99/99**；第一关扫测 **46/46**（含 9 项固定步进测试：1/60 喂帧与模拟胜负+时间完全一致、30/60/120/90Hz 混合帧率获胜窗口与模拟一致、纯 120Hz 与纯 30Hz 窗口一致、dt=0 与 dt 为负不跑步、单帧 0.2 秒与 1.0 秒只补 5 步且清余量、大卡顿后 0.5 蓄力仍能赢）。**改前改后获胜窗口无变化**（本轮没动步进逻辑，10 关 30 组窗口与第二轮基线一致）。

### 11.4 最终蓄力值测试结果

本轮没有改松手重算代码，复跑第二轮的 5 项松手测试，全部通过：快甩（无 MOVE）按 END 坐标算出蓄力、不为 0；MOVE 落点与 END 落点不同时用 END（END 蓄力更大）；MOVE 蓄力会输、END 蓄力能赢（同一组起落点，证明必须用 END）；慢拖与快拖同一组起落点蓄力相同（只看位置不看速度）；拉太轻（20 像素）蓄力长度小于发射门槛 24。新增修复：触摸取消现在复位羊的蓄力表现和 HUD 蓄力条（代码级修复，见 §11.2；组件层行为，Node 里测不到，列进 §11.7 真机清单）。

### 11.5 触摸换算测试结果（模拟验证 vs 设备实测，分开写）

**代码模拟已验证（本机 Node 扫测，46/46 里的 15 项触摸换算测试）：**
- 屏幕中心 (360,640) → 逻辑 (480, 57.6)；水平拖精确 (±1, 0)；正中竖直拖精确 (0, 1)。
- 45° 斜拖 → 逻辑方向约 -128.8°，冲刺方向约 51.2°（不是 45°）；100 像素 45° 拖动逻辑长度约 93.3。
- 相机 X=197 与 X=763 时同一拖动方向相同（平移不变）。
- 零长度拖动返回 null，不发射；羊附近局部比例 X 0.55 / Y 0.74 逻辑单位/像素。
- **第三轮新增**：偏离正中竖直拖 x=100 处约 82.8°（带 7.2° X 分量，旧注释 4.5° 是错的）；右侧对称位置 x=620 处约 97.2°（X 分量反向，对称）；左边缘起拖 (20,640)→(120,640) 仍是纯 X (1, 0)，不返回 null。
- 高屏手机（可见宽 576）：屏幕中心仍对 (480, 57.6)；45° 斜拖逻辑角与 720 宽屏相同（宽度在方向里约掉了）；同高屏幕横向拖动逻辑长度与宽度无关（只看高）。

**设备实测未做（必须在真机上跑，不拿模拟冒充）：**
- `getLocation()` 的原点是不是可见区域左下（`view.getVisibleOrigin()` 的偏移到底进不进触摸坐标）：官方文档只写了“OpenGL 坐标”，没写明原点。真机核对：两台不同比例手机上点屏幕四角，记录 `getLocation()`、`getVisibleOrigin()`、`getVisibleSize()` 三组数，看屏幕中心是不是对准逻辑 (480, 57.6)。
- 不同比例手机上的拖动方向与蓄力手感、快甩、触摸取消（来电/切后台打断后蓄力条是否清零）、60Hz vs 120Hz 同一蓄力距离是否一致。清单见 §10.4。

### 11.6 HUD 与重试按钮状态

**代码级已验证（灰盒审计 73/73，含 HUD 审计 36 项）：**
- HUD 节点挂在 Canvas 下面（之前是场景根节点的直接子节点——UI 不在 Canvas 下不渲染，Label/Button 加上也显示不出来，这是本轮发现并修掉的真问题）。
- 8 个节点都有 `cc.UITransform`（尺寸与锚点）；5 个 Label（关卡名“第 1 关 · 第一次犟起来”、教学文字、蓄力档位、羊毛形态、结果文字）、蓄力条 `cc.ProgressBar`（进度初始 0）、重试/暂停 `cc.Button`（过渡 NONE，不依赖 Sprite 做颜色过渡；可交互）俱全；两个按钮各有文字子节点（“重试”/“暂停”）。
- `HUDController` 8 个属性绑定全对（Label/ProgressBar 指组件对象，按钮指节点）；`GameController.hud` 指 HUDController 组件。
- 重试接线代码级通了：`GameController.onLoad()` 调 `hud.bindRetry(() => this.retry())`；`HUDController.onLoad()` 在重试按钮的 Button 上注册 `Button.EventType.CLICK` → `onRetry`；`retry()` 回出生点、清 power、相机 snap。**但这只是代码级接线，按钮在编辑器里能不能点中、点下去有没有反应，未经编辑器验证（见下）。**
- 暂停按钮只有外观和 Button 组件，没有接任何行为（工程里没有暂停逻辑，不编一个）。

**仍须编辑器验证（未验证）：**
- HUD 在编辑器里打开后是否正常显示（Label 字体/颜色、按钮位置是否在 Canvas 范围内——位置已按设计分辨率 720×1280 排布，8 个节点坐标都在 ±360/±640 内）。
- 重试按钮实际可点击：点一下是否回出生点、蓄力条是否清零。
- ChargeBar 可见填充条：`barSprite` 为空——没有可用的白底贴图资源，不编 SpriteFrame UUID（编一个就是悬空引用）；进度值能正常流动（`HUDController.showCharge` 设 `progress`），但填充条看不见。编辑器里给 `barSprite` 指一张贴图（任意白底图）即可，一步操作。

### 11.7 尚未完成的问题

1. **首要未验证（与 §10.6 第 1 条相同，仍被堵）**：编辑器打开/重存、编辑器里运行第一关、微信构建、模拟器、真机手感/帧率/包体、音效、正式 3D 模型、第一关实际运行截图（步骤见 §10.5）。**本机无编辑器，产不出真实运行截图，也没有伪造。**
2. **盲拉问题仍未定**（§10.6 第 2 条）：出生点看不见木箱（左缘 416 超出右缘 394 约 22 单位），弹簧与旗也在画面外。等用户定方案。
3. **`view` 与 `primitive` API 未经编辑器实测**（§10.6 第 3 条相同）：`cc.d.ts` 里的 `view` 声明、`primitive-factory.ts` 里的 `primitive.*` / `Mesh.assignPrimitive` / `builtin-standard`，以及本轮新增的 `cc.UITransform` / `cc.Label` / `cc.ProgressBar` / `cc.Button` 场景 JSON 写法，都是按 Cocos Creator 3.8 公开 API 与场景格式写的最小合法 JSON；编辑器第一次打开如果报某个组件字段不对，以编辑器报错为准，只改对应处（场景已备份在 `/tmp/level1-first-stubborn.scene.bak-round2`，但 /tmp 重启会丢，编辑器打开前请先在编辑器里另存一份）。
4. **触摸取消没有 Node 测试**：`onTouchCancel` 是组件层行为，Node 里测不到；本轮修了取消不复位表现层的 bug，须在真机上验（来电/切后台打断后蓄力条是否清零）。
5. **ChargeBar 填充条无贴图**：见 §11.6，编辑器里指一张贴图即可。
6. **暂停按钮无行为**：只有外观，工程里没有暂停逻辑；要做暂停再定。
7. **正式 3D 模型仍缺**：工程里没有任何 `.fbx` / `.glb`；第一关现在是几何体原型（球体羊、立方体箱、圆柱弹簧、盒子岛、旗杆+旗面），不是正式模型。

### 11.8 Windows 下一步操作说明

1. 按 §9 的步骤打开工程（仓库已更新到第三轮，见 §11.9），双击 `level1-first-stubborn.scene`，看控制台有无红字——重点看本轮新增的 UITransform/Label/ProgressBar/Button 有没有报错，有错只改场景对应处。
2. 先做 §10.5 的两张截图发回来（静态 + 冲刺中），并确认 HUD 显示正常、重试按钮点得动。
3. 给 ChargeBar 的 `barSprite` 指一张贴图（任意白底图），让蓄力条填充可见。
4. 再做 §10.4 的真机核对清单，重点是第 1 条（两台不同比例手机的四角坐标 + `getVisibleOrigin()`）和第 4 条（60Hz vs 120Hz），外加触摸取消后蓄力条是否清零。
5. 对 §10.6 第 2 条（盲拉）定方案。
6. 以上都确认后，再走微信构建（§5 第 4–5 步）。

### 11.9 提交

本轮改动在本地工程，未推 GitHub（按任务要求由用户推）。改动文件见 §11.2；测试结果：`tsc --noEmit` 通过、`npm test` 99/99、第一关扫测 46/46、灰盒审计 73/73。以上全是本机 Node 逻辑模拟与文件校验，**不是编辑器运行、不是真机测试**。

## 12. 编辑器首跑报错修复（2026-12-03 晚，用户在 Windows 编辑器 3.8.6 实测反馈）

### 12.1 编辑器里看到的报错（用户截图，Console）

- 红错 7 条：`Script "HUDController" attached to "HUD" is missing or invalid`，`SheepController` / `Sheep`、`LevelLoader` / `LevelRoot`、`GameController` / `Game` 同样；`Class "EffectsController" used by component "GameController" is missing or invalid`，`CameraFollow` 同样；`[Scene] Cannot read properties of null (reading 'anchorX')`。
- 黄警告：`[Scene] Missing class: HUDController / SheepController / LevelLoader / GameController / EffectsController / CameraFollow`；`The type of "CameraFollow.minX" must be CCFloat or CCInteger, not Number`（maxX、fixedY、fixedZ、smooth 同样），`The type of "GameController.maxPull" must be CCFloat or CCInteger, not Number`，`The type of "GameController.useFirstLevel" must be CCBoolean, not Boolean`。
- 黄警告（可忽略）：`[Assets] Importer exec warning: ... : The importer version is lower than asset`（场景与贴图若干条），编辑器重导入时自动处理，不影响打开。
- 现象：场景能打开、游戏能跑（60 帧），但 6 个脚本类全丢，HUD 绑定全空，灰盒几何体出不来（LevelLoader 没加载）。

### 12.2 根因（两处，都是手写文件的格式错，与玩法逻辑无关）

1. **场景 JSON 里脚本组件的 `__type__` 写成了类名**：`level1-first-stubborn.scene` 与 `main.scene` 里 6 个脚本组件的 `__type__` 是 `"GameController"`、`"HUDController"` 等类名字符串。Cocos Creator 3.x 场景格式要求脚本组件的 `__type__` 必须是脚本资源的 UUID（即各 `.ts.meta` 里的 `uuid`），编辑器按类名找不到注册类，就报 Missing class。**这就是 7 条红错的直接原因。**`anchorX` 报错是连带后果：HUD 脚本丢了，绑定全是 null，读 UI 属性时读到空。
2. **`@property` 类型写错**：`CameraFollow.ts` 的 5 个数字属性用了 `{ type: Number }`，`GameController.ts` 的 `maxPull` 用了 `{ type: Number }`、`useFirstLevel` 用了 `{ type: Boolean }`。3.x 要求数字用 `CCFloat`（或 `CCInteger`），布尔直接用无类型 `@property`（按默认值推断），否则编辑器警告并可能丢值。

### 12.3 改动

- `assets/scenes/level1-first-stubborn.scene`、`assets/scenes/main.scene`：6 个脚本组件的 `__type__` 改成对应 `.ts.meta` 的 UUID（GameController `90c29f6e…`、HUDController `bfff91de…`、SheepController `233a81dd…`、LevelLoader `c92b775e…`、EffectsController `3a0c262b…`、CameraFollow `a665d258…`）；其余字段一字不动。
- `assets/scripts/components/CameraFollow.ts`：5 处 `{ type: Number }` 改成 `{ type: CCFloat }`，import 补 `CCFloat`。
- `assets/scripts/components/GameController.ts`：`maxPull` 改成 `{ type: CCFloat }`；`useFirstLevel` 去掉 `type: Boolean`，只留 tooltip；import 补 `CCFloat`。
- `tools/typecheck/cc.d.ts`：补 `CCFloat` / `CCInteger` / `CCBoolean` 声明（仅供本机 tsc，真实引擎自带）。
- `tools/verify/greybox-check.mjs`：审计脚本同步改成按脚本 UUID 反查类名（`SCRIPT_UUID_TO_CLASS`，读各 `.ts.meta` 的 uuid），否则它按旧类名找不到组件会误报 20 项失败。

### 12.4 复测

`tsc --noEmit` 通过；`npm test` 99/99；第一关扫测 46/46；灰盒审计 73/73（修审计脚本后恢复全过，获胜窗口未变）。以上仍是本机 Node 模拟与文件校验，**不是编辑器运行**——编辑器里 6 个脚本类是否认出来、红错是否清零，等用户在 Windows 上重开验证。

### 12.5 用户在 Windows 上的操作

1. **把电脑上旧的工程文件夹整个删掉**，解压新发的包重新导入（不要只覆盖几个文件——编辑器上次打开时可能已经把丢类的场景重存过，旧文件夹里的场景文件不可信）。
2. 打开 `level1-first-stubborn.scene`，看 Console：`Missing class` 与 `Script ... is missing or invalid` 的红错应当清零；`CCFloat / CCBoolean` 的黄警告应当消失；只剩 `Importer version is lower than asset` 这类重导入警告可以不管。
3. 再按 §10.5 拍两张运行截图（静态 + 冲刺中），确认浮岛、羊球体、木箱、弹簧、土坡旗与 HUD 都显示出来。

## 13. 第一关运行前收尾（第四轮，2026-12-03 晚）

不改核心玩法、不加新关卡。本轮三件事：ChargeBar 补填充图、PauseButton 藏起来、RetryButton 重试逻辑补完。

### 13.1 ChargeBar 填充图（资源 + 绑定）

- **问题**：`ChargeBar` 的 `barSprite` 是空的，`progress` 值能正常流动，但填充条看不见。
- **做法**：新增 `assets/resources/white.png`（64×64 纯白 PNG，PIL 生成）+ `white.png.meta`（新 UUID `091340d74aeb46b099f4fc1201e3af9d`，格式照抄现有贴图 `.meta`：`ver 2.2.0` / `importer image` / `userData.type sprite`，无 `subMetas`——编辑器导入时自动生成 SpriteFrame，和现有贴图一样）。
- **绑定**：`HUDController.onLoad()` 里 `resources.load('white', SpriteFrame, ...)`，拿到后赋给 `chargeBar.barSprite`。只在 `barSprite` 为空时补，编辑器里以后指了别的图就不再覆盖；加载失败也不阻断，最坏回到原来“进度跑、填充看不见”的状态。
- **为什么不写进场景 JSON**：场景里编一个 SpriteFrame UUID 就是悬空引用（第三轮已踩过同类坑，见 §12.2），所以走运行时加载。
- **验证**：Node 级已验——`retry-check.mjs` 断言 `resources.load` 走了 `'white'` 且 `barSprite` 被赋值。**编辑器里填充条是不是真的显示出来，未验证**：打开场景运行第一关，拉一下蓄力，看蓄力条有没有白色填充跟着涨。

### 13.2 PauseButton（隐藏，不编暂停行为）

- 工程里没有暂停逻辑，之前按钮摆在那儿看着可点、点了没反应。本轮把场景里 `PauseButton` 节点的 `_active` 改成 `false`（只改一个标志位，不动组件与绑定），藏起来了。
- 文档与代码里注明：暂停功能未实现；要做暂停再定方案，不要只把按钮放出来。
- 灰盒审计同步改了：除 PauseButton 外全部节点须激活，另加一项断言 PauseButton 确实是隐藏的。

### 13.3 RetryButton（点击回调端到端核查 + 一个真缺口）

- **接线已通（代码级）**：`GameController.onLoad()` → `hud.bindRetry(() => this.retry())`；`HUDController.onLoad()` 在重试按钮的 Button 上注册 `CLICK` → `onRetry`。onLoad 先后顺序不影响：`bindRetry` 只存回调，点击时才读。
- **真缺口（已修）**：旧 `retry()` 只复位了位置/power/phase，没有重建关卡——上一局撞碎的木箱不会恢复，`launches` 也不清零（下一局赢了星数会被上一局拖低：`launches=2` 时赢了只给 2 星）。现在 `retry()` 直接走 `loadLevel(1)`：`LevelLoader.build` 先 destroy 上一局的全部几何体再重建，木箱/弹簧/旗子全部恢复；`launches`、`power`、`riskWarned`、phase、相机、HUD 一并回到初始状态；羊毛形态保留（`loadLevel` 不碰 `wool`）；`dragging` 与 `sprintTime` 也清掉，避免蓄力中途点重试后旧触摸事件还残留。
- **Node 级测试（新增）**：`tools/verify/retry-check.mjs`（`npm run test:retry`），用 `cc-mock.cjs` 把编译后的组件在 Node 里跑起来：模拟一次真实冲刺（触摸开始→移动→松手→跑 5 帧）后点重试，**23/23 通过**：冲刺中点重试回出生点、power/launches 清零、phase 回 observe、旧 stepper 已清、关卡重建（`build` 计数 +1）、相机 snap 回 197、蓄力条归零；结算后点重试 launches 清零；蓄力中途点重试后残留的 TOUCH_END 不再起新冲刺。`retry()` 的重建要求同时写进了灰盒审计（静态审计：断言 `retry()` 调了 `loadLevel(1)` 并清 `dragging`/`sprintTime`）。
- **仍未验证**：编辑器里按钮能不能点中、点下去有没有反应——Node 测试跑的是组件逻辑，不是编辑器点击。须在编辑器里点一次重试确认（见 §13.6）。

### 13.4 改动文件清单

- 新增：`assets/resources/white.png` + `white.png.meta`（新 UUID，全工程 35 个 `.meta`，0 重复）；`tools/verify/retry-check.mjs`（23 项重试检查）；`tools/verify/cc-mock.cjs`（`cc` 最小 Node 桩，仅测试用）。
- 修改：`assets/scripts/components/HUDController.ts`（onLoad 动态加载 white 补 barSprite）；`assets/scripts/components/GameController.ts`（`retry()` 走 `loadLevel(1)` + 清 dragging/sprintTime）；`assets/scenes/level1-first-stubborn.scene`（PauseButton `_active=false`）；`tools/typecheck/cc.d.ts`（补 `ProgressBar.barSprite` 与 `resources.load` 声明，仅供本机 tsc）；`tools/verify/greybox-check.mjs`（73→79 项：PauseButton 隐藏审计、white 资源审计、retry 重建静态审计）；`package.json`（新增 `test:retry` 脚本；`version` 仍是 3.8.6）；`README.md`、`DELIVERY-LEVEL1.md`（本节）。
- 未动：`assets/docs/2.5d-plan.md`（本轮无内容变化）。
- 公开版副本：`PUBLIC-README-NOTE.md`（状态更新到第四轮）。

### 13.5 AppID 表述统一

- 三处统一口径：**仓库只提供占位符**。本地工程 `project.config.json` 里的真实 AppID 只在本地工程里用；公开仓库 `github.com/sww521/yang-liao-ge-jiang` 里是占位符 `wx0000000000000000`，**不能直接构建、不能当正式配置用**。
- 本轮改动：`README.md`（构建步骤与模板表各加“仅本地工程”）、`DELIVERY-LEVEL1.md`（构建模板表、构建步骤、微信构建状态行各加“仅本地工程；公开仓库为占位符”）、`PUBLIC-README-NOTE.md`（状态更新到第四轮，测试计数更新）。

### 13.6 测试结果（本机 Node 模拟与文件校验，不是编辑器运行）

- `tsc --noEmit`：通过
- `npm test`：99/99
- `node tools/verify/sweep-level1.mjs`：46/46
- `node tools/verify/greybox-check.mjs`：79/79（原 73 项 + 6 项新增）
- `npm run test:retry`：23/23（新增）
- 获胜窗口：未动物理代码，与第三轮基线一致（未重跑逐项 diff——本轮没改 `physics.ts` / `sprint-stepper.ts` / `game-state.ts`，只改了 `retry()` 的调用路径；`retry()` 走的 `loadLevel` 与原来 `loadLevel` 共用同一份代码）。

### 13.7 尚未完成（未验证，须编辑器/真机）

1. **首要未验证（与 §12.5 相同）**：编辑器里 6 个脚本类是否认出来、红错是否清零、第一关实际运行截图。**本机无编辑器，产不出真实运行截图，也没有伪造。**
2. ChargeBar 填充条编辑器里是否真的显示（§13.1 末尾的步骤）。
3. 重试按钮编辑器里实际点击（§13.3 末尾）：点一下是否回出生点、木箱是否恢复、蓄力条是否清零。
4. 盲拉问题仍未定（§10.6 第 2 条）：出生点看不见木箱，等用户定方案。
5. `view` / `primitive` / `resources.load` API 未经编辑器实测（只集中在 `cc.d.ts` 与 `primitive-factory.ts` / `HUDController.ts` 各一处，报错只改对应处）。
6. 正式 3D 模型仍缺（几何体原型）；暂停功能未实现（按钮已藏）；触摸取消无 Node 测试；`getLocation()` 原点与 `getVisibleOrigin()` 的关系须真机核对。

### 13.8 Windows 下一步操作说明

1. 把电脑上旧的工程文件夹整个删掉，解压新发的包重新导入（不要只覆盖几个文件——编辑器上次打开时可能已经把丢类的场景重存过）。
2. 打开 `level1-first-stubborn.scene`，看 Console：`Missing class` 与 `Script ... is missing or invalid` 的红错应当清零（§12 的修复）；`CCFloat / CCBoolean` 的黄警告应当消失；只剩 `Importer version is lower than asset` 这类重导入警告可以不管。
3. 点运行：确认浮岛、羊球体、木箱、弹簧、土坡旗都显示出来；拉一下蓄力，确认蓄力条有白色填充跟着涨（§13.1）；确认右上角没有暂停按钮（§13.2）。
4. 冲一次，撞碎木箱（或输一局），点重试：确认羊回出生点、木箱恢复了、蓄力条清零（§13.3）。
5. 按 §10.5 拍两张运行截图（静态 + 冲刺中）发回来。
6. 再做 §10.4 的真机核对清单，对盲拉（§10.6 第 2 条）定方案，都确认后再走微信构建。

## §14 编辑器 UUID 重映射（2026-12-03 21:16，用户提供编辑器生成的编号后修复）

### 14.1 根因（已证实，不是猜测）
- 我们手写的全部 `.meta` 文件格式是错的：`ver: "2.2.0"`、`imported: false`、`files: {}`，是照贴图格式抄的。
- 编辑器导入时把所有脚本 `.meta` 整个重写：`ver` 变成 `"4.0.24"`、`imported` 变成 `true`，并给每个脚本发了一个**全新的 UUID**。场景里写的旧 UUID 全世界都不存在了，所以 6 个脚本同时报 Missing class。
- 证据：用户用记事本打开的 `GameController.ts.meta`（编辑器重写后）显示 `uuid: "07da3a48-cbf7-40c6-a5d9-71fac0322b15"`、`ver: "4.0.24"`、`imported: true`；其余 5 个同样。
- 附带结论：脚本本身在编辑器里编译是过的（`imported: true`），问题只在编号对不上，不用改代码。

### 14.2 新旧 UUID 对照（场景里写不带横杠的 32 位，`.meta` 里写带横杠的）
| 脚本 | 旧（已作废） | 新（编辑器生成） |
|---|---|---|
| GameController | 90c29f6e4b9f4b6db75b95954a85f1a2 | 07da3a48-cbf7-40c6-a5d9-71fac0322b15 |
| HUDController | bfff91de91af4e7e8124bd01e5521af2 | 62609373-4fbd-4181-b2e7-9f76201ae7a8 |
| SheepController | 233a81ddb81d4064b8cde8f30e9c9efe | 815da8e8-9ad3-448a-8226-6c0e21d1a047 |
| LevelLoader | c92b775e93c844888446607745610e05 | 912c88ea-e11a-4b59-8047-1f23952e1fdf |
| EffectsController | 3a0c262b9b074e33855e727cc3e8c987 | 2c05754e-a0e9-4113-8f8c-44a66998ad11 |
| CameraFollow | a665d258cdeb4e08aa14dd6a3f323f21 | 7423b9f7-c6a3-4372-a8bb-82953ee460e9 |

### 14.3 改动
- 两个场景的 `__type__` 全改成新编号（不带横杠）：level1 6 处、main 4 处，旧编号残留 0。
- 6 个组件 `.meta` 按编辑器格式重写（`ver: "4.0.24"`、`imported: true`、`files: []`、`subMetas: {}`、`userData.simulateGlobals: []`），UUID 用编辑器生成的。
- 其余 11 个脚本 `.meta`（core 10 个 + primitive-factory）同样改成编辑器格式，UUID 保持原样（它们只被相对路径 import，不被场景引用，编辑器即使重生成也不影响）。
- 贴图、场景的 `.meta` 没动：编辑器重生成它们的 UUID 也无害（场景里没有任何贴图 UUID 引用，white.png 是运行时按路径加载）。
- 灰盒审计脚本修了一个连带问题：`.meta` 的 UUID 是带横杠的，场景里是不带横杠的，反查时要先去横杠，否则 20 项绑定检查全误报（已修回 79/79）。

### 14.4 复测（Node 校验，不是编辑器运行）
- tsc 通过；`npm test` 99/99；第一关 46/46；灰盒 79/79；重试 23/23。

### 14.5 用户操作（新包）
- 旧工程文件夹整个删掉，解压新包重新导入，不要覆盖。
- 打开 level1-first-stubborn.scene，Console 里 6 个脚本的 Missing class 红错应当清零；`importer version is lower than asset` 黄警告应当大幅减少（脚本的不再出现）。
- 教训：以后不要再手写 `.meta` 文件，编号和版本号以编辑器生成为准；新加脚本先在编辑器里建，让它自己生成 `.meta`，再把编号抄进场景。

## §15 脚本未注册：编号没错，编辑器跳过了编译（2026-12-03 21:30，用户记事本验证）

### 15.1 新证据（决定性）
- 用户按 §14 的包重开工程后，Console 仍报 6 个脚本 Missing class，但这次报错里的编号已经是 §14 的新编号，证明场景文件是对的。
- 用户记事本打开的 `GameController.ts.meta` 显示：`uuid` 仍是 `07da3a48-cbf7-40c6-a5d9-71fac0322b15`，`ver: "4.0.24"`，`imported: true`，且文件格式是我写的带缩进格式（编辑器自己的格式是不带缩进的）——**编辑器这次根本没碰这个 `.meta` 文件**。
- 结论：编号问题已排除。编辑器认下了 `.meta` 里的编号，但没有编译脚本、没有注册类。原因是包里没有 `library/` 文件夹（编译产物），而 `.meta` 写着 `imported: true`，编辑器以为脚本已经导入过，直接跳过，库里却没有任何编译好的脚本，于是类找不到。

### 15.2 改动
- 全部 17 个脚本 `.meta` 的 `imported` 改成 `false`（UUID、ver 4.0.24、其余内容不动），强制编辑器下次导入时真正编译一遍。
- 场景文件未动（编号仍是 §14 的新编号）。

### 15.3 复测（Node 校验，不是编辑器运行）
- 灰盒 79/79（其余测试不受 `.meta` 的 imported 字段影响）。

### 15.4 用户操作（新包）
- 旧工程文件夹整个删掉，解压新包重新导入，等编辑器右下角导入进度跑完，再打开 level1-first-stubborn.scene。
- 若 Console 的 Missing class 清零，说明脚本注册成功；若仍报错，把 Console 里新出现的红字（尤其带 "compile"、"Failed" 字样的）截给我。

## §16 补正（2026-12-03 21:53）：§16 的 tsconfig 理论是错的，以本节为准

### 16.5 为什么错了
- §16 称“编辑器编译脚本时用项目根 tsconfig，假垫片与真类型冲突报 TS2300”。经核查官方文档（Language Support / tsconfig），该前提不成立：
  - Cocos Creator 3.8 编译脚本用的是 Babel（@babel/plugin-transform-typescript），不是 tsc；
  - `tsconfig.json` 在编译时**不会被读取**，其编译选项不影响编译；
  - 编译时类型错误会被忽略（type errors during compilation will be ignored）。
- 因此根 tsconfig 里有没有假垫片，都不可能导致脚本 missing。§16 的改动（根 tsconfig 去掉垫片）对编辑器行为是无效改动，仅作为工程 hygiene 保留，无害但不是修复。
- 另经核查：全部脚本无 `const enum`、无 `export *`、无类型重导出、无 namespace、无 `import =`；tsc 加 `--isolatedModules`（模拟 Babel 模式）通过；tsc 加 `--module es2015 --target es2018`（编辑器隐含设置）通过；全部 `.ts` 无 BOM、全 UTF-8；`assets.meta`、`project.json`（creator 3.8.6）均正常。

### 16.6 2c05754e…（EffectsController）专项核查结论（2026-12-03 21:53）
- UUID `2c05754ea0e941138f8c44a66998ad11` = `assets/scripts/components/EffectsController.ts`，`.meta` 的 UUID（带横杠）与之一致，场景 `level1-first-stubborn.scene` 第 500 行引用同一个 UUID（Game 节点上的组件），GameController 的 `fx` 属性指向它；其余脚本无引用。
- EffectsController.ts 本身：`@ccclass('EffectsController')` 与文件名、类名一致；`from 'cc'` 的导入全是真实 API（CCFloat 已由 3.8 官方 decorator 文档确认）；无编译错误、无 Babel 隐患、无循环引用、无顶层可执行代码。
- 仓库侧能查的全部查完，均无问题。根因在仓库文件里定位不到，只剩编辑器侧两种可能：① 编辑器本次导入又重写了 `.meta` 的 UUID（场景里的旧号对不上）；② 编辑器编译脚本失败，原因只在 Console 最前面（编译错）或导出日志里。需用户在磁盘上核对 `EffectsController.ts.meta` 的 uuid 是否还是 `2c05754e-a0e9-4113-8f8c-44a66998ad11`，并提供 Console 顶部的红字或导出日志，才能定。
- 本次未改任何代码、场景、`.meta`；不删 EffectsController，不重做第一关。

## §17 专项核查：顶层抛错嫌疑已排除；Canvas 缺 UITransform 是独立缺陷，已修复（2026-12-03 22:19）

### 17.1 日志背景（用户转述 ChatGPT 对 project.log 的分析）
- 21:57:09 多个资源报 "The importer version is lower than asset" 警告；21:57:10 引擎基础模块初始化正常；22:00:06 六个场景脚本连续 Missing class；同一时间 "Canvas.fitDesignResolution_EDITOR" 报 null.anchorX 异常；日志无明确 TS 编译错误、无项目脚本的 ReferenceError/TypeError。

### 17.2 顶层抛错嫌疑：排除（有证据）
- 全仓库搜索 `settings.querySettings` / `SettingsCategory` / `sortingLayers` / `settings.`：**零命中**（.ts/.json/.scene/.md 全查）。
- 17 个脚本的模块顶层语句逐个核对：只有 `const { ccclass, property } = _decorator;` 与字面量 const（数字、字符串、对象/数组字面量，如 LEVELS、FIRST_LEVEL、SHEEP_DEFS、EFFECT_TEXT、TERRAIN_COLOR、PRIMITIVE_COLORS）；无顶层函数调用、无顶层数组/属性访问、无 `xxx[1].value` 式代码。
- 用 tsc 把脚本实际编译成 JS（es2015）再审计顶层：模块加载时只执行字面量 const 与类定义（含 `__decorate` 注册）；`new Node/Material`、`view.getVisibleSize()`、`primitive.box` 等全部在函数/方法体内，不在模块顶层。
- import 依赖链（DFS）：无循环引用；全部相对导入均解析到真实文件；GameController 依赖 11 个模块，EffectsController 只依赖 core/effects → types，CameraFollow 只依赖 'cc'。
- 结论：**没有任何一个项目模块能在导入时抛错**。"某个模块顶层抛错导致注册失败"这一方向在仓库侧不成立。

### 17.3 Canvas anchorX 异常：确认是独立场景缺陷，与脚本 missing 无关
- 场景文件核查：Canvas 节点 [2] 的组件只有 `cc.Canvas`，**没有 UITransform**；场景里 10 个 UITransform 全在 HUD 子节点（Label/Button）上。
- `anchorX` 是 UITransform 的属性；`Canvas.fitDesignResolution_EDITOR` 是编辑器打开场景时算 Canvas 适配的方法，需要 Canvas 节点的 UITransform——取不到（null）就报 `Cannot read properties of null (reading 'anchorX')`。
- 时序上脚本 missing（导入阶段）先于 anchorX（开场景阶段），两者是两个独立问题。修 Canvas 只能修 anchorX，不能修脚本 missing。

### 17.4 修复（只改场景文件，未动 UUID/.meta、tsconfig、代码）
- `assets/scenes/level1-first-stubborn.scene`：新增对象 [49] `cc.UITransform`（node → Canvas [2]，contentSize 720×1280 与 designResolution 一致，anchorPoint 0.5,0.5），并挂到 Canvas 节点的 `_components`。对象数 49 → 50；6 个脚本引用逐个核对无损。
- 校验脚本随之更新（只改期望值，不改玩法）：`tools/verify/greybox-check.mjs` 对象数期望 49 → 50；`tools/verify/retry-check.mjs` 的 tsc 路径改成 `tools/typecheck/tsconfig.json`（§16 改根 tsconfig 后它沿用的旧路径已编不过）。
- 复测（Node）：tsc 通过、99/99、46/46、灰盒 79/79、重试 23/23。

### 17.5 "importer version is lower than asset" 警告
- 仓库 `.meta` 版本一览：全部 17 个脚本 `.meta` 是 ver 4.0.24（与编辑器第一轮自己重写的版本一致，不是警告对象）；其余手写 `.meta`（场景、贴图、文件夹、white.png）是 ver 2.2.0——警告的多个资源大概率是这些，但未见日志原文、无法确认具体是哪些文件；场景仍能打开、贴图文件经校验全部有效（WEBP/PNG 魔数正确、.json 全部合法），警告本身与脚本 missing 无直接证据关联。
- 仍需用户磁盘上的两项检查才能定脚本根因：① project.log 里警告对应的资源名；② `temp/programming/packer-driver/targets/editor/chunks/` 里有没有编译出的脚本 chunk（有 = 编译成功、问题在注册/加载；没有 = 编译根本没跑）。

### 17.6 未验证声明
- 本次 Canvas 修复**没有经过 Cocos Creator 3.8.6 实际打开验证**（本机无编辑器）；Node 检查通过不算编辑器验证。脚本 missing 的根因仍未定位，见 17.5。
