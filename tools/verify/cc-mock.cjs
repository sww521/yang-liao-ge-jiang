// 'cc' 模块的最小 Node 桩（仅供 tools/verify/retry-check.mjs 用）。
// 目标：让编译后的组件（dist/scripts/components/*.js）在没有编辑器的本机上
// 跑起来，验证 RetryButton 点击 → retry() 的状态复位。不是引擎实现，
// 只提供组件代码实际用到的 API；API 行为与真实引擎不一致的地方以编辑器为准。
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
        this.parent = null;
        this.active = true;
        this._comps = new Map();
        this._children = [];
        this._handlers = {};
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
        return c;
    }
    getComponent(ctor) { return this._comps.get(ctor) || null; }
    getChildByName() { return null; }
    on(type, cb) { this._handlers[type] = cb; }
    destroy() {}
}
class Component {
    constructor() { this.node = null; }
    getComponent(ctor) { return this.node ? this.node.getComponent(ctor) : null; }
}
class Sprite extends Component { constructor() { super(); this.spriteFrame = null; } }
class SpriteFrame {}
class Mesh { assignPrimitive() {} }
class MeshRenderer extends Component { constructor() { super(); this.mesh = null; this.material = null; } }
class Material { initialize() {} setProperty() {} }
const primitive = {
    box: () => ({}),
    sphere: () => ({}),
    cylinder: () => ({}),
    plane: () => ({}),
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
    Mesh, MeshRenderer, Material, primitive,
    Label, ProgressBar, Button, CCFloat, CCInteger, CCBoolean,
    input, Input, EventTouch, view, resources, tween, _decorator,
};
