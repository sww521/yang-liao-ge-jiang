// 'cc' 模块的最小 Node 桩（仅供 tools/verify/bootstrap-check.mjs 用）。
// 目标：让编译后的 GameBootstrap / GameFlow / 各 View 在没有编辑器的本机上
// 跑起来，验证启动接线（节点查找、组件挂载、GameFlow 启动）与重试复位。
// 不是引擎实现，只提供组件代码实际用到的 API；API 行为与真实引擎不一致
// 的地方以编辑器为准。
// 与原工程 cc-mock.cjs 的区别：Node 维护真实子节点树（parent setter、
// getChildByName、destroy 摘除），addComponent 会同步调 onLoad——
// 否则 HudView 按名字找子节点、SheepView 建 3D 身体都测不到。
'use strict';

class Vec2 {
    constructor(x = 0, y = 0) { this.x = x; this.y = y; }
    set(x, y) {
        if (typeof x === 'object') { this.x = x.x; this.y = x.y; }
        else { this.x = x; this.y = y; }
    }
}
class Vec3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) {
        if (typeof x === 'object') { this.x = x.x; this.y = x.y; this.z = x.z; }
        else { this.x = x; this.y = y; this.z = z; }
    }
}
class Color {
    constructor(r = 255, g = 255, b = 255, a = 255) { this.r = r; this.g = g; this.b = b; this.a = a; }
}
class Node {
    constructor(name = '') {
        this.name = name;
        this.position = new Vec3();
        this.angle = 0;
        this.active = true;
        this._comps = new Map();
        this._children = [];
        this._handlers = {};
        this._parent = null;
        // 真实引擎里每个节点天生带一个 UITransform；桩也默认挂一个，
        // 否则 HudView 的布局诊断读不到 contentSize/anchorPoint。
        const ut = new UITransform();
        ut.node = this;
        this._comps.set(UITransform, ut);
    }
    get parent() { return this._parent; }
    /** 子节点数组（真实引擎的公开 API；LevelView.build 的诊断日志用它计数） */
    get children() { return this._children; }
    set parent(p) {
        if (this._parent === p) return;
        if (this._parent) {
            const i = this._parent._children.indexOf(this);
            if (i >= 0) this._parent._children.splice(i, 1);
        }
        this._parent = p;
        if (p) p._children.push(this);
    }
    setPosition(x, y, z) {
        if (x instanceof Vec3) this.position = new Vec3(x.x, x.y, x.z);
        else this.position = new Vec3(x, y, z);
    }
    setScale() {}
    addComponent(ctor) {
        const c = new ctor();
        c.node = this;
        this._comps.set(ctor, c);
        // 真实引擎里 addComponent 后 onLoad 同步跑；桩也这么做，否则接线测不到
        if (typeof c.onLoad === 'function') c.onLoad();
        return c;
    }
    getComponent(ctor) { return this._comps.get(ctor) || null; }
    getChildByName(name) {
        return this._children.find((c) => c.name === name) || null;
    }
    on(type, cb) { this._handlers[type] = cb; }
    destroy() {
        // 从父节点摘除（LevelView.build 靠它清上一局的几何体）
        this.parent = null;
        for (const c of [...this._children]) c.destroy();
    }
}
class Component {
    constructor() { this.node = null; }
    getComponent(ctor) { return this.node ? this.node.getComponent(ctor) : null; }
}
class Sprite extends Component { constructor() { super(); this.spriteFrame = null; } }
class SpriteFrame {}
class Mesh {}
class Camera extends Component {
    constructor() { super(); this.clearColor = new Color(0, 0, 0, 255); }
}
// ---- 材质 / Effect 注册表（忠实模拟真实引擎 3.8.6 的行为）----
// 真实引擎里 EffectAsset.get(name) 查静态注册表；只有被加载过的 effect 才在表里。
// builtin-unlit 随引擎初始化注册（引擎自己的默认材质 Material.initDefault 就用它），
// builtin-standard 在预览运行时没有被加载/注册，get 返回 null。
// 这就是 2026-12-04 晚三连报错的根因：用 builtin-standard 初始化的材质拿不到 passes，
// 导致 localSetLayout / getSkinPassIndex / mainColor 三条报错。
// mock 必须忠实模拟这一点，否则测试拦不住这个 bug（上一轮 primitives 事件的教训）。
// 注意：这里故意没有 'builtin-standard'。不要把它加回来；加回来 mock 就和真实引擎
// 不一致，测试会假通过。
const _registeredEffects = {
    'builtin-unlit': {
        name: 'builtin-unlit',
        // builtin-unlit.effect 定义了 mainColor（带 USE_COLOR），technique 0 有 pass。
        techniques: [{ passes: [{ localSetLayout: {}, properties: { mainColor: true } }] }],
    },
};
class EffectAsset {
    static get(name) { return _registeredEffects[name] || null; }
    static register(asset) { _registeredEffects[asset.name] = asset; }
}
class Material {
    constructor() {
        this._effectAsset = null;
        this._passes = [];
        this._properties = {};
    }
    get passes() { return this._passes; }
    get effectAsset() { return this._effectAsset; }
    initialize(info = {}) {
        // 忠实模拟 material.ts _fillInfo + _update：
        // effectAsset 优先，其次 effectName 查注册表；查不到则 _effectAsset 为 null，
        // _update() 不建 passes，passes 保持 []。
        if (info.effectAsset) {
            this._effectAsset = info.effectAsset;
        } else if (info.effectName) {
            this._effectAsset = EffectAsset.get(info.effectName);
        }
        if (this._effectAsset) {
            // 有 effect 才能建 passes（模拟 _createPasses：取 techniques[techIdx||0] 的 passes）
            const tech = this._effectAsset.techniques[info.technique || 0];
            this._passes = tech ? tech.passes.map((p) => ({ ...p })) : [];
        } else {
            this._passes = [];
        }
    }
    setProperty(name, value) {
        // 忠实模拟 material.ts setProperty：逐个 pass 上传，全部失败则警告
        // warnID(16373, 'illegal property name: <name>')。
        let ok = false;
        for (const pass of this._passes) {
            if (pass.properties && pass.properties[name]) { ok = true; }
        }
        if (!ok) {
            Material._illegalPropertyWarnings.push(name);
        } else {
            this._properties[name] = value;
        }
    }
}
// 记录 setProperty 遇到非法属性名的警告（真实引擎是 console.warn）；测试可断言它为空。
Material._illegalPropertyWarnings = [];
class MeshRenderer extends Component {
    constructor() {
        super();
        this.mesh = null;
        this._material = null;
    }
    get material() { return this._material; }
    set material(mat) {
        this._material = mat;
        // 模拟真实引擎 _updateModelParams → initSubModel → SubModel.initialize：
        // passes 为空时 SubModel.initialize 读 passes[0].localSetLayout 抛错
        // TypeError: Cannot read properties of undefined (reading 'localSetLayout')。
        // 真实引擎里这个检查发生在 onLoad/_updateModels 时（节点已在场景中，材质已接好），
        // mock 在赋值时就校验，等价于“材质一接上就暴露问题”，能拦住无 passes 的材质。
        // 没设材质时引擎用 builtin missing-material（有 passes），不报错；这里只校验
        // 显式设置的材质。
        if (mat) {
            const passes = mat.passes;
            if (!passes || passes.length === 0) {
                throw new TypeError("Cannot read properties of undefined (reading 'localSetLayout')");
            }
        }
    }
}
// 3.8.6 真实 API：几何体命名空间叫 primitives（复数），从 'cc' 导入。
// 'cc' 里没有名叫 primitive（单数）的导出——以前 mock 提供 primitive 是错的，
// 和真实引擎不一致，导致测试没拦住真机才报的 undefined 错误。mock 不提供 primitive，
// 代码再写错名字时 mock 会和真实引擎一样报 undefined。
const primitives = {
    box: () => ({}),
    sphere: () => ({}),
    cylinder: () => ({}),
    plane: () => ({}),
};
// 3.8.6 真实 API：建网格走 utils.MeshUtils.createMesh(IGeometry)。
// （旧 mock 里的 Mesh.assignPrimitive 是不存在的 API，已删；真实 Mesh 没有这个方法。）
const utils = {
    createMesh: (geo, out) => out || new Mesh(),
    MeshUtils: {
        createMesh: (geo, out) => out || new Mesh(),
        createDynamicMesh: (geo, out) => out || new Mesh(),
    },
};
class Label extends Component { constructor() { super(); this.string = ''; this.fontSize = 24; this.color = new Color(); } }
class ProgressBar extends Component { constructor() { super(); this.progress = 0; this.barSprite = null; } }
class Button extends Component {
    constructor() { super(); this.interactable = true; this.transition = 0; }
}
class UITransform extends Component {
    constructor() {
        super();
        this.contentSize = { width: 100, height: 100 };
        this.anchorPoint = { x: 0.5, y: 0.5 };
    }
}
Button.EventType = { CLICK: 'click' };
class CCFloat {}
class CCInteger {}
class CCBoolean {}
const inputHandlers = {};
const input = {
    on(type, cb, target) { inputHandlers[type] = { cb, target }; },
    off(type) { delete inputHandlers[type]; },
    _handlers: inputHandlers,
};
const Input = {
    EventType: {
        TOUCH_START: 'touch-start',
        TOUCH_MOVE: 'touch-move',
        TOUCH_END: 'touch-end',
        TOUCH_CANCEL: 'touch-cancel',
    },
};
class EventTouch {
    constructor(loc) { this._loc = loc; }
    getLocation() { return this._loc; }
}
const view = {
    getVisibleSize: () => ({ width: 720, height: 1280 }),
    getVisibleOrigin: () => ({ x: 0, y: 0 }),
    getFrameSize: () => ({ width: 720, height: 1280 }),
    getDesignResolutionSize: () => ({ width: 720, height: 1280 }),
};
const resourceLoads = [];
const resources = {
    load(path, type, cb) {
        resourceLoads.push(path);
        cb(null, new SpriteFrame());
    },
    _loads: resourceLoads,
};
function tween() {
    const chain = {
        to() { return chain; },
        by() { return chain; },
        call() { return chain; },
        delay() { return chain; },
        start() { return chain; },
    };
    return chain;
}
const _decorator = {
    ccclass: () => (ctor) => ctor,
    property: () => () => {},
};

module.exports = {
    Vec2, Vec3, Color, Node, Component, Sprite, SpriteFrame,
    Mesh, MeshRenderer, Material, Camera, primitives, utils,
    Label, ProgressBar, Button, UITransform, CCFloat, CCInteger, CCBoolean,
    input, Input, EventTouch, view, resources, tween, _decorator,
};
