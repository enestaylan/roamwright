/**
 * Watches a world while somebody visits it and writes down when it stalled, for how long and what held it.
 *
 * ```js
 * const watch = createPerfWatch({ noteLog: (kind, text) => console.log(kind, text) });
 * console.log(formatLongFrameMessage(2, 340, 'paintMap 280 ms'));
 * watch.stop?.();
 * ```
 *
 * @level page
 * @need a note of each time the world stood still, and what held it
 * @module
 */

import { createFramePacingMonitor } from './frame-pacing.js';

const fileOf = url => (url ? url.slice(url.lastIndexOf('/') + 1).split('?')[0] : '');

/**
 * Formats the longest script attributions and style/layout/paint time of a browser
 * `long-animation-frame` entry, counting only time spent at or after `enteredAt`.
 *
 * @param {{ startTime: number, duration: number, styleAndLayoutStart?: number, scripts?: Array<{ startTime: number, duration: number, sourceFunctionName?: string, invoker?: string, sourceURL?: string }> }} entry Long Animation Frame performance entry.
 * @param {number} [enteredAt=0] Timestamp (`performance.now()`, ms) when interactive play began; earlier work is excluded.
 * @param {number} [scriptsNamed=2] Maximum number of scripts to name in the formatted summary.
 * @returns {string}
 */
export function formatLongFrameAttribution(entry, enteredAt = 0, scriptsNamed = 2) {
  const elapsed = (start, end) => Math.max(0, end - Math.max(start, enteredAt));
  const scripts = (entry.scripts || [])
    .map(s => ({ s, ms: elapsed(s.startTime, s.startTime + s.duration) }))
    .filter(({ ms }) => ms > 0)
    .sort((a, b) => b.ms - a.ms)
    .slice(0, scriptsNamed);
  const named = scripts.map(
    ({ s, ms }) => `${s.sourceFunctionName || s.invoker || 'a script'} in ${fileOf(s.sourceURL) || '?'} ${Math.round(ms)} ms`,
  );
  const drawing = entry.styleAndLayoutStart ? Math.round(elapsed(entry.styleAndLayoutStart, entry.startTime + entry.duration)) : 0;
  if (drawing) named.push(`style, layout and paint ${drawing} ms`);
  return named.join(', ');
}

/**
 * Formats a coalesced long-frame diagnostic message from the worst stall in a reporting window.
 *
 * @param {number} count Number of long frames observed in the window.
 * @param {number} worstMs Duration of the worst frame in milliseconds.
 * @param {string} [what=''] Attribution string (script names or fallback script timing).
 * @param {number} [thresholdMs=100] Long-frame threshold in milliseconds.
 * @returns {string}
 */
export function formatLongFrameMessage(count, worstMs, what = '', thresholdMs = 100) {
  const more = count > 1 ? ` (the worst of ${count} over ${thresholdMs} ms)` : '';
  return `long frame of ${Math.round(worstMs)} ms${more}${what ? ': ' + what : ''}`;
}

/**
 * Watches a running world loop for visible stalls and sustained slow frame pacing, writing coalesced
 * `'perf'` entries to a diagnostic log. Uses `PerformanceObserver('long-animation-frame')` when the
 * browser supports it for script-level attribution, and falls back to loop frame intervals plus script
 * time elsewhere.
 *
 * @param {object} options
 * @param {(kind: string, text: string) => void} options.noteLog Diagnostic log writer.
 * @param {(flush: () => void) => void} [options.beforeLogRead] Registers a flush callback invoked before reading the log.
 * @param {() => boolean} [options.isActive] Returns true when long frames count as interactive stalls (not loading, hidden, or measuring).
 * @param {() => unknown} [options.subject] Current scene/space identity; a change resets sustained pacing windows.
 * @param {number} [options.minimumFps=55] Sustained FPS floor below which consecutive slow windows log a warning.
 * @param {number} [options.windowMs=1000] Duration of each sustained pacing window in milliseconds.
 * @param {number} [options.windows=3] Consecutive slow windows before logging sustained slow frames.
 * @param {number} [options.longFrameMs=100] Single-frame stall threshold in milliseconds.
 * @param {number} [options.longEveryMs=5000] Minimum interval between coalesced long-frame log entries in milliseconds.
 * @param {number} [options.scriptsNamed=2] Maximum number of script culprits named per long frame.
 * @param {number} [options.hiddenGapMs=5000] Frame interval at or above which the gap is treated as a hidden tab rather than a stall.
 * @param {object} [options.page=globalThis] Host providing `performance`, `setTimeout`, `clearTimeout`, and `PerformanceObserver`.
 * @returns {{ startFrameWatch: () => void, resetPacing: () => void, watchFrame: (ms: number, scriptMs: number) => void, flush: () => void, dispose: () => void }}
 */
