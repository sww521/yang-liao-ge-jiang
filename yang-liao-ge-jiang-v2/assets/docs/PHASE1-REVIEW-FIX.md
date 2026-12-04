# 《羊了个犟》重建 · 第一阶段审查整改报告

> 针对 ChatGPT 对提交 `d760591d` 的第一阶段审查意见，逐项整改。  
> 日期：2026-12-04。  
> 结论先说：**6 项审查事项全部处理完毕。** 其中第 1 项查出 3 处真实 API 不兼容，已按 3.8.6 引擎源码修正；第 2 项 white.png 已补；第 3 项 10 个 core 文件逐文件 SHA-256 全部一致；第 4 项指南与代码已对齐（mainCamera 改为必填）；第 5 项全部测试重跑通过（170/170）。  
> 仍未验证：C / D / E（编辑器打开、实际运行、微信开发者工具）——本机无 Creator 编辑器，**不能声称第一关已经可以运行**。整改后暂停，等 ChatGPT 再次审查。

---

## 一、审查事项 1：primitive-factory.ts 的 3.8.6 API 核查

### 核查依据（逐项，以 Cocos Creator 3.8.6 实际引擎源码为准）

引擎源码来源：`https://github.com/cocos/cocos-engine`，tag `v3.8.6`，2026-12-04 拉取核查。官方 3.8 手册《Programmatically Create Meshes》亦作佐证。

| 审查项 | 结论 | 源码依据 |
|---|---|---|
| 1. primitive.box/sphere/cylinder 的返回类型 | **返回 `IGeometry`**，三者一致 | `cocos/primitive/{box,sphere,cylinder}.ts`：`box(options?: IBoxOptions): IGeometry`；`sphere(radius, opts): IGeometry`；`cylinder(radiusTop, radiusBottom, height, opts): IGeometry` |
| 2. Mesh 是否存在 assignPrimitive() | **不存在**。Mesh 只有一个 `assign(struct: Mesh.IStruct, data: Uint8Array)`（不接受几何体对象） | `cocos/3d/assets/mesh.ts` 第 717 行，全文无 `assignPrimitive` |
| 3. MeshRenderer.mesh 是否支持当前赋值 | **支持**（getter/setter） | `cocos/3d/framework/mesh-renderer.ts` 第 483/487 行 `get mesh()` / `set mesh(val)` |
| 4. MeshRenderer.material 是否支持当前赋值 | **支持**（getter/setter，在父类 Renderer） | `cocos/misc/renderer.ts` 第 100/104 行 `get material()` / `set material(val)` |
| 5. Material.initialize 的参数是否正确 | **正确**，`initialize(info: IMaterialInfo)`，`{ effectName }` 是合法字段 | `cocos/asset/assets/material.ts` 第 207 行 |
| 6. builtin-standard 和 mainColor 是否可用 | **可用**。effect 文件存在，且定义了 `mainColor`（albedo，color 类型） | `editor/assets/effects/builtin-standard.effect` 第 11 行 `mainColor: { value: [1.0, 1.0, 1.0, 1.0], target: albedo, ... }` |

### 查出的问题（3 处，全部已修）

1. **`mesh.assignPrimitive(geo)` 不存在**——旧代码调了一个没有的方法，编辑器里会直接报 `assignPrimitive is not a function`，几何体建不出来。已改为官方做法 `utils.MeshUtils.createMesh(geo)`（`cocos/3d/misc/create-mesh.ts`；官方 3.8 手册亦写“静态网格用 `utils.MeshUtils.createMesh` 创建”；引擎自己的 `Primitive` 类也是调 `createMesh`）。
2. **`primitive.sphere({ radius, segments })` 签名错误**——3.8.6 里半径是第一个**位置参数**，不是对象字段：`sphere(radius = 0.5, opts: { segments })`。旧写法把对象传给 `radius`，`new Vec3(-radius, …)` 会算出 NaN。已改为 `primitive.sphere(radius, { segments: 24 })`。
3. **`primitive.cylinder({ radiusTop, radiusBottom, height, segments })` 签名错误**——3.8.6 里是 `cylinder(radiusTop = 0.5, radiusBottom = 0.5, height = 2, opts: { radialSegments, heightSegments, capped, arc })`，段数叫 `radialSegments` 不是 `segments`。已改为 `primitive.cylinder(radiusTop, radiusBottom, height, { radialSegments: 24 })`。

