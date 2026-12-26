/**
 * Street furniture a city's builders set out: gas valves where the mains rise, benches and wells. Each is built into a house kit's
 * builders round the kit frame's origin, its front to +z. Worker-safe.
 *
 * @level place
 * @module
 */

import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { pickR } from '../../math/numbers/random.js';
import { C, TRS } from '../builder/primitives.js';
import { HOUSE_PALETTE } from '../builder/house-kit-palette.js';

/**
 * The street props, bound to a world's shapes, its house kit's gable and palette.
 * @param {object} o
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {Function} o.kitGable - The house kit's gable (`createHouseKit`), the well's roof.
 * @param {object} [o.palette] - The house palette (`hemp` for rope, `cloths` and `awnings`, sRGB hex choices); a house kit's
 *   `palette`, or the kit's default (`HOUSE_PALETTE`).
 * @param {number} [o.crank] - The height of a well's windlass, metres (1.45); a world whose figures turn it shares the figure.
 * @returns {object} `propValve(B, R)`, `propBench(B, R)`, `propWell(B, R)`, and `WHEEL`, the valve's hand-wheel geometry.
 */
export function createStreetProps({ shapes, kitGable, palette = HOUSE_PALETTE, crank: WELL_CRANK = 1.45 }) {
  const { hemp: HEMP } = palette;
  const WHEEL = new THREE.TorusGeometry(0.56, 0.05, 5, 18);

  function propValve(builders, random) {
    // a gas valve where the copper mains rise: a stone kerb, the iron valve body and its great hand-wheel; front is +z
    const copper = () => C(pickR(random, [0x6f8a6c, 0x5e7a62, 0x7a6a4a]), 0.12, random),
      iron = C(0x2a2826, 0.1, random);
    builders.stone.box(0, -0.3, 0, 2.2, 0.5, 1.5, C(0x8a8274, 0.1, random));
    builders.stone.box(0, 0.2, 0, 2.3, 0.08, 1.6, C(0x9a9284, 0.1, random));
    builders.cloth.add(shapes.cyl16, copper(), TRS(-0.5, 0.25, 0, 0.42, 1.3, 0.42));
    builders.cloth.add(shapes.cyl16, copper(), TRS(0.55, 0.25, 0, 0.34, 0.9, 0.34));
    for (const [x, y] of [
      [-0.5, 0.6],
      [-0.5, 1.3],
      [0.55, 0.75],
    ])
      builders.cloth.add(shapes.cyl16, dim(copper(), 0.8), TRS(x, y, 0, 0.56, 0.09, 0.56));
    builders.cloth.add(shapes.cyl16, copper(), TRS(-0.5, 1.15, -0.05, 0.3, 1.25, 0.3, 0, -Math.PI / 2));
    builders.cloth.add(shapes.cyl16, copper(), TRS(0.55, 0.85, -0.05, 0.26, 1.25, 0.26, 0, -Math.PI / 2)); // the mains into the wall behind
    builders.cloth.add(shapes.cyl16, iron, TRS(-0.5, 1.55, 0, 0.62, 0.42, 0.62));
    builders.cloth.add(shapes.cyl6, iron, TRS(-0.5, 1.95, 0, 0.09, 0.55, 0.09));
    builders.cloth.add(WHEEL, iron, TRS(-0.5, 2.5, 0, 1, 1, 1, 0, Math.PI / 2));
    for (let k = 0; k < 3; k++) builders.cloth.box(-0.5, 2.48, 0, 1.08, 0.05, 0.05, iron, (k * Math.PI) / 3);
    builders.cloth.add(WHEEL, iron, TRS(0.55, 1.55, 0.26, 0.55, 0.55, 0.55));
    builders.cloth.box(0.55, 1.2, 0.18, 0.05, 0.35, 0.05, iron);
    builders.cloth.box(0.95, -0.02, 0.4, 0.7, 0.04, 0.5, [0.04, 0.04, 0.04]); // the iron plate over the pit
  }

  function propBench(B, R) {
    const w = C(0x5a4632, 0.15, R);
    B.wood.box(0, 0.42, 0, 1.8, 0.07, 0.42, w);
    B.wood.box(0, 0.5, -0.2, 1.8, 0.5, 0.06, w);
    for (const sx of [-1, 1]) B.stone.box(sx * 0.75, -0.2, 0, 0.16, 0.64, 0.42, C(0x8d8676, 0.1, R));
  }
  function propWell(builders, random) {
    const st = C(0x8d8676, 0.08, random),
      tim = C(0x3f2e20);
    builders.stone.add(shapes.cyl16, dim(st, 0.8), TRS(0, -0.4, 0, 3.2, 0.52, 3.2));
    builders.stone.add(shapes.cyl16, st, TRS(0, 0, 0, 2.0, 0.95, 2.0));
    builders.cloth.add(shapes.cyl16, [0.01, 0.012, 0.014], TRS(0, 0.9, 0, 1.5, 0.07, 1.5));
    for (const sx of [-1, 1]) builders.wood.box(sx * 1.05, 0, 0, 0.16, 2.6, 0.16, tim);
    // the windlass at a working height between the posts, in iron-bound bearings, with the rope coiled on it; its crank, rope and bucket
    // move, and a world builds them apart
    builders.wood.add(shapes.cyl6, tim, TRS(-1.15, WELL_CRANK, 0, 0.14, 2.3, 0.14, 0, 0, -Math.PI / 2));
    builders.wood.add(shapes.cyl16, HEMP, TRS(-0.15, WELL_CRANK, 0, 0.22, 0.5, 0.22, 0, 0, -Math.PI / 2));
    for (const sx of [-1, 1]) builders.wood.box(sx * 1.05, WELL_CRANK - 0.13, 0, 0.24, 0.26, 0.24, C(0x2b2927));
    kitGable(builders, { R: random, tim }, 0, 2.6, 0, 2.5, 1.5, 0.7, 0, C(0x6b4034, 0.1, random), null, { eave: 0.2, over: 0.15 });
  }
  return { WHEEL, propBench, propValve, propWell };
}
