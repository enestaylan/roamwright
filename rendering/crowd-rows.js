/**
 * The crowd pose texture's rows for every member of the crowds batched together: each one's look, pace and stride, and its
 * clothes', skin's and hair's tints written into the pose array. Planned a slice at a time (a generator) so that the tens of
 * thousands of a land's hosts are planned over frames, and swapped into the batches at once (`crowd-batches.js`).
 * @module
 */

import * as THREE from 'three';
import { clamp } from '../math/scalar.js';
import { CROWD_BONES } from '../geometry/crowd-weld.js';
import { CROWD_POSE_WIDTH } from './crowd-rig.js';

const _cc = new THREE.Color();

/** The most rows of texels the pose texture is given; past it, members' rows are laid side by side (`foldOf`). */
export const CROWD_POSE_ROWS = 4096;
/** How many members' rows share one row of the pose texture's texels, for `people` members. */
export const foldOf = people => Math.max(1, Math.ceil(people / CROWD_POSE_ROWS));

/**
 * @typedef {object} CrowdRows
 * @property {number} people - Members planned (the herds' left out: they are drawn by their own skins).
 * @property {number} fold - Members' rows to a row of texels (`foldOf`).
 * @property {Float32Array} data - The pose texture's texels, the members' tints written.
 * @property {Uint16Array} sizes - Members of each look.
 * @property {object[]} members - The members, in their rows' order.
 * @property {Uint16Array} lookOf - Each row's look.
 * @property {Float64Array} paces - Each row's walking pace in m/s.
 * @property {Float64Array} strides - Each row's stride in metres.
 * @property {number} pressCount - Members using a packed press-depth tier (`g.press > 0 || c.press > 0`).
 */

/**
 * Plans the rows of every member of `allGroups`, yielding the rows planned so far after each `slice` members; returns the
 * plan. The members are not changed: `crowd-batches.js` gives each its row, look, pace and stride when it swaps the batches.
 * @param {object[]} allGroups - The registered crowds (`registerCrowd`); herds (`beasts`) are left out.
 * @param {object} options
 * @param {Array<[string, object]>} options.looks - The looks, each `[kind, look]`.
 * @param {(group: object, member: object, index: number, pick: Function) => number} options.resolveLook - A member's look.
 * @param {(x: number, y: number, salt?: number) => number} options.hash - Seeded 2D hash.
 * @param {Record<string, { skins?: number[], hair?: number[] }> | null} options.palettesByKind - Skins and hair by crowd kind.
 * @param {((group: object, member: object, index: number, pick: Function) => [number, number]) | null} options.pickSkinHair -
 *   A member's skin and hair, in place of the palettes.
 * @param {number[]} options.skins - Skin colours (sRGB hex).
 * @param {number[]} options.hair - Hair colours (sRGB hex).
 * @param {number} [slice=Infinity] - Members planned between yields.
 * @returns {Generator<number, CrowdRows, void>}
 */
// The members' rows planned `slice` members at a time between yields: each one's look, pace and stride, and its tints written
// into a new pose array; the members themselves are left as they are, drawn by the batches standing, until `buildCrowdBatches`
// swaps the new in.
export function* planCrowdRows(allGroups, { looks, resolveLook, hash, palettesByKind, pickSkinHair, skins, hair }, slice = Infinity) {
  const groups = allGroups.filter(c => !c.beasts),
    people = groups.reduce((n, c) => n + c.list.length, 0),
    fold = foldOf(people),
    // member r's row is the same run of floats however the rows are folded (r * width), so writers index it unchanged
    data = new Float32Array(CROWD_POSE_WIDTH * fold * Math.ceil(people / fold) * 4),
    sizes = new Uint16Array(looks.length),
    members = new Array(people),
    lookOf = new Uint16Array(people),
    paces = new Float64Array(people),
    strides = new Float64Array(people),
    pick = (i, salt, a) => a[(hash(i, salt, 79) * a.length) | 0];
  let row = 0,
    pressCount = 0;
  for (const c of groups)
    for (let i = 0; i < c.list.length; i++) {
      const g = c.list[i],
        look = resolveLook(c, g, i, pick),
        pace = g.walkSpeed || g.sp || (g.r ? Math.abs(g.w) * g.r : 1.25),
        stride = clamp(0.66 + 0.34 * pace, 0.84, 1.37) * g.s * (looks[look][1].h || 1);
      if (g.press > 0 || c.press > 0) pressCount++;
      members[row] = g;
      lookOf[row] = look;
      paces[row] = pace;
      strides[row] = g.distance ? g.distance / Math.max(1, Math.round(g.distance / stride)) : stride;
      sizes[look]++;
      const offset = (row * CROWD_POSE_WIDTH + CROWD_BONES * 3) * 4;
      g.c1.toArray(data, offset);
      const kindPalette = palettesByKind?.[c.kind];
      const [skinHex, hairHex] = pickSkinHair
        ? pickSkinHair(c, g, i, pick)
        : [pick(i, 39, kindPalette?.skins ?? skins), pick(i, 40, kindPalette?.hair ?? hair)];
      _cc.setHex(skinHex).toArray(data, offset + 4);
      _cc.setHex(hairHex).toArray(data, offset + 8);
      if (++row % slice === 0) yield row;
    }
  return { people, fold, data, sizes, members, lookOf, paces, strides, pressCount };
}

/**
 * Runs a plan of crowd rows to its end at once.
 * @param {Generator<number, CrowdRows, void>} steps - From {@link planCrowdRows}.
 * @returns {CrowdRows}
 */
export function rowsAtOnce(steps) {
  let r = steps.next();
  while (!r.done) r = steps.next();
  return r.value;
}