`primitive.box({ width, height, length })` 是对象参数，**正确，未动**。

### 修正后的 primitive-factory.ts

- `meshNode`：`utils.MeshUtils.createMesh(geo)` 建 Mesh → `renderer.mesh = mesh` → `renderer.material = makeMaterial(color)`。`makeMaterial`（`Material.initialize({ effectName: 'builtin-standard' })` + `setProperty('mainColor', …)`）未动，经核查可用。
- `sphereNode` / `cylinderNode`：按上述正确签名传参。
- `boxNode`：未动。
- 同步更新：`tools/typecheck/cc.d.ts`（删掉不存在的 `Mesh.assignPrimitive`，补 `IGeometry` 与 `utils.MeshUtils.createMesh` 的真实声明，修正 `primitive` 三个函数的签名）；`tools/verify/cc-mock.cjs`（补 `utils.createMesh` / `utils.MeshUtils.createMesh`，删 `Mesh.assignPrimitive` 的桩）。
- 文件头注释已更新为本次核查的完整依据与行号，替代原来的“未经实测”笼统警告。

### 仍未实测的声明

以上只是**源码与手册核查**，不是编辑器实测。本机没有 Creator 编辑器，无法在编辑器里跑。第一次在编辑器里打开如果报错，以编辑器报错为准改 `primitive-factory.ts` 这一个文件，不要改调用方（LevelView / SheepView）。

---

## 二、审查事项 2：white.png 已补

- 文件：`yang-liao-ge-jiang-v2/assets/resources/white.png`，**已补进本地 v2 目录**（此前第一阶段提交漏了它，属实）。
- 内容：64×64 纯白 PNG，RGB 8-bit，4096 个像素全部 (255, 255, 255)，153 字节。
- SHA-256：`772b05e2e72c0b9bee0afbb1f243d53849cf8b481d50646c5d92f1d63dc65689`
- 生成方式：Python PIL `Image.new('RGB', (64, 64), (255, 255, 255))`，已用 PIL 与 `file` 命令双重验证（格式 PNG、尺寸 64×64、全白）。
- 路径对应：`HudView` 用 `resources.load('white', SpriteFrame, …)` 加载，路径 `'white'` 即 `assets/resources/` 下不带扩展名的 `white`，与 `white.png` 对应。
- **meta 说明**：编辑器导入时自动生成 `white.png.meta`（内含 SpriteFrame 的 UUID）并生成 SpriteFrame 资源。**没有手写 .meta**，UUID 以编辑器生成为准。`EDITOR-SETUP.md` §一已补写这段说明。
- **交付说明**：`white.png` 是二进制文件，GitHub 推送工具只支持 UTF-8 文本，无法随本次提交进仓库（与此前图片资源的处理方式一致）。文件已随本报告附在聊天里（见回复附件），请把它复制到新项目的 `assets/resources/white.png`；编辑器导入时会自动生成 `.meta`。本地 v2 目录与目标工作区均已存有一份。

---

## 三、审查事项 3：10 个 core 文件 SHA-256 比对（旧工程 vs v2）

逐文件比较，未只报总行数。**10 个文件全部逐字节一致，零差异。**

| 文件 | 旧工程 SHA-256 | v2 SHA-256 | 是否一致 |
|---|---|---|---|
| types.ts | `186f97dece825c19b164103f78716e5386364e2ed624137d8138a78438b01608` | 同左 | 一致 |
| physics.ts | `944e0f7ffd3f487a779dbc8abe19f5b5e4f4a2ec1e597980e7ad881e9985aabd` | 同左 | 一致 |
| sheep-data.ts | `1b2e7bce6cc3c2b5ea5091d175d51cbe2a352e9562c0c86acaa3afac89305769` | 同左 | 一致 |
| levels.ts | `16de6acef6e275b4f5f503d01bcc63d49154eb33f1b48a182999a0f4ed1d0ef3` | 同左 | 一致 |
| first-level.ts | `2e99622639cff014726ffbe2baf27f2da8222bd424067d471dfe5103751c30d3` | 同左 | 一致 |
| sprint-stepper.ts | `71f75301b570f1d0ef57098779745cf8e5a3c3ec79ab9261b2ad00d73055005d` | 同左 | 一致 |
| fixed-timestep.ts | `4affb0a98a88aac39769d0fc30b8039bc66768507b8c67a8f5ec6f78695d9dc1` | 同左 | 一致 |
| game-state.ts | `76cbfbcf584444c74bd341d3687b3ed41718bd2dcb5c88a4604e1cb42abb531c` | 同左 | 一致 |
| screen-mapping.ts | `c0f3c0d8c6f13af8e9606060ffed163082d28fc5379ba019218c294b7d2d26fc` | 同左 | 一致 |
| effects.ts | `e2e7f041c072d2b7cba6cc2353a119512c36d2fd0be3f9a0c8d4f517e801f8df` | 同左 | 一致 |

