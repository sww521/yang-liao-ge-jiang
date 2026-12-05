# 编辑器搭建指南（第二阶段用）

> 适用：Cocos Creator 3.8.6（Windows）。  
> 目标：在编辑器里建出第一关场景，挂上 `GameBootstrap`，点 ▶ 能看到关卡与 HUD。  
> 原则：场景、组件挂载、保存全部在编辑器里做；**不要手写 .scene、不要手改 .meta、不要猜字段。**

> 本次修订（2026-12-04，ChatGPT 第二阶段审查前的只读核查）：逐项对照 `CameraRig.ts` / `LevelView.ts` / `HudView.ts` / `GameBootstrap.ts` / `screen-mapping.ts` 源码与 3.8.6 引擎源码（`node.ts`、`camera-component.ts`、`rendering/define.ts`、`scene-graph/layers.ts`、`2d/framework/canvas.ts`、`2d/renderer/batcher-2d.ts`）及官方文档核查后修正。**只改本指南，不改已通过审查的游戏代码。** 发现并修了两处错误：① 原指南让 UI 走 UI_2D 却没给 UI 配相机，MainCamera 默认 Visibility 不含 UI_2D，HUD 会直接不渲染——已补一个专用 UICamera；② 原指南写 3D 节点 Layer“DEFAULT，值为 1”是错的，DEFAULT 是 1073741824，1 是用户层 0。相机 -42° 经计算核实是正确的，**不是 +42°**，不用改（推导见 §二 MainCamera 下的注）。
>
> 第三轮审查补充（2026-12-04）：① §一新增第 5 步——建 Canvas 之前先在 Project Settings 里设项目默认画布（Design Resolution 720×1280、Fit Width / Fit Height 勾上），新建 Canvas 会采用默认值，建好后仍在 Inspector 里确认一次；② §二 Canvas 一节明确写出 Camera 关联 UICamera、Align Canvas With Screen 必须开启、并确认关联相机的正交投影与适配设置正确。只改本指南，不改游戏代码和其他资源。
>
> **方向更正（2026-12-05，[DIAG] HUD 日志实测）**：上面“720×1280 竖屏”是错的。第一关关卡是 960×640（横向）、玩法主轴是左右拖动，实际工程 Canvas 的 Design Resolution 是 **1280×720 横屏**（`[DIAG] HUD canvas: design=(1280x720)`）。HUD 按竖屏 Y 值布（-520～+750）会全部跑出 720 高的可见区（上沿 +360、下沿 -360），只剩中央的 ResultLabel 看得见——这就是顶部标题消失、其余 HUD 不见、过关文字压在地形中央的根因。本指南以下凡写 720×1280 之处一律以 **1280×720 横屏**为准，HUD 位置表也已按横屏重算。只改本指南，不改游戏代码。

---

## 一、新建项目

1. 打开 Cocos Creator 3.8.6，建一个 **空项目**（Empty），名字任意（建议 `yang-liao-ge-jiang-v2`）。
2. 把本目录 `yang-liao-ge-jiang-v2/assets/scripts/` 整个复制到新项目的 `assets/scripts/` 下。
3. 把 `assets/resources/white.png` 也复制过去（64×64 纯白图，已包含在本目录，SHA-256 见 PHASE1-REPORT；蓄力条填充用；没有它蓄力条只跑进度不显示填充）。
   - 编辑器导入时会自动为它生成 `white.png.meta`（内含 SpriteFrame 的 UUID）并生成 SpriteFrame 资源。**不要手写 .meta**——UUID 以编辑器生成为准。
   - 代码里 `HudView` 用 `resources.load('white', SpriteFrame)` 加载它：路径 `'white'` 就是 `assets/resources/` 下不带扩展名的 `white`，与 `white.png` 对应。
