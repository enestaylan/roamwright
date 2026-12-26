/**
 * Holds an even rate of frames on a device that cannot always keep up: an even 30 looks smoother than an uneven 45.
 *
 * ```js
 * let scale = 1;
 * const steady = createSteadyFrames({
 *   ownScale: () => 1,
 *   leastScale: () => 0.7,
 *   setScale: to => (scale = to), // the world is drawn smaller inside the same picture
 *   judged: () => true,
 * });
 * if (steady.frame(performance.now())) console.log('this refresh is drawn'); // asked at each refresh
 * ```
 *
 * @level page
 * @need an even rate of frames on a device that cannot always keep up
 * @module
 */

/**
 * Steady frames for a device that cannot always draw a view within one refresh of its screen. Such a device shows the view at
 * an uneven rate, some frames standing one refresh and some two, and that unevenness is what reads as stutter. Two things are
 * done about it, in this order, and neither changes what is in the picture:
 *
 * - The world is drawn smaller inside the picture and upscaled to it, a step at a time down to the preset's least, where the
 *   full rate is only a little short: pixels are the one cost that can be given up in the middle of a visit with nothing
 *   appearing or going. It is drawn larger again a step at a time, after a delay and taken back if the rate does not hold. A preset can
 *   try a larger step sooner after a passing load, then take successive steps while the full rate holds.
 * - Where even the least world shows fewer than `uneven` frames a second, every other refresh is drawn: the same view at an even
 *   half rate, every frame standing two refreshes, reads as smooth. Every refresh is tried again after a while, and kept
 *   when the measured rate reaches `kept`.
 *
 * Each try that fails waits longer before the next, so that a heavy place is not tried over and over. A quality fit goes on
 * choosing the preset; it is kept from stepping down (`holdFit`) while a smaller world can still mend the rate, and, where the world
 * was drawn smaller already, while frames are short but not uneven, since a step down thins the picture at a stroke. A preset
 * without a smaller world has nothing else to give: the fit judges it at once.
 *
 * The thresholds' defaults are for a screen that refreshes sixty times a second. Nothing is allocated in `frame`.
 *
 * @param {object} options
 * @param {() => number} options.ownScale The share of each side the preset in use draws the world at (1: whole).
 * @param {() => number} options.leastScale The least share the world may be drawn at under it (its own: no smaller world).
 * @param {(scale: number) => void} options.setScale Draws the world at this share of each side from now on.
 * @param {(kind: string) => boolean} options.judged Whether frames are judged in this mode (`mode()`): while the world is
 *   played, not behind a menu or a loading bar.
 * @param {() => string} [options.mode] A name for what the page is showing; a change of it gives the page time to settle.
 * @param {() => boolean} [options.active] Whether any of this is done (a caller turns it on for the devices that need it).
 * @param {(held: boolean) => void} [options.holdFit] Keeps a quality fit from stepping the preset down, or frees it.
 * @param {(what: 'scale' | 'halved' | 'full', scale: number, shown: number) => void} [options.note] Told when the world's size
 *   was changed, the rate was halved, or the full rate came back: the share now drawn, and the frames shown in the last second.
 * @param {() => number} [options.clock] Milliseconds, as `frame` is given them.
 * @param {number} [options.short=56] Fewer frames than this shown in a second do not hold the full rate.
 * @param {number} [options.uneven=48] Fewer than this are too uneven to leave: the least world at once, then the half rate.
 * @param {number} [options.kept=54] A try at every refresh is kept only if it shows this many.
 * @param {number} [options.full=59] The full rate is held where this many are shown.
 * @param {number} [options.fullSeconds=5] Such seconds in a row before the world is tried a step larger.
 * @param {number} [options.slowSeconds=2] Seconds in a row under `short` before the world shrinks, and under `uneven` before the
 *   rate is halved.
 * @param {number} [options.trialSeconds=2] Seconds a try at every refresh, or at a larger world, must hold to be kept.
 * @param {number[]} [options.retryMs] How long the halved rate, or the smaller world after a larger one failed, stands before
 *   each next try.
 * @param {() => { kept?: number, fullSeconds?: number, retryMs?: number[], growMs?: number, nextGrowMs?: number } | undefined}
 *   [options.getRecovery] Optional settings for the current preset, read at startup and on preset changes. `growMs` delays
 *   the first try larger after shrinking, and `nextGrowMs` delays the next step after a success. Both default to `retryMs[0]`.
 * @param {number} [options.step=0.05] The share of each side the world gives up or takes back at a time.
 * @param {number} [options.stepSettleMs=1500] Frames are not judged this long after the world's size was changed here.
 * @param {number} [options.settleMs=6000] Nor this long after the mode, the preset or the picture's size changes.
 * @param {number} [options.halfGapMs=29] At the halved rate a frame is drawn once this long has gone by since the last.
 * @param {number} [options.awayMs=500] A gap this long between frames is a page that was not shown.
 * @returns {{ frame: (now: number) => boolean, hold: (held: boolean) => void, presetChanged: () => void, resized: () => void,
 *   pace: object }} `pace` is its state, to read: `halved`, `scale` (0 while the preset's own).
 */
