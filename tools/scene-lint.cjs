// Offline scene-script physical plausibility and pacing linter (no browser).
// Walks a scene's timed step array, camera keys, narration captions, and catalog marker positions
// to flag out-of-order steps or camera keys, overlapping/too-close scene markers, impossible
// walking/riding speeds, sliding moves, out-of-reach hand actions, long strike run-ins, empty
// carry poses, unknown acts or poses used as acts, missing/orphaned markers, overlapping standing actors,
// mid-scene hour shifts, distant or fast cameras, over-fast caption reading speeds, cues past the scene's duration, and bursts
// of light given no speed (only their flash shows) that do not say a flash is all they are.
//
//   const { lintCatalog, lintMarkers, formatLintReport, parseSceneLintArgs } = require('roamwright/tools/scene-lint.cjs');
//
// A world passes its own actor foot/kind lookup functions and verb table as data.
'use strict';

const { BURST_SPEEDS } = require('../rendering/particle-bursts.js');

/** Default physical and pacing thresholds (metres, seconds, metres/second, chars/second). */
const DEFAULT_LIMITS = Object.freeze({
  sprint: 5.5,
  run: 2.4,
  gallop: 12,
  shiftTime: 0.6,
  shiftFar: 0.5,
  handoverReach: 1.3,
  runInSpeed: 4.2,
  runInMax: 1,
  bladeReach: 2.2,
  standApart: 0.4,
  camFar: 22,
  camFarShare: 0.34,
  camFast: 7,
  readingRate: 17,
  captionMargin: 2.4,
  captionStart: 1.6,
  captionBeatSnap: 2.5,
  captionBreakLead: 2.0,
  captionBreakTail: 3.5,
  captionTeleport: 8,
  captionBreakMerge: 3.0,
  captionFadeTail: 8.0,
  lateEpsilon: 0.01,
  // Two full fly-trigger radii in scene-markers.js (2 * sqrt(30) ≈ 10.95 m) keep open markers separately tappable.
  markerApart: 11,
  markerApartInside: 2,
});

/** Default finding kinds treated as hard errors (exit 1 when present). */
const DEFAULT_ERRORS = Object.freeze(
  new Set(['FAST', 'SLIDE', 'REACH', 'EMPTY', 'ACT', 'OVERLAP', 'HOUR', 'LATE', 'HORSE', 'CAPTIME', 'ORDER', 'MARKER', 'BURST']),
);
const HORSE_CUES = new Set(['rear', 'stamp', 'founder', 'bolt', 'lead', 'hold', 'throw', 'body']);

/** Default generic verb names and hand-reach distances (metres). Worlds override with their own verbs as data. */
const DEFAULT_VERBS = Object.freeze({
  anchor: 'anchor',
  fade: 'fade',
  place: 'place',
  show: 'show',
  hide: 'hide',
  couple: 'couple',
  horse: 'horse',
  pose: 'pose',
  carryPose: 'carry',
  flatPoses: ['dead', 'lie'],
  hour: 'hour',
  move: ['move', 'back'],
  rideTag: 'ride',
  act: 'act',
  handReach: { give: 1.3, take: 1.3, punch: 2.6, stay: 1.2 },
  prop: 'prop',
  propHand: 'hand',
  propMove: 'to',
  propDrop: ['hide', 'lay', 'throw', 'to', 'show'],
  strike: ['attack', 'spring', 'duel'],
  // [t, 'burst', kind, where, count, size, speed]
  burst: 'burst',
  // Poses that put a body down (on a knee, its haunches or the ground), the poses it rises into on purpose, and the standing
  // poses that stand it up to do them: one of those on a body that is down, with no move or rise between, stands it up unasked
  // (to speak or reach from the ground, a scene keeps the pose and gives a look, a mood or an act).
  downPoses: ['kneel', 'crouch', 'lie', 'dead', 'prone'],
  riseTo: ['idle', 'walk'],
  standingPoses: ['talk', 'reach', 'point', 'cast', 'guard', 'strike', 'fold', 'aim', 'shoot', 'carry', 'embrace', 'read', 'write'],
});

/**
 * Parses CLI flags for a scene-lint command (`--errors`, `--json`, and optional scene ids).
 *
 * @param {string[]} argv Raw CLI arguments (excluding `node` and script path).
 * @returns {{ errorsOnly: boolean, asJson: boolean, only: string[] }}
 */