4. 等编辑器编译完脚本（Console 没有红字才算好；若报脚本错误，把报错原文发回）。
5. **先设项目默认画布（建 Canvas 之前做，只做一次）**：菜单栏 **Project → Project Settings → Project Data → Default Canvas Settings**，把 **Design Resolution** 设为 **1280×720**，**Fit Width** 和 **Fit Height** 都勾上。保存后关掉设置面板。
   - 这是项目级默认值：之后新建的 Canvas 会直接采用这套设置（1280×720、Fit Width 与 Fit Height 都勾上），不用每个 Canvas 再填一遍。
   - 但默认值只是“新建时采用”，建好 Canvas 后仍要在 Canvas 的 Inspector 里再确认一次实际设置（见 §二 Canvas 一节），以防项目默认值被改过或没生效。

> 注意：不要把原工程 `yang-liao-ge-jiang/` 的场景文件拷过来——那是手写的旧场景，正是要扔掉的东西。

---

## 二、建场景（全部在编辑器里点）

新建场景，命名 `level1-first-stubborn`。按下面的树建节点：

> 名字说明：**只有 HUD 的 8 个子节点名字必须一字不差**（`HudView` 按名字找它们，错一个少一块）；顶层节点（Game / MainCamera / UICamera / MainLight / Sheep / LevelRoot / Canvas / HUD）的名字只是建议——它们是靠拖进 `GameBootstrap` 的 `@property` 框来引用的，不靠名字。统一用下面的名字最省事。

```
level1-first-stubborn
├── Game                  ← 空节点，挂 GameBootstrap
├── MainCamera            ← Camera 组件（3D 主相机，拍关卡）
│     位置 (480, 560, 560)；旋转：绕 X 轴约 -42°（俯角 42°）
│     Camera：Projection = Perspective，FOV = 50，Near = 1，Far = 3000
│     Priority = 0（默认）；Clear Flags：选 Solid Color，底色任意深灰（灰屏排查时有用）
│     Visibility：默认即可（只含 DEFAULT，不含 UI_2D——3D 相机本来就不该拍 UI）
├── UICamera              ← Camera 组件（UI 专用相机，拍 Canvas/HUD）
│     位置 (0, 0, 1000)；旋转 (0, 0, 0)
│     Camera：Projection = Orthographic（正交）
│     Priority = 1（比 MainCamera 高，后渲染，盖在 3D 画面上面）
│     Visibility：只勾 UI_2D（把别的都去掉，只拍 UI）
│     Clear Flags：选 Depth Only（不要选 Solid Color，否则会把 3D 画面清掉）
│     Near = 1，Far = 2000
├── MainLight             ← DirectionalLight 组件
│     旋转：绕 X 轴约 -50°
├── Sheep                 ← 空节点，位置 (120, 60, 0)
├── LevelRoot             ← 空节点，位置 (0, 0, 0)
├── Canvas                ← Canvas 组件 + UITransform
│     Canvas：Design Resolution 1280×720，Fit Height 与 Fit Width 都勾上
│       （建 Canvas 前已在 §一第 5 步设好项目默认值，新建时会自动采用；这里在 Inspector 里再确认一次实际值，不是默认值）
│     Canvas：**Camera** 栏把 **UICamera** 的 Camera 组件拖进去（关联 UI 相机）
│     Canvas：**Align Canvas With Screen**（画布适配屏幕）**必须勾上**
│       （勾上后 Canvas 会自动对齐 UICamera：按屏幕尺寸调它的 orthoHeight，并把相机放到 (x, y, 1000)；不勾，UI 在不同尺寸的手机上会错位）
│     确认 UICamera 的正交投影与适配正确：UICamera 的 Projection 必须是 Orthographic（正交），Priority = 1，
│     Visibility 只勾 UI_2D，Clear Flags 是 Depth Only；点 ▶ 预览时 HUD 铺满全屏、不被裁切、不变形，才算适配对了
│     UITransform：Content Size 1280×720，锚点 (0.5, 0.5)
│   └── HUD               ← 空节点（Canvas 的子节点；HudView 由 Bootstrap 在运行时挂到它上面，编辑器里不用手动挂）
│       ├── LevelLabel        ← Label + UITransform（位置 0, 320；字号 32）
│       ├── TeachingLabel     ← Label + UITransform（位置 0, 262；字号改 28，见下注）
│       ├── ChargeBar         ← ProgressBar + UITransform（位置 0, -280）
│       ├── ChargeLabel       ← Label + UITransform（位置 0, -325；字号 24）
│       ├── WoolLabel         ← Label + UITransform（位置 520, 320；字号 24）
│       ├── ResultLabel       ← Label + UITransform（位置 0, 180；字号 32；UITransform 尺寸改 400×50，见下注）
│       ├── RetryButton       ← Button + UITransform + 子节点 Label“重试”（位置 0, 80）
│       └── PauseButton       ← 空节点 + UITransform + 子节点 Label“暂停”（位置 -520, 320）
```

