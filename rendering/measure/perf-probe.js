/**
 * Lets a page measure itself, when its address asks for it, on a device no tool can be attached to; what it finds is logged.
 *
 * ```js
 * let shown = 0; // counted by the page's own loop
 * const loop = setInterval(() => shown++, 16);
 * await runSelfProbe({
 *   query: new URLSearchParams('probe=count'), // the page's address
 *   state: { mode: 'play', quality: 'high' },
 *   getFrame: () => shown,
 *   post: { on: true },
 *   noteLog: (kind, text) => console.log(text), // "probe at high, through the passes: 60 60 60 frames shown"
 *   ...{ holdQuality() {}, holdPace() {} }, // keep the preset and the pace while it counts
 *   ...{ settleMs: 0, loopMs: 40 }, // 12 seconds, and 3, unless said
 * });
 * clearInterval(loop);
 * ```
 *
 * @level world
 * @need a page that measures itself on a phone, or wherever no tool reaches
 * @module
 */
import { createFrameBurst } from './frame-burst.js';
import {
  DEFAULT_LOW_GROUPS,
  DEFAULT_PROBE_LEGS,
  createFrameSampler,
  measureScenePlayback,
  holdStand,
  parseStandAt,
} from '../../runtime/frames/perf-probe.js';
import { PROBE_MODES } from './perf-probe-modes.js';
import { measureWholeView } from './perf-probe-view.js';
import { inHeldLight, runOwnTrial } from '../../runtime/frames/probe-world.js';
import { flyProbeRoute } from './probe-route.js';

const missing = (asked, lacks) => () => {
  throw new Error(`${asked} was requested without a scene ${lacks}`);
};
// What is not said, and the times of a measurement in milliseconds.
const DEFAULTS = {
  fxScene: null,
  hudElement: () => null,
  getScene: () => null,
  seekScene: async () => missing('sceneAt', 'seeker')(),
  holdScene: missing('still', 'holder'),
  groundDefineCuts: [],
  lowGroups: DEFAULT_LOW_GROUPS,
  routeLegs: DEFAULT_PROBE_LEGS,
  wait: ms => new Promise(resolve => setTimeout(resolve, ms)),
  clock: () => performance.now(),
  nextFrame: () => new Promise(requestAnimationFrame),
  settleMs: 12000,
  loopMs: 3000,
  rebuiltMs: 2000,
  recompiledMs: 35000,
  turns: 4,
  fitSeconds: 8,
  stallMs: 8000,
};