function parseSceneLintArgs(argv) {
  return {
    errorsOnly: argv.includes('--errors'),
    asJson: argv.includes('--json'),
    only: argv.filter(a => !a.startsWith('--')),
  };
}

// Case-insensitive edit distance catches misspelled camel-case acts without making the suggested spelling lowercase.
function editDistance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length];
}

function nearestAct(name, actions) {
  let nearest = null;
  let distance = Infinity;
  let extendsName = false;
  const sought = String(name).toLowerCase();
  for (const action of actions) {
    const candidate = action.toLowerCase();
    const d = editDistance(sought, candidate);
    const extendsSought = candidate.startsWith(sought) || sought.startsWith(candidate);
    // A longer form of the same act is more useful than a shorter, unrelated word a single edit closer.
    const score = d - (extendsSought ? 2 : 0);
    if (score < distance || (score === distance && extendsSought && !extendsName)) {
      nearest = action;
      distance = score;
      extendsName = extendsSought;
    }
  }
  return nearest;
}

/**
 * Lints a single scene script for physically impossible motions, camera violations, and caption pacing.
 *
 * @param {object} event Scene definition (`{ id, dur, cast, steps, cam, camOn, narration }`).
 * @param {object} [options]
 * @param {(id: string, cast: object) => boolean} [options.isOnFoot] Returns true when the cast member is on foot (default: always true).
 * @param {(id: string) => string | undefined} [options.actorKind] Returns a non-human creature kind if applicable (default: undefined).
 * @param {(id: string, cast: object) => Iterable<string>} [options.actorActions] Act names the actor can play; omitted disables act-name checks.
 * @param {(id: string, cast: object) => Iterable<string>} [options.actorPoses] Pose names the actor can hold; omitted disables pose-as-act diagnostics.
 * @param {Partial<typeof DEFAULT_LIMITS>} [options.limits] Threshold overrides.
 * @param {Partial<typeof DEFAULT_VERBS>} [options.verbs] World-specific verb names and hand-reach table.
 * @param {(kind: string) => boolean} [options.burstNeedsSpeed] True for a burst kind with no speed of its own, whose step must give
 *   one or a count of 0 (only its flash); default: a kind without a `BURST_SPEEDS` entry (the bursts of light).
 * @returns {Array<{ kind: string, t: number, text: string }>}
 */
