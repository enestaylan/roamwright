/**
 * A glass roof of two slopes over an opening in a flat one, as over the street of a shopping centre or a market hall: rafters and bars with panes between them, glazed ends, and trusses that one sees
 * from below. A roof light of a plan has it by its word `pitched`. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { readRidge, layRidgeSteel } from 'roamwright/geometry/premises/glass-ridge.js';
 *
 * const hole = [[2, 2], [2, 10], [38, 10], [38, 2]];
 * const ridge = readRidge({ rise: 2.6, truss: 6 }, hole, 'street');
 * const steel = new CityFaces();
 * layRidgeSteel(steel, ridge, 8.5, true);
 * ```
 *
 * @level part
 * @need a pitched glass roof over a mall's street, an arcade or a market hall
 * @module
 */
import { OPEN_SKY, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { lay } from './level-faces.js';

/**
 * What it has that says nothing of it: metres its ridge stands over its foot, the way the ridge runs (`'x'`, `'z'`, or null for the longer one), metres from rafter to rafter at most, how many panes a slope has from foot
 * to ridge, half the thickness of a rafter and of a bar, metres from truss to truss (0 for none) and how deep their tie hangs under the foot; the colour of all its steel.
 */
export const RIDGE = Object.freeze({ rise: 2.4, along: null, every: 1.6, panes: 3, rafter: 0.05, bar: 0.022, truss: 0, tie: 0.12, colour: 0x24282b }); // prettier-ignore

const LEVEL_FRAME = wallFrame([0, 0], [1, 0], 0).frame,
  HANGS = 0.02, // metres the bars one sees from the room hang under those of the roof
  THINNER = 0.86, // and how much thinner they are, so that no two faces lie in one plane
  GLASS_IN = 0.005, // metres the glass of its ends stands in from the sides of the opening
  STEEL_IN = 0.012; // and the outermost face of its steel, behind that glass

/**
 * @param {Partial<typeof RIDGE> | true} told @param {number[][]} hole The opening, four corners square to the plan. @param {string} where Whose it is, for an error.
 * @returns {object} The words with their defaults, `isX`, the way the ridge runs, and the four sides `x0`, `x1`, `z0`, `z1`.
 */
export function readRidge(told, hole, where) {
  const words = told === true ? {} : told,
    unknown = Object.keys(words).find(word => !(word in RIDGE));
  if (unknown) throw new TypeError(`${where}: a pitched roof light has no word "${unknown}". It has ${Object.keys(RIDGE).join(', ')}.`);
  const [xs, zs] = [0, 1].map(axis => hole.map(point => point[axis])),
    box = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) },
    look = { ...RIDGE, ...words };
  return { ...look, ...box, isX: (look.along ?? (box.x1 - box.x0 >= box.z1 - box.z0 ? 'x' : 'z')) === 'x' };
}

// Its lines: metres along the ridge and across it, as a point `[x, y, z]` over `edge`, the height of its foot.
function linesOf(ridge, edge) {
  const { x0, x1, z0, z1, isX, rise } = ridge,
    [from, to, low, high] = isX ? [x0, x1, z0, z1] : [z0, z1, x0, x1],
    middle = (low + high) / 2,
    half = (high - low) / 2,
    heightAt = across => edge + rise * (1 - Math.abs(across - middle) / half),
    at = (along, across, up = heightAt(across)) => (isX ? [along, up, across] : [across, up, along]);
  return { from, to, low, high, middle, half, at, heightAt };
}

const steps = (from, to, many) => Array.from({ length: many + 1 }, (_, i) => from + ((to - from) * i) / many);

/**
 * Its steel: rafters, bars, the frames of its ends and, for the room, its trusses.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces @param {object} ridge Of {@link readRidge}. @param {number} edge The height of its foot, metres. @param {boolean} [isInside=false] As its room sees it.
 */
export function layRidgeSteel(faces, ridge, edge, isInside = false) {
  const foot = isInside ? edge - HANGS : edge,
    { from, to, low, high, middle, half, at, heightAt } = linesOf(ridge, foot),
    share = isInside ? THINNER : 1,
    [rafter, bar] = [ridge.rafter * share, ridge.bar * share],
    // both sets on one axis, that of the outer one
    [first, last] = [from + ridge.rafter + STEEL_IN, to - ridge.rafter - STEEL_IN],
    rafters = steps(first, last, Math.max(1, Math.ceil((to - from) / ridge.every)));
  faces.place(LEVEL_FRAME, OPEN_SKY);
  faces.use(SURFACE.metal, C(ridge.colour), 0.1, 5);
  for (const along of rafters) for (const side of [low, high]) faces.bar(at(along, side), at(along, middle), rafter);
  faces.bar(at(first, middle), at(last, middle), rafter * 1.2);
  for (const side of [low, high])
    for (const across of steps(side, middle, ridge.panes).slice(0, -1)) faces.bar(at(first, across), at(last, across), bar);
  // its two ends: a sill, and posts up to the slopes
  for (const along of [first, last]) {
    faces.bar(at(along, low, foot), at(along, high, foot), bar * 1.4);
    for (const across of steps(low, high, ridge.panes * 2).slice(1, -1)) faces.bar(at(along, across, foot), at(along, across), bar);
  }
  if (!isInside || !ridge.truss) return;
  const trusses = steps(from, to, Math.max(1, Math.round((to - from) / ridge.truss))).slice(1, -1),
    tie = foot - ridge.tie;
  for (const along of trusses) {
    faces.bar(at(along, low, tie), at(along, high, tie), rafter * 0.9);
    faces.bar(at(along, middle, tie), at(along, middle), rafter * 0.6);
    for (const s of [-1, 1]) {
      const knee = middle + s * half * 0.5;
      faces.bar(at(along, middle, tie), at(along, knee), rafter * 0.55);
      faces.bar(at(along, knee, tie), at(along, knee, heightAt(knee)), rafter * 0.55);
      faces.bar(at(along, middle + s * half * 0.98, tie), at(along, knee), rafter * 0.55);
    }
  }
}

/**
 * Its panes: two slopes and two ends.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Their stuff set. @param {object} ridge @param {number} edge @param {1 | -1} looks 1 for those seen from outside, -1 from its room.
 */
export function layRidgePanes(faces, ridge, edge, looks) {
  const { x0, x1, z0, z1, isX } = ridge,
    { from, to, low, high, middle, at, heightAt } = linesOf(ridge, edge);
  faces.place(LEVEL_FRAME, OPEN_SKY);
  const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2],
    slope = (x, z) => heightAt(isX ? z : x),
    halves = isX
      ? [[[x0, z0], [x0, mz], [x1, mz], [x1, z0]], [[x0, mz], [x0, z1], [x1, z1], [x1, mz]]] // prettier-ignore
      : [[[x0, z0], [x0, z1], [mx, z1], [mx, z0]], [[mx, z0], [mx, z1], [x1, z1], [x1, z0]]]; // prettier-ignore
  for (const piece of halves) lay(faces, piece, slope, looks);
  // each end in two halves, of which one corner is as good as none
  for (const [along, out] of [[from + GLASS_IN, -1], [to - GLASS_IN, 1]]) // prettier-ignore
    for (const [a, b] of [
      [low, middle],
      [middle, high],
    ]) {
      // prettier-ignore
      // seen from without, the right hand is towards lower z at an end that looks to +x, and towards higher x at one that looks to +z
      const isForward = (out * looks > 0) !== isX,
        [left, right] = isForward ? [a, b] : [b, a];
      faces.face([at(along, left, edge), at(along, right, edge), at(along, left, heightAt(left) + 1e-3), at(along, right)]);
    }
}