export function createSteadyFrames({
  ownScale,
  leastScale,
  setScale,
  judged,
  mode = () => '',
  active = () => true,
  holdFit = () => {},
  note = () => {},
  clock = () => performance.now(),
  short = 56,
  uneven = 48,
  kept = 54,
  full = 59,
  fullSeconds = 5,
  slowSeconds = 2,
  trialSeconds = 2,
  retryMs = [20000, 45000, 120000, 300000],
  getRecovery,
  step = 0.05,
  stepSettleMs = 1500,
  settleMs = 6000,
  halfGapMs = 29,
  awayMs = 500,
}) {
  function readRecovery() {
    return { kept, fullSeconds, retryMs, ...getRecovery?.() };
  }
  let recovery = readRecovery();
  const pace = {
    halved: false,
    drawnAt: 0, // when the last frame was drawn
    mode: '', // the mode the frames are being judged in
    from: 0, // when the second being counted began
    frames: 0, // and the frames drawn in it
    slow: 0, // seconds in a row under uneven (under `kept`, during a try)
    short: 0, // seconds in a row under short
    full: 0, // seconds in a row at full or over
    fitHeld: false, // the quality fit is kept from stepping the preset down (see fitFollows)
    scale: 0, // the share of each side the world is drawn at, where it is not the preset's own
    grown: 0, // seconds left of a try at a larger world
    grows: 0, // such tries that have failed in a row
    growAt: 0,
    sizing: false, // the world's size is being changed here
    trial: 0, // seconds left of a try at every refresh
    tries: 0, // tries that have failed in a row
    retryAt: 0,
    settledAt: 0,
    held: false, // a measurement wants every refresh drawn (`hold`)
  };
  function settle(now = clock(), ms = settleMs) {
    pace.settledAt = now + ms;
    pace.from = 0;
    pace.slow = pace.short = pace.full = 0;
  }
  /** A preset newly applied draws the world at its own size, and is tried at every refresh. */
  function presetChanged() {
    recovery = readRecovery();
    pace.scale = pace.grown = pace.grows = 0;
    pace.halved = false;
    pace.trial = pace.tries = 0;
    settle();
  }
  /** The picture's size was changed by someone else: its frames are not judged for a while. */
  function resized() {
    if (!pace.sizing) settle();
  }

  const backoff = tries => recovery.retryMs[Math.min(tries, recovery.retryMs.length - 1)];
  const own = () => ownScale() || 1; // the share of each side the preset draws the world at
  const drawnAt = () => pace.scale || own();
  // The least the world may be drawn at under this preset: never more than its own size.
  const least = () => Math.min(leastScale() || 1, own());
  function drawAt(scale, now, shown) {
    pace.scale = scale;
    pace.sizing = true;
    setScale(scale);
    pace.sizing = false;
    settle(now, stepSettleMs);
    note('scale', scale, shown);
  }
  // A quality fit steps the preset down where frames are short (`createQualityFit`), which thins the picture at a stroke and,
  // within a visit, buys few frames. So while a smaller world can still mend it, and while the frames of the least world are
  // short but not uneven (uneven to short: nearly sixty), the fit is kept from judging; it judges again where sixty holds
  // (and may try the preset above) and where even the least world is uneven (and steps down). A preset that has no smaller
  // world is left to the fit from the first short second: held there, it would stay short of sixty for good.
  function fitFollows(held) {
    if (pace.fitHeld === held) return;
    pace.fitHeld = held;
    holdFit(held);
  }
  // The full rate is not held: a step smaller, or the least at once where the frames are far short. The first try larger comes
  // soon (`growMs`); after a larger world failed, later and later.
  function shrink(now, shown) {
    const scale = shown < uneven ? least() : Math.max(least(), Math.round((drawnAt() - step) * 100) / 100);
    pace.growAt = now + (pace.grows ? backoff(pace.grows) : (recovery.growMs ?? backoff(0)));
    pace.grown = 0;
    drawAt(scale, now, shown);
  }

  function halve(now, shown) {
    pace.halved = true;
    pace.retryAt = now + backoff(pace.tries);
    pace.tries++;
    pace.trial = pace.slow = 0;
    note('halved', drawnAt(), shown);
  }
  // A drawn frame at the full pace: the seconds are counted, and too many slow ones in a row halve the pace.
  function judge(now) {
    if (!pace.from) {
      pace.from = now;
      pace.frames = 0;
      return;
    }
    pace.frames++;
    const span = now - pace.from;
    if (span < 1000) return;
    const shown = (pace.frames * 1000) / span;
    pace.from = now;
    pace.frames = 0;
    pace.slow = shown < (pace.trial ? recovery.kept : uneven) ? pace.slow + 1 : 0;
    pace.short = shown < short ? pace.short + 1 : 0;
    pace.full = shown >= full ? pace.full + 1 : 0;
    const smaller = drawnAt() > least(); // the world can still give a step
    fitFollows(!pace.trial && pace.short > 0 && (smaller || (!pace.slow && least() < own())));
    if (pace.trial) {
      if (pace.slow)
        halve(now, shown); // the try failed: back to thirty, and longer until the next
      else if (--pace.trial === 0) {
        pace.tries = 0;
        pace.growAt = now + backoff(pace.grows); // the full rate only just came back: the world stays as it is a while
        note('full', drawnAt(), shown);
      }
    } else if (pace.grown) {
      if (pace.short) {
        pace.grows++; // the larger world did not hold: back at once, and longer until the next try
        shrink(now, shown);
      } else if (--pace.grown === 0) {
        pace.grows = 0;
        pace.growAt = now + (recovery.nextGrowMs ?? backoff(0));
      }
    } else if (smaller ? pace.short >= slowSeconds : pace.slow >= slowSeconds) {
      if (smaller) shrink(now, shown);
      else halve(now, shown);
    } else if (pace.full >= recovery.fullSeconds && pace.scale && pace.scale < own() && now >= pace.growAt) {
      pace.grown = trialSeconds;
      drawAt(Math.min(own(), Math.round((pace.scale + step) * 100) / 100), now, shown);
    }
  }
  /** Draws every refresh while `held`, whatever is shown, for a measurement of what the page can show. */
  function hold(held) {
    pace.held = held;
    pace.halved = false;
    pace.trial = pace.tries = pace.grown = pace.grows = 0;
    fitFollows(false); // a measurement holds and frees the fit itself
    if (pace.scale && pace.scale !== own()) drawAt(own(), clock(), 0);
    pace.scale = 0;
    settle();
  }
  /** Called at each refresh of the screen with its time (milliseconds): is a frame to be drawn at this one? */
  function frame(now) {
    if (pace.held || !active()) return true;
    const kind = mode(),
      playing = judged(kind);
    if (kind !== pace.mode || now - pace.drawnAt > awayMs) {
      pace.mode = kind;
      settle(now);
    }
    if (pace.halved && playing) {
      if (now >= pace.retryAt && now >= pace.settledAt) {
        pace.halved = false;
        pace.trial = trialSeconds;
        pace.from = 0;
      } else if (now - pace.drawnAt < halfGapMs) return false;
    }
    pace.drawnAt = now;
    if (playing && !pace.halved && now >= pace.settledAt) judge(now);
    return true;
  }

  return { frame, hold, presetChanged, resized, pace };
}
