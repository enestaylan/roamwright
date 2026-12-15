// Offline scene camera-ground clearance guard (no browser, no Three.js).
// Samples each scene's scripted camera track along its path at fixed intervals and fails any
// sample where the eye falls below the ground or closer than the minimum clearance height.
// Require `roamwright/tools/scene-camera-ground.cjs` and pass a land height sampler and anchor resolver.
'use strict';

/** Default sampling interval along each scene's camera track (seconds). */
const DEFAULT_STEP_SECONDS = 0.5;
/** Default minimum required camera eye clearance above ground (metres). */
const DEFAULT_MIN_HEIGHT = 1.2;
/** Default minimum required clearance above ground for rows explicitly marked low (metres). */
const DEFAULT_LOW_MIN_HEIGHT = 0.4;
/** Default scene step verbs used to follow anchor shifts and carried-camera actor motion. */
const DEFAULT_VERBS = Object.freeze({
  anchor: 'anchor',
  place: 'place',
  move: 'move',
  state: 'state',
});

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = u => u * u * (3 - 2 * u);

const splitList = text =>
  String(text)
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

/**
 * Returns true when a camera keyframe row carries an explicit deliberate low-shot marker
 * at index 9 (`'low'`, `true`, or `{ low: true }`).
 *
 * @param {Array<unknown> | null | undefined} row Camera keyframe tuple.
 * @returns {boolean}
 */
function isLowCameraRow(row) {
  const flag = row?.[9];
  return flag === 'low' || flag === true || Boolean(flag && typeof flag === 'object' && flag.low);
}

/**
 * Returns true when the active camera keyframe span at `seconds` carries a deliberate low-shot marker.
 * Hard cuts (`row[7]`) isolate spans so a low-shot marker never leaks across a cut.
 *
 * @param {Array<Array<unknown>>} keys Sorted camera keyframes.
 * @param {number} seconds Playback timestamp in seconds.
 * @returns {boolean}
 */
function isCameraSampleLow(keys, seconds) {
  if (!keys || !keys.length) return false;
  if (keys.length === 1) return isLowCameraRow(keys[0]);
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] <= seconds) i++;
  const currentKey = keys[i];
  const nextKey = keys[i + 1];
  const cutNext = Boolean(nextKey[7]);
  const src = cutNext && seconds >= nextKey[0] ? nextKey : currentKey;
  const dst = cutNext ? src : nextKey;
  return isLowCameraRow(src) || (dst !== src && isLowCameraRow(dst));
}

/**
 * Samples a nonempty camera track's eye position at `seconds` relative to `origin`.
 * Matches `roamwright/rendering/camera-track.js` key lookup, hard-cut holding (`row[7]`),
 * and cubic smoothstep easing without requiring Three.js.
 *
 * @param {Array<Array<number|string|boolean|object>>} keys Sorted camera keyframes `[t, x, y, z, lx, ly, lz, cut?, fov?, low?]`.
 * @param {number} seconds Playback timestamp in seconds.
 * @param {{ x: number, y: number, z: number }} origin World anchor origin for the track.
 * @returns {{ x: number, y: number, z: number }} Sampled camera eye world position.
 */
function sampleCameraEye(keys, seconds, origin) {
  if (!keys || !keys.length) throw new Error('camera track is empty');
  if (keys.length === 1) {
    const k = keys[0];
    return { x: origin.x + k[1], y: origin.y + k[2], z: origin.z + k[3] };
  }
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] <= seconds) i++;
  const currentKey = keys[i];
  const nextKey = keys[i + 1];
  const cutNext = Boolean(nextKey[7]);
  let u = cutNext ? 0 : clamp((seconds - currentKey[0]) / Math.max(1e-9, nextKey[0] - currentKey[0]), 0, 1);
  u = smoothstep(u);
  const src = cutNext && seconds >= nextKey[0] ? nextKey : currentKey;
  const dst = cutNext ? src : nextKey;
  return {
    x: origin.x + lerp(src[1], dst[1], u),
    y: origin.y + lerp(src[2], dst[2], u),
    z: origin.z + lerp(src[3], dst[3], u),
  };
}

