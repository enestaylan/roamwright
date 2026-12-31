/**
 * The trees and shrubs of woods that are given by their outlines: which kinds mix in what shares, how close they stand, by chance or in the rows they were planted in. Kinds keep together in
 * small groups, as they do where they have sown themselves, and no two stems are too near each other, also where two stands overlap. Worker-safe.
 *
 * ```js
 * import { standWoods, terraceTrees } from 'roamwright/geometry/plants/wood-stands.js';
 *
 * const hill = [[0, 0], [60, 0], [60, 40], [0, 40]],
 *   plants = standWoods(
 *     [
 *       { points: hill, kinds: { blackPine: 4, ash: 1 }, apart: 5, ageSpan: 24, size: [0.8, 1.2] },
 *       { points: hill, kinds: { bush: 1 }, apart: 2.4, size: [0.5, 1], kept: 0.4 }, // its undergrowth, between the stems of what is told before it
 *     ],
 *     { isOpen: (x, z) => x > 6, seed: 3 },
 *   );
 * plants[0]; // { kind: 'blackPine', x, z, size, stand: 0 }
 * terraceTrees([{ x: 1, z: 0 }], { rise: () => 1, heightAt: x => x / 4 }); // a tree on the nearest metre contour
 * ```
 *
 * @level part
 * @need a wood, a grove, a planted slope or undergrowth within an outline
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { checkWholeRows } from '../../runtime/kinds/check-rows.js';
import { PointBuckets } from '../ground/point-buckets.js';

/** What a row of {@link standWoods} may hold. */
export const STAND_FIELDS = Object.freeze({
  'name?': 'text',
  points: 'points', // its outline
  'holes?': 'rows', // outlines within it where nothing stands: glades, yards
  kinds: 'object', // each kind and its share of the stand, in any measure
  apart: 'number', // metres from one to the next, about
  size: 'numbers', // from and up to, times the kind as grown
  'ageSpan?': 'number', // metres across a patch of similarly grown trees, 0 for independent sizes
  'kept?': 'number', // the share of the places that are taken, 0 to 1; all
  'rows?': 'number', // radians the rows run at from x towards z, for what was planted by a line; without it, by chance
  'loose?': 'number', // how far each stands from its place in the pattern, as a share of `apart`
  'clear?': 'number', // metres it keeps from what `isOpen` tells of; half of `apart`
  'groups?': 'number', // the share of its plants that are of their neighbours' kind, 0 to 1; 0.6, none in rows
});

const GROUP = 3.2, // times `apart`: how far a group of one kind reaches
  NEAREST = 0.55, // the share of the smaller of two distances that is always kept
  LOOSE = { rows: 0.12, chance: 0.32 };

// Takes a kind by its share, for a number from 0 to 1.
function chooser(kinds) {
  const names = Object.entries(kinds).filter(([, share]) => share > 0),
    whole = names.reduce((sum, [, share]) => sum + share, 0);
  return pick => {
    let left = pick * whole;
    for (const [name, share] of names) if ((left -= share) < 0) return name;
    return names.at(-1)[0];
  };
}

// A number from 0 to 1 that belongs to a square of the land.
const ownOf = (i, j, seed) => mulberry32((i * 73856093) ^ (j * 19349663) ^ (seed * 83492791))();

/**
 * @param {ReadonlyArray<object>} stands Rows of {@link STAND_FIELDS}. What is told first has its place first.
 * @param {object} [options]
 * @param {(x: number, z: number, clear: number) => boolean} [options.isOpen] Whether a stem may stand there, `clear` metres from roads and walls.
 * @param {number} [options.seed=1]
 * @returns {{ kind: string, x: number, z: number, size: number, stand: number }[]} Each plant; `stand` is the number of its row.
 */