function lintScene(
  event,
  {
    isOnFoot = () => true,
    actorKind = () => undefined,
    actorActions,
    actorPoses,
    limits = {},
    verbs = {},
    burstNeedsSpeed = kind => !Object.hasOwn(BURST_SPEEDS, kind),
  } = {},
) {
  const cfg = { ...DEFAULT_LIMITS, ...limits };
  const v = { ...DEFAULT_VERBS, ...verbs, handReach: { ...DEFAULT_VERBS.handReach, ...(verbs.handReach || {}) } };
  const moveVerbs = new Set(v.move);
  const propDropVerbs = new Set(v.propDrop);
  const strikeVerbs = new Set(v.strike);
  const flatPoses = new Set(v.flatPoses);
  const downPoses = new Set(v.downPoses),
    riseTo = new Set(v.riseTo),
    standingPoses = new Set(v.standingPoses);
  const down = {}; // the pose that put each of the cast down, until they rise or are moved

  const found = [];
  const say = (kind, t, text) => found.push({ kind, t, text });
  const cast = event.cast ?? {};
  const rawSteps = event.steps ?? [];
  const cueNumbers = new Map(rawSteps.map((step, i) => [step, i + 1]));
  for (let i = 1; i < rawSteps.length; i++) {
    const prevT = rawSteps[i - 1][0];
    const currT = rawSteps[i][0];
    if (currT < prevT) say('ORDER', currT, `step '${rawSteps[i][1]}' at ${currT} s precedes previous step at ${prevT} s`);
  }
  const steps = [...rawSteps].sort((a, b) => a[0] - b[0]);
  const at = {}; // where each of the cast is, [east, south], and until when they are on their way there
  const busy = {};
  const shown = {};
  const pose = {};
  const holds = {}; // the prop each holds
  const coupled = new Set();
  const pillion = new Map();
  let known = true; // false after the scene's place moves ('anchor'): offsets are then from somewhere else

  for (const id in cast) {
    at[id] = cast[id].p ? [cast[id].p[0], cast[id].p[1]] : null;
    shown[id] = !cast[id].hide;
    pose[id] = cast[id].pose ?? 'idle';
    if (downPoses.has(pose[id])) down[id] = pose[id];
    if (cast[id].couple) coupled.add(id).add(cast[id].couple[0]);
  }
  const apart = (a, b) => (at[a] && at[b] ? Math.hypot(at[a][0] - at[b][0], at[a][1] - at[b][1]) : NaN);
  const ridesProp = s => steps.some(o => o[1] === v.prop && o[3] === v.propMove && Math.abs(o[0] - s[0]) < 0.05 && o[8] === s[5]);

  for (const s of steps) {
    const [t, verb, who] = s;
    if (t > event.dur + cfg.lateEpsilon) say('LATE', t, `a '${verb}' step at ${t} s, after the scene's ${event.dur} s`);
    if (verb === v.burst && s[6] == null && s[4] !== 0 && burstNeedsSpeed(s[2]))
      say('BURST', t, `a '${s[2]}' burst with no speed shows only its flash: give it a speed, or a count of 0 if a flash is all it is`);
    if (verb === v.anchor) known = false;
    else if (verb === v.place) {
      at[who] = [s[3], s[4]];
      known = true;
    } else if (verb === v.show) shown[who] = true;
    else if (verb === v.hide) shown[who] = false;
    else if (verb === v.couple) {
      coupled.add(who).add(s[3]);
      if (s[4] === 'pillion') pillion.set(who, s[3]);
    } else if (verb === 'uncouple') pillion.delete(who);
    else if (verb === v.horse) {
      const action = s[3],
        options = s[4] || {};
      if (!cast[who] || isOnFoot(who, cast)) say('HORSE', t, `${who} has no horse in this scene`);
      if (!HORSE_CUES.has(action)) say('HORSE', t, `unknown horse action '${action}'`);
      if (action === 'lead' && (!cast[options.leader] || !isOnFoot(options.leader, cast)))
        say('HORSE', t, `${who}'s horse needs a leader on foot`);
      if (
        (action === 'body' || action === 'bolt') &&
        (!Array.isArray(options.to) || options.to.length !== 2 || !options.to.every(Number.isFinite))
      )
        say('HORSE', t, `${who}'s horse needs a destination`);
      if (options.speed !== undefined && (!Number.isFinite(options.speed) || options.speed <= 0 || options.speed > cfg.gallop))
        say('FAST', t, `${who}'s horse is sent at ${options.speed} m/s`);
    } else if (verb === v.pose) {
      if (down[who] && standingPoses.has(s[3]))
        say('RISE', t, `${who} takes the standing pose '${s[3]}' while down ('${down[who]}'): it stands up unasked`);
      if (downPoses.has(s[3])) down[who] = s[3];
      else if (riseTo.has(s[3]) || standingPoses.has(s[3])) delete down[who];
      pose[who] = s[3];
      if (s[3] === v.carryPose && !holds[who] && !coupled.has(who)) say('EMPTY', t, `${who} carries a load, with nothing in the hands`);
    } else if (verb === v.hour && !s[3]) {
      say('HOUR', t, `the hour moves to ${s[2]} inside the scene`); // at a cut to another place and day it may
    } else if (moveVerbs.has(verb)) {
      const from = at[who];
      const to = [s[3], s[4]];
      const far = from && known ? Math.hypot(to[0] - from[0], to[1] - from[1]) : NaN;
      const pace = far / Math.max(0.01, s[5]);
      const carried = s[7] === v.rideTag || ridesProp(s) || coupled.has(who);
      if (!carried && shown[who] !== false && Number.isFinite(far)) {
        const walking = isOnFoot(who, cast);
        const kind = actorKind(who);
        if (walking && s[5] < cfg.shiftTime && far > cfg.shiftFar)
          say('SLIDE', t, `${who} is moved ${far.toFixed(1)} m in ${s[5]} s: too short a time to walk it`);
        else if (walking && pace > cfg.sprint) say('FAST', t, `${who} is sent ${far.toFixed(1)} m in ${s[5]} s (${pace.toFixed(1)} m/s)`);
        else if (walking && pace > cfg.run) say('RUN', t, `${who} runs ${far.toFixed(1)} m in ${s[5]} s (${pace.toFixed(1)} m/s)`);
        else if (!walking && !kind && pace > cfg.gallop)
          say('FAST', t, `${who} rides ${far.toFixed(1)} m in ${s[5]} s (${pace.toFixed(1)} m/s)`);
      }
      at[who] = to;
      busy[who] = t + s[5];
      delete down[who];
    } else if (verb === v.act) {
      if (actorActions) {
        const actions = [...actorActions(who, cast)];
        const name = s[3];
        if (!actions.includes(name)) {
          const poses = actorPoses ? new Set(actorPoses(who, cast)) : new Set();
          const nearest = nearestAct(name, actions);
          const suggestion = nearest ? `nearest valid act '${nearest}'` : 'no valid acts are defined';
          if (poses.has(name))
            say('ACT', t, `cue ${cueNumbers.get(s)} (${who}) uses pose '${name}' as an act; use 'pose' instead (${suggestion})`);
          else say('ACT', t, `cue ${cueNumbers.get(s)} (${who}) names unknown act '${name}'; ${suggestion}`);
        }
      }
      if (typeof s[4] === 'string' && v.handReach[s[3]] && known) {
        const far = apart(who, s[4]);
        if (far > v.handReach[s[3]]) say('REACH', t, `${who} is to ${s[3]} ${s[4]} from ${far.toFixed(1)} m away`);
      }
    } else if (verb === v.prop && s[3] === v.propHand) {
      const giver = Object.keys(holds).find(id => holds[id] === who);
      if (giver && s[6] && known) {
        const far = apart(giver, s[4]);
        const sharesSaddle = pillion.get(giver) === s[4] || pillion.get(s[4]) === giver;
        if (s[7] !== 'catch' && !sharesSaddle && far > cfg.handoverReach)
          say('REACH', t, `${who} is handed from ${giver} to ${s[4]} across ${far.toFixed(1)} m`);
      }
      if (giver) delete holds[giver];
      holds[s[4]] = who;
    } else if (verb === v.prop && propDropVerbs.has(s[3])) {
      for (const id in holds) if (holds[id] === who) delete holds[id];
    } else if (strikeVerbs.has(verb) && known && isOnFoot(who, cast)) {
      const far = apart(who, s[3]);
      const runIn = (far - cfg.bladeReach) / cfg.runInSpeed;
      if (runIn > cfg.runInMax)
        say('CHARGE', t, `${who} strikes at ${s[3]} from ${far.toFixed(1)} m: ${runIn.toFixed(1)} s of running in first`);
    }
    // Those who have come to rest stand clear of each other.
    if (known && (verb === v.move[0] || verb === v.place)) {
      for (const other in at) {
        if (other === who || shown[other] === false || shown[who] === false || coupled.has(who) || coupled.has(other)) continue;
        if (flatPoses.has(pose[other]) || flatPoses.has(pose[who])) continue;
        if ((busy[other] ?? 0) > t + (verb === v.move[0] ? s[5] : 0)) continue;
        if (apart(who, other) < cfg.standApart) say('OVERLAP', t, `${who} comes to stand ${apart(who, other).toFixed(2)} m from ${other}`);
      }
    }
  }

  // Track where each actor is over time to test camera distance and camera carry speed.
  const ways = {};
  for (const id in cast) ways[id] = cast[id].p ? [[0, cast[id].p[0], cast[id].p[1]]] : [];
  for (const s of [...(event.steps ?? [])].sort((a, b) => a[0] - b[0])) {
    const way = ways[s[2]];
    if (!way || typeof s[3] !== 'number' || typeof s[4] !== 'number') continue;
    if (moveVerbs.has(s[1])) {
      const from = way[way.length - 1];
      if (from) way.push([s[0], from[1], from[2]]);
      way.push([s[0] + (typeof s[5] === 'number' ? s[5] : 0), s[3], s[4]]);
    } else if (s[1] === v.place) way.push([s[0], s[3], s[4]]);
  }
  const placeAt = (id, t) => {
    const way = ways[id];
    if (!way.length) return null;
    let i = 0;
    while (i + 1 < way.length && way[i + 1][0] <= t) i++;
    const from = way[i];
    const to = way[i + 1];
    if (!to || to[0] <= from[0] || t <= from[0]) return from;
    const k = (t - from[0]) / (to[0] - from[0]);
    return [t, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k];
  };

  const cam = event.cam ?? [];
  let farTime = 0;
  for (let i = 0; i + 1 < cam.length; i++) {
    const a = cam[i];
    const b = cam[i + 1];
    const span = b[0] - a[0];
    if (span < 0) say('ORDER', b[0], `camera key at ${b[0]} s precedes previous key at ${a[0]} s`);
    if (b[0] > event.dur + cfg.lateEpsilon) say('LATE', b[0], `a camera key at ${b[0]} s, after the scene's ${event.dur} s`);
    if (b[7] || span <= 0) continue; // a cut
    const speed = Math.hypot(b[1] - a[1], b[2] - a[2], b[3] - a[3]) / span;
    if (speed > cfg.camFast) say('CAMSPEED', a[0], `the camera goes ${speed.toFixed(1)} m/s from ${a[0]} s to ${b[0]} s`);
    const on = event.camOn && cast[event.camOn]?.p ? cast[event.camOn].p : [0, 0]; // a camera carried with one of the cast is counted from them
    const mx = on[0] + (a[1] + b[1]) / 2;
    const mz = on[1] + (a[3] + b[3]) / 2;
    const mid = (a[0] + b[0]) / 2;
    const nearest = Math.min(
      ...Object.keys(cast).map(id => {
        const p = event.camOn ? cast[id].p && [0, cast[id].p[0], cast[id].p[1]] : placeAt(id, mid);
        return p ? Math.hypot(p[1] - mx, p[2] - mz) : Infinity;
      }),
    );
    if (nearest > cfg.camFar) farTime += span;
  }
  if (farTime > event.dur * cfg.camFarShare)
    say('FARCAM', 0, `for ${farTime.toFixed(0)} of ${event.dur} s the camera is over ${cfg.camFar} m from where any of the cast is`);

  const lines = event.narration ?? [];
  const camCuts = cam.filter(k => k[7]).map(k => k[0]);
  const beatMarks = [0, ...steps.map(s => s[0]), ...camCuts];
  const hasCutNear = (t, tol = 1.0) => camCuts.some(c => Math.abs(c - t) <= tol);
  const hasPostCut = t => camCuts.some(c => c > t) || steps.some(s => s[0] > t && s[1] === v.place);

  // Collect hard scene breaks (fades into a new beat, anchor shifts, real hour jumps, and non-coupled cut teleports).
  const rawBreaks = [];
  const brAt = {};
  const brShown = {};
  const brCoupled = new Set();
  const brCarrier = new Map();
  let lastHour = typeof event.time === 'number' ? event.time : null;
  for (const id in cast) {
    brAt[id] = cast[id].p ? [cast[id].p[0], cast[id].p[1]] : null;
    brShown[id] = !cast[id].hide;
    if (cast[id].couple) {
      brCoupled.add(id).add(cast[id].couple[0]);
      brCarrier.set(id, cast[id].couple[0]);
    }
  }
  const resumesWalk = (who, t) => steps.some(o => o[2] === who && moveVerbs.has(o[1]) && o[0] >= t && o[0] <= t + 1.0);
  for (const s of steps) {
    const [t, verb, who] = s;
    const mid = t > 3 && t < event.dur - 3;
    if (verb === v.show) brShown[who] = true;
    else if (verb === v.hide) brShown[who] = false;
    else if (verb === v.couple) {
      brCoupled.add(who).add(s[3]);
      brCarrier.set(who, s[3]);
    } else if (verb === 'uncouple') {
      const host = brCarrier.get(who);
      if (host && brAt[host]) brAt[who] = [brAt[host][0], brAt[host][1]];
      brCarrier.delete(who);
      brCoupled.delete(who);
    } else if (moveVerbs.has(verb) && typeof s[3] === 'number' && typeof s[4] === 'number') brAt[who] = [s[3], s[4]];
    else if (verb === v.fade && t > 3 && t < event.dur - cfg.captionFadeTail && hasPostCut(t)) rawBreaks.push({ t, kind: 'fade' });
    else if (verb === v.anchor && mid) rawBreaks.push({ t, kind: 'anchor' });
    else if (verb === v.hour && typeof s[2] === 'number') {
      if (mid && (lastHour === null || Math.abs(s[2] - lastHour) >= 0.03)) rawBreaks.push({ t, kind: 'hour' });
      lastHour = s[2];
    } else if (verb === v.place && typeof s[3] === 'number' && typeof s[4] === 'number') {
      if (
        mid &&
        brShown[who] !== false &&
        !brCoupled.has(who) &&
        brAt[who] &&
        Math.hypot(s[3] - brAt[who][0], s[4] - brAt[who][1]) > cfg.captionTeleport &&
        hasCutNear(t) &&
        !resumesWalk(who, t)
      ) {
        rawBreaks.push({ t, kind: 'cut' });
      }
      brAt[who] = [s[3], s[4]];
    }
  }
  const hardBreaks = [];
  for (const b of rawBreaks) {
    const prev = hardBreaks[hardBreaks.length - 1];
    if (prev && b.t - prev.t <= cfg.captionBreakMerge) {
      if (prev.kind === 'fade' && b.kind !== 'fade') hardBreaks[hardBreaks.length - 1] = b;
    } else {
      hardBreaks.push(b);
    }
  }

  // Validate explicit captionAt beat timings when present, and build display windows for reading-rate and break checks.
  const tailEnd = Math.max(0, event.dur - Math.max(0, cfg.captionMargin - cfg.captionStart));
  let hasValidTimes = false;
  const windows = [];
  if (event.captionAt !== undefined) {
    if (!Array.isArray(event.captionAt) || event.captionAt.length !== lines.length) {
      say(
        'CAPTIME',
        0,
        `captionAt has ${Array.isArray(event.captionAt) ? event.captionAt.length : 'non-array'} entries for ${lines.length} captions`,
      );
    } else {
      hasValidTimes = true;
      let prevStart = -Infinity;
      let prevEnd = -Infinity;
      for (let i = 0; i < lines.length; i++) {
        const entry = event.captionAt[i];
        const isPair = Array.isArray(entry);
        const start = isPair ? entry[0] : entry;
        const explicitEnd = isPair ? entry[1] : null;
        if (!Number.isFinite(start) || start < 0 || start > event.dur + cfg.lateEpsilon) {
          say('CAPTIME', Number.isFinite(start) ? start : 0, `caption ${i + 1} start ${start} s is outside 0..${event.dur} s`);
          hasValidTimes = false;
          continue;
        }
        if (explicitEnd !== null && (!Number.isFinite(explicitEnd) || explicitEnd <= start || explicitEnd > event.dur + cfg.lateEpsilon)) {
          say('CAPTIME', start, `caption ${i + 1} end ${explicitEnd} s is invalid for start ${start} s and duration ${event.dur} s`);
          hasValidTimes = false;
          continue;
        }
        if (start <= prevStart || start < prevEnd) {
          say('CAPTIME', start, `caption ${i + 1} at ${start.toFixed(1)} s overlaps or precedes caption ${i}`);
          hasValidTimes = false;
        }
        if (!(i === 0 && start <= cfg.captionStart + cfg.captionBeatSnap)) {
          let nearest = Infinity;
          for (let m = 0; m < beatMarks.length; m++) nearest = Math.min(nearest, Math.abs(start - beatMarks[m]));
          if (nearest > cfg.captionBeatSnap) {
            say(
              'CAPTIME',
              start,
              `caption ${i + 1} starts at ${start.toFixed(1)} s with no step or camera cut within ${cfg.captionBeatSnap} s`,
            );
          }
        }
        prevStart = start;
        prevEnd = explicitEnd ?? start;
      }
      if (hasValidTimes) {
        for (let i = 0; i < lines.length; i++) {
          const entry = event.captionAt[i];
          const start = Array.isArray(entry) ? entry[0] : entry;
          let end;
          if (Array.isArray(entry) && Number.isFinite(entry[1])) end = entry[1];
          else if (i + 1 < lines.length) {
            const next = event.captionAt[i + 1];
            end = Array.isArray(next) ? next[0] : next;
          } else end = Math.max(start, tailEnd);
          windows.push([start, end]);
        }
      }
    }
  }
  if (!windows.length && lines.length) {
    const slot = (event.dur - cfg.captionMargin) / lines.length;
    for (let i = 0; i < lines.length; i++) windows.push([cfg.captionStart + i * slot, cfg.captionStart + (i + 1) * slot]);
  }
  lines.forEach((line, i) => {
    const [start, end] = windows[i];
    const span = Math.max(0.1, end - start);
    if (line.length / span > cfg.readingRate)
      say(
        'READ',
        start,
        `caption ${i + 1} has ${line.length} characters and ${span.toFixed(1)} s (${(line.length / span).toFixed(0)} a second)`,
      );
  });
  for (const b of hardBreaks) {
    for (let i = 0; i < windows.length; i++) {
      const [start, end] = windows[i];
      if (b.t > start + cfg.captionBreakLead && end - b.t > cfg.captionBreakTail) {
        say(
          hasValidTimes ? 'CAPTIME' : 'CAPBEAT',
          b.t,
          `caption ${i + 1} (${start.toFixed(1)}–${end.toFixed(1)} s) outlasts the ${b.kind} at ${b.t.toFixed(1)} s by ${(end - b.t).toFixed(1)} s`,
        );
      }
    }
  }
  return found;
}

