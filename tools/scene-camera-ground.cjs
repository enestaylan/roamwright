// Offline scene camera-ground clearance guard (no browser, no Three.js).
// Samples each scene's scripted camera track along its path at fixed intervals and fails any
// sample where the eye falls below the ground or closer than the minimum clearance height, and any shot whose camera
// stands tens of metres above everyone it shows.
// Require `roamwright/tools/scene-camera-ground.cjs` and pass a land height sampler and anchor resolver.
'use strict';

const { lintShots } = require('./scene-lint-shots.cjs');
const { isCameraSampleLow, sampleCameraEye, sampleCarriedOrigin } = require('./scene-camera-track.cjs');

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

const splitList = text =>
  String(text)
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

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
 * @param {(event: object) => number[]} [options.viewsOf] The seconds at which shots begin that look down from the sky on purpose
 *   (`lintShots` views); default: the scene's own `views`.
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
    viewsOf = scene => scene.views,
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
      high: [],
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
        high: [],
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

    const spans = collapseViolationSpans(violations, stepSeconds),
      groundFromAnchor = (x, z) => groundAt(opening.x + x, opening.z + z) - opening.y,
      high = lintShots(event, { groundAt: groundFromAnchor, views: viewsOf(event) }).filter(finding => finding.kind === 'CAMHIGH');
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
      high,
      ok: violations.length === 0 && high.length === 0,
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
      for (const { t, text } of scene.high) lines.push(`    t=${t}s  CAMHIGH: ${text}`);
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
  collapseViolationSpans,
  checkSceneCameraGround,
  checkCatalogCameraGround,
  parseCameraGroundArgs,
  formatCameraGroundReport,
};
