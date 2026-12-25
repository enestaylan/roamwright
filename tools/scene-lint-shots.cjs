// What a scene's shots hold, read from its script alone (no browser): a shot with nobody in its frame, and a camera left tens
// of metres above the people it shows. Used by scene-lint.cjs, and with a land's ground by any world that has it in Node.
//   const { lintShots } = require('roamwright/tools/scene-lint-shots.cjs');
'use strict';

const { cameraSpanAt, lerp, sampleCarriedOrigin } = require('./scene-camera-track.cjs');

/** Limits of the two rules: metres, seconds and degrees. */
const SHOT_LIMITS = Object.freeze({
  shotLeast: 2, // a shorter shot is an insert (a hand, a blade, a door) and may hold nobody
  shotEvery: 0.5, // how often a shot is sampled
  shotMargin: 2, // degrees a body may stand outside the frame's edge and still show
  bodyWide: 0.4, // half a body's breadth
  steepShot: 60, // a camera tilted this far down sees all round what it looks at
  crowdApart: 1.5, // metres between the members of a troop that gives no gap
  camAbove: 30, // how high a camera may stand over the people it shows: past this one is under a twentieth of the frame tall
  aimedAt: 4, // how near a body the aim passes for the aim's height to tell the body's (it may stand on a bridge or a deck)
  defaultFov: 58, // a row with no lens of its own: the vertical field of view of a standard stage
  aspect: 16 / 9,
});

/** The step names the rules read; a world gives its own over them, as it does to scene-lint.cjs. */
const SHOT_VERBS = Object.freeze({ anchor: 'anchor', place: 'place', show: 'show', hide: 'hide', move: ['move', 'back'], fall: 'fall' });

const DEGREES = 180 / Math.PI,
  FALLS = 1, // seconds a fall is taken to last: near enough to say where they are after it
  AT_CUT = 0.2; // seconds from a cut within which a step belongs to it
/** The seconds at which a camera's shots begin. */
const cutsOf = cam => cam.filter((row, i) => i === 0 || row[7]).map(row => row[0]);
const last = (rows, t) => {
  let found = null;
  for (const row of rows) if (row[0] <= t) found = row;
  return found;
};

/** Where something is along `[seconds, x, z, height?]` marks at `t`, on a straight line between two marks. */
function wayAt(way, t) {
  if (!way.length) return null;
  let i = 0;
  while (i + 1 < way.length && way[i + 1][0] <= t) i++;
  const from = way[i],
    to = way[i + 1];
  if (!to || to[0] <= from[0] || t <= from[0]) return from;
  const u = (t - from[0]) / (to[0] - from[0]);
  return [t, lerp(from[1], to[1], u), lerp(from[2], to[2], u), to[3]];
}

/**
 * Everybody a script puts on its stage: the cast, and the troops a scene declares (`event.troops`, moved by
 * `[seconds, 'cue', set, 'go' | 'back' | 'issue' | 'show' | 'hide', troop, ...]`).
 *
 * @param {object} event Scene definition.
 * @param {object} verbs The world's verb names (as `SHOT_VERBS`).
 * @returns {Array<{ id: string, reach: number, way: number[][], seen: Array<[number, boolean]> }>} Each with its marks
 *   `[seconds, x, z, height?]` from the anchor (a height as the step gives it: metres, `'ground'` or `['ground', metres]`), when it is shown, and how far (metres) its members stand from that mark.
 */