/**
 * Resolves a scene's marker coordinates when its anchor is absent or a numeric `[x, z]` pair.
 * Worlds with named place anchors supply their own `markerOf` callback to `lintMarkers` / `lintCatalog`.
 *
 * @param {object} event Scene definition.
 * @returns {{ space: string, x: number, z: number, minApart?: number } | null}
 */
function defaultMarkerOf(event) {
  if (!event || !Array.isArray(event.marker) || event.marker.length < 2) return null;
  const [mx, mz] = event.marker;
  if (!Number.isFinite(mx) || !Number.isFinite(mz)) return null;
  if (event.at !== undefined && event.at !== null && !Array.isArray(event.at)) return null;
  const ax = Array.isArray(event.at) && Number.isFinite(event.at[0]) ? event.at[0] : 0;
  const az = Array.isArray(event.at) && Number.isFinite(event.at[1]) ? event.at[1] : 0;
  const ox = Array.isArray(event.off) && Number.isFinite(event.off[0]) ? event.off[0] : 0;
  const oz = Array.isArray(event.off) && Number.isFinite(event.off[1]) ? event.off[1] : 0;
  return { space: event.space ?? 'default', x: ax + ox + mx, z: az + oz + mz };
}

/**
 * Checks pairwise marker separation across a catalog of scenes in the same space.
 * Always compares against the full catalog so single-scene `--only` lints still catch collisions.
 *
 * @param {Array<{ event: object } | object>} scenes Scene entries (`{ event }` or bare event objects).
 * @param {object} [options]
 * @param {(event: object) => { space: string, x: number, z: number, minApart?: number } | null} [options.markerOf=defaultMarkerOf]
 * @param {Partial<typeof DEFAULT_LIMITS>} [options.limits] Threshold overrides (`markerApart`).
 * @param {string[]} [options.only=[]] Optional scene ids to report on (still checked against the whole catalog).
 * @returns {Map<string, Array<{ kind: string, t: number, text: string }>>} Findings keyed by scene id.
 */
