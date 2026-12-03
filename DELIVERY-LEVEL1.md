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
| 第一关扫测 | `tools/verify/sweep-level1.mjs`（**43/43 通过**：24 项原有 + 19 项第二轮新增——固定步进 9 项、松手重算 5 项、可见尺寸 5 项；另有 `tools/verify/greybox-check.mjs` 灰盒审计 37/37，2026-12-03 第二轮新增） |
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
| `tools/verify/` | `sweep.mjs`（10 关扫测，99/99：69 原有 + 30 新增混合帧率等价）、`sweep-level1.mjs`（第一关扫测，43/43）、`greybox-check.mjs`（第一关灰盒审计，37/37，2026-12-03 第二轮新增） |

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
| 触摸方向换算 | **2026-12-03 落地已修**：原来直接拿屏幕像素拖动向量当逻辑方向（单位混用 bug，满蓄力只拖 260 像素）；现在走相机反投影换算（`screen-mapping.ts`），蓄力长度按逻辑单位算。注意：2.5D 方案初版的“X 1.33、Y 0.5”是错的，实测羊附近 X 约 0.55、Y 约 0.74 逻辑单位/像素，45° 斜拖到逻辑里约 51.2°；满蓄力约需拖 283–474 屏幕像素（看角度），真机上要重新验手感。**2026-12-03 第二轮又改了两处**：① `GameController.onTouchEnd` 不再用最后一次 TOUCH_MOVE 的 power，改按松手最终坐标重算拖动长度和蓄力（`game-state.ts` 的 `computeReleaseInput`，快甩/松手位置变化时才对）；② 换算不再写死 720×1280，改用 `view.getVisibleSize()` 的真实可见尺寸（`screen-mapping.ts` 参数化，默认 720×1280 兼容旧测试）；`getLocation()` 返回的是 OpenGL 坐标（设计分辨率点坐标，原点左下），不是屏幕像素，已按 Cocos 官方 API 文档核对。真机核对清单见 §10，设备验证仍未做 |
| 微信构建 | 没构建过；构建模板在 `build-templates/wechatgame/`，AppID 已填 |

## 7. 还没完成的功能清单

- [ ] 真实 3D 蓬松羊模型（FBX/GLB）+ 9 个动画
- [x] ~~3D 刚体与碰撞系统~~——**已决定不做**：保留自定义模拟（见 `2.5d-plan.md` §3）；**2026-12-03 落地已做**：两份重复实现合并成 `SprintStepper` + 触摸方向换算已修（`screen-mapping.ts`，45° 斜拖→约 51.2°）
- [x] ~~新建 `CameraFollow.ts`（相机 X 跟随羊，见 `2.5d-plan.md` §2.4）~~——**2026-12-03 落地已做**：已挂到第一关场景 MainCamera 节点，X 夹 197–763
- [x] ~~3D 草原浮岛、木箱、弹簧、终点旗、背景装饰模型/预制件（替换 LevelLoader 的文字占位；共 6 项，规格见 `2.5d-plan.md` §4）~~——**2026-12-03 落地已做简易几何体骨架**：浮岛/木箱/弹簧/终点旗都用 3D 几何体生成（`primitive-factory.ts`）；**正式美术模型仍缺**（6 项清单规格见 `2.5d-plan.md` §4，羊的正式模型见 §4）
- [x] ~~固定 60Hz 物理步进~~——**2026-12-03 第二轮已做**：新建 `core/fixed-timestep.ts`（`FixedStepRunner`，累积器 + 单帧最多 5 步 + dt 钳制 0.1 秒），`GameController.update` 改走它，`simulateSprint` 改用同一常量 `FIXED_DT`；改后 10 关 30 组获胜窗口与改前基线一档不差（见 §10）
- [x] ~~松手蓄力按最终坐标重算~~——**2026-12-03 第二轮已做**：`game-state.ts` 新增 `computeReleaseInput`，`GameController.onTouchEnd` 用它重算；快甩、慢拖、松手位置变化、触摸取消四种情况已覆盖（扫测 5 项 + 取消走 `onTouchCancel` 不发射，真机核对见 §10）
- [ ] 在 Cocos Creator 3.8 编辑器里打开工程、重存场景、绑定 HUD 子节点和模型槽位
- [ ] 编辑器里跑通第一关（拖拽、冲刺、撞箱、弹簧、胜负、重试）
- [ ] 构建微信小游戏并在微信开发者工具里编译通过
- [ ] 真机测试（安卓 + iPhone）：手感、分辨率、帧率、内存、包体
- [ ] 音效
- [ ] 第 2 关及以后（按任务书：第一关完成后再开发后续关卡）

## 8. 已验证（本机实测）