function bodiesOnStage(event, verbs, { crowdApart } = SHOT_LIMITS) {
  const moves = new Set([...verbs.move, 'deck']);
  const steps = [...(event.steps ?? [])].sort((a, b) => a[0] - b[0]);
  const cuts = cutsOf(event.cam ?? []);
  const bodies = new Map();
  for (const [id, member] of Object.entries(event.cast ?? {}))
    bodies.set(id, { id, reach: 0, way: member.p ? [[0, member.p[0], member.p[1], member.y]] : [], seen: [[0, !member.hide]] });
  const troops = new Map();
  for (const [id, troop] of Object.entries(event.troops ?? {})) {
    if (!troop.at) continue;
    const [across, along] = Array.isArray(troop.gap) ? troop.gap : [troop.gap ?? crowdApart, troop.gap ?? crowdApart],
      wide = troop.wide || Math.ceil(Math.sqrt(troop.n || 1)),
      deep = Math.ceil((troop.n || 1) / wide);
    troops.set(id, {
      id,
      reach: Math.hypot(wide * across, deep * along) / 2,
      way: [[0, troop.at[0], troop.at[1]]],
      seen: [[0, !troop.hide]],
    });
  }
  const go = (body, t, x, z, seconds, height) => {
    const from = body.way[body.way.length - 1];
    if (from) body.way.push([t, ...from.slice(1)]);
    body.way.push([t + (Number(seconds) || 0), x, z, height ?? from?.[3]]);
  };
  for (const s of steps) {
    const [t, verb, who] = s;
    if (verb === 'cue') {
      for (const name of Array.isArray(s[4]) ? s[4] : [s[4]]) {
        const troop = troops.get(name);
        if (!troop) continue;
        if (s[3] === 'go' || s[3] === 'back') go(troop, t, s[5], s[6], s[7]);
        else if (s[3] === 'show' || s[3] === 'hide') troop.seen.push([t, s[3] === 'show']);
        else if (s[3] === 'issue') {
          troop.way.push([t, s[5], s[6]]);
          go(troop, t, s[7], s[8], Math.hypot(s[7] - s[5], s[8] - s[6]) / (s[10] || 1.4));
          troop.seen.push([t, true]);
        }
      }
      continue;
    }
    const body = bodies.get(who);
    if (!body) continue;
    if (verb === verbs.show || verb === verbs.hide) body.seen.push([t, verb === verbs.show]);
    else if (verb === verbs.fall) {
      if (s[4]?.to) go(body, t, ...s[4].to, FALLS, s[4].y); // they lie where they fell to
    } else if (typeof s[3] !== 'number' || typeof s[4] !== 'number') continue;
    else if (verb === verbs.place) {
      const from = body.way[body.way.length - 1];
      // At a cut a place is a jump: they stood where they were until then. In the middle of a shot it takes over where a cue
      // of the world's own has brought them, and the way there is read as a straight one.
      if (from && cuts.some(cut => Math.abs(cut - t) <= AT_CUT)) body.way.push([t, ...from.slice(1)]);
      body.way.push([t, s[3], s[4], s[5]]);
      body.seen.push([t, true]); // a place shows whoever it sets down
    } else if (moves.has(verb)) go(body, t, s[3], s[4], s[5], s[6]);
  }
  return [...bodies.values(), ...troops.values()];
}

// The camera at `t` from the scene's anchor, or null when it follows something the script gives no mark for.
function shotAt(event, t, steps, { defaultFov }) {
  const { src, dst, u } = cameraSpanAt(event.cam, t);
  if (typeof src[4] === 'string' || typeof dst[4] === 'string') return null;
  const o = event.camOn ? sampleCarriedOrigin(event, event.carriedBy ? 0 : t, { x: 0, y: 0, z: 0 }, steps) : { x: 0, y: 0, z: 0 };
  return {
    eye: [o.x + lerp(src[1], dst[1], u), lerp(src[2], dst[2], u), o.z + lerp(src[3], dst[3], u)],
    aim: [o.x + lerp(src[4], dst[4], u), lerp(src[5], dst[5], u), o.z + lerp(src[6], dst[6], u)],
    fov: lerp(src[8] || defaultFov, dst[8] || defaultFov, u),
  };
}

/** Whether a body `reach` metres round `(x, z)` stands in a shot's frame, left to right: how high it stands is the ground's. */
function inShot({ eye, aim, fov }, x, z, reach, { shotMargin, bodyWide, steepShot, aspect }) {
  const dx = x - eye[0],
    dz = z - eye[2],
    away = Math.hypot(dx, dz),
    ahead = Math.hypot(aim[0] - eye[0], aim[2] - eye[2]);
  if (away <= reach + bodyWide || Math.atan2(eye[1] - aim[1], ahead) * DEGREES > steepShot) return true;
  const half = Math.atan(Math.tan(fov / 2 / DEGREES) * aspect) * DEGREES;
  let off = Math.abs(Math.atan2(dx, dz) - Math.atan2(aim[0] - eye[0], aim[2] - eye[2])) * DEGREES;
  if (off > 180) off = 360 - off;
  return off <= half + shotMargin + Math.asin(Math.min(1, (reach + bodyWide) / away)) * DEGREES;
}