function lintMarkers(scenes, { markerOf = defaultMarkerOf, limits = {}, only = [] } = {}) {
  const cfg = { ...DEFAULT_LIMITS, ...limits };
  const selected = only.length ? new Set(only) : null;
  const findings = new Map();
  const add = (id, text) => {
    let list = findings.get(id);
    if (!list) {
      list = [];
      findings.set(id, list);
    }
    list.push({ kind: 'MARKER', t: 0, text });
  };
  const bySpace = new Map();
  for (const entry of scenes) {
    const event = entry && entry.event ? entry.event : entry;
    const validMarker = event && Array.isArray(event.marker) && event.marker.length >= 2 && event.marker.slice(0, 2).every(Number.isFinite);
    if (!validMarker) {
      if (!selected || selected.has(event?.id)) add(event?.id ?? 'unknown scene', 'scene has no finite two-coordinate marker');
      continue;
    }
    const pos = markerOf ? markerOf(event) : null;
    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.z)) continue;
    const key = pos.space ?? 'default';
    let list = bySpace.get(key);
    if (!list) {
      list = [];
      bySpace.set(key, list);
    }
    list.push({ id: event.id, x: pos.x, z: pos.z, minApart: pos.minApart });
  }
  for (const list of bySpace.values()) {
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        const dist = Math.hypot(a.x - b.x, a.z - b.z);
        const need = Math.max(a.minApart ?? cfg.markerApart, b.minApart ?? cfg.markerApart);
        if (dist >= need) continue;
        if (!selected || selected.has(b.id)) {
          add(b.id, `marker is ${dist.toFixed(1)} m from ${a.id} (need at least ${need} m)`);
        } else if (selected.has(a.id)) {
          add(a.id, `marker is ${dist.toFixed(1)} m from ${b.id} (need at least ${need} m)`);
        }
      }
    }
  }
  return findings;
}

