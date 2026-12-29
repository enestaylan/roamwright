/**
 * A galley's sweeps or a boat's oars (a spec's `oars`): every oar run out through its port in her side, lying with its blade
 * on the water at rest, trailed aft when shipped, or pulled/backed through a real five-phase stroke (catch, drive, finish,
 * feather and recovery). Blades enter the water square, lift clear and feather flat on recovery, adapt to hull roll and heave
 * so they never fan air or strike the hull, and carry slight deterministic per-oar timing and height differences across a bank.
 *
 * Stroke kinematics follow Kleshnev (*Biomechanics of Rowing*) and Morrison, Coates & Rankov (*The Athenian Trireme*, Ch. 11–12).
 * Ship's frame: bow to -z, starboard +x. Blade geometry lies along +x with thin thickness in y and wide blade face in z, so
 * intrinsic `'YZX'` Euler `(feather, ry, -dip)` feathers flat at `feather = 0` and squares vertical at `feather = pi/2`.
 *
 * ```js
 * const spec = SHIP_PRESETS.galley,
 *   [port] = oarPorts(spec, shipLines(spec));
 * const place = oarMatrix(port, oarPose(port, 1.2)); // of that oar, at a moment of the stroke
 * ```
 *
 * @level part
 * @need a galley's oars that pull together, trail or lie shipped
 * @module
 */
