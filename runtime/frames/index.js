/** The frame loop, and work shared out so that no frame waits: pacing, budgets, long work in steps, what is measured: what `roamwright` gives of them. @module */

export { ARRIVAL_AWAY, defersFarShadow, defersSky, drawnInArrival, fitsQuarters, movesPeople } from './arrival-frames.js';
export { createNextTask } from './next-task.js';
export { atOnce, inBreaths, isWork, overFrames } from './in-steps.js';
export { createSteadyFrames } from './steady-frames.js';
export { MOST_FRAMES, createFrameCap } from './frame-cap.js';
export { createFrameLoop, runFramesWhile } from './frame-loop.js';
export { createWorldLoop } from './world-loop.js';
export { whenIdle } from './when-idle.js';
export { until } from './wait-until.js';
export { createFramePacingMonitor } from './frame-pacing.js';
export { createPerfWatch, formatLongFrameAttribution, formatLongFrameMessage } from './perf-watch.js';
export { createPerfBoxState, formatPerfBoxLines } from './perf-box-text.js';
export { HELD_OVER_MS, createFrameSampler, formatFrameStalls, measureScenePlayback, summarizeFrameStalls } from './perf-probe.js';
export { createProbeFilm } from './probe-world.js';
export { updateNearGroups } from './detail-range.js';
export { listTogether } from './listed-together.js';
export { isFarForm, noteFarForm, noteStanding, standingCopies, standsUnseen } from './detail-forms.js';
export { createFrameBudget } from './frame-budget.js';
export { unpaced } from './unpaced-budget.js';
export { nextFrame, nextFrameOrTurn, painted, watchFrames } from './frame-yield.js';
export { createGpuTiming } from './gpu-timing.js';