// How high the lens stands over a body, or NaN where the script and the ground given do not tell.
function lensOver(shot, [, x, z, height], reach, groundAt, { aimedAt }) {
  if (typeof height === 'number') return shot.eye[1] - height;
  const lift = Array.isArray(height) && height[0] === 'ground' ? height[1] : height === undefined || height === 'ground' ? 0 : NaN;
  const overGround = groundAt ? shot.eye[1] - groundAt(x, z) - lift : NaN,
    overAim = Math.hypot(shot.aim[0] - x, shot.aim[2] - z) <= aimedAt + reach ? shot.eye[1] - shot.aim[1] : NaN;
  return Number.isNaN(overGround) ? overAim : Math.min(overGround, Number.isNaN(overAim) ? Infinity : overAim);
}

/**
 * Finds the shots with nobody in the frame (NOBODY) and those whose camera stands tens of metres above everyone they show
 * (CAMHIGH). A shot is what plays between two cuts.
 *
 * @param {object} event Scene definition (`{ dur, cast, steps, cam, camOn?, carriedBy?, troops? }`).
 * @param {object} [options]
 * @param {object} [options.verbs] The world's verb names, over `SHOT_VERBS`.
 * @param {object} [options.limits] Overrides of `SHOT_LIMITS`.
 * @param {number[]} [options.views=[]] The seconds at which shots begin that are meant so: they hold no one (a coast, a
 *   wreck, a creature that belongs to the set) or look down on a whole field from the sky.
 * @param {(x: number, z: number) => number} [options.groundAt] The ground's height from the scene's anchor, where it is
 *   known; without it a body's height is told by a shot aimed at it.
 * @returns {Array<{ kind: string, t: number, text: string }>}
 */
function lintShots(event, { verbs: given = {}, limits = {}, views = [], groundAt = null } = {}) {
  const cfg = { ...SHOT_LIMITS, ...limits },
    verbs = { ...SHOT_VERBS, ...given },
    cam = event.cam ?? [],
    found = [];
  if (!cam.length || !Object.keys(event.cast ?? {}).length) return found;
  if ((event.steps ?? []).some(s => s[1] === verbs.anchor)) return found; // its places are then counted from somewhere else
  const steps = [...(event.steps ?? [])].sort((a, b) => a[0] - b[0]),
    bodies = bodiesOnStage(event, verbs, cfg),
    starts = cutsOf(cam);
  for (let i = 0; i < starts.length; i++) {
    const from = starts[i],
      to = Math.min(event.dur, starts[i + 1] ?? event.dur);
    if (to - from < cfg.shotLeast) continue;
    let anybody = false,
      least = Infinity, // the least the camera stands over anyone it shows, over the whole shot
      above = '',
      told = true, // false once somebody shows whose height nothing tells
      read = true;
    for (let t = from + 0.05; t < to && read; t += cfg.shotEvery) {
      const shot = shotAt(event, t, steps, cfg);
      if (!shot) {
        read = false;
        break;
      }
      for (const body of bodies) {
        if (!last(body.seen, t)?.[1]) continue;
        const at = wayAt(body.way, event.carriedBy ? 0 : t);
        if (!at || !inShot(shot, at[1], at[2], body.reach, cfg)) continue;
        anybody = true;
        const over = lensOver(shot, at, body.reach, groundAt, cfg);
        if (Number.isNaN(over)) told = false;
        else if (over < least) {
          least = over;
          above = body.id;
        }
      }
    }
    if (!read) continue;
    if (views.some(t => Math.abs(t - from) < 0.05)) continue;
    if (!anybody) found.push({ kind: 'NOBODY', t: from, text: `nobody is in the frame from ${from} s to ${+to.toFixed(1)} s` });
    else if (told && least > cfg.camAbove)
      found.push({
        kind: 'CAMHIGH',
        t: from,
        text: `the camera stands ${least.toFixed(0)} m above ${above}, the nearest to its height of those it shows, from ${from} s to ${+to.toFixed(1)} s`,
      });
  }
  return found;
}

module.exports = { SHOT_LIMITS, bodiesOnStage, inShot, lintShots };
