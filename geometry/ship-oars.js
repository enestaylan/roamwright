/**
 * A galley's sweeps or a boat's oars (a spec's `oars`): every oar run out through its port in her side, lying with its blade
 * on the water at rest, or pulled in time with all the rest, the blades dipping at the catch, driving aft under the water
 * and lifting clear on the way forward again. Ship's frame: bow to -z, starboard +x. Where an oar lies is plain arithmetic;
 * its looms and shafts are cut from unit shapes (createShipOars), for a ship built whole or for oars instanced to pull
 * (rendering/ship-meshes.js).
 * @module
 */
import * as THREE from 'three';
import { dim } from '../math/color.js';
import { clamp } from '../math/scalar.js';
import { C, TRS, createUnitShapes } from './primitives.js';

const SWING = 0.3, // radians an oar swings fore and aft of square through a stroke
  DEPTH = 0.3, // metres a blade goes under at the middle of the drive, and lifts clear on the way back
  REST = 0.04, // metres over the water a resting blade lies
  INNERMOST = 0.8, // metres from her middle line where the loom's end comes to, past the inmost rower's hands
  HEADROOM = 0.5, // metres under her main deck a loom's end stays at the deepest of a stroke, clear of the deck's beams
  MIDSTROKE = Math.PI / 2; // the phase at which an oar is square to her side with its blade deepest
const _e = new THREE.Euler(),
  _q = new THREE.Quaternion(),
  _p = new THREE.Vector3(),
  _one = new THREE.Vector3(1, 1, 1),
  _part = new THREE.Matrix4(),
  _m = new THREE.Matrix4();
const GRIP = 0.5; // metres of a loom's inner end worn dark by hands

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

/**
 * An oar's swing toward the stern and the dip of its blade below level, at a stroke's phase.
 *
 * @param {object} port - Its port (oarPorts).
 * @param {number | null} phase - Radians through the stroke ({@link MIDSTROKE} square to her side, blade deepest); null at rest.
 * @returns {{ swing: number, dip: number }} Radians.
 */
function oarPose(port, phase) {
  const blade = phase === null ? REST : -DEPTH * Math.sin(phase); // under the water through the drive, clear of it on the way back
  return { swing: phase === null ? 0 : -SWING * Math.cos(phase), dip: Math.asin(clamp((port.y - blade) / port.outboard, -1, 1)) };
}

/**
 * The matrix that sets an oar drawn along +x from its pivot at its port, in a pose.
 *
 * @param {object} port - Its port (oarPorts).
 * @param {{ swing: number, dip: number }} pose - Its pose (oarPose).
 * @param {THREE.Matrix4} [m] - Where to write it (a shared scratch matrix otherwise, overwritten by the next call).
 * @returns {THREE.Matrix4} m.
 */
function oarMatrix(port, pose, m = _m) {
  _e.set(0, port.side > 0 ? -pose.swing : Math.PI + pose.swing, -pose.dip, 'YZX');
  return m.compose(_p.set(port.x, port.y, port.z), _q.setFromEuler(_e), _one);
}

/**
 * Where on its loom a rower `reach` metres in from the port has his hands, in a pose.
 *
 * @param {object} port - Its port (oarPorts).
 * @param {{ swing: number, dip: number }} pose - Its pose (oarPose).
 * @param {number} reach - Metres in from the port.
 * @returns {number[]} [x, y, z] in the ship's frame.
 */
function loomPoint(port, pose, reach) {
  const out = oarMatrix(port, pose).elements; // its first column is the oar's outward direction
  return [port.x - out[0] * reach, port.y - out[1] * reach, port.z - out[2] * reach];
}

/**
 * Metres of a loom's inner end worn dark by hands, for a loom `inboard` metres long.
 *
 * @param {number} inboard - The loom's length, metres.
 * @returns {number} The grip's length, metres.
 */
const gripOf = inboard => Math.min(GRIP, inboard * 0.3);

/**
 * Makes the oar builders, cut from the given unit shapes.
 *
 * @param {object} [options]
 * @param {ReturnType<typeof createUnitShapes>} [options.shapes] - Unit shapes, as `createUnitShapes` makes.
 * @returns {{ loomInto: Function, shaftInto: Function, restingOars: Function }} loomInto(gb, m, inboard, outboard, colour, grip)
 *   an oar's inboard part under the matrix m; shaftInto(gb, m, outboard, colour) its shaft and blade; restingOars(gb, spec,
 *   lines) every oar of a spec lying on the water.
 */
export function createShipOars({ shapes = createUnitShapes() } = {}) {
  // An oar's inboard part into gb under the matrix m, `inboard` metres long from its port to its end: the loom, thicker than
  // the shaft (a sweep's 0.13 m through, a small boat's oar's in proportion to her length out), and its grip (`grip` metres).
  function loomInto(gb, m, inboard, outboard, colour, grip = gripOf(inboard)) {
    const at = (...trs) => _part.multiplyMatrices(m, TRS(...trs)),
      girth = Math.min(0.13, outboard * 0.022);
    gb.add(shapes.cyl6, colour, at(-inboard, 0, 0, girth, inboard, girth, 0, 0, -Math.PI / 2));
    gb.add(shapes.cyl6, dim(colour, 0.75), at(-inboard, 0, 0, girth * 1.08, grip, girth * 1.08, 0, 0, -Math.PI / 2));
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
  function restingOars(gb, spec, lines) {
    const colour = dim(C(spec.deckTone), 0.85);
    for (const port of oarPorts(spec, lines)) {
      const m = oarMatrix(port, oarPose(port, null));
      loomInto(gb, m, port.inboard, port.outboard, colour);
      shaftInto(gb, m, port.outboard, colour);
    }
  }

  return { loomInto, shaftInto, restingOars };
}

export { gripOf, loomPoint, MIDSTROKE, oarMatrix, oarPorts, oarPose };