export function createPerfWatch({
  noteLog,
  beforeLogRead,
  isActive = () => true,
  subject = () => true,
  minimumFps = 55,
  windowMs = 1000,
  windows = 3,
  longFrameMs = 100,
  longEveryMs = 5000,
  scriptsNamed = 2,
  hiddenGapMs = 5000,
  page = globalThis,
}) {
  const held = { n: 0, worst: 0, what: '', next: 0, timer: 0 };
  const now = () => page.performance.now();

  function writeLong() {
    page.clearTimeout(held.timer);
    held.timer = 0;
    if (!held.n) return;
    noteLog('perf', formatLongFrameMessage(held.n, held.worst, held.what, longFrameMs));
    held.n = held.worst = 0;
    held.what = '';
    held.next = now() + longEveryMs;
  }

  function longFrame(ms, what) {
    if (!isActive()) return;
    held.n++;
    if (ms > held.worst) {
      held.worst = ms;
      held.what = what;
    }
    const current = now();
    if (current >= held.next) writeLong();
    else held.timer ||= page.setTimeout(writeLong, held.next - current);
  }

  beforeLogRead?.(writeLong);

  // Ignore loading frames delivered after entry, and frames that completed while inactive (e.g. behind a black arrival veil),
  // even when PerformanceObserver delivers their LoAF entries asynchronously right after play or a scene begins.
  let enteredAt = Infinity;
  let activeFrom = Infinity;
  function startFrameWatch() {
    enteredAt = now();
    activeFrom = enteredAt;
  }

  const Observer = page.PerformanceObserver;
  const namesFrames = typeof Observer !== 'undefined' && !!Observer.supportedEntryTypes?.includes('long-animation-frame');
  let observer = null;
  if (namesFrames) {
    observer = new Observer(list => {
      if (!isActive()) {
        activeFrom = Math.max(activeFrom, now());
        return;
      }
      const since = Math.max(enteredAt, activeFrom);
      for (const entry of list.getEntries()) {
        const inWorld = entry.startTime + entry.duration - Math.max(entry.startTime, since);
        if (inWorld >= longFrameMs) longFrame(inWorld, formatLongFrameAttribution(entry, since, scriptsNamed));
      }
    });
    observer.observe({ type: 'long-animation-frame' });
  }

  const pacing = createFramePacingMonitor({
    minimumFps,
    windowMs,
    windows,
    onSlow(fps, ms) {
      noteLog('perf', `sustained slow frames: ${fps.toFixed(1)} FPS over ${(ms / 1000).toFixed(1)} s (animation loop)`);
    },
  });

  let watched = null;
  function resetPacing() {
    if (!isActive()) activeFrom = Math.max(activeFrom, now());
    pacing.reset();
    watched = null;
  }

  function watchFrame(ms, scriptMs) {
    if (!isActive()) activeFrom = Math.max(activeFrom, now());
    const currentSubject = subject();
    if (!namesFrames && currentSubject && ms >= longFrameMs && ms < hiddenGapMs)
      longFrame(ms, `the script's update and draw ${Math.round(scriptMs)} ms`);
    if (currentSubject !== watched || !currentSubject || ms >= hiddenGapMs) {
      resetPacing();
      watched = currentSubject;
      return;
    }
    pacing.sample(ms);
  }

  function dispose() {
    writeLong();
    observer?.disconnect?.();
    observer = null;
  }

  return { startFrameWatch, resetPacing, watchFrame, flush: writeLong, dispose };
}
