/**
 * Seeking a scripted scene to any second, forward or back, so that it lands on the state playing would have reached there.
 *
 * A scene's state is partly a function of its clock (which cues are due, which caption shows, where the camera track stands)
 * and partly integrated frame by frame (a walk, a fight, a tween, the hour gliding, particles). The first is read off the
 * clock by the host once it is set; the second cannot be, so a seek steps the host's own world update on in fixed steps,
 * with nothing drawn: forward from where the scene stands, or, going back, from its first second after the host restages it.
 * Played at the same fixed step, the scene passes through the very states a seek lands on.
 *
 * Pure runtime module: no Three.js, no DOM. The host owns its clock, its update and what "restage" puts back.
 *
 * ```js
 * const { restage, steps } = planSceneSeek(12, 4, 60); // back from the twelfth second to the fourth
 * ```
 *
 * @level world
 * @need to jump to any second of a film, forward or back
 * @module
 */

/** The fixed step a seek advances the world by, in seconds (one 60 Hz frame, so springs and timers match play). */
export const SEEK_STEP = 1 / 60;

const EPSILON = 1e-6;

/**
 * Clamps a wanted second into the scene: no earlier than its start, and `endMargin` short of its end, so a host that ends a
 * scene on reaching its length lands on its last moment rather than past it.
 * @param {number} target Wanted second.
 * @param {number} duration The scene's length in seconds.
 * @param {number} [endMargin=0] Seconds short of the end a seek stops at.
 * @returns {number}
 */
export function clampSeekTarget(target, duration, endMargin = 0) {
  const last = Math.max(0, duration - endMargin);
  return Math.min(Math.max(0, Number.isFinite(target) ? target : 0), last);
}

/**
 * How a seek from `now` to `target` is made: whether the scene is restaged first (the target lies before now), the second the
 * stepping starts from, the second it lands on, and how many fixed steps it takes (the last may be shorter, to land exactly).
 * @param {number} now The scene's current second.
 * @param {number} target Wanted second.
 * @param {number} duration The scene's length in seconds.
 * @param {{ step?: number, endMargin?: number }} [options]
 * @returns {{ restage: boolean, from: number, to: number, steps: number }}
 */
export function planSceneSeek(now, target, duration, { step = SEEK_STEP, endMargin = 0 } = {}) {
  const to = clampSeekTarget(target, duration, endMargin),
    restage = to < now - EPSILON,
    from = restage ? 0 : now;
  return { restage, from, to, steps: Math.max(0, Math.ceil((to - from) / step - EPSILON)) };
}

/**
 * Formats seconds as a player's clock: `m:ss` (`h:mm:ss` from an hour).
 * @param {number} seconds
 * @returns {string}
 */
export function formatSceneTime(seconds) {
  const whole = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0)),
    restSeconds = whole % 60,
    minutes = Math.floor(whole / 60) % 60,
    hours = Math.floor(whole / 3600),
    ss = restSeconds < 10 ? '0' + restSeconds : '' + restSeconds;
  if (!hours) return minutes + ':' + ss;
  return hours + ':' + (minutes < 10 ? '0' + minutes : minutes) + ':' + ss;
}

const nextTask = () => new Promise(resolve => setTimeout(resolve, 0));
const wallClock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * Makes a seeker for one scene player. A seek runs the host's world update in fixed steps until the scene's clock reaches
 * the wanted second, yielding every `sliceMs` so the page stays responsive (the host keeps the picture covered meanwhile).
 * A seek asked for while one runs takes its place: the running one stops at its next step and the newest target is sought
 * from wherever the scene then stands (restaging again if that lies behind).
 *
 * @param {object} options
 * @param {() => number} options.now The scene's current second.
 * @param {() => number} options.duration The scene's length in seconds.
 * @param {() => (void | Promise<void>)} options.restage Puts the scene back to its first second (its clock at 0), as when it
 *   began: cast where the script sets them, everything its steps changed undone.
 * @param {(dt: number, intermediate: boolean) => void} options.advance Runs one world update, including the scene clock.
 *   Intermediate steps may defer display-only poses. The landing and its preceding step always prepare them, so a renderer
 *   alternating pose rows has both frames.
 * @param {() => boolean} [options.alive] False once the scene is over (ended, left): the seek stops.
 * @param {number} [options.step=SEEK_STEP] Fixed step in seconds.
 * @param {number} [options.endMargin=0] Seconds short of the end a seek stops at (see `clampSeekTarget`).
 * @param {number} [options.sliceMs=12] Milliseconds of stepping between two yields.
 * @param {() => Promise<void>} [options.yieldSlice] Yields to the page between slices (a macrotask by default).
 * @param {() => number} [options.clock] Milliseconds, for the slices (`performance.now` by default).
 * @returns {{ seek: (target: number) => Promise<boolean>, cancel: () => void, readonly busy: boolean,
 *   readonly target: number | null }} `seek` resolves true once the scene stands at the last target asked for, false if it
 *   was cancelled or the scene ended first.
 */
export function createSceneSeek({
  now,
  duration,
  restage,
  advance,
  alive = () => true,
  step = SEEK_STEP,
  endMargin = 0,
  sliceMs = 12,
  yieldSlice = nextTask,
  clock = wallClock,
}) {
  if (!(step > 0)) throw new Error('createSceneSeek: step must be positive');
  // `looping` is true from the moment a run starts until it returns, set and cleared synchronously: a run whose target lies
  // within one slice finishes before `seek` even returns, and a second seek in the same task must start a run of its own
  // rather than join the finished one's promise (whose settling callbacks have not run yet) and be lost.
  let wanted = null,
    landing = null,
    looping = false,
    running = null,
    cancelled = false;

  async function run() {
    looping = true;
    try {
      let began = clock(),
        intermediate = false;
      while (wanted !== null) {
        const to = clampSeekTarget(wanted, duration(), endMargin);
        wanted = null;
        landing = to;
        // A retarget can land exactly where a slice yielded, or just one step later. Rebuild both poses in that case.
        if (to < now() - EPSILON || (intermediate && to <= now() + step + EPSILON)) {
          await restage();
          intermediate = false;
        }
        // Compute ticks from the origin. Summing SEEK_STEP repeatedly can leave a cue or a cut one frame late.
        const rate = 1 / step,
          origin = now() * rate;
        let tick = 0;
        while (wanted === null && !cancelled && alive()) {
          const left = to - now();
          if (left <= EPSILON) break;
          const before = now();
          intermediate = left > 2 * step + EPSILON;
          advance(left <= step + EPSILON ? left : (origin + ++tick) / rate - before, intermediate);
          if (!(now() > before)) return false; // the clock no longer moves (the scene ended under the seek)
          if (clock() - began > sliceMs) {
            await yieldSlice();
            began = clock();
          }
        }
        if (cancelled || !alive()) return false;
      }
      return true;
    } finally {
      looping = false;
      landing = null;
    }
  }

  return {
    seek(target) {
      wanted = target;
      cancelled = false;
      if (!looping) running = run();
      return running;
    },
    cancel() {
      wanted = null;
      cancelled = true;
    },
    get busy() {
      return looping;
    },
    get target() {
      return wanted ?? landing;
    },
  };
}