### MainCamera 旋转 -42° 的推导（已核实，不用改成 +42°）

- 引擎规定：相机默认朝向是自身 -Z（`node.ts` 1915 行注释“it's the minus z direction by default”，`forward` 即 `Vec3.FORWARD`）。
- 相机在 (480, 560, 560)，视线目标是关卡 (480, 57.6, 0)（`screen-mapping.ts` 的 `lookY: 57.6`）：视线向量 (0, -502.4, -560)，归一化 (0, -0.668, -0.744)。
- 绕 X 轴转 -42° 后 forward = (0, sin(-42°), -cos(-42°)) = (0, -0.669, -0.743)，与目标视线一致到小数点后 3 位；俯角 arctan(502.4/560) ≈ 41.9° ≈ 42°。旧场景相机四元数换算的欧拉角也是 -41.84°，互相印证。
- 反过来，+42° 会让 forward = (0, +0.669, -0.743)，朝天上看，关卡全在画面外，是错的。
- 关键：**这个旋转只在编辑器里定，代码运行时永远不改它**——`CameraRig.ts` 的 `snap()` / `update()` 只调 `setPosition`，从不碰旋转、不调 `lookAt`。跟随只平移 X（夹取 197–763），Y=560、Z=560 固定，俯角全程不变。所以编辑器里填错了，运行时没人会纠正，必须一次填对。

### 为什么必须加 UICamera（原指南漏了，HUD 会不显示）

- 引擎规定：一个节点只有被某个相机的 Visibility 包含才会被渲染（`batcher-2d.ts` 的 `getFirstRenderCamera` 按 `camera.visibility & node.layer` 找相机；官方 Canvas 文档：“Canvas 的渲染只取决于与其节点 layer 对应的相机”）。
- MainCamera 的默认 Visibility 是 `CAMERA_DEFAULT_MASK`（`rendering/define.ts` 1052 行），**明确排除了 UI_2D**。原指南让 UI 走 UI_2D、又只给一个 MainCamera，HUD 一个像素都出不来。
- 所以单加一个正交 UICamera：Visibility 只勾 UI_2D，Priority 1，Clear Flags 用 Depth Only。MainCamera 只管 3D（Priority 0，Solid Color）。两个相机分工，是 Cocos Creator 3.x 里 3D + UI 的标准做法。
- Canvas 的 Camera 栏拖入 UICamera 后，Canvas 会自动对齐它（调 orthoHeight、把相机放到 (x, y, 1000)），不用手算。

### Layer（已修正数值，原指南“DEFAULT，值为 1”是错的）

- **3D 节点（Game / MainCamera / UICamera / MainLight / Sheep / LevelRoot，及运行时生成的全部几何体）**：Layer 保持默认 **Default**（`Layers.Enum.DEFAULT = 1 << 30 = 1073741824`）。编辑器里建节点默认就是这个，不用改；Inspector 里显示为 `Default`。**不是 1**——1 是第 0 位用户层。旧手写场景把 3D 节点写成 layer 1 是非标准写法，不要学。
- **UI 节点（Canvas / HUD 及全部 8 个子节点）**：Layer 设为 **UI_2D**（`1 << 25 = 33554432`）。Canvas 建好后默认就是 UI_2D，子节点一般会继承；建完逐个检查一遍，不是 UI_2D 的手动改过来。
- 运行时生成的几何体（`primitive-factory.ts` 的 `new Node(name)`）默认就是 Default 层（`node.ts` 1640 行：`_layer = Layers.Enum.DEFAULT`），MainCamera 看得见，不用管。