（核查命令：`sha256sum 旧工程/assets/scripts/core/<文件> v2/assets/scripts/core/<文件>`，逐文件比对。）

---

## 四、审查事项 4：EDITOR-SETUP.md 与代码一致性核查

逐项核对，结论：**除 mainCamera 一处不一致已修，其余全部一致。**

| 核查项 | 指南内容 | 代码实际 | 结论 |
|---|---|---|---|
| 节点名称 | Game / MainCamera / MainLight / Sheep / LevelRoot / Canvas / HUD | 顶层节点靠 `@property` 拖拽引用，不靠名字；只有 HUD 的 8 个子节点靠名字查找 | **已修正表述**：指南现明确“只有 HUD 的 8 个子节点名字必须一字不差；顶层节点名字只是建议” |
| GameBootstrap 四个属性 | sheepNode / levelRoot / mainCamera / hudRoot，四个都填 | 原代码：sheepNode、levelRoot、hudRoot 必填，mainCamera 可选（缺时只 warn、相机不跟随） | **已修正代码**：mainCamera 改为必填（缺时 `console.error` 并 return，与其余三项一致）。指南本来就要求四个都填，现代码与指南一致 |
| HUD 子节点名称 | LevelLabel / TeachingLabel / ChargeBar / ChargeLabel / WoolLabel / ResultLabel / RetryButton / PauseButton | `HudView.ts` 第 29–36 行按名字找的正是这 8 个 | 一致 |
| Canvas 层级 | Canvas（顶层）→ HUD（Canvas 的子节点）；Canvas Design Resolution 720×1280，Fit Height/Fit Width 勾上；UI 层 UI_2D | `HudView` 挂在 `hudRoot`（即 HUD 节点）上；设计分辨率与旧场景一致 | 一致 |
| MainCamera 组件和参数 | Camera 组件；位置 (480, 560, 560)；绕 X 约 -42°；Perspective FOV 50；Near 1；Far 3000；Clear Flags Solid Color | `screen-mapping.ts`：cameraY 560、cameraZ 560、fovDeg 50、camX 480；俯角由 (560−57.6)/560 算得约 41.9°，与 -42° 一致 | 一致。另补注：启动后 `CameraRig` 会把相机吸附到羊上方（X 夹取 197–763），运行时相机 X 会变到 197 附近，是跟随逻辑在工作 |
| MainLight 组件和参数 | DirectionalLight；绕 X 约 -50° | 与旧场景 MainLight 旋转 -50.05° 一致 | 一致 |
| Sheep 初始位置 | (120, 60, 0) | `FIRST_LEVEL.start` = (120, 60)；`GameFlow.loadLevel` 会同步到该位置 | 一致 |
| LevelRoot 初始位置 | (0, 0, 0) | `LevelView` 按关卡逻辑坐标在 LevelRoot 下生成，LevelRoot 须在原点 | 一致 |
| white.png 资源路径 | `assets/resources/white.png`，编辑器导入自动生成 .meta，`resources.load('white', …)` 对应 | `HudView.ts` 第 46 行 `resources.load('white', SpriteFrame, …)` | 一致（本次已补文件与 meta 说明） |
| 运行时自动挂载的组件 | 只挂 GameBootstrap 一个；Bootstrap 在运行时 `addComponent` 挂 SheepView / LevelView / HudView / CameraRig / EffectsView，并创建 GameFlow；编辑器里不要手动再挂 | `GameBootstrap.ts` onLoad 正是如此 | 一致。指南 §三与 §五均有“不要手动挂”的明确禁止 |

---

## 五、审查事项 5：重新运行自动化测试