/**
 * Lints a list of scenes, optionally filtering by scene ids and error severity.
 *
 * @param {Array<{ event: object } | object>} scenes Scene entries (`{ event }` or bare event objects).
 * @param {object} [options]
 * @param {string[]} [options.only=[]] Optional scene ids to keep.
 * @param {boolean} [options.errorsOnly=false] When true, keep only findings in `errors`.
 * @param {Set<string>} [options.errors=DEFAULT_ERRORS] Finding kinds that fail the check.
 * @param {(id: string, cast: object) => boolean} [options.isOnFoot] Passed through to `lintScene`.
 * @param {(id: string) => string | undefined} [options.actorKind] Passed through to `lintScene`.
 * @param {(id: string, cast: object) => Iterable<string>} [options.actorActions] Passed through to `lintScene`.
 * @param {(id: string, cast: object) => Iterable<string>} [options.actorPoses] Passed through to `lintScene`.
 * @param {(event: object) => { space: string, x: number, z: number, minApart?: number } | null} [options.markerOf] Passed through to `lintMarkers`.
 * @param {Array<{ id: string, scene: string }>} [options.offeredMarkers=[]] Place markers and the scene each opens.
 * @param {Partial<typeof DEFAULT_LIMITS>} [options.limits] Passed through to `lintScene` and `lintMarkers`.
 * @param {Partial<typeof DEFAULT_VERBS>} [options.verbs] Passed through to `lintScene`.
 * @param {(kind: string) => boolean} [options.burstNeedsSpeed] Passed through to `lintScene`.
 * @returns {{ report: Array<{ id: string, n: number, dur: number, found: Array<{ kind: string, t: number, text: string }> }>, hasErrors: boolean }}
 */