### HUD 8 个子节点：代码要什么、编辑器要填什么

`HudView.ts` 只按名字找节点，**不设位置、不设尺寸、不设字体**。下面分两栏，左边是代码运行时会做的，右边是必须在编辑器里填好的：

| 子节点 | 代码运行时做的事 | 编辑器里必须填好的事 |
|---|---|---|
| LevelLabel | 设文字为 `第 1 关 · 第一次犟起来 · 咩咩草原`（`showLevel`：`name + ' · ' + world`，`first-level.ts` 的 name 是“第 1 关 · 第一次犟起来”、world 是“咩咩草原”） | Label 组件 + UITransform（尺寸、锚点 (0.5,0.5)、位置）；字体、字号、颜色。编辑器里先填的文字会被运行时覆盖，填什么都行，只是个占位。 |
| TeachingLabel | 设文字为教学句 `按住蓬松羊往左拖，松手冲！撞碎木箱、踩弹簧弹起来，够到土坡上的终点旗子。`（`showLevel` 用的 `level.teaching`） | 同上。原指南只写“教学文案”是占位说法，运行时显示的是上面这句完整教学。 |
| ChargeBar | 设 `progress`（0–1 蓄力）；`barSprite` 为空时才自动加载 `resources/white` 补上 | ProgressBar 组件 + UITransform；`barSprite` 可以先空着（运行时自动补）。想自己指定填充图也可以，指定了代码就不再覆盖。 |
| ChargeLabel | 设文字 `轻拉` / `中拉` / `重拉`，高风险区加 `！高风险区` | Label 组件 + UITransform；字体、字号、颜色。 |
| WoolLabel | 设文字 `羊毛：蓬松`（瘦毛时变 `羊毛：瘦毛`） | Label 组件 + UITransform；字体、字号、颜色。 |
| ResultLabel | 启动时清空；冲刺显示 `冲啊！`；胜利 `过关啦！★★★`；失败 `翻车啦！…` | Label 组件 + UITransform；字体、字号、颜色。编辑器里留空即可。 |
| RetryButton | 绑定点击 → 重试（`GameFlow.retry`：重建关卡、羊回出生点、相机复位） | **Button 组件（必需，没有它点按无反应，且代码不报错、不提示）** + UITransform + 子节点 Label，Label 文字填 `重试`（代码不设这几个字，必须在编辑器里写）。 |
| PauseButton | **什么都不做**：代码只找这个节点是否存在，不绑点击、不要求 Button（`HudView.ts` 里只有 `findNode('PauseButton')`，没有 `getComponent(Button)`、没有点击处理） | 只需节点存在 + UITransform + 子节点 Label，Label 文字填 `暂停`。Button 组件**可加可不加**（加了也只是个样子），暂停逻辑还没做，先摆上占位。 |

要点：