/**
 * Computes the horizontal position of an actor named by `event.camOn` at `seconds` by replaying
 * its initial cast placement and sorted `'place'` / `'move'` steps, then combines it with `anchor`.
 * Returns `anchor` unchanged when the scene does not carry its camera on an actor.
 *
 * @param {object} event Scene definition (`{ camOn?, cast?, steps? }`).
 * @param {number} seconds Playback timestamp in seconds.
 * @param {{ x: number, y: number, z: number }} anchor Active world anchor at `seconds`.
 * @param {Array<Array<unknown>>} sortedSteps Scene steps sorted by timestamp.
 * @param {{ place?: string, move?: string }} [verbs]
 * @returns {{ x: number, y: number, z: number }} Effective track origin at `seconds`.
 */
function sampleCarriedOrigin(event, seconds, anchor, sortedSteps, verbs = DEFAULT_VERBS) {
  const actorId = event.camOn;
  const castEntry = actorId && event.cast ? event.cast[actorId] : null;
  if (!castEntry || !castEntry.p) return anchor;
  const placeVerb = verbs.place ?? DEFAULT_VERBS.place;
  const moveVerb = verbs.move ?? DEFAULT_VERBS.move;
  let ax = castEntry.p[0];
  let az = castEntry.p[1];
  for (let i = 0; i < sortedSteps.length; i++) {
    const step = sortedSteps[i];
    const t0 = step[0];
    if (t0 > seconds) break;
    if (step[2] !== actorId) continue;
    if (step[1] === placeVerb) {
      ax = step[3];
      az = step[4];
    } else if (step[1] === moveVerb) {
      const tx = step[3];
      const tz = step[4];
      const dur = Number(step[5]) || 0;
      if (dur <= 0 || seconds >= t0 + dur) {
        ax = tx;
        az = tz;
      } else {
        const u = smoothstep(clamp((seconds - t0) / dur, 0, 1));
        ax = lerp(ax, tx, u);
        az = lerp(az, tz, u);
      }
    }
  }
  return { x: anchor.x + ax, y: anchor.y, z: anchor.z + az };
}

/**
 * Collapses contiguous violating samples (separated by at most `1.1 * stepSeconds`) into readable spans.
 *
 * @param {Array<{ t: number, eyeY: number, groundY: number, clearance: number }>} violations
 * @param {number} stepSeconds
 * @returns {Array<{ from: number, to: number, worstT: number, worstClearance: number, eyeY: number, groundY: number }>}
 */
function collapseViolationSpans(violations, stepSeconds) {
  if (!violations.length) return [];
  const gap = stepSeconds * 1.15;
  const spans = [];
  let start = violations[0];
  let prev = violations[0];
  let worst = violations[0];
  const push = () =>
    spans.push({
      from: start.t,
      to: prev.t,
      worstT: worst.t,
      worstClearance: worst.clearance,
      eyeY: worst.eyeY,
      groundY: worst.groundY,
    });
  for (let i = 1; i < violations.length; i++) {
    const cur = violations[i];
    if (cur.t - prev.t > gap) {
      push();
      start = worst = cur;
    } else if (cur.clearance < worst.clearance) {
      worst = cur;
    }
    prev = cur;
  }
  push();
  return spans;
}

/**
 * Samples a single scene's camera eye along its path and checks clearance above the land's ground.
 *
 * @param {object} event Scene definition (`{ id, dur, cam, steps?, cast?, camOn?, lensFloor? }`).
 * @param {object} options
 * @param {(x: number, z: number) => number} options.groundAt Ground height sampler in metres.
 * @param {(event: object, key: string | null) => ({ x: number, y: number, z: number } | null)} options.resolveAnchor Resolves opening (`key = null`) and `'anchor'` step origins.
 * @param {number} [options.stepSeconds=0.5] Sampling interval in seconds.
 * @param {number} [options.minHeight=1.2] Minimum required clearance above ground in metres.
 * @param {number} [options.lowMinHeight=0.4] Minimum required clearance above ground for deliberate low-marked rows in metres (never below 0).
 * @param {boolean} [options.respectLensFloor=true] Honour an explicit `event.lensFloor` when lower than `minHeight` (still refusing underground eyes).
 * @param {(stateName: string | null) => void} [options.onState] Optional space-state switcher called on `'state'` steps and reset with `null` after the scene.
 * @param {Partial<typeof DEFAULT_VERBS>} [options.verbs] Optional step verb overrides.
 * @returns {object} Per-scene clearance result.
 */
