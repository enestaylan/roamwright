/**
 * Lay individual stones in an existing street mesh with `layStone`, or a seam of rock in the same distance cells as the walls of a quarter.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildRockOutcrop, layStone } from 'roamwright/geometry/towns/rock-outcrop.js';
 * const { walls, solids } = buildRockOutcrop({
 *   heightAt: x => x / 3,
 *   seams: [{ line: [[0, 0], [2, 5]], size: [0.3, 1.6], count: 24 }],
 * });
 * const near = new CityFaces(), far = new CityFaces();
 * const rock = layStone(near, { x: 3, z: 4, wide: 1.5, kind: 'field', heightAt: x => x / 3, far });
 * if (rock) solids.push(rock);
 * ```
 *
 * @level part
 * @need ledges of exposed stone or a spill of scree beside a street
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { CityFaces, SURFACE } from '../builder/city-surface.js';
import { C, colorOf } from '../builder/primitives.js';
import { scatteredPlaces } from '../ground/scattered-places.js';
import { STONE_KINDS, stoneBody } from '../stones/stone-body.js';

const COARSE = { skin: 3, breaks: 3, chips: 0, stepped: 0 };
const FOOT = Array.from({ length: 8 }, (_, i) => [Math.cos((i * TAU) / 8), Math.sin((i * TAU) / 8)]);

// Keep the broken edges and the dark foot of the same stone a builder would place on its own.
function lay(faces, { x, y, z, wide, turn, seed }, form, tint) {
  const { position, normal, color } = stoneBody(mulberry32(seed), form),
    ax = Math.cos(turn),
    az = Math.sin(turn),
    rotate = (u, w) => [u * ax - w * az, u * az + w * ax];
  let low = Infinity,
    high = -Infinity;
  for (let i = 0; i < position.length; i += 9) {
    const first = faces.claim();
    // A triangle occupies one quad in the street mesh, with the last corner doubled.
    for (let j = 0; j < 4; j++) {
      const k = i + 3 * Math.min(j, 2),
        [dx, dz] = rotate(position[k], position[k + 2]),
        [nx, nz] = rotate(normal[k], normal[k + 2]),
        up = y + wide * position[k + 1];
      low = Math.min(low, up);
      high = Math.max(high, up);
      faces.use(
        SURFACE.soil,
        tint.map((value, c) => value * color[k + c]),
        0.64,
        seed,
      );
      faces.corner(first + j, [x + dx * wide, up, z + dz * wide], [nx, normal[k + 1], nz], [dx * wide, up + dz * wide], [0, 1]);
    }
  }
  return { low, high };
}

/**
 * @param {object} options Metres.
 * @param {Function} [options.heightAt] Finished ground at (x,z).
 * @param {{line: number[][], count?: number, spread?: number, size?: number[], kind?: keyof typeof STONE_KINDS, colour?: number, seed?: number}[]} options.seams
 *   Along each line, count stones (16), up to spread (1 m) either side. Size is the least and greatest width (0.18 to 1.4 m).
 *   Kind defaults to broken stone. Colour is sRGB.
 * @param {number} [options.seed=1] Arrangement and fractures.
 * @param {number} [options.step=0.25] Stones rising less than this can be stepped over.
 * @returns {{walls: object[], solids: object[]}} Near and distant parts for buildQuarterGrounds and the stones that bar the way.
 */
export function buildRockOutcrop({ seams, heightAt = () => 0, seed = 1, step = 0.25 }) {
  const walls = [],
    solids = [];
  for (const [
    i,
    { line, count = 16, spread = 1, size: [small, large] = [0.18, 1.4], kind = 'broken', colour = 0x837d73, seed: own = seed + 997 * i },
  ] of seams.entries()) {
    const near = new CityFaces(),
      far = new CityFaces(),
      tint = C(colour),
      places = scatteredPlaces({ count, beside: { line, side: 0, to: spread, towards: 0.45 }, seed: own });
    if (!places.length) continue;
    for (const place of places) {
      const { share, other } = place,
        wide = small + (large - small) * share ** 2,
        distant = wide >= Math.min(0.68, large * 0.72) || (place === places.at(-1) && !far.faces),
        solid = layStone(near, {
          ...place,
          wide,
          kind,
          heightAt,
          step,
          far: distant ? far : undefined,
          colour: tint.map(value => value * (0.78 + 0.46 * other)),
        });
      if (solid) solids.push(solid);
    }
    const a = line[0],
      b = line.at(-1);
    walls.push({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, near: near.parts(), far: far.parts() });
  }
  return { walls, solids };
}

/**
 * Set one stone into finished ground. Its lower face stays buried and its fractures follow the same seed at both distances.
 * @param {CityFaces} faces Street or garden to receive the stone.
 * @param {object} options
 * @param {number} options.x Centre in metres.
 * @param {number} options.z Centre in metres.
 * @param {number} [options.wide=1] Nominal width in metres before weathering.
 * @param {number} [options.turn=0] Radians from +x towards +z.
 * @param {keyof typeof STONE_KINDS} [options.kind='broken'] Shape and wear.
 * @param {number | number[]} [options.colour=0x837d73] Packed sRGB or linear RGB channels.
 * @param {number} [options.seed=1] Fractures and chips.
 * @param {(x: number, z: number) => number} [options.heightAt] Finished ground in metres, level at zero by default.
 * @param {number} [options.step=0.25] Minimum exposed height in metres that bars the way.
 * @param {CityFaces} [options.far] Also lay a coarse stone here for distant views.
 * @returns {{points: number[][], y0: number, y1: number} | null} Solid for the walk, or null for a stone low enough to step over.
 */
export function layStone(faces, { x, z, wide = 1, turn = 0, kind = 'broken', colour = 0x837d73, seed = 1, heightAt, step = 0.25, far }) {
  const foot = heightAt ? heightAt(x, z) : 0,
    stone = { x, z, wide, turn, seed, y: foot - wide * 0.04 },
    form = STONE_KINDS[kind],
    tint = colorOf(colour),
    { low, high } = lay(faces, stone, wide < 0.45 ? { ...form, ...COARSE } : form, tint);
  if (far) lay(far, stone, { ...form, ...COARSE }, tint);
  return high - foot >= step ? { points: FOOT.map(([dx, dz]) => [x + dx * wide * 0.43, z + dz * wide * 0.43]), y0: low, y1: high } : null;
}
