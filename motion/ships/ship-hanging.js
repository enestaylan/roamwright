/**
 * Hanging attachments aboard a rolling and pitching vessel — lanterns, riding lights, flags, pennants,
 * loose sheets, fenders and nets — modelled as damped physical pendulums forced by hull motion.
 * Evaluated strictly as a pure function of absolute time `t` with zero per-frame allocations and zero
 * frame-to-frame state so films seek forward or backward to the exact same pose.
 *
 * Physics: simple/compound pendulum natural frequency `omega_p = sqrt(g / L_p)`, frequency ratio
 * `r = omega / omega_p`, steady-state forced phase lag `delta = atan2(2 * zeta * r, 1 - r^2)` and
 * time lag `tau = delta / omega`. Longer hanging lengths yield monotonically longer phase lag behind
 * the hull's roll.
 *
 * ```js
 * const lantern = pendulumLag(0.6, 1.2); // its period, and how far behind the hull it comes
 * ```
 *
 * @level part
 * @need lanterns, flags and nets that swing as the ship rolls
 * @module
 */
import { clamp, TAU } from '../../math/numbers/scalar.js';
import { GRAVITY } from '../physics/free-fall.js';

const KIND_TUNING = {
  lantern: { damping: 0.16, follow: 0.92, windScale: 0.08, maxAngle: 0.42 },
  fender: { damping: 0.24, follow: 0.72, windScale: 0.04, maxAngle: 0.32 },
  net: { damping: 0.28, follow: 0.78, windScale: 0.12, maxAngle: 0.36 },
  sheet: { damping: 0.22, follow: 0.85, windScale: 0.26, maxAngle: 0.46 },
  flag: { damping: 0.34, follow: 0.55, windScale: 1.0, maxAngle: 0.45 },
  pennant: { damping: 0.32, follow: 0.6, windScale: 1.0, maxAngle: 0.48 },
};

/**
 * Compute natural frequency, period, time lag (seconds) and dynamic swing gain for a hanging
 * attachment of effective pendulum length `length` (metres) driven at hull roll frequency `rollFreq` (rad/s).
 *
 * @param {number} length - Effective pendulum length from pivot to centre of oscillation in metres.
 * @param {number} [rollFreq=1.2] - Dominant hull roll angular frequency in rad/s (`2*pi / T_roll`).
 * @param {number} [damping=0.18] - Viscous/aerodynamic damping ratio `zeta`.
 * @param {number} [height=0] - Suspension height above the hull roll axis in metres (adds lateral mast-whip excitation).
 * @param {object} [out] Written to; without it a new record.
 * @returns {{ period: number, freq: number, ratio: number, phaseLag: number, lag: number, gain: number }} Pendulum dynamics.
 */
export function pendulumLag(length, rollFreq = 1.2, damping = 0.18, height = 0, out = {}) {
  const L = Math.max(0.08, length);
  const rolling = Math.max(0.15, rollFreq);
  const swinging = Math.sqrt(GRAVITY / L);
  const ratio = rolling / swinging;
  const real = 1 - ratio * ratio;
  const imag = 2 * damping * ratio;
  const phaseLag = Math.atan2(imag, real); // monotonically increasing in (0, pi) as L increases
  const lag = phaseLag / rolling; // seconds behind hull roll
  const whip = 1 + clamp((height * rolling * rolling) / GRAVITY, 0, 1.4) * 0.45;
  const gain = clamp((0.65 * whip) / Math.hypot(real, imag), 0.22, 1.45);
  out.period = TAU / swinging;
  out.freq = swinging;
  out.ratio = ratio;
  out.phaseLag = phaseLag;
  out.lag = lag;
  out.gain = gain;
  return out;
}

const _dyn = { period: 0, freq: 0, ratio: 0, phaseLag: 0, lag: 0, gain: 0 };
const _lagged = { roll: 0, pitch: 0, waveRoll: 0, wavePitch: 0 };

/**
 * Pure-time hull-local orientation of one hanging attachment at absolute `time`.
 * Under static heel (wind/turn/list), a pendulum hangs plumb (`localRoll = -staticHeel`);
 * under dynamic waves, its world-space swing lags behind the hull's wave roll by `tau(length)` seconds.
 * Flags and pennants also stream downwind in the hull's frame with multi-harmonic pure-time flutter.
 *
 * @param {number} time - Absolute simulation time in seconds.
 * @param {{ roll: number, pitch: number, waveRoll?: number, wavePitch?: number }} motion - Current hull motion at `time`.
 * @param {(sampleTime: number, out: object) => object} sampleAt - Pure-time hull motion sampler at arbitrary `t`.
 * @param {{
 *   length: number,
 *   kind?: 'lantern' | 'fender' | 'net' | 'sheet' | 'flag' | 'pennant',
 *   height?: number,
 *   rollFreq?: number,
 *   pitchFreq?: number,
 *   damping?: number,
 *   phaseOffset?: number
 * }} item - Attachment physical properties.
 * @param {{ x: number, z: number, speed: number } | null} [wind=null] - World wind direction and speed (m/s).
 * @param {number} [hullYaw=0] - Vessel heading in radians (0 = bow toward `-Z`).
 * @param {object} [out={}] - Reusable output record.
 * @returns {{ roll: number, pitch: number, yaw: number, worldRoll: number, lag: number }} Hull-local angles (radians) and lag (s).
 */
