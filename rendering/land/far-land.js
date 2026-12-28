/**
 * The land round a world's own ground, out to its horizon, where its heights are known: one broad mesh in the colours of what grows there, a zone
 * at a time (a city's trodden earth, a park, scrub with fields), sunk a little under the near ground so that the two never shimmer.
 *
 * ```js
 * layFarLand({
 *   parent: worldGroup,
 *   heightAt: (x, z) => 20 * Math.sin(x / 700),
 *   size: 6000,
 *   near: 400,
 *   tones: { open: [0.27, 0.24, 0.125], grown: [0.12, 0.15, 0.065], every: 170, fields: [90, 130] },
 *   zones: [{ points: [[500, 500], [1500, 500], [1000, 1500]], open: [0.27, 0.22, 0.15], grown: [0.15, 0.17, 0.07], every: 55, octaves: 1 }],
 * });
 * ```
 *
 * @level matter
 * @need the country round my land as the map has it, in the colours of its woods, fields and towns
 * @module
 */
import { createHeightfieldMesh } from '../../geometry/land/heightfield.js';
import { createNoise } from '../../math/numbers/noise.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { createOpenGroundMaterial } from './open-ground.js';

/** Dry grass with scrub in it, for what no zone and no `tones` say another, linear RGB. */
export const FAR_TONES = Object.freeze({ open: [0.27, 0.24, 0.125], grown: [0.12, 0.15, 0.065] });

/**
 * The colours of one zone.
 *
 * @typedef {object} FarTones
 * @property {number[]} open Bare or dry ground, linear RGB from 0 to 1.
 * @property {number[]} grown What grows on it in patches.
 * @property {number} [every=170] Metres from one patch to the next.
 * @property {[number, number]} [soft=[0.42, 0.62]] Between which shares of the noise the one goes over into the other.
 * @property {number} [octaves=4] How ragged the patches are; 1 is round.
 * @property {[number, number]} [fields] A field's sides, metres, each a little lighter or darker; none if not given.
 */

/**
 * Which colours a place has.
 *
 * @param {object} options
 * @param {FarTones} [options.tones=FAR_TONES] Of all that no zone holds.
 * @param {(FarTones & { points: number[][] })[]} [options.zones=[]] Each with its outline, `[x, z]`; the first that holds a place counts.
 * @param {number} [options.uneven=0.07] How far a field's shade may be from its neighbour's.
 * @param {number} [options.seed=0]
 * @returns {(x: number, z: number) => number[]} Linear RGB.
 */
export function farTonesAt({ tones = FAR_TONES, zones = [], uneven = 0.07, seed = 0 } = {}) {
  const { fbm, vnoise } = createNoise(seed);
  return (x, z) => {
    const {
        open,
        grown,
        every = 170,
        soft = [0.42, 0.62],
        octaves = 4,
        fields,
      } = zones.find(({ points }) => insidePolygon(points, x, z)) ?? tones,
      thick = sstep(...soft, fbm(x / every, z / every, octaves, 5)),
      field = fields ? (vnoise(Math.floor(x / fields[0]), Math.floor(z / fields[1]), 9) - 0.5) * uneven : 0;
    return open.map((from, i) => Math.max(0, lerp(from, grown[i], thick) + field * [1, 0.57, 0][i])); // a ripe field is yellower, not whiter
  };
}

/**
 * Lays it.
 *
 * @param {object} options What {@link farTonesAt} takes, and:
 * @param {import('three').Object3D} options.parent
 * @param {(x: number, z: number) => number} options.heightAt The land's height, metres.
 * @param {number} [options.size=6000] Its side, metres.
 * @param {[number, number]} [options.middle=[0, 0]] Its middle, `[x, z]`.
 * @param {number} [options.cells=320] How many cells it has along a side.
 * @param {number} [options.near=0] Half the side of the near ground about the origin, metres, under which this one lies lower; 0 for none.
 * @param {number} [options.under=6] How much lower, metres.
 * @param {import('three').Material} [options.material] Open ground (`createOpenGroundMaterial`) if not given.
 * @returns {import('three').Mesh}
 */
export function layFarLand({
  parent,
  heightAt,
  size = 6000,
  middle: [east, south] = [0, 0],
  cells = 320,
  near = 0,
  under = 6,
  material = createOpenGroundMaterial(),
  ...colours
}) {
  const toneAt = farTonesAt(colours),
    isNear = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < near,
    mesh = createHeightfieldMesh({
      size,
      segs: cells,
      heightAt: (x, z) => heightAt(x + east, z + south) - (isNear(x + east, z + south) ? under : 0),
      colorAt: (x, y, z, up, out) => out.setRGB(...toneAt(x + east, z + south)),
      material,
    });
  mesh.position.set(east, 0, south);
  parent.add(mesh);
  return mesh;
}
