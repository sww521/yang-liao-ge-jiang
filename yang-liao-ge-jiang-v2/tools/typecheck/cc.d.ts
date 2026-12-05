// 最小 Cocos Creator 3.x 类型垫片 —— 仅用于本机 tsc --noEmit 校验。
// 打开工程时 Cocos Creator 会自动生成真正的 cc.d.ts，本文件不参与游戏构建，
// 不要把它放进 assets/，也不要把它当作引擎 API 的完整定义。

declare module 'cc' {
    export class Vec2 {
        constructor(x?: number, y?: number);
        x: number;
        y: number;
        length(): number;
        normalize(): Vec2;
        set(x: number, y: number): void;
    }
    export class Vec3 {
        constructor(x?: number, y?: number, z?: number);
        x: number;
        y: number;
        z: number;
        set(x: number, y: number, z: number): void;
    }
    export class Color {
        constructor(r?: number, g?: number, b?: number, a?: number);
    }
    export class Node {
        constructor(name?: string);
        name: string;
        parent: Node | null;
        active: boolean;
        /** 子节点数组（真实引擎的公开 API；诊断日志用它数 LevelRoot 的子节点） */
        readonly children: Node[];
        position: Vec3;
        angle: number;
        setPosition(x: number | Vec3, y?: number, z?: number): void;
        setScale(x: number | Vec3, y?: number, z?: number): void;
        addComponent<T>(ctor: new () => T): T;
        getComponent<T>(ctor: new () => T): T | null;
        getChildByName(name: string): Node | null;
        on(type: string, callback: (...args: any[]) => void, target?: unknown): void;
        destroy(): void;
    }
    export class Component {
        node: Node;
        onLoad(): void;
        onDestroy(): void;
        update(dt: number): void;
        getComponent<T>(ctor: new () => T): T | null;
    }
    export class Sprite extends Component {
        spriteFrame: SpriteFrame | null;
    }
    export class SpriteFrame {}
    // ---- 3D 几何体骨架用的声明（primitive-factory.ts）----
    // 依据：Cocos Creator 3.8.6 引擎源码（cocos-engine v3.8.6，2026-12-04 核查，
    // 2026-12-04 晚按 Windows 预览真实报错修正），见 primitive-factory.ts 文件头的核查记录。
    // 注意：命名空间叫 primitives（复数），'cc' 里没有名叫 primitive（单数）的导出；
    // 以前这里写成 primitive 是错的，tsc 照单全收、真机才报 undefined——不要再改回去。
    // Mesh 没有 assignPrimitive()，不要把它加回来；建网格走
    // utils.MeshUtils.createMesh(geometry)。
    export interface IGeometry {
        positions: number[];
        normals?: number[];
        uvs?: number[];
        indices?: number[];
        minPos?: unknown;
        maxPos?: unknown;
    }
    export class Mesh {}
    export class MeshRenderer extends Component {
        mesh: Mesh | null;
        material: Material | null;
    }
    // ---- 相机（CameraRig 设背景色用）----
    // 真实引擎：Camera 组件有 clearColor（Color）；Clear Flags 为 Solid Color 时生效。
    export class Camera extends Component {
        clearColor: Color;
    }
    export class Material {
        // 真实签名见 cocos/asset/assets/material.ts 的 IMaterialInfo：
        // { effectAsset?, effectName?, technique?, defines?, states? }。
        // 注意：effectName 是按名查 EffectAsset 注册表；builtin-standard 在预览运行
        // 时不在注册表里（见 primitive-factory.ts 文件头），不要用它；用 builtin-unlit。
        initialize(options: {
            effectName?: string;
            effectAsset?: unknown;
            technique?: number;
            defines?: Record<string, unknown> | Record<string, unknown>[];
            states?: Record<string, unknown> | Record<string, unknown>[];
        }): void;
        setProperty(name: string, value: unknown): void;
    }
    export const primitives: {
        box(options: { width?: number; height?: number; length?: number }): IGeometry;
        sphere(radius?: number, options?: { segments?: number }): IGeometry;
        cylinder(radiusTop?: number, radiusBottom?: number, height?: number, options?: { radialSegments?: number; heightSegments?: number }): IGeometry;
        plane(options: { width?: number; length?: number }): IGeometry;
    };
    export const utils: {
        createMesh(geometry: IGeometry, out?: Mesh, options?: unknown): Mesh;
        MeshUtils: {
            createMesh(geometry: IGeometry, out?: Mesh, options?: unknown): Mesh;
            createDynamicMesh(geometry: IGeometry, out?: Mesh, options?: unknown): Mesh;
        };
    };
    export class Label extends Component {
        string: string;
        fontSize: number;
        color: Color;
    }
    export class ProgressBar extends Component {
        progress: number;
        barSprite: SpriteFrame | null;
    }
    export class Button extends Component {
        static EventType: { CLICK: string };
        node: Node;
    }
    export class UITransform extends Component {
        contentSize: { width: number; height: number };
        anchorPoint: { x: number; y: number };
    }
    export const input: {
        on(type: string, callback: (...args: any[]) => void, target?: unknown): void;
        off(type: string, callback: (...args: any[]) => void, target?: unknown): void;
    };
    // ---- resources 动态加载（HUDController 给 ChargeBar 补白底图用，第四轮）----
    // ⚠️ 未经编辑器实测：resources.load(path, SpriteFrame, cb) 是 Cocos Creator 3.8
    // 的公开 API，path 是 assets/resources 下不带扩展名的相对路径（'white'）。
    export const resources: {
        load(path: string, type: unknown, onComplete: (err: Error | null, asset: any) => void): void;
    };
    // ---- 视图（GameController 读真实可见尺寸用，第二轮审查任务三）----
    // ⚠️ 未经编辑器实测：view.getVisibleSize / getVisibleOrigin / getFrameSize
    // 是 Cocos Creator 官方 API 文档里的 View 类方法（cc.view 单例），
    // 本机没有编辑器，无法核对。第一次在编辑器里打开如果报 API 不存在，
    // 以编辑器报错为准改这里。getVisibleSize 返回点坐标下的可见区域大小，
    // 与 EventTouch.getLocation()（OpenGL 坐标）是同一坐标系。
    export const view: {
        getVisibleSize(): { width: number; height: number };
        getVisibleOrigin(): { x: number; y: number };
        getFrameSize(): { width: number; height: number };
        getDesignResolutionSize(): { width: number; height: number };
    };
    export const Input: {
        EventType: {
            TOUCH_START: string;
            TOUCH_MOVE: string;
            TOUCH_END: string;
            TOUCH_CANCEL: string;
        };
    };
    export class EventTouch {
        getLocation(): { x: number; y: number };
    }
    export function tween(target: unknown): {
        to(duration: number, props: Record<string, unknown>): any;
        by(duration: number, props: Record<string, unknown>): any;
        start(): any;
    };
    export const _decorator: {
        ccclass(name: string): (ctor: any) => any;
        property(options?: Record<string, unknown>): (target: any, key: string) => void;
    };
    // 属性类型标记（真实引擎导出；仅用于 @property({ type: CCFloat }) 这类声明）
    export class CCFloat {}
    export class CCInteger {}
    export class CCBoolean {}
}