export function standWoods(stands, { isOpen = () => true, seed = 1 } = {}) {
  checkWholeRows('standWoods', 'stands', stands, STAND_FIELDS);
  const plants = [],
    stood = new PointBuckets(plants, 6),
    { vnoise } = createNoise(seed);
  stands.forEach((stand, number) => {
    const { points, holes = [], kinds, apart, size, ageSpan = 0, kept = 1, rows, clear = apart / 2 } = stand,
      isInRows = rows !== undefined,
      { loose = isInRows ? LOOSE.rows : LOOSE.chance, groups = isInRows ? 0 : 0.6 } = stand;
    if (!(apart > 0)) throw new RangeError(`standWoods: stands[${number}] has the apart ${apart}, which is not over 0`);
    const random = mulberry32(seed * 7919 + number * 104729 + 1),
      kindOf = chooser(kinds),
      [cos, sin] = [Math.cos(rows ?? 0.41), Math.sin(rows ?? 0.41)], // no wood stands square to the map
      // each row is set off by half a step against the one before
      deep = isInRows ? apart : apart * 0.866,
      us = points.map(([x, z]) => x * cos + z * sin),
      vs = points.map(([x, z]) => z * cos - x * sin),
      far = apart * GROUP;
    for (let j = Math.floor(Math.min(...vs) / deep); j <= Math.max(...vs) / deep; j++)
      for (let i = Math.floor(Math.min(...us) / apart) - 1; i <= Math.max(...us) / apart; i++) {
        // the same number of throws for each place, so that a changed outline moves no tree within it
        const [aside, along, take, pick, grown] = [random(), random(), random(), random(), random()],
          u = (i + (isInRows ? 0 : (j & 1) / 2) + (aside - 0.5) * 2 * loose) * apart,
          v = j * deep + (along - 0.5) * 2 * loose * apart,
          x = u * cos - v * sin,
          z = v * cos + u * sin;
        if (take >= kept || !insidePolygon(points, x, z) || holes.some(hole => insidePolygon(hole, x, z)) || !isOpen(x, z, clear)) continue;
        const isTooNear = other => Math.hypot(other.x - x, other.z - z) < Math.min(apart, stands[other.stand].apart) * NEAREST;
        if (stood.some(x, z, apart * NEAREST, isTooNear)) continue;
        const kind = kindOf(
          pick < groups ? ownOf(Math.floor(x / far), Math.floor(z / far), seed + number) : (pick - groups) / (1 - groups),
        );
        // Adjacent years of planting meet gradually. Keep some individual variation even inside a single cohort.
        const age = ageSpan > 0 ? 0.34 * grown + 0.66 * vnoise(x / ageSpan, z / ageSpan, number) : grown;
        plants.push({ kind, x, z, size: size[0] + (size[1] - size[0]) * age, stand: number });
      }
  });
  return plants;
}

// Trees planted by terraces stand on lines of one height, `step` metres one over the other: each is moved up or down the slope to the nearest of them.
function onTerrace({ x, z }, step, heightAt) {
  for (let turn = 0; turn < 3; turn++) {
    const [along, across] = [heightAt(x + 3, z) - heightAt(x - 3, z), heightAt(x, z + 3) - heightAt(x, z - 3)].map(rise => rise / 6),
      slope = along * along + across * across;
    if (slope < 0.0009) return null; // too flat for any
    const height = heightAt(x, z),
      up = Math.round(height / step) * step - height;
    if (Math.abs(up) > 3 * Math.sqrt(slope)) return null;
    x += (along * up) / slope;
    z += (across * up) / slope;
  }
  return [x, z];
}

/**
 * @param {object[]} trees As returned by standWoods.
 * @param {object} options
 * @param {(x:number,z:number)=>number} options.heightAt Ground height in metres.
 * @param {(tree:object)=>number} [options.rise] Height between terraces in metres. Zero leaves that tree in place.
 * @param {(x:number,z:number)=>boolean} [options.isClear] Whether a tree may move to the point on the contour.
 * @param {number} [options.cell=3.4] Keep only the first moved tree in each square this wide.
 * @returns {object[]} The trees on their contours, retaining the original position where the slope is too gentle or the move is blocked.
 */
export function terraceTrees(trees, { heightAt, rise = () => 1, isClear = () => true, cell = 3.4 }) {
  if (!(cell > 0)) throw new RangeError('Terrace cell width must be positive');
  const near = new Set(),
    placed = [];
  for (const tree of trees) {
    const step = rise(tree),
      at = step > 0 && onTerrace(tree, step, heightAt);
    if (!at || !isClear(...at)) {
      placed.push(tree);
      continue;
    }
    const key = `${Math.round(at[0] / cell)},${Math.round(at[1] / cell)}`;
    if (near.has(key)) continue;
    near.add(key);
    placed.push({ ...tree, x: at[0], z: at[1] });
  }
  return placed;
}
