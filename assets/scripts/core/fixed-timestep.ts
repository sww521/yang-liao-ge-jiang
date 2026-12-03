// 固定 60Hz 物理步进（第二轮审查任务一）
// 真实游戏的帧率不固定：60Hz、90Hz、120Hz 屏幕、卡顿、切后台回来，
// update(dt) 的 dt 每次都不一样。如果直接拿 dt 去步进物理，
// 同一蓄力在不同帧率下飞出去的距离就不一样，扫测和真机就对不上。
// 所以物理只按固定步长 FIXED_DT = 1/60 步进，真实帧率只决定
// “这一帧补几步”。模拟（simulateSprint）本来就用固定 1/60；
// 真实游戏现在也走同一条路：FixedStepRunner → SprintStepper.step(FIXED_DT)。
// 两边调的是同一个 SprintStepper，不是两套物理。

import { SprintStepper, StepOutcome } from './sprint-stepper';

/** 物理固定步长（秒）——与 simulateSprint 用的步长是同一个常量 */
export const FIXED_DT = 1 / 60;

/** 单帧最多补算步数：5 步 = 1/12 秒。帧率掉到 12Hz 以下也只补 5 步，
 * 余下的时间直接丢弃，避免“补算 → 更卡 → 再补算”的雪崩（螺旋死亡）。 */
export const MAX_STEPS_PER_FRAME = 5;

/** 单帧 dt 钳制（秒）：切后台回来 dt 可能几秒，不能全算进累积器。 */
export const MAX_FRAME_DT = 0.1;

export class FixedStepRunner {
    private accumulator = 0;

    constructor(private readonly stepper: SprintStepper) {}

    /** 累积器里还剩多少没步进的时间（秒，恒小于 FIXED_DT，除非刚被钳制过） */
    public get pendingTime(): number { return this.accumulator; }

    public get isFinished(): boolean { return this.stepper.isFinished; }

    /**
     * 喂一帧的真实 dt，返回本帧实际跑的每一步结果。
     * dt<=0 不跑步；dt 超过 MAX_FRAME_DT 按 0.1 算；单帧最多跑
     * MAX_STEPS_PER_FRAME 步，跑满后仍有余量就把余量清零（防雪崩）。
     * 步进器已分出胜负时直接返回空数组，不再推进。
     */
    public frame(frameDt: number): StepOutcome[] {
        const dt = Math.min(Math.max(frameDt, 0), MAX_FRAME_DT);
        this.accumulator += dt;
        const outs: StepOutcome[] = [];
        let n = 0;
        while (this.accumulator >= FIXED_DT && n < MAX_STEPS_PER_FRAME && !this.stepper.isFinished) {
            outs.push(this.stepper.step(FIXED_DT));
            this.accumulator -= FIXED_DT;
            n++;
        }
        if (n >= MAX_STEPS_PER_FRAME && this.accumulator >= FIXED_DT) {
            // 长卡顿后追不上：丢弃余量。代价是这一帧的物理时间比真实时间少，
            // 但不会越欠越多；下一帧从干净状态重新累积。
            this.accumulator = 0;
        }
        return outs;
    }
}