function checkSceneCameraGround(
  event,
  {
    groundAt,
    resolveAnchor,
    stepSeconds = DEFAULT_STEP_SECONDS,
    minHeight = DEFAULT_MIN_HEIGHT,
    lowMinHeight = DEFAULT_LOW_MIN_HEIGHT,
    respectLensFloor = true,
    onState = null,
    verbs = DEFAULT_VERBS,
  },
) {
  if (typeof groundAt !== 'function') throw new Error('checkSceneCameraGround requires a groundAt(x, z) function');
  if (typeof resolveAnchor !== 'function') throw new Error('checkSceneCameraGround requires a resolveAnchor(event, key) function');
  if (!(stepSeconds > 0)) throw new Error(`stepSeconds must be positive, got ${stepSeconds}`);

  const id = event.id ?? 'unknown';
  const dur = Number(event.dur) || 0;
  const keys = event.cam ?? [];
  const threshold = respectLensFloor && typeof event.lensFloor === 'number' ? Math.max(0, Math.min(minHeight, event.lensFloor)) : minHeight;
  const lowThreshold = Math.max(0, Math.min(threshold, lowMinHeight));

  if (!keys.length) {
    return {
      id,
      dur,
      samples: 0,
      threshold,
      minClearance: Infinity,
      minAt: 0,
      skipped: true,
      reason: 'no camera track',
      violations: [],
      spans: [],
      ok: true,
    };
  }

  const anchorVerb = verbs.anchor ?? DEFAULT_VERBS.anchor;
  const stateVerb = verbs.state ?? DEFAULT_VERBS.state;
  const sortedSteps = [...(event.steps ?? [])].sort((a, b) => a[0] - b[0]);
  const stateChanges = [];
  for (let i = 0; i < sortedSteps.length; i++) {
    const step = sortedSteps[i];
    if (step[1] === stateVerb && typeof step[2] === 'string') stateChanges.push([step[0], step[2]]);
  }

  let currentState = null;
  const applyStateAt = t => {
    if (!onState || !stateChanges.length) return;
    let nextState = null;
    for (let i = 0; i < stateChanges.length && stateChanges[i][0] <= t; i++) nextState = stateChanges[i][1];
    if (nextState !== currentState) {
      currentState = nextState;
      onState(nextState);
    }
  };

  try {
    // The opening anchor stands in the space as the scene finds it: a director resolves it before the script runs, so a
    // state step at 0 s raises its state only after the anchor is placed.
    const opening = resolveAnchor(event, null);
    applyStateAt(0);
    if (!opening) {
      return {
        id,
        dur,
        samples: 0,
        threshold,
        minClearance: Infinity,
        minAt: 0,
        skipped: true,
        reason: `unresolved anchor ${event.at ?? '(none)'}`,
        violations: [],
        spans: [],
        ok: true,
      };
    }

    const anchors = [[0, opening]];
    for (let i = 0; i < sortedSteps.length; i++) {
      const step = sortedSteps[i];
      if (step[1] !== anchorVerb) continue;
      applyStateAt(step[0]);
      const shifted = resolveAnchor(event, step[2]);
      if (shifted) anchors.push([step[0], shifted]);
    }

    const timestamps = [];
    for (let n = 0; ; n++) {
      const t = +(n * stepSeconds).toFixed(6);
      if (t > dur + 1e-6) break;
      timestamps.push(Math.min(t, dur));
    }
    if (!timestamps.length || Math.abs(timestamps[timestamps.length - 1] - dur) > 1e-4) timestamps.push(dur);

    const violations = [];
    let minClearance = Infinity;
    let minAt = 0;
    for (let i = 0; i < timestamps.length; i++) {
      const t = timestamps[i];
      applyStateAt(t);
      let ai = 0;
      while (ai + 1 < anchors.length && anchors[ai + 1][0] <= t) ai++;
      const origin = event.camOn ? sampleCarriedOrigin(event, t, anchors[ai][1], sortedSteps, verbs) : anchors[ai][1];
      const eye = sampleCameraEye(keys, t, origin);
      const groundY = groundAt(eye.x, eye.z);
      const clearance = eye.y - groundY;
      const low = isCameraSampleLow(keys, t);
      const required = low ? lowThreshold : threshold;
      if (clearance < minClearance) {
        minClearance = clearance;
        minAt = t;
      }
      if (clearance < required) {
        violations.push({
          t: +t.toFixed(2),
          eyeY: +eye.y.toFixed(2),
          groundY: +groundY.toFixed(2),
          clearance: +clearance.toFixed(2),
          threshold: +required.toFixed(2),
          low,
          x: +eye.x.toFixed(1),
          z: +eye.z.toFixed(1),
        });
      }
    }

    const spans = collapseViolationSpans(violations, stepSeconds);
    return {
      id,
      dur,
      samples: timestamps.length,
      threshold,
      minClearance: Number.isFinite(minClearance) ? +minClearance.toFixed(2) : Infinity,
      minAt: +minAt.toFixed(2),
      skipped: false,
      reason: '',
      violations,
      spans,
      ok: violations.length === 0,
    };
  } finally {
    if (onState && currentState !== null) onState(null);
  }
}

