/**
 * Monumental recessed pointed-arch portal gateway (for walled inns, compounds, and palace fronts) and its lighting
 * descriptors: projecting piers, deep pointed arch with stepped shaded vault tiers, moulded frame, glazed tile frieze,
 * crenellated crown, and open or shut timber doors. Worker-safe.
 *
 * ```js
 * const shapes = createUnitShapes(),
 *   { archRing, kitNew } = createHouseKit({ shapes });
 * buildPortalGateway(kitNew(), 0, { ...{ color: [0.45, 0.17, 0.08], plaster: [0.68, 0.58, 0.4], tile: [0.04, 0.16, 0.22], timber: [0.07, 0.04, 0.02] }, archRing, box: shapes.box });
 * ```
 *
 * @level part
 * @need a tall pointed gateway with tiles, for an inn, a palace or a mosque's court
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { facePut } from './house-kit-frame.js';
import { addMerlonRow } from './fort-parts.js';

const STOREY = 5.2; // single storey height in metres
const HEIGHT = 10.4; // flanking range roof height in metres
const MERLON = 1.5;
const PASSAGE = 5; // clear doorway width in metres
const GATE_W = 15; // portal block width in metres
const GATE_OUT = 2.4; // projection proud of front wall in metres
const GATE_RISE = 2.6; // portal crown rise above flanking roof in metres
const ARCH = 4.2; // half-width of recessed portal opening in metres
const SPRING = 4.8; // arch springing height in metres
const PIER_LAMP = 3.2; // bracket lantern height on portal piers in metres
const HUNG_LAMP = 3.4; // chain-hung lantern height inside recess in metres

const FRONT_FACE = facePut(0, 0, 0);

/**
 * Builds a monumental recessed pointed-arch portal gateway standing proud of a front wall at `z = half`.
 * @param {object} kit - House-kit geometry builders (`{ stone, wall, wood }`).
 * @param {number} half - Z coordinate of the front wall face in metres (`0` when placed standalone).
 * @param {object} options - Portal state and arch primitive bindings.
 * @param {number[]} options.color - Linear RGB brick/stone colour `[r, g, b]`.
 * @param {number[]} options.plaster - Linear RGB plaster colour `[r, g, b]`.
 * @param {number[]} options.tile - Linear RGB glazed tile frieze colour `[r, g, b]`.
 * @param {number[]} options.timber - Linear RGB door timber colour `[r, g, b]`.
 * @param {Function} options.archRing - House-kit `archRing` builder.
 * @param {object} options.box - Unit box geometry (`shapes.box`).
 * @param {boolean} [options.shut=false] - Whether the timber door leaves are closed across the passage.
 * @param {number} [options.deep=1] - Foundation depth below `y = 0` in metres.
 * @returns {void}
 */
export function buildPortalGateway(kit, half, { color, plaster, tile, timber, archRing, box, shut = false, deep = 1 }) {
  const height = HEIGHT + GATE_RISE;
  const pierW = GATE_W / 2 - ARCH;
  const zMid = half + (GATE_OUT - 0.5) / 2;
  const face = half + GATE_OUT;
  const crown = SPRING + ARCH * 1.35;
  for (const s of [-1, 1]) {
    kit.stone.box(s * (ARCH + pierW / 2), -deep, zMid, pierW, height + deep, GATE_OUT + 0.5, color);
    kit.stone.box(s * (ARCH + 0.7), 0.6, face + 0.05, 0.5, crown + 0.8, 0.2, dim(color, 1.12)); // frame jambs
    if (shut) kit.wood.box(s * (PASSAGE / 4), 0, half + 0.1, PASSAGE / 2 - 0.04, 4.6, 0.2, timber);
    else kit.wood.box(s * (PASSAGE / 2 - 0.1), 0, half - 1.3, 0.16, 4.4, 2.4, timber); // open leaf
  }
  kit.stone.box(0, crown + 0.6, zMid, GATE_W, height - crown - 0.6, GATE_OUT + 0.5, color); // spandrel block above arch
  archRing(kit.stone, FRONT_FACE, dim(color, 1.06), 0, SPRING, ARCH, face - 0.35, 0.5, 0.7, 0.35, box);
  for (let k = 0; k < 4; k++) {
    const t = k / 4;
    const depth = GATE_OUT * (1 - k * 0.2);
    kit.stone.box(
      0,
      SPRING + ARCH * 1.35 * t,
      half + depth / 2,
      2 * ARCH * (1 - t * 0.7),
      ARCH * 0.34 + 0.1,
      depth,
      dim(color, 0.55 - k * 0.06),
    );
  }
  kit.wall.box(0, 4.6, half + 0.05, PASSAGE + 0.2, STOREY + 1.2 - 4.6, 0.2, plaster); // tympanum over passage
  kit.stone.box(0, 4.9, half + 0.18, PASSAGE - 1, 0.9, 0.1, tile);
  kit.stone.box(0, crown + 0.9, face + 0.05, 2 * ARCH + 1.9, 0.5, 0.2, dim(color, 1.12)); // frame lintel
  kit.stone.box(0, height - 2.3, face + 0.08, GATE_W - 1.6, 1.1, 0.2, tile); // glazed frieze band
  for (let x = -GATE_W / 2 + 1.6; x < GATE_W / 2 - 1.4; x += 0.9)
    kit.stone.box(x, height - 2.05, face + 0.12, 0.45, 0.55, 0.1, dim(tile, 1.35));
  addMerlonRow(kit.stone, GATE_W, { y: height, z: face - 0.3, color, width: MERLON, height: 0.9, depth: 0.6, step: MERLON * 2 });
}

/**
 * Returns lantern and brazier descriptors for a recessed portal gateway placed at `(u, v, y)` in a town frame with its
 * wall face at local `z = half`.
 * @param {number} u - Portal centre U in metres.
 * @param {number} v - Portal centre V in metres.
 * @param {number} y - Floor elevation in metres.
 * @param {number} half - Distance from origin to wall face in metres.
 * @returns {{ lamps: Array<[number, number, number, number, number]>, fires: Array<[number, number]> }}
 */
export function portalGatewayLights(u, v, y, half) {
  const pier = (ARCH + GATE_W / 2) / 2;
  const face = half + GATE_OUT;
  return {
    lamps: [
      [u - pier, v - face, y + PIER_LAMP, 0, 0],
      [u + pier, v - face, y + PIER_LAMP, 0, 0],
      [u, v - half - GATE_OUT / 2, y + HUNG_LAMP, SPRING - HUNG_LAMP, 0],
    ],
    fires: [],
  };
}
