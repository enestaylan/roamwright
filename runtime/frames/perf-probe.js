/**
 * A page that measures itself: what a route is flown over, how a feature is switched off and on by turns, and how the frame times that
 * come of it are summed up in words. `rendering/measure/perf-probe.js` runs it.
 *
 * ```js
 * const told = formatTurnsResult([58, 60, 59], [52, 51, 53]); // without it, and with it
 * ```
 *
 * @level world
 * @need to measure what a feature costs by switching it off and on by turns
 * @module
 */

/** Default flight legs for the self-measuring route probe: `[label, heightAboveGroundM, speedMetersPerMs, direction, pitchRad]`. */
export const DEFAULT_PROBE_LEGS = [
  ['out at 65 m and 70 m a second', 65, 0.07, 1, -0.35],
  ['back the same way', 65, 0.07, -1, -0.35],
  ['out at 6 m and 25 m a second', 6, 0.025, 1, -0.08],
  ['back the same way', 6, 0.025, -1, -0.08],
];

/** Default preset property groups swapped from Low one at a time during `?probe=lows`. */
export const DEFAULT_LOW_GROUPS = [
  ['shadow'],
  ['grass'],
  ['treeDist', 'treeDensity', 'treeHi'],
  ['lodScale'],
  ['clouds'],
  ['crowd'],
  ['houses'],
  ['fx'],
];

/**
 * Returns the upper-middle element of a numeric array without mutating the input.
 *
 * @param {number[]} values
 * @returns {number}
 */
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[sorted.length >> 1];
}

/**
 * Formats the result of alternating turn-about FPS trials (`changed` vs `own`).
 *
 * @param {number[]} changed Frame-rate counts measured with the change active.
 * @param {number[]} own Frame-rate counts measured in the baseline state.
 * @returns {string}
 */
export function formatTurnsResult(changed, own) {
  return `${median(changed)} against ${median(own)} as it is (by turns: ${changed.join(' ')} against ${own.join(' ')})`;
}

/**
 * Stands the eye where `?at=` asked and keeps it there while the world settles: a world that opens a room or pocket of its own
 * may set its visitor down at the arrival after the probe first stood, and the probe would then measure the arrival instead.
 * Places at once, then again every `everyMs` until `ms` have passed.
 *
 * @param {{ setFly: (on: boolean) => void, placePlayer: (x: number, z: number, yaw: number) => void,
 *   player: { y: number, pitch: number }, space: { ground: (x: number, z: number) => number } }} world
 * @param {{ x: number, z: number, up: number, yaw: number, pitch: number }} stand From {@link parseStandAt}.
 * @param {(ms: number) => Promise<void>} wait
 * @param {number} ms How long the world settles.
 * @param {number} [everyMs=250]
 * @returns {Promise<void>}
 */
export async function holdStand(world, stand, wait, ms, everyMs = 250) {
  const place = () => {
    world.setFly(true);
    world.placePlayer(stand.x, stand.z, stand.yaw);
    world.player.y = world.space.ground(stand.x, stand.z) + stand.up;
    world.player.pitch = stand.pitch;
  };
  place();
  for (let left = ms; left > 0; left -= everyMs) {
    await wait(Math.min(everyMs, left));
    place();
  }
}

/**
 * Parses a `?at=x,z,up,yaw,pitch` query value into numeric placement coordinates.
 * Returns `null` when `asked` is empty.
 *
 * @param {string | null | undefined} asked
 * @returns {{ x: number, z: number, up: number, yaw: number, pitch: number } | null}
 */
export function parseStandAt(asked) {
  if (!asked) return null;
  const [x, z, up = 2, yaw = 0, pitch = 0] = asked.split(',').map(Number);
  return { x, z, up, yaw, pitch };
}

/**
 * Builds the trial list `[keys, values]` for `?probe=lows`. When `setParam` (e.g. `'treeHi:20;grass:18'`)
 * is given, each `key:number` pair becomes a single-key trial; otherwise each group in `defaultGroups`
 * pulls its values from `presets.low`.
 *
 * @param {string | null | undefined} setParam Optional semicolon-separated `key:value` overrides.
 * @param {{ low: Record<string, unknown> }} presets Preset table containing at least `low`.
 * @param {string[][]} [defaultGroups=DEFAULT_LOW_GROUPS] Preset key groups to test when `setParam` is empty.
 * @returns {Array<[string[], unknown[]]>}
 */