- 每个 HUD 子节点都要有 **UITransform**（尺寸和锚点 (0.5, 0.5)）。从编辑器“创建 UI 节点”菜单建的会自动带上；如果是先建空节点再手动加 Label / ProgressBar / Button，记得补一个 UITransform，否则尺寸和锚点不对，位置会跑偏。
- HUD 各子节点的位置是设计分辨率 1280×720 下、相对屏幕中心的坐标，锚点 (0.5, 0.5)。可见区上沿 +360、下沿 -360、左沿 -640、右沿 +640；Y 超出 ±360 或 X 超出 ±640 的节点直接出屏看不见（2026-12-05 实测：按竖屏 Y 值布的 7 个节点全出屏，只剩中央的 ResultLabel）。位置按上面那张表填，填完点 ▶ 确认 8 个都在屏内。
- **TeachingLabel 字号**：教学句约 36 字，字号 40 时约 1440 宽、超出 1280 屏宽两端被裁，改成 **28**（约 1008 宽，居中正好放下）。Label 的 Content Size 是跟着文字自动变的，编辑器里不让手填，只改字号就行，不用管尺寸。
- **ResultLabel 尺寸**：实测它的 UITransform 是 0×50（宽为 0），是因为编辑器里 string 为空；Content Size 跟着文字自动变、编辑器不让手填，运行时有文字后会自动撑开，Overflow 是 NONE 所以框宽不影响显示，**不用改尺寸**。
- `PauseButton` 目前只有外观（暂停逻辑未做），先摆上占位。
- 地面、木箱、弹簧、旗子**不用在编辑器里建**——`LevelView.build()` 在运行时按 `FIRST_LEVEL` 数据用几何体生成。编辑器里看不到它们是正常的，点 ▶ 运行才能看到。第一关实际生成 7 个几何体（见 §二末尾的清单）。
- 羊的 3D 身体（奶白球体）也是运行时 `SheepView` 生成的，编辑器里 Sheep 节点是空的，正常。`SheepView` 的 `sprite` / `fluffyFrame` / `hornedFrame` / `coolFrame` 四个属性都可以空着（灰盒阶段用球体，不用立绘）。

### 第一关运行时生成的几何体（核对用，点 ▶ 后应该看到这些）

`LevelView.build(FIRST_LEVEL)` 生成 7 个节点，每个都有 Mesh（`utils.MeshUtils.createMesh`）+ 材质（`builtin-unlit` + `defines: { USE_COLOR: true }` + `mainColor`，不受光照影响）+ 颜色，全部在 Default 层，MainCamera 看得见：

| 节点 | 形状 | 尺寸 | 颜色 | 中心位置 |
|---|---|---|---|---|
| terrain-grass | 立方体（浮岛） | 960×120×240 | 草地绿 (96,184,96) | (480, 0, 0)，顶面 y=60 |
| terrain-hill | 立方体（土坡，旗子在 y=200 才有） | 200×140×240 | 深绿 (74,150,74) | (860, 130, 0) |
| mechanism-crate | 立方体（木箱） | 68×68×68 | 木棕 (176,122,62) | (450, 94, 0) |
| mechanism-spring-base | 圆柱（弹簧底座） | r45×高20 | 金属灰 (120,125,135) | (600, 50, 0) |
| mechanism-spring-coil | 圆柱（弹簧圈） | r30×高24 | 弹簧红 (231,76,60) | (600, 72, 0) |
| flag-pole | 圆柱（旗杆） | r4×高120 | 木棕 (176,122,62) | (830, 260, 0) |
| flag-cloth | 立方体（旗面） | 60×40×4 | 旗红 (220,60,50) | (862, 300, 0) |

另有羊身：`SheepView` 在 Sheep 节点下生成 `Sheep3DBody`，球体半径 34、奶白 (250,244,230)，球心 (0, 34, 0)，球底贴地面。

**灯光不是可见的前提**：灰盒几何体用的是 `builtin-unlit`（不受光照影响的材质），没有光也照常显示颜色。`MainLight`（DirectionalLight，绕 X 约 -50°）留在场景里备用，不影响灰盒可见；以后换成受光材质（`builtin-standard`）时才需要它。

---

## 三、挂 GameBootstrap（只挂这一个组件）

1. 选中 `Game` 节点 → Inspector → Add Component → 输入 `GameBootstrap` → 挂上。**整个场景只挂这一个 GameBootstrap**，不要在别的节点上再挂一个。
2. 把下面四个节点分别拖进对应的框——**四个全是必填**，缺一个启动时直接在 Console 报 `[GameBootstrap] 缺 xxx` 并停住：
   - `sheepNode` ← Sheep
   - `levelRoot` ← LevelRoot
   - `mainCamera` ← MainCamera（注意：拖的是 3D 主相机，不是 UICamera）
   - `hudRoot` ← HUD（Canvas 下的那个）
