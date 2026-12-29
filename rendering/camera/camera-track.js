/**
 * A film's camera: where it is and what it looks at at each moment of a scene, from keys written by hand, and the shake a blow or a
 * gallop gives it.
 *
 * ```js
 * const shake = createCameraImpulse();
 * shake.trigger(0.8, 6); // a blow six metres off
 * ```
 *
 * @level world
 * @need a camera that flies along points I wrote down, and shakes at a blow
 * @module
 */

import { Vector3 } from 'three';
import { clamp, lerp } from '../../math/numbers/scalar.js';

// A key whose camera goes on to the next at one speed.
const steadyKey = row => row?.[9]?.steady === true;

/**
 * Returns true when a camera keyframe row carries an explicit intentional-framing flag
 * (`'framed'`, or `{ framed: true }` where it says more besides), leaving the shot as written
 * (for example, framed through a doorway or deliberately over a shoulder).
 * @param {Array<unknown> | null | undefined} row Camera keyframe tuple.
 * @returns {boolean}
 */
export function isFramedCameraRow(row) {
  const flag = row?.[9];
  return flag === 'framed' || Boolean(flag?.framed);
}

/**
 * Samples a nonempty camera track at a time in seconds. Keys in increasing time order contain
 * [seconds, x, y, z, lookX, lookY, lookZ, cut?, verticalFov?, flags?]. A cut holds the previous key
 * until its timestamp. Setting `flags` to `'low'`, or to `{ low: true }` where it says more besides, marks a deliberate low
 * shot (down to 0.4 m above ground); `{ headroom: false }` (with `low` or alone) keeps the aim where it is
 * written, unlifted for the head of anyone standing near it (a close shot of someone lying down beside a
 * standing figure); `{ steady: true }` runs to the next key at one speed instead of
 * easing out of this one and into that, for a camera that keeps pace with somebody walking, riding or sailing (alone
 * or with `low`). Writes the source key, destination key and eased fraction into `out`.
 *
 * @param {Array<Array<any>>} keys The track.
 * @param {number} t Seconds since it began.
 */
export function cameraKeyAt(keys, t, out) {
  if (keys.length === 1) {
    out.src = out.dst = keys[0];
    out.u = 0;
    return out;
  }
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
  const currentKey = keys[i],
    nextKey = keys[i + 1],
    cutNext = !!nextKey[7];
  let u = cutNext ? 0 : clamp((t - currentKey[0]) / (nextKey[0] - currentKey[0]), 0, 1);
  if (!steadyKey(currentKey)) u = u * u * (3 - 2 * u);
  out.src = cutNext && t >= nextKey[0] ? nextKey : currentKey;
  out.dst = cutNext ? out.src : nextKey;
  out.u = u;
  return out;
}

/**
 * Creates a sampler for camera position, aim and optional vertical field of view.
 * Positions and numeric targets are offsets from the supplied origin in world units.
 * A key can name a moving target in place of lookX. In that case `resolveTarget(name, out)`
 * must write its current world position into `out`.
 *
 * Call the sampler with (keys, seconds, origin, position, aim, trackState?). It writes into both
 * output vectors (and optional `trackState` metadata describing active motion, cuts, custom lenses, a low shot
 * (`lowShot`) and whether the shot keeps headroom for standing heads near its aim (`keepHeadroom`))
 * and returns the source lens in degrees, interpolating when both keys specify one.
 * An omitted source lens leaves the application's default framing in control.
 *
 * @param {(name: string, out: Vector3) => void} [resolveTarget] Required for tracks with named targets.
 */
export function createCameraTrackSampler(resolveTarget) {
  const key = { src: null, dst: null, u: 0 };
  const srcAim = new Vector3(),
    nextAim = new Vector3();

  function targetAt(row, origin, out) {
    if (typeof row[4] === 'string') {
      if (resolveTarget) resolveTarget(row[4], out);
    } else out.set(origin.x + row[4], origin.y + row[5], origin.z + row[6]);
  }

  function isLowRow(row) {
    const flag = row?.[9];
    return flag === 'low' || Boolean(flag?.low);
  }

  function dropsHeadroom(row) {
    const flag = row?.[9];
    return flag?.headroom === false;
  }

  return function sample(keys, seconds, origin, position, aim, trackState) {
    const { src, dst, u } = cameraKeyAt(keys, seconds, key);
    position.set(origin.x + lerp(src[1], dst[1], u), origin.y + lerp(src[2], dst[2], u), origin.z + lerp(src[3], dst[3], u));
    targetAt(src, origin, srcAim);
    aim.copy(srcAim);
    if (dst !== src) {
      targetAt(dst, origin, nextAim);
      aim.lerp(nextAim, u);
    }
    if (trackState) {
      trackState.namedTarget = typeof src[4] === 'string' ? src[4] : dst !== src && typeof dst[4] === 'string' ? dst[4] : null;
      trackState.explicitLens = Boolean(src[8] || (dst !== src && dst[8]));
      trackState.lowShot = Boolean(isLowRow(src) || (dst !== src && isLowRow(dst)));
      trackState.keepHeadroom = !(dropsHeadroom(src) || (dst !== src && dropsHeadroom(dst)));
      trackState.framed = Boolean(isFramedCameraRow(src) || (dst !== src && isFramedCameraRow(dst)));
      let sinceCut = Infinity;
      for (let k = keys.length - 1; k >= 1; k--) {
        if (keys[k][7] && keys[k][0] <= seconds) {
          sinceCut = seconds - keys[k][0];
          break;
        }
      }
      trackState.sinceCut = sinceCut;
      if (dst !== src && dst[0] > src[0] && seconds >= src[0] && seconds <= dst[0]) {
        const span = dst[0] - src[0],
          rawU = clamp((seconds - src[0]) / span, 0, 1),
          duDt = (steadyKey(src) ? 1 : 6 * rawU * (1 - rawU)) / span,
          posMove = Math.hypot(dst[1] - src[1], dst[2] - src[2], dst[3] - src[3]),
          aimMove = srcAim.distanceTo(nextAim);
        trackState.speed = Math.max(posMove, aimMove * 0.75) * duDt;
      } else trackState.speed = 0;
    }
    return src[8] && dst[8] ? lerp(src[8], dst[8], u) : src[8];
  };
}