export function parseLowTrials(setParam, presets, defaultGroups = DEFAULT_LOW_GROUPS) {
  const asked = (setParam || '')
    .split(';')
    .filter(Boolean)
    .map(group =>
      group
        .split(',')
        .filter(Boolean)
        .map(pair => pair.split(':')),
    );
  return asked.length
    ? asked.map(entries => [entries.map(([key]) => key), entries.map(([, value]) => Number(value))])
    : defaultGroups.map(keys => [keys, keys.map(key => presets.low[key])]);
}

/**
 * Summarizes frame-interval gaps collected over one flown route leg.
 *
 * @param {string} name Leg label.
 * @param {number[]} gaps Inter-frame intervals in milliseconds.
 * @param {number} durationMs Total elapsed leg time in milliseconds.
 * @returns {string}
 */
export function summarizeRouteLeg(name, gaps, durationMs) {
  const over = ms => gaps.filter(gap => gap > ms).length;
  return (
    `${name}: ${Math.round((gaps.length * 1000) / durationMs)} frames a second, ${over(25)} stood over 25 ms, ${over(50)} over 50, ` +
    `${over(100)} over 100, the longest ${Math.round(Math.max(...gaps))} ms`
  );
}

/**
 * Creates a frame-rate sampler for self-measuring probes: counts displayed frames per second over a
 * fixed window (`shown`), measures with a feature temporarily disabled (`shownWithout`), and compares
 * two states by alternating turns (`byTurns`) so background machine load moves both sides equally.
 *
 * @param {object} options
 * @param {() => number} options.getFrame Returns the monotonically increasing rendered frame counter.
 * @param {(ms: number) => Promise<void>} [options.wait] Async sleep helper in milliseconds.
 * @param {() => number} [options.clock] Monotonic clock in milliseconds (defaults to `performance.now`).
 * @param {number} [options.loopMs=3000] Duration of each counted frame-rate window in milliseconds.
 * @param {number} [options.switchSettleMs=300] Delay after toggling a state before counting begins.
 * @param {number} [options.turns=4] Number of alternating pairs run by `byTurns`.
 * @returns {{ shown: () => Promise<number>, shownWithout: (off: () => void, back: () => void) => Promise<number>,
 *   byTurns: (change: () => void, back: () => void, settleMs?: number) => Promise<string> }}
 */
export function createFrameSampler({
  getFrame,
  wait = ms => new Promise(resolve => setTimeout(resolve, ms)),
  clock = () => performance.now(),
  loopMs = 3000,
  switchSettleMs = 300,
  turns = 4,
}) {
  async function shown() {
    await wait(switchSettleMs);
    const from = getFrame(),
      began = clock();
    await wait(loopMs);
    return Math.round(((getFrame() - from) * 1000) / (clock() - began));
  }

  async function shownWithout(off, back) {
    off();
    const frames = await shown();
    back();
    return frames;
  }

  async function byTurns(change, back, settleMs = 0) {
    const changed = [],
      own = [];
    for (let turn = 0; turn < turns; turn++) {
      change();
      await wait(settleMs);
      changed.push(await shown());
      back();
      await wait(settleMs);
      own.push(await shown());
    }
    return formatTurnsResult(changed, own);
  }

  return { shown, shownWithout, byTurns };
}

/**
 * Measures a complete scene without holding its preset or frame pacing. Five-second windows report frames shown against
 * the live scene clock, so a slow stretch cannot hide inside a whole-visit average. The returned summary also records any
 * preset and world-scale paths taken by automatic quality and steady-frame fitting.
 *
 * @param {object} options
 * @param {() => number} options.getFrame Returns the monotonically increasing rendered frame counter.
 * @param {() => { id: string, seconds: number, active: boolean } | null} options.getScene Reads the live scene. An ending
 *   scene stays available with `active: false` until its final sample has been recorded.
 * @param {() => string} options.getQuality Returns the active quality preset's name.
 * @param {() => number} options.getWorldScale Returns the world's current draw scale inside the picture.
 * @param {(kind: string, text: string) => void} options.noteLog Diagnostic log writer.
 * @param {(ms: number) => Promise<void>} [options.wait] Async sleep helper.
 * @param {() => number} [options.clock] Monotonic clock in milliseconds.
 * @param {number} [options.windowMs=5000] Duration of each reported frame-rate window.
 * @param {number} [options.sampleMs=100] How often scene completion and fitting changes are sampled.
 * @returns {Promise<{ id: string, fps: number, seconds: number, windows: Array<object>, slowest: object,
 *   presets: string[], worldScales: number[] }>} The measured playback and its slowest complete window.
 */
