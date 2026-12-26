/**
 * A vessel's round timbers aloft: her masts, bound with rope where they are built of several trees, and her yards. Used by the rig
 * (ship-rig.js, ship-lateen.js). Bow to -z, metres.
 *
 * @level part
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { lerp } from '../../math/numbers/scalar.js';
import { sweepRound } from './ship-ropes.js';
import { HEMP } from './ship-sails.js';

const WOOLDING = 1.7; // metres between the turns of rope that bind a built mast

/**
 * A mast's round timber from one height to another, thinner as it rises, with the turns of rope that bind a built one.
 * @param {{ spar: object, rig?: object }} parts - The builder of her spars, and of her ropes for a mast that is bound.
 * @param {object} mast
 * @param {number} mast.z - Where it stands along her, metres.
 * @param {number[]} mast.heights - Where it begins and ends, metres.
 * @param {number[]} mast.breadths - How thick it is at each, metres.
 * @param {number[]} mast.wood - Linear.
 * @param {boolean} [mast.far] - The light pole seen from afar.
 */
export function mastPole({ spar, rig }, { z, heights: [from, to], breadths: [thick, thin], wood, far }) {
  const rise = 5,
    path = Array.from({ length: far ? 2 : rise + 1 }, (_, i) => [0, lerp(from, to, i / (far ? 1 : rise)), z]);
  sweepRound(spar, path, share => lerp(thick, thin, share * share) / 2, wood, { sides: far ? 6 : 12 });
  if (!rig || far || thick < 0.3) return;
  for (let y = from + WOOLDING; y < to - 0.6; y += WOOLDING) {
    const share = (y - from) / (to - from),
      size = lerp(thick, thin, share * share) / 2;
    sweepRound(
      rig,
      [-0.09, 0.09].map(up => [0, y + up, z]),
      size + 0.012,
      dim(HEMP, 0.7),
      { sides: 12, closed: 9 },
    );
  }
}

/**
 * A yard: thickest at its slings, half as thick at its arms.
 * @param {object} spar - The builder of her spars.
 * @param {number[]} from - The point of one arm, metres.
 * @param {number[]} to - The other's.
 * @param {object} yard
 * @param {number} yard.thick - Its radius at its slings, metres.
 * @param {number[]} yard.wood - Linear.
 * @param {boolean} [yard.far] - The light spar seen from afar.
 */
export function yardSpar(spar, from, to, { thick, wood, far }) {
  const shares = far ? [0, 1] : [0, 0.25, 0.5, 0.75, 1];
  sweepRound(
    spar,
    shares.map(share => [0, 1, 2].map(axis => lerp(from[axis], to[axis], share))),
    share => thick * (far ? 0.85 : 1 - 0.55 * Math.pow(Math.abs(share * 2 - 1), 1.7)),
    wood,
    { sides: far ? 5 : 8 },
  );
}
