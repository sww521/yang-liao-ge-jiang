# 《羊了个犟》重建 · 第一阶段报告（工程底层重建）

> 任务书：重新开发总任务书 §七 第一阶段。  
> 日期：2026-12-04。  
> **审查整改**：ChatGPT 对本报告的提交（`d760591d`）提出 6 项审查意见，已逐项整改，见 `PHASE1-REVIEW-FIX.md`（整改提交另计）。其中 primitive-factory 的 3 处 API 不兼容已修、white.png 已补、10 个 core 文件 SHA-256 全部一致、EDITOR-SETUP.md 与代码已对齐。
> 结论先说：**第一阶段完成。** 代码重组完毕，A（TS 静态检查）与 B（Node 自动化测试）全部通过；  
> C / D / E（编辑器打开、实际运行、微信开发者工具）**尚未验证**，须等第二阶段在编辑器里建场景后由用户在 Windows 上实测。  
> 本报告不声称已通过编辑器验证。

---

## 一、做了什么

### 1. 新目录，不覆盖原工程

- 新目录：`yang-liao-ge-jiang-v2/`（与原 `yang-liao-ge-jiang/` 并存）。
- 原工程、原场景、原提交记录全部保留，不删不改。
- 提交方式：新目录随主分支提交，历史提交完整保留（见 §六）。

### 2. core/ 原样保留（10 个文件，1356 行，一字未改）

纯逻辑层，不依赖 Cocos，可独立测试。此前 99/99 + 46/46 的扫测全部建立在它上面，改它等于丢掉已验证的正确性。

| 文件 | 作用 | 状态 |
|---|---|---|
| `types.ts` | 全部类型（Vec2、羊、地形、机关、关卡、状态机） | 保留 |
| `physics.ts` | 蓄力、初速、摩擦、反弹、弹簧、盐块、木箱、压力板、终点、评星 | 保留 |
| `sheep-data.ts` | 三只羊数值 + 羊毛形态修正 | 保留 |
| `levels.ts` | 10 关数据 + MVP 规划（120 关目标） | 保留，不得删除 |
| `first-level.ts` | 第一关《第一次犟起来》（出生 120,60；木箱 450；弹簧 600,80°,700；旗 830,200 半径 55） | 保留 |
| `sprint-stepper.ts` | **唯一一份冲刺物理**（模拟与真机共用） | 保留 |
| `fixed-timestep.ts` | FixedStepRunner（60Hz 固定步进，单帧最多 5 步） | 保留 |
| `game-state.ts` | 状态机 + 确定性模拟 simulateSprint + LevelSession | 保留 |
| `screen-mapping.ts` | 触摸坐标 → 逻辑坐标（相机反投影） | 保留 |
| `effects.ts` | 特效事件数据（尘土、速度线、星星、碎片……） | 保留 |

### 3. 表现层重组：一个启动组件 + 五个 View

**问题（原工程）：** 6 个组件（GameController / SheepController / LevelLoader / HUDController / CameraFollow / EffectsController）靠 7 处 `@property` 在场景文件里互相引用。场景文件是手写的，引用一错就 Missing class、灰屏。根子不在组件逻辑，在**接线方式**。

**改法：**

| 新文件 | 来源 | 改动 |
|---|---|---|
| `components/GameBootstrap.ts`（新增） | — | **唯一需要在编辑器里挂载的组件。** 挂一个 Game 节点，填 4 个 Node（Sheep / LevelRoot / MainCamera / HUD），onLoad 里用 `addComponent` 把 5 个 View 挂上并接线，再创建 GameFlow 启动。节点缺失时报明确缺哪个。 |
| `game/GameFlow.ts`（新增） | 原 `GameController.ts`（324 行） | 流程逻辑原样抽出，改成**纯类（不是 Component）**。不挂场景、不靠 `@property`，依赖由 Bootstrap 构造时注入。触摸、蓄力、冲刺、胜负、重试的逻辑与原版一致。`useFirstLevel` 默认 true（只做第一关）。 |
| `components/SheepView.ts` | 原 `SheepController.ts` | 只改名。羊的表现（位置、蓄力后仰/抖动、落地/弹簧/碰撞动画、胜负动作）。 |
| `components/LevelView.ts` | 原 `LevelLoader.ts` | 只改名。按 LevelDef 生成浮岛/土坡/机关/旗子（灰盒几何体）。 |
| `components/HudView.ts` | 原 `HUDController.ts` | **8 处 `@property` 改成按名字找子节点**（LevelLabel / TeachingLabel / ChargeBar / ChargeLabel / WoolLabel / ResultLabel / RetryButton / PauseButton）。缺哪个报哪个。蓄力条白底图仍运行时动态加载 `resources/white`。 |
| `components/CameraRig.ts` | 原 `CameraFollow.ts` | 只改名。相机跟随（X 夹取 197–763，平滑 4）。 |
| `components/EffectsView.ts` | 原 `EffectsController.ts` | 只改名。占位文字特效（正式粒子到位后替换 `spawnText` 即可）。 |
| `components/primitive-factory.ts` | 原文件 | 原样保留。灰盒几何体工厂（`primitive.box/sphere/cylinder` + `builtin-standard` 材质）。**API 未经编辑器实测**，见 §五。 |

**删除的：** 原 `GameController.ts`（流程已并入 `GameFlow`，不再以 Component 形式存在）。其余原组件均有对应新文件，无逻辑丢失。

### 4. 明确不做的事（按任务书）