function lintCatalog(
  scenes,
  {
    only = [],
    errorsOnly = false,
    errors = DEFAULT_ERRORS,
    isOnFoot,
    actorKind,
    actorActions,
    actorPoses,
    markerOf,
    offeredMarkers = [],
    limits,
    verbs,
    burstNeedsSpeed,
  } = {},
) {
  const unwrap = entry => (entry && entry.event ? entry.event : entry);
  const all = scenes.map(unwrap);
  const markerFindings = lintMarkers(all, { markerOf, limits, only });
  const selected = all.filter(event => !only.length || only.includes(event.id));
  const report = selected.map((event, i) => ({
    id: event.id,
    n: i + 1,
    dur: event.dur,
    found: [
      ...lintScene(event, { isOnFoot, actorKind, actorActions, actorPoses, limits, verbs, burstNeedsSpeed }),
      ...(markerFindings.get(event.id) ?? []),
    ].filter(f => !errorsOnly || errors.has(f.kind)),
  }));
  const sceneIds = new Set(all.map(event => event.id));
  for (const marker of offeredMarkers) {
    if (sceneIds.has(marker.scene)) continue;
    if (only.length && !only.includes(marker.id) && !only.includes(marker.scene)) continue;
    const found = [{ kind: 'MARKER', t: 0, text: `offered marker '${marker.id}' names unknown scene '${marker.scene}'` }].filter(
      f => !errorsOnly || errors.has(f.kind),
    );
    if (found.length) report.push({ id: `marker:${marker.id}`, n: report.length + 1, dur: 0, found });
  }
  const hasErrors = report.some(r => r.found.some(f => errors.has(f.kind)));
  return { report, hasErrors };
}

