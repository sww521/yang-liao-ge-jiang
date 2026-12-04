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
class MeshRenderer extends Component { constructor() { super(); this.mesh = null; this.material = null; } }
class Material { initialize() {} setProperty() {} }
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
    Mesh, MeshRenderer, Material, primitives, utils,
    Label, ProgressBar, Button, CCFloat, CCInteger, CCBoolean,
    input, Input, EventTouch, view, resources, tween, _decorator,
};
