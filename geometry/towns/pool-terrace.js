/**
 * Loose rows of loungers in the shade of parasols, leaving the edges of a terrace and the pools in it clear.
 *
 * ```js
 * import { terracePlaces, buildPoolTerrace } from 'roamwright/geometry/towns/pool-terrace.js';
 *
 * const places = terracePlaces({ yard: [[0,0], [36,0], [36,24], [0,24]], seed: 5 });
 * const { near, far } = buildPoolTerrace(places, { turn: 0.15 });
 * ```
 *
 * @level place
 * @need poolside loungers in pairs under parasols
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { CityFaces, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { buildParasol } from './parasol.js';

const SEAT = 0xe8e4da;

/**
 * @param {object} options
 * @param {number[][]} options.yard The terrace outline.
 * @param {number[][][]} [options.pools] Areas to leave clear.
 * @param {number[]} [options.from] Grid origin. Defaults to the lower corner in the grid's frame.
 * @param {number[]} [options.way] Unit vector along a row.
 * @param {number[]} [options.count] Columns and rows. By default cover the yard.
 * @param {number[]} [options.spacing] Metres between parasols and between rows.
 * @param {number} [options.stagger=1.4] Alternate rows begin this far along.
 * @param {number} [options.clearance=2.4] Check this far to either side as well as the centre.
 * @param {number} [options.empty=0.62] Share of places left bare.
 * @param {number} [options.seed=0] Seed of spacing and cloth.
 * @returns {{x:number,z:number,pick:number}[]} Places to furnish.
 */
export function terracePlaces({
  yard,
  pools = [],
  from,
  way = [1, 0],
  count,
  spacing = [4.4, 3.9],
  stagger = 1.4,
  clearance = 2.4,
  empty = 0.62,
  seed = 0,
}) {
  const [ux, uz] = way,
    [across, deep] = spacing,
    chance = createHash(seed);
  if (!(across > 0 && deep > 0)) throw new RangeError('Terrace spacing must be positive');
  if (!from || !count) {
    const us = yard.map(([x, z]) => x * ux + z * uz),
      vs = yard.map(([x, z]) => z * ux - x * uz),
      u = Math.min(...us),
      v = Math.min(...vs);
    from ??= [ux * u - uz * v, uz * u + ux * v];
    count ??= [
      Math.ceil((Math.max(...us) - from[0] * ux - from[1] * uz) / across),
      Math.ceil((Math.max(...vs) - from[1] * ux + from[0] * uz) / deep),
    ];
  }
  const around = [
      [0, 0],
      [clearance, 0],
      [-clearance, 0],
      [0, clearance],
      [0, -clearance],
    ],
    isFree = (x, z) =>
      around.every(([dx, dz]) => insidePolygon(yard, x + dx, z + dz) && !pools.some(pool => insidePolygon(pool, x + dx, z + dz))),
    places = [];
  for (let i = 0; i < count[0]; i++)
    for (let j = 0; j < count[1]; j++) {
      const [on, out] = [i * across + (j % 2) * stagger, j * deep],
        [x, z] = [from[0] + ux * on - uz * out, from[1] + uz * on + ux * out];
      if (isFree(x, z) && chance(i, j, 1) > empty) places.push({ x, z, pick: chance(i, j, 2) });
    }
  return places;
}

/**
 * @param {CityFaces} faces Where the raised backs and seats go.
 * @param {object} options Position x,y,z and turn in radians, sRGB colour, and lateral offsets from the shade pole.
 */
export function buildLoungers(faces, { x = 0, y = 0, z = 0, turn = 0, colour = SEAT, offsets = [-0.75, 0.75] } = {}) {
  const [ux, uz] = [Math.cos(turn), Math.sin(turn)];
  faces.place({ x, y, z, ax: ux, az: uz, nx: -uz, nz: ux });
  faces.use(SURFACE.paint, C(colour), 0.3);
  for (const u of offsets) {
    faces.slab([u - 0.32, u + 0.32], [0.24, 0.32], [-0.6, 1.1], SIDE.all);
    faces.face([[u + 0.32, 0.32, -0.6], [u - 0.32, 0.32, -0.6], [u + 0.32, 0.72, -1.1], [u - 0.32, 0.72, -1.1]]); // prettier-ignore
    faces.face([[u - 0.32, 0.32, -0.6], [u + 0.32, 0.32, -0.6], [u - 0.32, 0.72, -1.1], [u + 0.32, 0.72, -1.1]]); // prettier-ignore
  }
}

/**
 * @param {object[]} places Rows from {@link terracePlaces}.
 * @param {object} [options]
 * @param {Function} [options.heightAt] Ground at each pole.
 * @param {number} [options.turn] Turn of the seats in radians.
 * @param {Function} [options.shade] Options of `buildParasol` for each place, given its pick from zero to one.
 * @param {object} [options.seats] Options of {@link buildLoungers}.
 * @returns {{near:object,far:object}} Faces at both distances.
 */
export function buildPoolTerrace(places, { heightAt = () => 0, turn = 0, shade, seats } = {}) {
  const near = new CityFaces(),
    far = new CityFaces();
  for (const { x, z, pick } of places) {
    const foot = { x, y: heightAt(x, z), z, turn },
      cloth = { ...foot, ...shade?.(pick) };
    buildParasol(near, cloth);
    buildParasol(far, { ...cloth, isPlain: true });
    buildLoungers(near, { ...foot, ...seats });
    buildLoungers(far, { ...foot, ...seats });
  }
  return { near: near.parts(), far: far.parts() };
}