/**
 * Formats a `lintCatalog` report as either human-readable lines or JSON.
 *
 * @param {Array<{ id: string, n: number, dur: number, found: Array<{ kind: string, t: number, text: string }> }>} report
 * @param {object} [options]
 * @param {boolean} [options.asJson=false] Emit JSON instead of plain text.
 * @returns {string}
 */
function formatLintReport(report, { asJson = false } = {}) {
  if (asJson) return JSON.stringify(report, null, 1);
  const lines = [];
  const total = {};
  for (const { id, dur, found } of report) {
    if (!found.length) continue;
    lines.push(`${id} (${dur} s)`);
    for (const f of found) {
      total[f.kind] = (total[f.kind] || 0) + 1;
      lines.push(`  ${f.kind.padEnd(8)} ${String(f.t.toFixed(1)).padStart(5)} s  ${f.text}`);
    }
  }
  lines.push(
    `${report.length} scenes, ${report.filter(r => r.found.length).length} with findings: ` +
      Object.entries(total)
        .map(([k, v]) => `${k} ${v}`)
        .join(', '),
  );
  return lines.join('\n');
}

module.exports = {
  DEFAULT_LIMITS,
  DEFAULT_ERRORS,
  DEFAULT_VERBS,
  parseSceneLintArgs,
  defaultMarkerOf,
  lintScene,
  lintMarkers,
  lintCatalog,
  formatLintReport,
};
