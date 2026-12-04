# 编辑器搭建指南（第二阶段用）

> 适用：Cocos Creator 3.8.6（Windows）。  
> 目标：在编辑器里建出第一关场景，挂上 `GameBootstrap`，点 ▶ 能看到关卡与 HUD。  
> 原则：场景、组件挂载、保存全部在编辑器里做；**不要手写 .scene、不要手改 .meta、不要猜字段。**

---

## 一、新建项目

1. 打开 Cocos Creator 3.8.6，建一个 **空项目**（Empty），名字任意（建议 `yang-liao-ge-jiang-v2`）。
2. 把本目录 `yang-liao-ge-jiang-v2/assets/scripts/` 整个复制到新项目的 `assets/scripts/` 下。
3. 把 `assets/resources/white.png` 也复制过去（64×64 纯白图，已包含在本目录，SHA-256 见 PHASE1-REPORT；蓄力条填充用；没有它蓄力条只跑进度不显示填充）。
   - 编辑器导入时会自动为它生成 `white.png.meta`（内含 SpriteFrame 的 UUID）并生成 SpriteFrame 资源。**不要手写 .meta**——UUID 以编辑器生成为准。
   - 代码里 `HudView` 用 `resources.load('white', SpriteFrame)` 加载它：路径 `'white'` 就是 `assets/resources/` 下不带扩展名的 `white`，与 `white.png` 对应。
4. 等编辑器编译完脚本（Console 没有红字才算好；若报脚本错误，把报错原文发回）。

> 注意：不要把原工程 `yang-liao-ge-jiang/` 的场景文件拷过来——那是手写的旧场景，正是要扔掉的东西。

---

## 二、建场景（全部在编辑器里点）

新建场景，命名 `level1-first-stubborn`。按下面的树建节点：

> 名字说明：**只有 HUD 的 8 个子节点名字必须一字不差**（`HudView` 按名字找它们，错一个少一块）；顶层节点（Game / MainCamera / MainLight / Sheep / LevelRoot / Canvas / HUD）的名字只是建议——它们是靠拖进 `GameBootstrap` 的 `@property` 框来引用的，不靠名字。统一用下面的名字最省事。

```
level1-first-stubborn
├── Game                  ← 空节点，挂 GameBootstrap
├── MainCamera            ← Camera 组件
│     位置 (480, 560, 560)；旋转：绕 X 轴约 -42°（俯角 42°）
│     Camera：Projection = Perspective，FOV = 50，Near = 1，Far = 3000
│     Clear Flags：选 Solid Color，底色任意深灰（灰屏排查时有用）
├── MainLight             ← DirectionalLight 组件
│     旋转：绕 X 轴约 -50°
├── Sheep                 ← 空节点，位置 (120, 60, 0)
├── LevelRoot             ← 空节点，位置 (0, 0, 0)
├── Canvas                ← Canvas 组件 + UITransform
│     Canvas：Design Resolution 720×1280，Fit Height 与 Fit Width 都勾上
│     UITransform：Content Size 720×1280，锚点 (0.5, 0.5)
│   └── HUD               ← 空节点（Canvas 的子节点；HudView 由 Bootstrap 在运行时挂到它上面，编辑器里不用手动挂）
│       ├── LevelLabel        ← Label：“第 1 关 · 第一次犟起来”（位置约 -340, 600）
│       ├── TeachingLabel     ← Label：教学文案（位置约 -340, 540）
│       ├── ChargeBar         ← ProgressBar（位置约 0, -560）
│       ├── ChargeLabel       ← Label：“轻拉”（位置约 0, -615）
│       ├── WoolLabel         ← Label：“羊毛：蓬松”（位置约 340, 600）
│       ├── ResultLabel       ← Label：空（位置约 0, 220）
│       ├── RetryButton       ← Button + 子节点 Label“重试”（位置约 0, 80）
│       └── PauseButton       ← Button + 子节点 Label“暂停”（位置约 340, 540）
```

要点：

- **3D 节点（Game / MainCamera / MainLight / Sheep / LevelRoot）的 Layer 保持默认（DEFAULT，值为 1）。**
- **UI 节点（Canvas / HUD 及全部子节点）的 Layer 设为 UI_2D。**（Canvas 节点建好后默认就是 UI_2D；子节点继承。）
- `MainCamera` 在编辑器里填 (480, 560, 560) 即可；游戏一启动 `CameraRig` 会把它吸附到羊的上方（X 夹取 197–763），所以运行时相机 X 会变到 197 附近，这是跟随逻辑在工作，不是位置丢了。
- HUD 各子节点的位置是设计分辨率 720×1280 下的坐标，锚点 (0.5, 0.5)。位置不精确也没关系，先能显示出来再调。
- `ChargeBar` 的 `barSprite` 可以先空着——运行时 `HudView` 会自动加载 `resources/white` 补上。
- `PauseButton` 目前只有外观（暂停逻辑未做），先摆上占位。
- 地面、木箱、弹簧、旗子**不用在编辑器里建**——`LevelView.build()` 在运行时按 `FIRST_LEVEL` 数据用几何体生成。编辑器里看不到它们是正常的，点 ▶ 运行才能看到。
- 羊的 3D 身体（奶白球体）也是运行时 `SheepView` 生成的，编辑器里 Sheep 节点是空的，正常。

---

## 三、挂 GameBootstrap（只挂这一个组件）

1. 选中 `Game` 节点 → Inspector → Add Component → 输入 `GameBootstrap` → 挂上。
2. 把下面四个节点分别拖进对应的框：
   - `sheepNode` ← Sheep
   - `levelRoot` ← LevelRoot
   - `mainCamera` ← MainCamera
   - `hudRoot` ← HUD（Canvas 下的那个）
3. **不要再手动挂** SheepView / LevelView / HudView / CameraRig / EffectsView / GameFlow——Bootstrap 会在运行时用 `addComponent` 挂上。手动多挂一份会重复。
4. 保存场景（Ctrl+S）。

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
4. `Canvas` 的 Design Resolution 是不是 720×1280、Fit Height/Fit Width 是否勾上？
5. HUD 子节点的名字是不是与 §二 一字不差？名字错了对应块不显示（Console 有 `[HudView] HUD 下缺子节点 xxx` 的 warning）。

---

## 五、不要做的事

- 不要手写 / 手改 `.scene` 文件。
- 不要手写 / 手改任何 `.meta` 文件（包括脚本的）。UUID 以编辑器生成为准。
- 不要把原工程的旧场景文件拷进来。
- 不要在场景里手动挂 SheepView / LevelView / HudView / CameraRig / EffectsView / GameFlow。
- 不要升级引擎版本（固定 3.8.6）。