import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { clamp, lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { TRS, createUnitShapes } from '../builder/primitives.js';

/** Where in a stroke an oar stands square to the hull, its blade in the water: the pose of a ship that is drawn still. */
const SWING = 0.32, // radians an oar swings fore and aft of square through a stroke
  DEPTH = 0.3, // metres a blade buries below the waterline during the drive
  CLEAR = 0.3, // metres a blade clears the waterline during feathered recovery
  REST = 0.04, // metres over the water a resting blade lies
  SHIPPED_SWING = 1.18, // radians trailed aft alongside the hull when shipped (clear of planking and water)
  INNERMOST = 0.8, // metres from her middle line where the loom's end comes to, past the inmost rower's hands
  HEADROOM = 0.5, // metres under her main deck a loom's end stays at the deepest of a stroke, clear of the deck's beams
  MIDSTROKE = Math.PI / 2, // the phase at which an oar passes square to her side with its blade deepest in the drive
  HALF_PI = Math.PI / 2,
  TIMING_JITTER = 0.085, // radians (~0.034 s at 24 spm): human bank timing spread across oars
  HEIGHT_JITTER = 0.032, // metres (~3.2 cm): human blade-height spread across oars
  SWING_JITTER = 0.014; // radians: slight per-oar arc spread

const _e = new THREE.Euler(),
  _q = new THREE.Quaternion(),
  _p = new THREE.Vector3(),
  _one = new THREE.Vector3(1, 1, 1),
  _part = new THREE.Matrix4(),
  _m = new THREE.Matrix4();
const GRIP = 0.5; // metres of a loom's inner end worn dark by hands

// Deterministic unit hash in [-1, 1] from an oar port's bank, seat index and side (zero allocations).
function portNoise(port, salt) {
  const seed = (port.bank ?? 0) * 97 + (port.i ?? 0) * 31 + (port.side > 0 ? 17 : 5) + salt * 53;
  const raw = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (raw - Math.floor(raw)) * 2 - 1;
}

/**
 * Every oar's port of a spec: `{ bank, i, side, x, y, z, outboard, inboard }`, where it pivots (metres, her frame) and how far
 * it reaches inboard and out to the blade's tip. A galley's sweeps are as long as her side is high and wide; an upper bank's
 * looms are cut short where they would rise into the beams of the main deck. A boat's oars give their own lengths
 * (`spec.oars.reach`: inboard and outboard of the thole).
 *
 * @param {object} spec - The vessel; `spec.oars` is `{ banks: heights[], n: oars a bank a side, z: the first's station, gap,
 *   reach? }`, metres.
 * @param {object} lines - Her lines (shipLines).
 * @returns {object[]} The ports, port and starboard of each oar in turn.
 */
function oarPorts(spec, lines) {
  const { banks, n, z: z0, gap, reach } = spec.oars,
    ports = [];
  banks.forEach((y, bank) => {
    for (let i = 0; i < n; i++) {
      const z = z0 + i * gap + bank * gap * 0.5,
        [x] = lines.frame(z, lines.uAt(z, y)),
        outboard = reach ? reach[1] : 4.6 + y * 1.6,
        rise = (y + DEPTH) / outboard; // how much the loom climbs a metre inboard, at the deepest of a stroke
      for (const side of [-1, 1])
        ports.push({
          bank,
          i,
          side,
          x: side * x,
          y,
          z,
          outboard,
          inboard: reach ? reach[0] : Math.max(1, Math.min(x - INNERMOST, (spec.waist - HEADROOM - y) / rise)),
        });
    }
  });
  return ports;
}

// Resolve effective mode, power and phase for one side of the boat from stroke options.
function sideOrder(port, phase, options) {
  let mode = options?.mode ?? (phase === null || phase === undefined ? 'rest' : 'pull');
  let power = options?.power ?? 1;
  let localPhase = phase;
  const sideSpec = port.side > 0 ? options?.starboard : options?.port;
  if (typeof sideSpec === 'string') mode = sideSpec;
  else if (sideSpec && typeof sideSpec === 'object') {
    if (sideSpec.mode !== undefined) mode = sideSpec.mode;
    if (sideSpec.power !== undefined) power = sideSpec.power;
    if (sideSpec.phase !== undefined) localPhase = sideSpec.phase;
  } else if (options?.turn && mode === 'pull') {
    // Turning to port (turn > 0): starboard (+1) pulls strong; port (-1) eases, rests or backs water.
    const drive = port.side * clamp(options.turn, -1, 1);
    if (drive < -0.7) {
      mode = 'back';
      power = clamp((-drive - 0.55) / 0.45, 0.35, 1);
    } else if (drive < -0.22) {
      power = clamp(1 - (-drive - 0.22) / 0.48, 0, 1);
      if (power < 0.08) mode = 'rest';
    }
  }
  return { mode, power, phase: localPhase };
}

// Five-phase rowing cycle evaluated at normalized u in [0, 1):
//   0.00..0.08 catch    — blade already squared, drops sharply into water at bow end (-swing)
//   0.08..0.40 drive    — blade squared and buried (-depth), sweeping strongly bow-to-stern (-swing -> +swing)
//   0.40..0.50 finish   — crisp vertical extraction out of water to +clear, rolling flat to feather
//   0.50..0.90 recovery — blade feathered flat (feather = 0), clear above waves, swinging steadily forward
//   0.90..1.00 squaring — wrists square blade back to vertical (pi/2) as it lowers toward the catch
function cycleKinematics(u, depth, clear, swingAmp) {
  let swing, blade, feather;
  if (u < 0.08) {
    const k = sstep(0, 0.08, u);
    swing = lerp(-swingAmp, -swingAmp * 0.92, k);
    blade = lerp(0.05, -depth * 0.92, k);
    feather = HALF_PI;
  } else if (u < 0.4) {
    const k = (u - 0.08) / 0.32;
    // Slight front-loaded acceleration during drive, passing square (swing = 0) right near u = 0.25 (MIDSTROKE).
    const ease = sstep(0, 1, k);
    swing = lerp(-swingAmp * 0.92, swingAmp * 0.94, 0.55 * ease + 0.45 * k);
    blade = -depth * (0.92 + 0.08 * Math.sin(k * Math.PI));
    feather = HALF_PI;
  } else if (u < 0.5) {
    const k = sstep(0.4, 0.5, u);
    swing = lerp(swingAmp * 0.94, swingAmp, k);
    blade = lerp(-depth * 0.92, clear, k);
    feather = HALF_PI * (1 - sstep(0.44, 0.5, u));
  } else if (u < 0.9) {
    const k = (u - 0.5) / 0.4;
    const ease = sstep(0, 1, k);
    swing = lerp(swingAmp, -swingAmp * 0.92, 0.7 * ease + 0.3 * k);
    blade = clear * (0.9 + 0.14 * Math.sin(k * Math.PI));
    feather = HALF_PI * sstep(0.86, 0.9, u) * 0.35;
  } else {
    const k = sstep(0.9, 1, u);
    swing = lerp(-swingAmp * 0.92, -swingAmp, k);
    blade = lerp(clear * 0.9, 0.05, k);
    feather = HALF_PI * (0.35 + 0.65 * sstep(0.9, 0.97, u));
  }
  return { swing, blade, feather };
}

/**
 * Pure-time oar pose (swing, dip and feather in radians) for one port at `phase` under optional hull motion and orders.
 * Supports `'pull'`, `'back'`, `'rest'` (`phase === null`) and `'shipped'` modes, per-side orders or one-sided `turn`,
 * water-adaptive blade height under hull `roll` and `heave`, and subtle per-oar bank timing and height variation.
 *
 * @param {object} port - Its port (from {@link oarPorts}).
 * @param {number | null} phase - Radians through the stroke ({@link MIDSTROKE} mid-drive square to her side); `null` at rest.
 * @param {{ swing?: number, dip?: number, feather?: number }} [out] - Reusable output record.
 * @param {object | null} [options] - Optional orders and hull motion: `{ mode, turn, port, starboard, roll, heave, waterY, variation, power }`.
 * @returns {{ swing: number, dip: number, feather: number }} Populated pose record (radians).
 */
function oarPose(port, phase, out = {}, options = null) {
  const { mode, power, phase: localPhase } = sideOrder(port, phase, options);
  const roll = options?.roll ?? 0;
  const heave = options?.heave ?? 0;
  const waterY = options?.waterY ?? 0;

  // Shipped oars trail cleanly aft alongside the hull, feathered flat and well clear of the water and planking.
  if (mode === 'shipped') {
    const bladeLocal = Math.max(0.24, port.y * 0.72);
    out.swing = SHIPPED_SWING;
    out.dip = Math.asin(clamp((port.y - bladeLocal) / port.outboard, -0.45, 0.55));
    out.feather = 0;
    return out;
  }

  // Resting oars lie square to the side with blades flat just above calm water (exact match for resting builders).
  if (mode === 'rest' || localPhase === null || localPhase === undefined) {
    out.swing = 0;
    out.dip = Math.asin(clamp((port.y - REST) / port.outboard, -1, 1));
    out.feather = 0;
    return out;
  }

  const varScale = options?.variation ?? 1;
  const phaseOff = varScale ? portNoise(port, 1) * TIMING_JITTER * varScale : 0;
  const heightOff = varScale ? portNoise(port, 2) * HEIGHT_JITTER * varScale : 0;
  const swingOff = varScale ? portNoise(port, 3) * SWING_JITTER * varScale : 0;

  const u = ((((localPhase + phaseOff) / TAU) % 1) + 1) % 1;
  const depth = DEPTH * clamp(port.outboard / 2.6, 0.72, 1.15);
  const clear = CLEAR * clamp(port.outboard / 2.6, 0.78, 1.25);
  const swingAmp = clamp((SWING + swingOff) * (0.45 + 0.55 * power), 0.14, 0.55);
  const cyc = cycleKinematics(u, depth, clear, swingAmp);

  // Backing water reverses the fore-and-aft sweep: catches aft, pushes water forward toward the bow, feathers aft.
  const swing = mode === 'back' ? -cyc.swing : cyc.swing;
  const targetWaterY = waterY + cyc.blade + heightOff;

  // Convert desired blade height relative to the water surface into hull-local Y, compensating for hull roll and heave
  // so high-side blades still reach the water on the drive and low-side blades still clear waves on recovery.
  let localBladeY = targetWaterY;
  if (roll || heave) {
    const cosR = Math.cos(roll);
    const sinR = Math.sin(roll);
    const tipX = port.x + port.side * port.outboard * Math.cos(swing) * 0.94;
    localBladeY = (targetWaterY - heave - tipX * sinR) / (Math.abs(cosR) > 0.25 ? cosR : 0.25);
  }
  const rawDip = Math.asin(clamp((port.y - localBladeY) / port.outboard, -0.55, 0.85));
  out.swing = swing;
  out.dip = clamp(rawDip, -0.42, 0.78);
  out.feather = cyc.feather;
  return out;
}

/**
 * Pure-time dimensionless rowing surge factor matching the 5-phase stroke cycle (zero mean over one cycle,
 * positive thrust peak through the drive, gentle coast through feathered recovery; negative when backing).
 *
 * @param {number | null} phase - Current stroke phase in radians, or `null` at rest.
 * @param {object | null} [options] - Optional `{ mode, power }`.
 * @returns {number} Dimensionless surge in roughly `[-0.3, +0.48]`.
 */
function oarStrokeSurge(phase, options = null) {
  const mode = options?.mode ?? (phase === null || phase === undefined ? 'rest' : 'pull');
  if (mode === 'rest' || mode === 'shipped' || phase === null || phase === undefined) return 0;
  const u = (((phase / TAU) % 1) + 1) % 1;
  // Harmonic fit to the asymmetric 40/60 drive/recovery thrust impulse with exact zero mean over [0, 1).
  const drive = 0.28 * Math.sin(TAU * (u - 0.12)) + 0.1 * Math.sin(TAU * 2 * (u - 0.11));
  const power = options?.power ?? 1;
  return (mode === 'back' ? -drive : drive) * power;
}

/**
 * The matrix that sets an oar drawn along +x from its pivot at its port, in a pose.
 * Intrinsic `'YZX'` order rotates `feather` about the shaft (+x) first, leaving column 0 (the loom axis) unchanged.
 *
 * @param {object} port - Its port (oarPorts).
 * @param {{ swing: number, dip: number, feather?: number }} pose - Its pose (oarPose).
 * @param {THREE.Matrix4} [m] - Where to write it (a shared scratch matrix otherwise, overwritten by the next call).
 * @returns {THREE.Matrix4} m.
 */
function oarMatrix(port, pose, m = _m) {
  _e.set(pose.feather ?? 0, port.side > 0 ? -pose.swing : Math.PI + pose.swing, -pose.dip, 'YZX');
  return m.compose(_p.set(port.x, port.y, port.z), _q.setFromEuler(_e), _one);
}

/**
 * Where on its loom a rower `reach` metres in from the port has his hands, in a pose.
 *
 * @param {object} port - Its port (oarPorts).
 * @param {{ swing: number, dip: number, feather?: number }} pose - Its pose (oarPose).
 * @param {number} reach - Metres in from the port.
 * @returns {number[]} [x, y, z] in the ship's frame.
 */
function loomPoint(port, pose, reach) {
  const out = oarMatrix(port, pose).elements; // its first column is the oar's outward direction
  return [port.x - out[0] * reach, port.y - out[1] * reach, port.z - out[2] * reach];
}

/**
 * Where the tip of an oar's blade lies in the ship's local frame in a given pose.
 *
 * @param {object} port - Its port (oarPorts).
 * @param {{ swing: number, dip: number, feather?: number }} pose - Its pose (oarPose).
 * @param {number[]} [out] - Reusable `[x, y, z]` output array.
 * @returns {number[]} `[x, y, z]` blade tip position in the ship's frame (metres).
 */
function oarBladeTip(port, pose, out = [0, 0, 0]) {
  const e = oarMatrix(port, pose).elements;
  out[0] = port.x + e[0] * port.outboard;
  out[1] = port.y + e[1] * port.outboard;
  out[2] = port.z + e[2] * port.outboard;
  return out;
}

/**
 * Metres of a loom's inner end worn dark by hands, for a loom `inboard` metres long.
 *
 * @param {number} inboard - The loom's length, metres.
 * @returns {number} The grip's length, metres.
 */
const loomGrip = inboard => Math.min(GRIP, inboard * 0.3);

/**
 * Makes the oar builders, cut from the given unit shapes.
 *
 * @param {object} [options]
 * @param {ReturnType<typeof createUnitShapes>} [options.shapes] - Unit shapes, as `createUnitShapes` makes.
 * @returns {{ loomInto: Function, shaftInto: Function, restingOars: Function }} loomInto(gb, m, inboard, outboard, colour, grip)
 *   an oar's inboard part under the matrix m; shaftInto(gb, m, outboard, colour) its shaft and blade; restingOars(gb, spec,
 *   lines, colour) every oar of a spec lying on the water.
 */
export function createShipOars({ shapes = createUnitShapes() } = {}) {
  // An oar's inboard part into gb under the matrix m, `inboard` metres long from its port to its end: the loom, thicker than
  // the shaft (a sweep's 0.13 m through, a small boat's oar's in proportion to her length out), and its grip (`grip` metres).
  function loomInto(gb, m, inboard, outboard, colour, grip = loomGrip(inboard)) {
    const at = (...trs) => _part.multiplyMatrices(m, TRS(...trs)),
      girth = Math.min(0.13, outboard * 0.022);
    gb.add(shapes.cyl6, colour, at(-inboard, 0, 0, girth, inboard, girth, 0, 0, -Math.PI / 2));
    gb.add(shapes.cyl6, dim(colour, 0.75), at(-inboard - 0.01, 0, 0, girth * 1.08, grip, girth * 1.08, 0, 0, -Math.PI / 2));
  }
  // Its outboard part: the shaft out from its port, and the blade at its end.
  function shaftInto(gb, m, outboard, colour) {
    const at = (...trs) => _part.multiplyMatrices(m, TRS(...trs));
    const blade = Math.min(1.7, outboard * 0.32), // a sweep's blade is 1.7 m long; a small boat's oar's in proportion
      girth = blade / 17;
    gb.add(shapes.cyl6, colour, at(0, 0, 0, girth, outboard - blade * 0.94, girth, 0, 0, -Math.PI / 2));
    gb.add(shapes.box, dim(colour, 0.9), at(outboard - blade / 2, -0.02, 0, blade, 0.045, blade * 0.18));
  }

  // Every oar of a spec drawn resting on the water, into a builder (a ship built whole).
  function restingOars(gb, spec, lines, colour) {
    for (const port of oarPorts(spec, lines)) {
      const m = oarMatrix(port, oarPose(port, null));
      loomInto(gb, m, port.inboard, port.outboard, colour);
      shaftInto(gb, m, port.outboard, colour);
    }
  }

  return { loomInto, shaftInto, restingOars };
}

export { loomGrip, loomPoint, MIDSTROKE, oarBladeTip, oarMatrix, oarPorts, oarPose, oarStrokeSurge };

/**
 * Batch a vessel's outboard oars into a fleet-wide instance buffer, preserving each port's own
 * deterministic bank variation, feathering, roll adaptation and orders with zero per-frame allocations.
 * The shaft mesh runs from its pivot along +x.
 *
 * @param {object[]} ports - Port positions in the common frame, as in {@link oarPorts}.
 * @param {number} length - Length of the unscaled shaft in metres.
 * @returns {(matrices: Float32Array, first: number, hull: THREE.Matrix4, phase: number | null, options?: object | null) => void}
 *   Write in port order, starting at instance `first`. Upload once after all vessels.
 */
export function createOarBank(ports, length) {
  const pose = {},
    local = new THREE.Matrix4(),
    world = new THREE.Matrix4();
  return (matrices, first, hull, phase, options = null) => {
    for (let i = 0; i < ports.length; i++) {
      const port = ports[i];
      oarMatrix(port, oarPose(port, phase, pose, options), local);
      local.scale(_p.set(port.outboard / length, 1, 1));
      world.multiplyMatrices(hull, local);
      world.toArray(matrices, (first + i) * 16);
    }
  };
}