/**
 * Runs camera-ground clearance checks across a list of scenes with optional `only` and `skip` filters.
 *
 * @param {object[]} scenes Scene event definitions for one land.
 * @param {object} options Same options as `checkSceneCameraGround`, plus optional `only`, `skip`, `beforeScene`, and `afterScene`.
 * @returns {{ results: object[], failed: object[], checked: number, skipped: number, samples: number, ok: boolean }}
 */
function checkCatalogCameraGround(scenes, { only = [], skip = [], beforeScene = null, afterScene = null, ...options }) {
  const onlySet = only.length ? new Set(only) : null;
  const skipSet = skip.length ? new Set(skip) : null;
  const selected = scenes.filter(ev => (!onlySet || onlySet.has(ev.id)) && (!skipSet || !skipSet.has(ev.id)));
  const results = selected.map(ev => {
    beforeScene?.(ev);
    try {
      return checkSceneCameraGround(ev, options);
    } finally {
      afterScene?.(ev);
    }
  });
  const failed = results.filter(r => !r.ok);
  const skipped = results.filter(r => r.skipped).length;
  const samples = results.reduce((sum, r) => sum + r.samples, 0);
  return {
    results,
    failed,
    checked: results.length - skipped,
    skipped,
    samples,
    ok: failed.length === 0,
  };
}

/**
 * Parses CLI flags for a camera-ground clearance guard runner.
 *
 * @param {string[]} argv Raw CLI arguments (excluding `node` and script path).
 * @returns {{ lands: string[], only: string[], skip: string[], src: string, stepSeconds: number, minHeight: number, lowMinHeight: number, asJson: boolean, allSamples: boolean }}
 */