- `tsc -p tsconfig.json --noEmit` 通过（TypeScript 5.6.3，严格模式）。
- `node tools/verify/sweep-level1.mjs`：**43/43 通过**——第一关结构（只有木箱+弹簧）、蓬松羊获胜窗口 0.3–1.0（中拉 0.4–0.6 能赢）、拉太轻 0.05 必输、获胜冲刺里撞碎过木箱且触发过弹簧、去掉弹簧后全档都输（弹簧是必需的）；**2026-12-03 落地新增 12 项触摸方向换算测试**：屏幕中心 → 逻辑 (480, 57.6)、水平拖 → 精确 (±1, 0)、正中竖直拖 → 精确 (0, 1)、45° 斜拖 → 逻辑约 -128.8°（冲刺方向约 51.2°，不是 45°）、100 像素 45° 拖动逻辑长度约 93.3、相机 X=197 与 763 时方向相同、零拖动返回 null、羊附近局部比例 X 0.55 / Y 0.74 逻辑单位/像素；**2026-12-03 第二轮新增 19 项**：固定步进 9 项（1/60 喂帧与模拟完全一致、30/60/120/90Hz 混合帧率窗口一致、120Hz/30Hz 窗口一致、dt=0 与 dt 为负不跑步、单帧 0.2 秒与 1.0 秒只补 5 步且清余量、大卡顿后继续跑仍能赢）、松手重算 5 项（快甩按 END 坐标算出蓄力、MOVE 与 END 落点不同时用 END、MOVE 蓄力输而 END 蓄力赢、慢拖快拖同一落点蓄力相同、拉太轻小于发射门槛 24）、可见尺寸 5 项（默认与显式 720×1280 一致、高屏手机中心仍对 (480, 57.6)、左边缘更靠右、45° 角与宽度无关、横向拖动长度与宽度无关）。
- `node tools/verify/sweep.mjs`（10 关）：**99/99 通过**（69 原有全部通过 + 30 新增：每关每只羊混合帧率 30/60/120Hz 获胜窗口与模拟一致）。
- `node tools/verify/greybox-check.mjs`（第一关灰盒审计，2026-12-03 第二轮新增）：**37/37 通过**——场景 27 个对象 0 悬空引用、Canvas 720×1280 fitHeight/fitWidth、相机 (480, 560, 560) FOV 50、GameController/CameraFollow/LevelLoader 绑定全在、浮岛 960×120×240 顶面 y=60、土坡 200×140×240 顶面 y=200、木箱 68³ 底面贴地、弹簧底座顶面 y=60、旗杆 200–320、羊球半径 34 底面贴地、比例与镜头（羊直径=箱边长、旗杆 1.76 倍羊高、地面可见半宽约 197.5）。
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

1. **首要未验证**：编辑器打开/重存、HUD 绑定补完、编辑器里运行第一关、微信构建、模拟器、真机手感/帧率/包体、音效、正式 3D 模型、第一关实际运行截图（见 §10.5）。
2. **灰盒审计发现的设计问题（代码没错，玩法待定）**：出生点相机 X=197 时画面可见 x ∈ [0, 394]，木箱左缘 416 超出右缘约 22 逻辑单位，弹簧 (600) 与终点旗 (830) 也在画面外——**玩家第一拉是盲拉，看不见要撞的箱子和要踩的弹簧**。可选方案：(a) 接受现状——重试一键，第一拉试出来就算教学；(b) 开局相机先往右探一下再回出生点；(c) 改跟随下限/视野。**没擅自改，等用户定。**
3. **`view` 与 `primitive` API 未经编辑器实测**：`cc.d.ts` 里补的 `view.getVisibleSize` 等三个方法、`primitive-factory.ts` 里的 `primitive.*` / `Mesh.assignPrimitive` / `builtin-standard`，都是按 Cocos Creator 3.8 公开 API 写的；编辑器第一次打开如果报某个 API 不存在，以编辑器报错为准，只改对应文件。
4. **触摸取消没有 Node 测试**：`onTouchCancel` 是组件层行为（不发射、不计数、回待机），Node 里测不到，已列进 §10.4 第 3 条真机核对。
5. **HUD 仍是空占位**：8 个节点无组件、`HUDController` 8 个属性全空，须在编辑器里补（见 `2.5d-plan.md` §5.3）。
6. **正式 3D 模型仍缺**：工程里没有任何 `.fbx` / `.glb`；第一关现在是几何体原型（球体羊、立方体箱、圆柱弹簧、盒子岛、旗杆+旗面），不是正式模型。

### 10.7 Windows 下一步操作说明

1. 按 §9 的 5 步装 3.8.6、打开工程、补 HUD、运行第一关。
2. 先做 §10.5 的两张截图发回来（这是本轮最堵的一步，没有它灰盒审计只是代码级结论）。
3. 再做 §10.4 的真机核对清单，重点是第 1 条（两台不同比例手机的四角坐标）和第 4 条（60Hz vs 120Hz 同一蓄力距离一致）。
4. 对 §10.6 第 2 条（出生点看不见木箱）定一个方案：接受、开局探镜、还是改视野。
5. 以上都确认后，再走微信构建（§5 第 4–5 步）。