/**
 * Default parameters for `createCameraImpulse`: `decayRate` (1/s trauma decay), `falloffMeters`
 * (distance attenuation scale in metres), `maxTrauma` (unitless ceiling), `positionAmplitude`
 * (metres), `aimAmplitude` (metres), `tremorWeight` (unitless continuous-tremor mix),
 * `axisWeights` (`[x, y, z]` multipliers), `aimHorizontalWeight` (unitless), and `phaseRate` /
 * `phaseBoost` (rad/s oscillation frequencies).
 */
export const DEFAULT_CAMERA_IMPULSE = Object.freeze({
  decayRate: 5.4,
  falloffMeters: 26,
  maxTrauma: 1,
  positionAmplitude: 0.085,
  aimAmplitude: 0.055,
  tremorWeight: 0.28,
  axisWeights: [1, 0.85, 0.45],
  aimHorizontalWeight: 0.55,
  phaseRate: 18,
  phaseBoost: 14,
});

/**
 * Action-scaled handheld camera micro-impulse and continuous gallop/storm tremor.
 * Zero per-frame allocations; decays smoothly to exact rest when idle.
 *
 * @param {object} [options] Each defaults to its value in {@link DEFAULT_CAMERA_IMPULSE}.
 * @param {number} [options.decayRate] How fast the shake of a blow dies away, a second.
 * @param {number} [options.falloffMeters] The distance at which a blow shakes half as much, metres.
 * @param {number} [options.maxTrauma] The most that blows add up to.
 * @param {number} [options.positionAmplitude] How far the camera is moved at the most, metres.
 * @param {number} [options.aimAmplitude] How far its aim is moved, metres at the thing looked at.
 * @param {number} [options.tremorWeight] How much a steady tremor counts beside a blow.
 * @param {number[]} [options.axisWeights] How much of it goes across, up and along.
 * @param {number} [options.aimHorizontalWeight] How much of the aim's shake goes sideways.
 * @param {number} [options.phaseRate] How fast it shakes, radians a second.
 * @param {number} [options.phaseBoost] How much faster it shakes when it shakes hard.
 * @returns {object} `trigger(strength, distanceMeters)` for a blow, `setTremor(level)` for a steady shake from 0 to 1, `apply(dt,
 *   position, aim)` each frame, which moves both in place, and `clear()`.
 */
export function createCameraImpulse({
  decayRate = DEFAULT_CAMERA_IMPULSE.decayRate,
  falloffMeters = DEFAULT_CAMERA_IMPULSE.falloffMeters,
  maxTrauma = DEFAULT_CAMERA_IMPULSE.maxTrauma,
  positionAmplitude = DEFAULT_CAMERA_IMPULSE.positionAmplitude,
  aimAmplitude = DEFAULT_CAMERA_IMPULSE.aimAmplitude,
  tremorWeight = DEFAULT_CAMERA_IMPULSE.tremorWeight,
  axisWeights = DEFAULT_CAMERA_IMPULSE.axisWeights,
  aimHorizontalWeight = DEFAULT_CAMERA_IMPULSE.aimHorizontalWeight,
  phaseRate = DEFAULT_CAMERA_IMPULSE.phaseRate,
  phaseBoost = DEFAULT_CAMERA_IMPULSE.phaseBoost,
} = {}) {
  let trauma = 0,
    tremor = 0,
    phase = 0;

  function trigger(strength = 0.5, distanceMeters = 0) {
    const attenuation = 1 / (1 + Math.max(0, distanceMeters) / falloffMeters);
    trauma = Math.min(maxTrauma, trauma + clamp(strength, 0, 1.5) * attenuation);
  }

  function setTremor(level = 0) {
    tremor = clamp(level, 0, 1);
  }

  function clear() {
    trauma = 0;
    tremor = 0;
  }

  function apply(dt, position, aim) {
    const step = Math.max(0, Math.min(dt, 0.1));
    trauma = Math.max(0, trauma - decayRate * 0.42 * step) * Math.exp(-decayRate * 0.55 * step);
    const active = Math.min(1, trauma * trauma + tremor * tremorWeight);
    if (active < 1e-4) return;
    phase += step * (phaseRate + phaseBoost * active);
    const ox = (Math.sin(phase * 1.13) * 0.65 + Math.sin(phase * 2.41 + 1.2) * 0.35) * positionAmplitude * active * axisWeights[0],
      oy = (Math.cos(phase * 1.57 + 0.4) * 0.6 + Math.sin(phase * 3.07 + 2.1) * 0.4) * positionAmplitude * active * axisWeights[1],
      oz = Math.sin(phase * 0.93 + 2.6) * positionAmplitude * active * axisWeights[2];
    position.x += ox;
    position.y += oy;
    position.z += oz;
    aim.x += ox * (aimAmplitude / positionAmplitude) * aimHorizontalWeight;
    aim.y -= oy * (aimAmplitude / positionAmplitude);
  }

  return { trigger, setTremor, clear, apply };
}
