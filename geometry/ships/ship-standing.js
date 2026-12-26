/**
 * A vessel's standing rigging: the shrouds that hold her masts, set up with deadeyes on a channel at the rail, with ratlines where
 * sailors climb, the topmast's own over the top, and the fife rail at a mast's foot with what is made fast there. Used by the rig
 * (ship-rig.js, ship-lateen.js). Bow to -z, metres.
 *
 * @level part
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { TRS, defaultUnitShapes } from '../builder/primitives.js';
import { IRON } from './ship-hull.js';
import { TAR } from './ship-planking.js';
import { coilDown, coilHung, hangRope, sweepRound } from './ship-ropes.js';
import { HEMP, sparOf } from './ship-sails.js';
import { sweepTimber } from './ship-timber.js';

const RATLINE_GAP = 0.4, // metres between the rungs of rope a sailor climbs
  SHROUD_GAP = 0.48, // and between the shrouds where they come down to the channel
  PIN_GAP = 0.24; // metres between the belaying pins of a rail
/** How far a rope hangs under the straight line between its ends (hangRope's `slack`): a stay set up taut, a brace, a line nobody hauls on. */
const TAUT = 0.007,
  BRACED = 0.028,
  SLACK = 0.07;

/**
 * Where a rope from aloft is made fast at the rail: a point inside the bulwark.
 * @param {object} lines - Her lines (shipLines).
 * @param {number} side - 1 starboard, -1 port.
 * @param {number} z - How far along her, metres.
 * @returns {number[]} The point [x, y, z].
 */
const railPoint = (lines, side, z) => {
  const zz = clamp(z, -lines.L * 0.92, lines.L * 0.92);
  return [side * lines.inner(zz, lines.top(zz)), lines.top(zz) - 0.05, zz];
};

/**
 * The head of her stem, where a forestay and a lateen yard's tack are made fast; it leans out as she rakes.
 * @param {object} lines - Her lines (shipLines).
 * @returns {number[]} The point [x, y, z], metres.
 */
const stemHead = lines => {
  const [, y, z] = lines.frame(-lines.L, 1);
  return [0, y + 0.04, z + 0.04];
};

/**
 * Makes the builders of the standing rigging.
 * @param {{ hash: Function }} tools - The seeded hash that hangs the coils.
 * @returns {{ shrouds: Function, topmastShrouds: Function, pinRail: Function }}
 */
export function createStandingRig({ hash }) {
  const shapes = defaultUnitShapes();

  // Shrouds from under the masthead (or the top) down to the rail either side, each set up by a pair of deadeyes and its
  // lanyard on a channel outside the hull, with ratlines between them where the mast is tall enough to be climbed.
  function shrouds(parts, spec, lines, z, head, count, climb) {
    const { rig, spar, iron } = parts,
      eye = dim(sparOf(spec), 0.45);
    for (const side of [-1, 1]) {
      const feet = [];
      for (let k = 0; k < count; k++) {
        const fz = z - 0.25 + k * SHROUD_GAP,
          [fx, fy] = railPoint(lines, side, fz),
          x = side * (Math.abs(fx) + 0.22),
          foot = [x, fy + 0.4, fz];
        feet.push(foot);
        hangRope(rig, foot, [side * 0.3, head, z], { radius: 0.022, colour: TAR, slack: 0 });
        for (const [up, size] of [
          [0.36, 0.1],
          [-0.02, 0.1],
        ])
          sweepRound(
            spar,
            [-0.045, 0, 0.045].map(out => [x + out, fy + up, fz]),
            (_, i) => size * (i === 1 ? 1 : 0.7),
            eye,
            { sides: 8 },
          ); // the two deadeyes
        for (const off of [-0.045, 0, 0.045])
          hangRope(rig, [x, fy + 0.32, fz + off], [x, fy + 0.02, fz + off], { radius: 0.012, colour: HEMP, slack: 0 }); // their lanyard'side three parts
        iron.add(shapes.box, IRON, TRS(x, fy - 0.72, fz, 0.035, 0.68, 0.055)); // the chain plate down the side
      }
      if (count > 1) {
        // the channel, a plank on edge to her side that carries the shrouds clear of it, bent as she is
        const shelf = [z - 0.25 - 0.3, ...feet.map(foot => foot[2]), feet[count - 1][2] + 0.3].map(fz => {
          const [fx, fy] = railPoint(lines, side, fz);
          return [side * (Math.abs(fx) + 0.14), fy - 0.1, fz];
        });
        sweepTimber(spar, shelf, { breadth: 0.3, depth: 0.075, colour: dim(sparOf(spec), 0.7) });
      }
      if (!climb) continue;
      const span = head - feet[0][1];
      for (let h = 0.45; h < span - 0.5; h += RATLINE_GAP) {
        const t = h / span,
          on = f => [lerp(f[0], side * 0.3, t), lerp(f[1], head, t), lerp(f[2], z, t)];
        hangRope(rig, on(feet[0]), on(feet[count - 1]), { radius: 0.009, colour: HEMP, slack: 0.018 });
      }
    }
  }

  // The topmast's own shrouds: from its head to the edges of the top it stands on, with ratlines between.
  function topmastShrouds(rig, foot, head) {
    const [, topY, z] = foot;
    for (const s of [-1, 1]) {
      const feet = [-0.35, 0.15, 0.65].map(off => [s * 1.0, topY + 0.1, z + off]),
        crown = [s * 0.08, head, z];
      for (const at of feet) hangRope(rig, at, crown, { radius: 0.015, colour: TAR, slack: 0 });
      for (let h = 0.4; h < head - topY - 0.8; h += RATLINE_GAP) {
        const t = h / (head - topY),
          on = f => [lerp(f[0], crown[0], t), lerp(f[1], crown[1], t), lerp(f[2], crown[2], t)];
        hangRope(rig, on(feet[0]), on(feet[2]), { radius: 0.008, colour: HEMP, slack: 0 });
      }
    }
  }

  // A fife rail round the mast's foot with belaying pins, the falls of the halyards coiled on the deck below it.
  function pinRail(parts, spec, lines, z, y0) {
    const { spar, rig } = parts,
      half = Math.min(0.75, lines.inner(z, y0) * 0.5),
      wood = dim(sparOf(spec), 0.8);
    for (const s of [-1, 1]) {
      spar.box(s * half, y0, z + 0.55, 0.1, 0.85, 0.1, wood);
      spar.box(s * half, y0, z - 0.55, 0.1, 0.85, 0.1, wood);
    }
    spar.box(0, y0 + 0.8, z + 0.55, half * 2 + 0.2, 0.08, 0.12, wood);
    for (let x = -half + 0.14; x < half; x += PIN_GAP) {
      sweepRound(
        spar,
        [
          [x, y0 + 0.7, z + 0.55],
          [x, y0 + 0.86, z + 0.55],
          [x, y0 + 1, z + 0.55],
        ],
        (_, i) => (i ? 0.022 : 0.013),
        dim(wood, 1.25),
      ); // a belaying pin
      if (hash(Math.round(x * 50), Math.round(z), 231) < 0.75)
        coilHung(rig, [x, y0 + 0.9, z + 0.62], 0.42 + 0.16 * hash(Math.round(x * 50), 2, 232), HEMP);
    }
    if (lines.L > 7)
      for (const s of [-1, 1]) coilDown(rig, [s * half * 0.62, y0, z + 1.05], { radius: 0.24, rope: 0.016, turns: 4, colour: HEMP });
  }

  return { shrouds, topmastShrouds, pinRail };
}

export { BRACED, SLACK, TAUT, railPoint, stemHead };
