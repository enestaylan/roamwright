/**
 * A stand for bicycles of one low rail with narrow loops bent up over it, a wheel to each, as they stand beside schools and offices. A kind of `buildFitting`; the row of single hoops is
 * `bicycles` (parked-cycles.js). Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { LOOP_RACKS } from 'roamwright/geometry/towns/loop-rack.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 *
 * const faces = new CityFaces();
 * buildFitting(faces, { kind: 'loopRack', x: 0, y: 0, z: 0, ax: 1, az: 0 });
 * buildFitting(faces, { kind: 'loopRack', x: 4, y: 0, z: 0, ax: 1, az: 0, loops: 5, apart: 0.5, colour: 0x3b5f8a, painted: true });
 * LOOP_RACKS.loopRack(faces, { loops: 4 }); // the same in the frame the faces stand in
 * ```
 *
 * @level part
 * @need a bicycle rack of loops on one rail
 * @module
 */
import { layRound } from '../builder/city-round.js';
import { SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const TUBE = 0.019, // half its thickness, metres
  FEET = 0.24; // metres from the rail to either side that a leg stands out

// A tube through its points, `[along, up, out]`.
function bentTube(faces, points, sides) {
  points.slice(1).forEach((to, i) => {
    const way = to.map((v, k) => v - points[i][k]);
    layRound(faces, points[i], way, [[TUBE, 0], [TUBE, Math.hypot(...way)]], sides); // prettier-ignore
  });
}

/** The kind, for `buildFitting`. */
export const LOOP_RACKS = Object.freeze({
  /**
   * `loops` of them `apart` metres on a rail `rail` metres over the ground, each `high` over the ground and `wide`; `spare` metres of rail beyond the last; `colour` sRGB, `painted` or bare steel; `plain` with fewer faces.
   */
  loopRack(
    faces,
    { loops = 3, apart = 0.45, high = 0.7, wide = 0.13, rail = 0.32, spare = 0.45, colour = 0x9a9c9c, painted = false, plain = false },
  ) {
    const sides = plain ? 4 : 7,
      half = ((loops - 1) * apart) / 2,
      [from, to] = [-half - 0.2, half + spare],
      bend = wide / 2;
    faces.use(SURFACE[painted ? 'paint' : 'metal'], C(colour), 0.45);
    bentTube(faces, [[from, rail, 0], [to, rail, 0]], sides); // prettier-ignore
    for (const u of [from, to]) bentTube(faces, [[u, 0, -FEET], [u, rail, 0], [u, 0, FEET]], sides); // prettier-ignore
    for (let i = 0; i < loops; i++) {
      const u = i * apart - half,
        arch = (plain ? [2] : [1, 2, 3]).map(k => [
          u - bend * Math.cos((k * Math.PI) / 4),
          high - bend + bend * Math.sin((k * Math.PI) / 4),
          0,
        ]);
      bentTube(faces, [[u - bend, rail, 0], [u - bend, high - bend, 0], ...arch, [u + bend, high - bend, 0], [u + bend, rail, 0]], sides); // prettier-ignore
    }
  },
});