export async function measureScenePlayback({
  getFrame,
  getScene,
  getQuality,
  getWorldScale,
  noteLog,
  wait = ms => new Promise(resolve => setTimeout(resolve, ms)),
  clock = () => performance.now(),
  windowMs = 5000,
  sampleMs = 100,
}) {
  let scene = null;
  while (!scene?.active) {
    scene = getScene();
    if (!scene?.active) await wait(sampleMs);
  }

  const id = scene.id,
    firstSeconds = scene.seconds,
    windows = [],
    presets = [],
    worldScales = [];
  let last = scene,
    windowBegan = clock(),
    windowFrom = getFrame(),
    windowFromSeconds = firstSeconds;

  while (true) {
    await wait(sampleMs);
    const current = getScene();
    if (current) last = current;
    const now = clock(),
      elapsed = now - windowBegan,
      preset = getQuality(),
      worldScale = getWorldScale();
    if (presets[presets.length - 1] !== preset) presets.push(preset);
    if (worldScales[worldScales.length - 1] !== worldScale) worldScales.push(worldScale);
    if (elapsed < windowMs && current?.active) continue;

    const frames = getFrame() - windowFrom,
      seconds = current?.seconds ?? last.seconds,
      window = {
        from: windowFromSeconds,
        to: seconds,
        ms: elapsed,
        frames,
        fps: (frames * 1000) / elapsed,
        preset,
        worldScale,
      };
    windows.push(window);
    noteLog(
      'note',
      `probe scene ${id} ${window.from.toFixed(1)}-${window.to.toFixed(1)}s: ${window.fps.toFixed(1)} FPS over ${(elapsed / 1000).toFixed(1)}s at ${preset}, world ${worldScale.toFixed(2)}`,
    );
    if (!current?.active) break;
    windowBegan = now;
    windowFrom = getFrame();
    windowFromSeconds = seconds;
  }

  let frames = 0,
    totalMs = 0;
  for (const window of windows) {
    frames += window.frames;
    totalMs += window.ms;
  }
  const complete = windows.filter(window => window.ms >= windowMs * 0.9),
    slowest = (complete.length ? complete : windows).reduce((worst, window) => (window.fps < worst.fps ? window : worst)),
    fps = (frames * 1000) / totalMs;
  noteLog(
    'note',
    `probe scene ${id} whole: ${fps.toFixed(1)} FPS over ${(totalMs / 1000).toFixed(1)}s wall, scene ${firstSeconds.toFixed(1)}-${last.seconds.toFixed(1)}s; slowest ${slowest.from.toFixed(1)}-${slowest.to.toFixed(1)}s at ${slowest.fps.toFixed(1)} FPS; presets ${presets.join(' > ')}; world scales ${worldScales.map(scale => scale.toFixed(2)).join(' > ')}`,
  );
  return { id, fps, seconds: last.seconds - firstSeconds, windows, slowest, presets, worldScales };
}

/** Milliseconds a frame may stand over before it is counted: one refresh and a little, a refresh and a half, two refreshes. */
export const HELD_OVER_MS = [20, 25, 34];

/**
 * Summarizes the frames a stall recorder saw (`rendering/measure/frame-stalls.js`): the median frame and its parts, the longest the
 * thread was held after a frame's script, and how many frames stood over each of `heldOver`.
 *
 * @param {object} samples The first `count` entries of each array are one frame's numbers, in milliseconds.
 * @param {number} samples.count Frames recorded.
 * @param {ArrayLike<number>} samples.intervals How long each frame stood, from its time to the next frame's.
 * @param {ArrayLike<number>} samples.befores The longest the thread was held right before each frame's callbacks began.
 * @param {ArrayLike<number>} samples.scripts The page's script's time in each frame.
 * @param {ArrayLike<number>} samples.holds The longest the thread's timers waited after each frame's script, by work that is not the script.
 * @param {ArrayLike<number>} [samples.messageHolds] The longest its messages waited (`rendering/measure/frame-stalls.js`): where these are
 *   short and the timers' waits long, the thread was free and the browser held its timers back. Counted as the hold where given.
 * @param {number[]} [heldOver=HELD_OVER_MS] Lengths in milliseconds a frame is counted over.
 * @returns {{ frames: number, interval: number, before: number, script: number, hold: number, messageHold: number | null, longest: number,
 *   free: number, over: number[] }} The medians in milliseconds (`free`: the part of the median frame the thread was neither scripting nor
 *   held by the shorter ask), `messageHold` null where no messages were recorded, and `over`, one count for each of `heldOver`;
 *   all zero where no frame was recorded.
 */