- **不设独立的 CollisionResolver。** 碰撞/反弹/木箱/弹簧全部在 `SprintStepper` 里，那是唯一一份物理；再抽一个解析器等于两份物理，违反“避免重复实现相同的物理逻辑”。
- **LevelConfig 就是 `LevelDef`（`types.ts` + `levels.ts` / `first-level.ts`）。** 不另建配置类。
- **不建场景文件、不写 .meta。** 第一阶段只有代码；场景在第二阶段由用户在编辑器里建（见 `EDITOR-SETUP.md`）。
- **不做美术资源。** 仍用灰盒几何体 + 占位文字特效。

---

## 二、验证结果（A、B 通过；C、D、E 未做）

### A. TypeScript 静态检查 —— 通过

```
npx tsc -p tools/typecheck/tsconfig.json --noEmit
# 退出码 0，无错误
```

### B. Node 自动化测试 —— 全部通过

| 测试 | 内容 | 结果 |
|---|---|---|
| `sweep.mjs` | 10 关数据校验 + 蓄力三档 + 冲刺模拟 + 固定步进 + 混合帧率一致性 | **99 通过，0 失败** |
| `sweep-level1.mjs` | 第一关：弹簧甜点（700/80°）、获胜窗口、触摸换算、高屏手机 | **46 通过，0 失败** |
| `bootstrap-check.mjs`（新增） | 启动接线 + 第一关几何体 + HUD 文案 + 拖动冲刺 + 重试点重试 | **25 通过，0 失败** |

新增的 `bootstrap-check.mjs` 覆盖了原工程没有的东西：只挂 `GameBootstrap` 一个组件，5 个 View 挂齐、GameFlow 启动、第一关浮岛/土坡/木箱/弹簧/旗子建出、HUD 显示关卡名与教学、拖动后蓄力条 > 0、跑满 700 帧后有结果文案、点重试后旧浮岛清掉重建、羊回出生点 (120,60)、蓄力条与结果文案清零。

合计：**170 通过，0 失败。**

### C. Cocos Creator 3.8.6 编辑器实际打开测试 —— 未做

须第二阶段建场景后在编辑器里做。第一阶段没有场景文件，无法测。

### D. Cocos Creator 实际运行测试 —— 未做

同上。Node 测试跑的是逻辑与接线，不是编辑器运行。

### E. 微信开发者工具测试 —— 未做

用户 2026-12-03 已明确先不导入微信开发者工具。第四阶段再做。

---

## 三、已知问题

1. **`primitive-factory.ts` 的 Cocos API 未经编辑器实测。** `primitive.box/sphere/cylinder`、`Mesh.assignPrimitive`、`MeshRenderer.mesh/material`、`Material.initialize({ effectName: 'builtin-standard' })`、`mainColor` 属性名，均按 3.8 公开 API 写的。第一次在编辑器里打开如果报 API 不存在，只改这一个文件，不要动调用方（文件头已注明）。
2. **`resources.load('white', …)` 未经编辑器实测。** 路径是 `assets/resources/white.png`（不带扩展名）。若编辑器里 ChargeBar 已指了别的填充图，运行时不再覆盖。
3. **HudView 按名字找子节点。** 名字必须与 `EDITOR-SETUP.md` 一致（LevelLabel 等 8 个）。名字打错只报 warning、不崩，但对应 HUD 块不显示。
4. **触摸换算的可见原点 `view.getVisibleOrigin()` 未经真机核对。** 理论在 `screen-mapping.ts` 注释里写明了，须真机核对（原工程 DELIVERY §10 清单仍有效）。
5. **盲拉问题未动。** 出生点相机 X=197 时可见 x∈[0,394]，木箱左缘 416 超出约 22 单位。方案未定（接受现状 / 开局探镜 / 改视野下限），等用户拍板，不擅自改。

---

## 四、尚未完成的内容

- 第二阶段：编辑器里建场景（相机、地面、羊、木箱、弹簧、终点旗、HUD），须用户在 Windows 上操作（见 `EDITOR-SETUP.md`）。
- 第三阶段：核心玩法在编辑器里实测（拖动蓄力、松手冲刺、碰撞、弹簧、胜负、重试）。
- 第四阶段：相机跟随、动画特效、HUD 反馈、微信小游戏兼容性检查。
- 第五阶段：正式毛绒羊模型、场景模型、动画、特效、材质灯光。

---

## 五、是否需要用户在 Windows 上操作

**第一阶段不需要。** 代码与报告都在这里，ChatGPT 可直接审查。

**第二阶段需要。** 按 `EDITOR-SETUP.md` 在 Creator 3.8.6 里新建项目、复制脚本、建场景、挂 GameBootstrap、保存。做完后把编辑器截图 / Console 报错发回，我再按规矩修。

---

## 六、提交信息

- 仓库：https://github.com/sww521/yang-liao-ge-jiang
- 新目录：`yang-liao-ge-jiang-v2/`（与原工程并存，历史提交保留）
- 提交：`d760591d`（完整 `d760591d75a7fb7257a2a9157f6763fdf81f9cf4`）——“重建第一阶段：工程底层重建（新目录 yang-liao-ge-jiang-v2，保留原工程）”
- 文件清单：见提交 diff。核心为 `assets/scripts/`（18 个 .ts）+ `tools/`（typecheck + verify）+ `assets/docs/`（本报告 + `EDITOR-SETUP.md`）。
- 完整 diff：见 GitHub 提交。