/**
 * Measures the page as its address asks (`?probe=<name>`) and writes the frames shown into the log. Without a name the whole view is
 * measured, part by part (`perf-probe-view.js`); `route` flies the legs of a route, `scene` counts while a film plays (`held` keeps the
 * preset and the scale), a name of `trials` tries a change of the world's own, and the others are those of `PROBE_MODES`.
 *
 * More of the address: `turns` for how often two are compared, `cuts` for `meshmaterial`, `vertices` (`census` skips the trials) and
 * `density` (`simplify,frustum`), `trials=static,snapshot,cache` for `draws` (a control is always among them), `only` for `families`.
 *
 * @param {object} options
 * @param {{ get: (name: string) => string | null }} options.query Opening URL query parameters (`URLSearchParams`).
 * @param {{ mode: string, quality: string, measuring?: boolean }} options.state Live engine state.
 * @param {() => number} options.getFrame Counts drawn frames, excluding simulation steps during a seek.
 * @param {THREE.Scene} options.scene Active world scene.
 * @param {THREE.Scene|null} [options.fxScene=null] Optional separate effects/particles scene.
 * @param {THREE.Camera} options.camera Active view camera.
 * @param {THREE.WebGLRenderer} options.renderer Active renderer.
 * @param {object} options.post Post-processing state (`on`, `samples`, `taa`, `scale`, `bloom`, `aoScene`).
 * @param {(on: boolean, samples: number, taa: boolean) => void} options.setPost Rebuilds the post-processing pipeline.
 * @param {object} options.mirror Planar reflection state (`off`, `cam`, `rt`).
 * @param {Record<string, unknown>} options.quality Active preset figures (`mirror`, `worldLeast`).
 * @param {Record<string, Record<string, unknown>>} options.presets Preset definitions (`low`, `medium`, `high`).
 * @param {(name: string) => void} options.applyQuality Applies a named quality preset.
 * @param {(size: number) => void} [options.setFarShadow] Updates far shadow map resolution when `farShadow` is probed.
 * @param {() => number | null} options.cardTime Returns last GPU frame time from quality fit (ms) or `null`.
 * @param {(held: boolean) => void} options.holdQuality Locks or releases automatic quality fitting.
 * @param {(held: boolean) => void} options.holdPace Locks or releases adaptive frame pacing.
 * @param {(w: number, h?: number, pr?: number) => void} options.holdSize Locks or releases viewport size.
 * @param {() => void} options.resize Applies viewport / post-processing sizing.
 * @param {() => number} options.viewportWidth Current viewport width in CSS pixels.
 * @param {() => number} options.viewportHeight Current viewport height in CSS pixels.
 * @param {(kind: string, text: string) => void} options.noteLog Diagnostic log writer.
 * @param {() => HTMLElement | null} [options.hudElement] Returns the HUD root element toggled during the full probe.
 * @param {() => { player: { y: number, pitch: number }, space: { ground: (x: number, z: number) => number }, setFly: (on: boolean) => void, placePlayer: (x: number, z: number, yaw: number) => void }} options.getWorld Returns live player/space placement helpers.
 * @param {() => { id: string, seconds: number, active: boolean } | null} [options.getScene] Reads the live scene for `?probe=scene` and `sceneAt=<seconds>`.
 * @param {(seconds: number) => Promise<void>} [options.seekScene] Fast-steps the scene to a requested second while yielding to the page.
 * @param {(held: boolean) => void} [options.holdScene] Holds the scene at its beat, or lets it play on, for `sceneAt` with `still`.
 * @param {(observe: Function) => Function} [options.observeReplies] Subscribe to pool replies during the burst probe.
 * @param {(frames?: number) => Promise<{ ms: number, cpu: number, update: number, draw: number, calls: number, tris: number, px: string }>} options.bench Back-to-back GPU-fenced frame benchmark.
 * @param {Array<[string, string, string]>} [options.groundDefineCuts=[]] Optional `[defineName, cacheKey, label]` tuples for ground shader breakdown.
 * @param {Record<string, { words: string, change: () => void, back: () => void, end?: () => void }>} [options.trials={}] Changes of the world's own, each tried
 *   by turns under `?probe=<name>`: `words` say in the log what the change is.
 * @param {{ flow: boolean } | null} [options.air=null] The sky's figures, whose hour is held still in the trials that take minutes.
 * @param {string[][]} [options.lowGroups=DEFAULT_LOW_GROUPS] Preset key groups swapped during `?probe=lows`.
 * @param {Array<[string, number, number, number, number]>} [options.routeLegs=DEFAULT_PROBE_LEGS] Legs for `?probe=route`.
 * @param {(ms: number) => Promise<void>} [options.wait] Async sleep helper in milliseconds.
 * @param {() => number} [options.clock] Monotonic clock in milliseconds.
 * @param {() => Promise<number>} [options.nextFrame] Animation-frame awaiter.
 * @param {number} [options.settleMs=12000] Initial world settle wait in milliseconds.
 * @param {number} [options.loopMs=3000] Counting window per FPS sample in milliseconds.
 * @param {number} [options.rebuiltMs=2000] Settle wait after rebuilding a shader/pipeline in milliseconds.
 * @param {number} [options.recompiledMs=35000] Settle wait after recompiling all lit shaders in milliseconds.
 * @param {number} [options.turns=4] Turn-about pair count.
 * @param {number} [options.fitSeconds=8] Seconds to sample `cardTime` alongside displayed FPS at the end of the full probe.
 * @param {number} [options.stallMs=8000] Milliseconds of frames kept for each phase of the `stalls` mode.
 * @returns {Promise<void>}
 */
export function runSelfProbe(options) {
  const { query, trials = {}, air = null } = options,
    mode = query.get('probe');
  if (Object.hasOwn(trials, mode ?? '')) return runOwnTrial(trials[mode], options);
  return inHeldLight(air, mode, () => measurePage(options));
}

