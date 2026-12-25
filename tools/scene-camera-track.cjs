// A scene's camera track read from its script alone, as `roamwright/rendering/camera/camera-track.js` plays it: the keys in play at a
// second, where the lens is, and where the actor stands who carries it. Used by scene-camera-ground.cjs and scene-lint-shots.cjs.
'use strict';

/** Default scene step verbs that move the actor who carries the camera. */
const DEFAULT_VERBS = Object.freeze({ place: 'place', move: 'move' });

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = u => u * u * (3 - 2 * u);

/**
 * Returns true when a camera keyframe row carries an explicit deliberate low-shot marker
 * at index 9 (`'low'` or `{ low: true }`).
 *
 * @param {Array<unknown> | null | undefined} row Camera keyframe tuple.
 * @returns {boolean}
 */
function isLowCameraRow(row) {
  const flag = row?.[9];
  return flag === 'low' || Boolean(flag?.low);
}

/**
 * Returns true when a camera keyframe row carries an explicit intentional-framing marker
 * at index 9 (`'framed'` or `{ framed: true }`).
 *
 * @param {Array<unknown> | null | undefined} row Camera keyframe tuple.
 * @returns {boolean}
 */
function isFramedCameraRow(row) {
  const flag = row?.[9];
  return flag === 'framed' || Boolean(flag?.framed);
}

/**
 * Returns true when the active camera keyframe span at `seconds` carries an intentional-framing marker.
 * Hard cuts (`row[7]`) isolate spans so the marker never leaks across a cut.
 *
 * @param {Array<Array<unknown>>} keys Sorted camera keyframes.
 * @param {number} seconds Playback timestamp in seconds.
 * @returns {boolean}
 */
function isCameraSampleFramed(keys, seconds) {
  if (!keys || !keys.length) return false;
  if (keys.length === 1) return isFramedCameraRow(keys[0]);
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] <= seconds) i++;
  const currentKey = keys[i];
  const nextKey = keys[i + 1];
  const cutNext = Boolean(nextKey[7]);
  const src = cutNext && seconds >= nextKey[0] ? nextKey : currentKey;
  const dst = cutNext ? src : nextKey;
  return isFramedCameraRow(src) || (dst !== src && isFramedCameraRow(dst));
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
 * The keys a camera track plays at `seconds` and the eased share between them, as `roamwright/rendering/camera/camera-track.js`
 * picks them: a hard cut (`row[7]`) holds its span and never eases into the next, and a `{ steady: true }` key runs at one speed.
 *
 * @param {Array<Array<unknown>>} keys Sorted camera keyframes.
 * @param {number} seconds Playback timestamp in seconds.
 * @returns {{ src: Array<unknown>, dst: Array<unknown>, u: number }}
 */
function cameraSpanAt(keys, seconds) {
  if (!keys || !keys.length) throw new Error('camera track is empty');
  if (keys.length === 1) return { src: keys[0], dst: keys[0], u: 0 };
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] <= seconds) i++;
  const currentKey = keys[i];
  const nextKey = keys[i + 1];
  const cutNext = Boolean(nextKey[7]);
  const src = cutNext && seconds >= nextKey[0] ? nextKey : currentKey;
  const dst = cutNext ? src : nextKey;
  const share = cutNext ? 0 : clamp((seconds - currentKey[0]) / Math.max(1e-9, nextKey[0] - currentKey[0]), 0, 1);
  const u = currentKey[9]?.steady === true ? share : smoothstep(share);
  return { src, dst, u };
}

/**
 * Samples a nonempty camera track's eye position at `seconds` relative to `origin`, without requiring Three.js.
 *
 * @param {Array<Array<number|string|boolean|object>>} keys Sorted camera keyframes `[t, x, y, z, lx, ly, lz, cut?, fov?, low?]`.
 * @param {number} seconds Playback timestamp in seconds.
 * @param {{ x: number, y: number, z: number }} origin World anchor origin for the track.
 * @returns {{ x: number, y: number, z: number }} Sampled camera eye world position.
 */
function sampleCameraEye(keys, seconds, origin) {
  const { src, dst, u } = cameraSpanAt(keys, seconds);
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

module.exports = {
  cameraSpanAt,
  isCameraSampleFramed,
  isCameraSampleLow,
  isFramedCameraRow,
  isLowCameraRow,
  lerp,
  sampleCameraEye,
  sampleCarriedOrigin,
};