export function pendulumSwing(time, motion, sampleAt, item, wind = null, hullYaw = 0, out = {}) {
  const kind = item.kind ?? 'lantern';
  const tune = KIND_TUNING[kind] ?? KIND_TUNING.lantern;
  const damping = item.damping ?? tune.damping;
  const rollFreq = item.rollFreq ?? 1.2;
  const height = item.height ?? 0;
  const dyn = pendulumLag(item.length, rollFreq, damping, height, _dyn);

  sampleAt(time - dyn.lag, _lagged);

  const curWaveRoll = motion.waveRoll ?? motion.roll;
  const curWavePitch = motion.wavePitch ?? motion.pitch;
  const lagWaveRoll = _lagged.waveRoll ?? _lagged.roll;
  const lagWavePitch = _lagged.wavePitch ?? _lagged.pitch;
  const staticRoll = motion.roll - curWaveRoll;
  const staticPitch = motion.pitch - curWavePitch;

  // World-space pendulum angle lags behind the hull's dynamic roll by dyn.lag seconds;
  // in hull-local space, subtract the hull's own current angle so static heel stays plumb.
  const seed = item.phaseOffset ?? item.length * 7.3 + height * 1.9;
  let windRoll = 0;
  let windPitch = 0;
  let localYaw = 0;

  if (wind && wind.speed > 0.05) {
    const fx = -Math.sin(hullYaw);
    const fz = -Math.cos(hullYaw);
    const wAlong = wind.x * fx + wind.z * fz; // positive blowing bow-ward
    const wBeam = -fz * wind.x + fx * wind.z; // positive blowing toward starboard (+X)
    const speedNorm = clamp(wind.speed / 12, 0, 1.5);
    const flutter =
      Math.sin(time * (4.2 + 2.4 * speedNorm) + seed) * 0.58 +
      Math.sin(time * (7.1 + 3.1 * speedNorm) + seed * 1.7) * 0.28 +
      Math.sin(time * (11.3 + 4.0 * speedNorm) + seed * 0.6) * 0.14;

    if (kind === 'flag' || kind === 'pennant') {
      // Built trailing aft (+Z); align yaw smoothly toward the downwind direction in the hull frame + lively flutter.
      // Downwind vector in hull local coords: localX = wBeam, localZ = -wAlong.
      const downwindYaw = Math.atan2(wBeam, Math.max(0.15, -wAlong));
      localYaw = clamp(downwindYaw * 0.55, -1.1, 1.1) + flutter * (0.06 + 0.1 * speedNorm);
      // Flag billows/droops less in strong breeze, more in light air, plus roll whip from masthead.
      windRoll = clamp(wBeam * speedNorm * 0.04, -0.14, 0.14) + flutter * 0.03 * speedNorm;
    } else {
      // Lanterns, loose sheets, nets and fenders get a slight leeward blow-out and gust tremor.
      windRoll = clamp(wBeam * speedNorm * 0.045 * tune.windScale, -0.18, 0.18) + flutter * 0.014 * tune.windScale * speedNorm;
      windPitch = clamp(-wAlong * speedNorm * 0.035 * tune.windScale, -0.14, 0.14);
    }
  } else if (kind === 'flag' || kind === 'pennant') {
    // Gentle residual ripple even in light harbour air (pure function of time).
    localYaw = (0.65 * Math.sin(time * 2.9 + seed) + 0.35 * Math.sin(time * 5.3 + seed * 1.4)) * 0.06;
  }

  const worldRoll = lagWaveRoll * dyn.gain + windRoll;
  const worldPitch = lagWavePitch * Math.min(1, dyn.gain * 0.8) + windPitch;
  const localRoll = clamp(-staticRoll * tune.follow - curWaveRoll * tune.follow + worldRoll, -tune.maxAngle, tune.maxAngle);
  const localPitch = clamp(-staticPitch * tune.follow - curWavePitch * tune.follow + worldPitch, -tune.maxAngle, tune.maxAngle);

  out.roll = localRoll;
  out.pitch = localPitch;
  out.yaw = localYaw;
  out.worldRoll = motion.roll + localRoll;
  out.lag = dyn.lag;
  return out;
}

/**
 * Manage pivoted hanging attachments (`THREE.Object3D` groups) on a vessel and update them every frame
 * with zero allocations. Each item stores `{ object, length, kind?, height?, baseYaw?, damping?, phaseOffset? }`.
 *
 * @param {Array<object>} [initial=[]] - Optional initial list of hanging attachment descriptors.
 * @returns {{
 *   items: Array<object>,
 *   add: (item: object) => object,
 *   update: (time: number, motion: object, sampleAt: Function, wind?: object | null, hullYaw?: number, rollFreq?: number) => void
 * }} Hanging attachment controller.
 */
export function createShipHanging(initial = []) {
  const items = [];
  const swing = { roll: 0, pitch: 0, yaw: 0, worldRoll: 0, lag: 0 };

  function add(item) {
    if (item && item.object) {
      item.baseYaw ??= item.object.rotation.y;
      items.push(item);
    }
    return item;
  }
  for (let i = 0; i < initial.length; i++) add(initial[i]);

  function update(time, motion, sampleAt, wind = null, hullYaw = 0, rollFreq = 1.2) {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item.object.visible) continue;
      item.rollFreq = rollFreq;
      pendulumSwing(time, motion, sampleAt, item, wind, hullYaw, swing);
      item.object.rotation.set(swing.pitch, item.baseYaw + swing.yaw, swing.roll, 'YXZ');
    }
  }

  return { items, add, update };
}