async function measurePage(options) {
  const given = Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined)),
    tools = { ...DEFAULTS, ...given },
    { query, state, getFrame, renderer, holdQuality, holdPace, holdScene, noteLog, observeReplies, wait, clock, loopMs, turns } = tools,
    mode = query.get('probe'),
    ownTurns = Number(query.get('turns')),
    sceneAt = secondAsked(query),
    isStill = sceneAt !== null && query.get('still') !== null,
    hold = isHeld => {
      holdQuality(isHeld);
      holdPace(isHeld);
    },
    burst = () => createFrameBurst({ renderer, noteLog, observeReplies, measureFence: query.has('fence') });
  tools.sampler = createFrameSampler({ getFrame, wait, clock, loopMs, turns: ownTurns > 0 ? ownTurns : turns });
  tools.note = text => noteLog('note', `probe at ${state.quality}${text}`);
  tools.release = () => {
    if (isStill) holdScene(false);
    hold(false);
  };
  if (mode === 'scene') return countPlayback(tools, hold);

  const isThere = () => (sceneAt === null ? state.mode === 'play' : tools.getScene()?.active);
  while (!isThere()) await wait(sceneAt === null ? 250 : 100);
  if (mode === 'route') return flyRoute(tools, query.has('burst') ? burst() : null);

  if (mode === 'burst') burst();
  hold(true);
  await settle(tools, { mode, sceneAt, isStill });
  if (!mode) return measureWholeView(tools);
  await PROBE_MODES[mode]?.(tools);
  tools.release();
}

// The second of a film the address asks for, or null.
function secondAsked(query) {
  const text = query.get('sceneAt'),
    second = text === null ? null : Number(text);
  if (second !== null && !(Number.isFinite(second) && second >= 0)) throw new Error(`Invalid sceneAt: ${text}`);
  return second;
}

async function countPlayback({ query, state, getFrame, getScene, post, noteLog, wait, clock }, hold) {
  // `held`: the preset and the world's scale are kept where the page opened, so each window shows what that preset costs at that beat, not
  // what the fit made of it
  const isHeld = query.get('held') !== null;
  if (isHeld) hold(true);
  try {
    await measureScenePlayback({
      ...{ getFrame, getScene, noteLog, wait, clock },
      getQuality: () => state.quality,
      getWorldScale: () => post.scale,
    });
  } finally {
    if (isHeld) hold(false);
  }
}

async function flyRoute({ camera, getWorld, routeLegs, wait, nextFrame, settleMs, note }, burst) {
  await wait(settleMs);
  const { player, space, setFly, placePlayer } = getWorld(),
    legs = await flyProbeRoute({
      ...{ camera, player, setFly, placePlayer, wait, nextFrame },
      ground: (x, z) => space.ground(x, z),
      legs: routeLegs,
    }).finally(() => burst?.stop());
  for (const leg of legs) note(`, flown ${leg}`);
}

// Brings the page to what is measured, and lets it come to rest there. A still film is held at `sceneAt` itself, so that every turn sees the
// same beat; one that plays on is wound to a little before, and reaches it as the page has settled.
async function settle(
  { query, getWorld, getFrame, seekScene, holdScene, noteLog, wait, clock, settleMs, loopMs },
  { mode, sceneAt, isStill },
) {
  const began = clock();
  if (isStill) {
    await seekScene(sceneAt);
    holdScene(true);
  } else if (sceneAt !== null) await seekScene(Math.max(0, sceneAt - settleMs / 1000));
  // stood again through the settling, so a room or pocket that sets its visitor down at its arrival later does not take the eye back
  const stand = parseStandAt(query.get('at'));
  if (stand) return holdStand(getWorld(), stand, wait, settleMs);
  if (!isStill || mode !== 'count' || settleMs < loopMs) return wait(settleMs);
  // the very first draw after the seek counts too; the settled samples keep their usual times
  const landed = clock(),
    from = getFrame();
  await wait(loopMs);
  const elapsed = clock() - landed,
    fps = ((getFrame() - from) * 1000) / elapsed;
  noteLog(
    'note',
    `probe seek to ${sceneAt}s took ${Math.round(landed - began)} ms, first ${(elapsed / 1000).toFixed(1)}s at ${fps.toFixed(1)} FPS`,
  );
  return wait(Math.max(0, settleMs - (clock() - landed)));
}