3. **不要再手动挂** SheepView / LevelView / HudView / CameraRig / EffectsView / GameFlow——Bootstrap 会在运行时用 `addComponent` 挂上。手动多挂一份会重复（这些组件没有 `@disallowMultiple`，同一个节点上挂两份都会跑）。
4. 保存场景（Ctrl+S）。

> 启动顺序（`GameBootstrap.ts` 的 `onLoad`，供排错用）：先校验四个节点全在 → 依次 `addComponent` 挂 SheepView（`onLoad` 里生成羊身球体）、LevelView、HudView（`onLoad` 里找 8 个 HUD 子节点、绑 RetryButton 点击、补 `barSprite`）、EffectsView、CameraRig → 把 Sheep 节点交给 CameraRig（`camera.target`）→ 创建 `GameFlow` 并 `start()` → `loadLevel(1)`：`LevelView.build` 生成 7 个几何体、`HudView.showLevel` 写关卡名与教学、羊同步到出生点 (120,60)、相机 `snap()` 到 X=197 → 订阅触摸。`@property` 的值在 `onLoad` 之前就由场景文件赋好了，所以顺序是安全的。

---

## 四、运行验证

1. 点 ▶ 运行预览。
2. 应该看到：草原浮岛、木箱、弹簧、终点旗、羊（奶白球体）、HUD（关卡名、教学、蓄力条、羊毛、按钮）。
3. 拖动羊：蓄力条涨；松手：羊冲出去；撞箱、踩弹簧、到旗子都有反应；点“重试”：关卡重建、羊回出生点。
4. 把运行截图发回（静态一张 + 冲刺中一张），Console 有红字也一并截图。

### 如果画面是灰的 / 什么都没有

按顺序查：

1. Console 有没有红字？有 → 截图发回，不要自己猜。
2. `Game` 节点上 `GameBootstrap` 的四个框是不是都填了？缺一个会在 Console 报 `[GameBootstrap] 缺 xxx`。
3. `MainCamera` 的位置是不是 (480, 560, 560)、旋转绕 X 约 -42°？相机落在原点 (0,0,0) 会什么都看不到。
4. **HUD 不显示**：先查 `UICamera` 在不在、Projection 是不是 Orthographic、Priority 是不是 1、Visibility 是不是只勾了 UI_2D、Clear Flags 是不是 Depth Only；再查 Canvas 的 Camera 栏有没有拖 UICamera；最后查 Canvas / HUD / 8 个子节点的 Layer 是不是 UI_2D。MainCamera 默认不拍 UI_2D，缺 UICamera HUD 一定不显示。
5. **3D 关卡不显示、HUD 正常**：查 MainCamera 的 Visibility 有没有含 Default、3D 节点的 Layer 是不是 Default。灰盒用 `builtin-unlit`，没灯也不会黑，别往灯上查。
6. `Canvas` 的 Design Resolution 是不是 1280×720、Fit Height/Fit Width 是否勾上？（是横屏 1280×720，不是竖屏 720×1280。）
7. HUD 子节点的名字是不是与 §二 一字不差？名字错了对应块不显示（Console 有 `[HudView] HUD 下缺子节点 xxx` 的 warning）。`RetryButton` 没反应先查它有没有 Button 组件（缺了不报错，只是不响应）。

---

## 五、不要做的事

- 不要手写 / 手改 `.scene` 文件。
- 不要手写 / 手改任何 `.meta` 文件（包括脚本的）。UUID 以编辑器生成为准。
- 不要把原工程的旧场景文件拷进来。
- 不要在场景里手动挂 SheepView / LevelView / HudView / CameraRig / EffectsView / GameFlow。
- 不要升级引擎版本（固定 3.8.6）。