export function summarizeFrameStalls({ count, intervals, befores, scripts, holds, messageHolds }, heldOver = HELD_OVER_MS) {
  const empty = {
    frames: 0,
    interval: 0,
    before: 0,
    script: 0,
    hold: 0,
    messageHold: null,
    longest: 0,
    free: 0,
    over: heldOver.map(() => 0),
  };
  if (!count) return empty;
  const part = values => median(values.slice(0, count)),
    interval = part(intervals),
    before = part(befores),
    script = part(scripts),
    hold = part(holds),
    messageHold = messageHolds ? part(messageHolds) : null;
  let longest = 0;
  for (let i = 0; i < count; i++) longest = Math.max(longest, holds[i], messageHolds?.[i] ?? 0);
  return {
    frames: count,
    interval,
    before,
    script,
    hold,
    messageHold,
    longest,
    free: Math.max(0, interval - before - script - Math.min(hold, messageHold ?? hold)),
    over: heldOver.map(ms => {
      let frames = 0;
      for (let i = 0; i < count; i++) if (intervals[i] > ms) frames++;
      return frames;
    }),
  };
}

/**
 * Describes a frame summary (`summarizeFrameStalls`) in words.
 *
 * @param {ReturnType<typeof summarizeFrameStalls>} summary The medians and counts of recorded frames.
 * @param {number[]} [heldOver=HELD_OVER_MS] The lengths its `over` counts were taken over.
 * @returns {string}
 */
export function formatFrameStalls(summary, heldOver = HELD_OVER_MS) {
  const one = ms => ms.toFixed(1);
  const over = heldOver.map((ms, at) => `${ms} ms: ${summary.over[at]}`).join(', ');
  return (
    `${summary.frames} frames; a frame stands ${one(summary.interval)} ms: the thread held before its callbacks ${one(summary.before)} ms, ` +
    `the script in them ${one(summary.script)} ms, the thread held after them ${one(summary.hold)} ms by its timers` +
    `${summary.messageHold === null ? '' : `, ${one(summary.messageHold)} ms by its messages`} (at most ${one(summary.longest)}), ` +
    `free ${one(summary.free)} ms; standing over ${over}`
  );
}

/**
 * One change to a running world, tried by turns with the world as it is while everything else is held still.
 *
 * @param {object} options
 * @param {() => boolean} options.isReady Whether the visitor is in the world; waited for.
 * @param {(held: boolean) => void} options.hold Keeps the page from fitting its quality and its pace meanwhile.
 * @param {() => void} options.change
 * @param {() => void} options.back
 * @param {() => number} options.getFrame Frames shown so far.
 * @param {number} [options.settleMs=12000] Before the first turn.
 * @param {number} [options.switchMs=4000] After each change, before frames are counted: programs may be compiled anew.
 * @param {(ms: number) => Promise<void>} [options.wait]
 * @returns {Promise<string>} The frames shown each way, as `formatTurnsResult` writes them.
 */
export async function tryByTurns({ isReady, hold, change, back, getFrame, settleMs = 12000, switchMs = 4000, wait = sleep }) {
  while (!isReady()) await wait(250);
  hold(true);
  try {
    await wait(settleMs);
    return await createFrameSampler({ getFrame, wait }).byTurns(change, back, switchMs);
  } finally {
    back();
    hold(false);
  }
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Brings a scene to a later second by steps nobody sees, a slice at a time, so that the page goes on answering.
 *
 * @param {object} options
 * @param {() => number} options.at The scene's second now.
 * @param {number} options.until The second to reach.
 * @param {() => boolean} options.isPlaying False once the scene has ended, which ends the search too.
 * @param {(seconds: number) => void} options.step
 * @param {number} [options.longest=0.05] Seconds of one step at the most.
 * @param {number} [options.sliceMs=22] Milliseconds of steps between two breaths of the page.
 * @returns {Promise<boolean>} Whether it moved at all and still plays.
 */
export async function stepUntil({ at, until, isPlaying, step, longest = 0.05, sliceMs = 22 }) {
  const start = at();
  let began = performance.now();
  while (isPlaying() && until - at() > 0.0001) {
    step(Math.min(longest, until - at()));
    if (performance.now() - began <= sliceMs) continue;
    await sleep(0);
    began = performance.now();
  }
  return at() > start && isPlaying();
}