| 测试 | 内容 | 结果 |
|---|---|---|
| A. TypeScript 静态检查 | `npx tsc -p tools/typecheck/tsconfig.json --noEmit` | **退出码 0，无错误** |
| B. sweep.mjs | 10 关数据校验 + 蓄力三档 + 冲刺模拟 + 固定步进 + 混合帧率一致性 | **99 通过，0 失败** |
| B. sweep-level1.mjs | 第一关：弹簧甜点、获胜窗口、触摸换算、高屏手机 | **46 通过，0 失败** |
| B. bootstrap-check.mjs | 启动接线 + 第一关几何体 + HUD 文案 + 拖动冲刺 + 重试点重试 | **25 通过，0 失败** |

合计：**170 通过，0 失败。**（与第一阶段提交时相同，无回归。）

---

## 六、审查事项 6：提交信息

- 仓库：https://github.com/sww521/yang-liao-ge-jiang
- 本次整改提交：`4e72dd77`（完整 `4e72dd770213b5b387783a9988b3302a5a3bfed6`）——“第一阶段审查整改：修 primitive-factory 3处API不兼容（assignPrimitive不存在、sphere/cylinder签名）、mainCamera改为必填、补EDITOR-SETUP说明与审查整改报告”
- 不覆盖 `d760591d`（第一阶段提交保留）。
- 修改文件清单（本次提交，文本文件）：
  - `yang-liao-ge-jiang-v2/assets/scripts/components/primitive-factory.ts`（修 3 处 API 不兼容 + 更新文件头核查记录）
  - `yang-liao-ge-jiang-v2/assets/scripts/components/GameBootstrap.ts`（mainCamera 改为必填）
  - `yang-liao-ge-jiang-v2/tools/typecheck/cc.d.ts`（删 `Mesh.assignPrimitive`，补 `IGeometry` 与 `utils.MeshUtils.createMesh` 真实声明，修正 `primitive` 签名）
  - `yang-liao-ge-jiang-v2/tools/verify/cc-mock.cjs`（补 `utils.createMesh` / `utils.MeshUtils.createMesh`，删 `Mesh.assignPrimitive` 桩）
  - `yang-liao-ge-jiang-v2/assets/docs/EDITOR-SETUP.md`（white.png 的 meta 说明；节点名字硬性/建议的区分；HUD 节点表述；相机吸附说明）
  - `yang-liao-ge-jiang-v2/assets/docs/PHASE1-REVIEW-FIX.md`（本报告，新增）
  - `yang-liao-ge-jiang-v2/assets/docs/PHASE1-REPORT.md`（顶部加审查整改指向）
- 另：`yang-liao-ge-jiang-v2/assets/resources/white.png`（新增，64×64 纯白 PNG，二进制）未随本次提交进仓库——GitHub 推送工具只支持 UTF-8 文本。文件已补进本地 v2 目录并随聊天附件交付（见 §二“交付说明”），请复制到新项目 `assets/resources/`。
- 完整 diff：见 GitHub 提交。
- API 核查依据：见本报告 §一（含引擎源码文件与行号、官方 3.8 手册）。
- white.png 资源情况：见本报告 §二。
- 10 个 core 文件哈希比对：见本报告 §三。
- 全部测试结果：见本报告 §五。
- 仍未验证的事项：见 §七。

---

## 七、仍未验证的事项

1. **C. Creator 3.8.6 编辑器实际打开测试**——未做。本机无编辑器，须第二阶段在编辑器里建场景后由用户在 Windows 上实测。
2. **D. Creator 实际运行测试**——未做。同上。
3. **E. 微信开发者工具测试**——未做。第四阶段再做。
4. **primitive-factory 的 API 只是源码与手册核查，未经编辑器实测**——第一次在编辑器里打开如果报错，以编辑器报错为准改 `primitive-factory.ts` 这一个文件。
5. **触摸换算的可见原点 `view.getVisibleOrigin()` 未经真机核对**（原工程遗留）。
6. **盲拉问题未动**（出生点相机 X=197 时可见 x∈[0,394]，木箱左缘 416 超出约 22 单位），方案未定，等用户拍板。

**当前仍然没有 Cocos Creator 3.8.6 编辑器实际运行验证，不能声称第一关已经可以运行。** 整改后暂停，等待 ChatGPT 再次审查。