function parseCameraGroundArgs(argv) {
  const flags = argv.filter(a => a.startsWith('--'));
  const unknown = flags.filter(f => !/^--(lands|only|skip|src|step|min|low-min|json|all-samples)(=|$)/.test(f));
  if (unknown.length) throw new Error(`unknown option ${unknown.join(', ')}`);
  const valueOf = name => {
    const flag = flags.find(f => f.startsWith(`--${name}=`));
    return flag ? flag.slice(name.length + 3) : '';
  };
  const stepRaw = valueOf('step');
  const minRaw = valueOf('min');
  const lowMinRaw = valueOf('low-min');
  const stepSeconds = stepRaw ? Number(stepRaw) : DEFAULT_STEP_SECONDS;
  const minHeight = minRaw ? Number(minRaw) : DEFAULT_MIN_HEIGHT;
  const lowMinHeight = lowMinRaw ? Number(lowMinRaw) : DEFAULT_LOW_MIN_HEIGHT;
  if (!(stepSeconds > 0)) throw new Error(`--step must be a positive number of seconds, got ${stepRaw}`);
  if (!Number.isFinite(minHeight) || minHeight < 0) throw new Error(`--min must be a non-negative height in metres, got ${minRaw}`);
  if (!Number.isFinite(lowMinHeight) || lowMinHeight < 0)
    throw new Error(`--low-min must be a non-negative height in metres, got ${lowMinRaw}`);
  return {
    lands: splitList(valueOf('lands')),
    only: splitList(valueOf('only')),
    skip: splitList(valueOf('skip')),
    src: valueOf('src'),
    stepSeconds,
    minHeight,
    lowMinHeight,
    asJson: flags.includes('--json'),
    allSamples: flags.includes('--all-samples'),
  };
}

/**
 * Formats one or more land check summaries into deterministic plain-text or JSON output.
 *
 * @param {Array<{ land: string, checked: number, skipped: number, samples: number, ok: boolean, results: object[], failed: object[] }>} landReports
 * @param {{ asJson?: boolean, allSamples?: boolean }} [options]
 * @returns {string}
 */
function formatCameraGroundReport(landReports, { asJson = false, allSamples = false } = {}) {
  if (asJson) return JSON.stringify(landReports, null, 2);
  const lines = [];
  let totalChecked = 0;
  let totalFailed = 0;
  let totalSamples = 0;
  for (const report of landReports) {
    totalChecked += report.checked;
    totalFailed += report.failed.length;
    totalSamples += report.samples;
    lines.push(
      `land ${report.land}: ${report.checked} scenes checked (${report.samples} samples, ${report.failed.length} failed${report.skipped ? `, ${report.skipped} skipped` : ''})`,
    );
    for (const scene of report.failed) {
      lines.push(
        `  FAIL ${scene.id}  min=${scene.minClearance.toFixed(2)}m at t=${scene.minAt}s (threshold ${scene.threshold.toFixed(2)}m, ${scene.violations.length} samples)`,
      );
      if (allSamples) {
        for (const v of scene.violations) {
          const tag = v.clearance < 0 ? ' UNDERGROUND' : '';
          lines.push(
            `    t=${v.t}s  clearance=${v.clearance.toFixed(2)}m  eye=${v.eyeY.toFixed(2)}m  ground=${v.groundY.toFixed(2)}m${tag}`,
          );
        }
      } else {
        for (const s of scene.spans) {
          const tag = s.worstClearance < 0 ? ' UNDERGROUND' : '';
          const range = s.from === s.to ? `t=${s.from}s` : `t=${s.from}..${s.to}s (worst ${s.worstT}s)`;
          lines.push(
            `    ${range}  clearance=${s.worstClearance.toFixed(2)}m  eye=${s.eyeY.toFixed(2)}m  ground=${s.groundY.toFixed(2)}m${tag}`,
          );
        }
      }
    }
    for (const scene of report.results) {
      if (scene.skipped) lines.push(`  SKIP ${scene.id}: ${scene.reason}`);
    }
  }
  const status = totalFailed === 0 ? 'PASS' : 'FAIL';
  lines.push(`${status}: ${totalChecked} scenes, ${totalFailed} failed, ${totalSamples} samples across ${landReports.length} land(s)`);
  return lines.join('\n');
}

module.exports = {
  DEFAULT_STEP_SECONDS,
  DEFAULT_MIN_HEIGHT,
  DEFAULT_LOW_MIN_HEIGHT,
  DEFAULT_VERBS,
  isLowCameraRow,
  isCameraSampleLow,
  sampleCameraEye,
  sampleCarriedOrigin,
  collapseViolationSpans,
  checkSceneCameraGround,
  checkCatalogCameraGround,
  parseCameraGroundArgs,
  formatCameraGroundReport,
};
