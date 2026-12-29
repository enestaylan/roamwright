/**
 * The house kit's builders, one per material, and the frame its parts are placed in: kitPush and kitPop move it, facePut places on a
 * wall. Worker-safe: no DOM, no WebGL.
 *
 * ```js
 * const { kitNew, kitPush, kitPop } = createKitFrame(),
 *   kit = kitNew();
 * kitPush(12, 0, 4, 0.6); // the house stands there, turned
 * kit.wall.box(0, 1.5, 0, 6, 3, 5, [0.6, 0.55, 0.45]);
 * kitPop();
 * ```
 *
 * @level matter
 * @need parts of a house of my own placed on its walls, one builder for each material
 * @module
 */

import { Matrix4 } from 'three';
import { boxFacePlacer, createBuilderFrame } from '../builder/builder-frame.js';
import { GB } from '../builder/builder.js';
import { sphereOf } from '../meshes/geometry-view.js';
import { EXTRA_KEYS, KIT_KEYS, tagGround } from '../builder/house-kit-palette.js';
import { TRS } from '../builder/primitives.js';
import { TimberBuilder } from '../ships/ship-timber.js';
import { dim } from '../../math/numbers/color.js';

/**
 * Shared nominal house and square-tower dimensions in metres used by `createTownHouses` and the house kit's tower form.
 */
export const TOWN_HOUSE_METRICS = Object.freeze({
  storey: 3.05,
  parapet: 0.85,
  towerShare: 0.8,
  towerLift: 3,
  towerCorbels: 1.15,
});
/**
 * A round tower of stone (the house kit's form `round`), as its near build raises it and a town's far version draws it: a drum
 * of sixteen facets with four windows to a storey, a quarter turn apart, a door at the foot and a conical roof.
 */
export const ROUND_TOWER = Object.freeze({
  radius: 0.36, // the drum's radius, as a share of the spec's width
  lift: 5, // metres the tower stands over the spec's height
  storey: 3.3, // metres: about how high a storey stands
  leastStoreys: 2,
  facets: 16, // the drum's facets, each one window's place
  stagger: 2, // how many facets an odd storey's ring of windows is turned on from the one below it
  lights: 3, // the lamplights a window takes its light from
});
/**
 * A round tower's far parts for a town: its drum of sixteen facets from `base` up to the tower's top, turned as the house is and
 * in the near drum's colour, dressed so its windows stand where its near build turns them to, and its cone over it.
 * @param {Function} add - The town's `add(type, x, y, z, sx, sy, sz, ry, col, rx, rz, wall, dress)`.
 * @param {object} options
 * @param {object} options.spec - The house's own specification: its size, its storeys and its cone.
 * @param {number} options.x - The house's x.
 * @param {number} options.base - The foot of the far walls, in y.
 * @param {number} options.y - The house's floor, in y.
 * @param {number} options.z - The house's z.
 * @param {number} options.turn - The house's turn, in radians.
 * @param {number[] | null} options.dress - The drum's window dressing (the house kit's farDress), or none.
 * @param {number} options.overhang - Metres the cone reaches past the drum all round.
 * @returns {Array[]} The ids of the drum and the cone.
 */
export function farRoundTower(add, { spec, x, base, y, z, turn, dress, overhang }) {
  const d = spec.w * 2 * ROUND_TOWER.radius,
    top = y + spec.h + ROUND_TOWER.lift;
  return [
    add('cyl16', x, base, z, d, top - base, d, turn, dim(spec.col, 0.86), 0, 0, 0, dress),
    add('cone', x, top, z, d + overhang, spec.rise, d + overhang, turn, spec.rc),
  ];
}
/** A bit for each kind of {@link KIT_KEYS}, in its order: every kind wanted. */
export const EVERY_KIND = (1 << KIT_KEYS.length) - 1;
/**
 * The vertex counts of each kind of a kit, in {@link KIT_KEYS}'s order: where whatever is added next will start.
 * @param {object} kit - A kit made by a house kit's `kitNew`.
 * @returns {number[]}
 */
export const kitCounts = kit => KIT_KEYS.map(kind => kit[kind].count);
/**
 * What a finished kit hands to the page: the arrays of each kind, in {@link KIT_KEYS}'s order, compact and padded for upload, each
 * with the `sphere` round it. The kit's own memory is let go, so nothing can be built into it afterwards.
 * @param {object} kit - A kit made by a house kit's `kitNew`.
 * @returns {object[]} One set of arrays a kind (`GB.parts`), empty where the kit has nothing of it.
 */
export const finishedKitParts = kit => {
  const finished = kind => {
    const parts = kit[kind].parts(true, true);
    kit[kind].release();
    parts.sphere = sphereOf(parts.position);
    return parts;
  };
  return [...KIT_KEYS.map(finished), ...extraKitParts(kit, finished)];
};
/**
 * What a kit has of the kinds few places have ({@link EXTRA_KEYS}).
 * @param {object} kit - A kit made by a house kit's `kitNew`, or one with none of them.
 * @param {(kind: string) => object} partsOf - Gives a kind's arrays.
 * @returns {(object | null)[]} In the order of the kinds, null for one there is nothing of; none after the last there is something of.
 */
export function extraKitParts(kit, partsOf) {
  const last = EXTRA_KEYS.findLastIndex(kind => kit[kind]?.count);
  return EXTRA_KEYS.slice(0, last + 1).map(kind => (kit[kind]?.count ? partsOf(kind) : null));
}
/**
 * A placer on one face of a box (the engine's `boxFacePlacer`): `put(builder, shape, colour, along, height, outward, sx, sy, sz, roll, pitch)`.
 * Faces are numbered +Z, -Z, +X, -X.
 */
export const facePut = boxFacePlacer;

/**
 * Metres further down a level timber's tag is set (beside {@link createKitFrame}'s 1000 for a kit the gas does not wash): the
 * surface material turns such a piece's grain on its side. Twice as far for one that lies along x, whose level faces' grain turns too.
 */
export const LEVEL_GRAIN = 4000;
// How far down a level piece is tagged that runs (x, y, z) in the frame `M`.
function levelTag(M, x, y, z) {
  const e = M?.elements,
    [east, south] = e ? [e[0] * x + e[4] * y + e[8] * z, e[2] * x + e[6] * y + e[10] * z] : [x, z];
  return (Math.abs(east) > Math.abs(south) ? 2 : 1) * LEVEL_GRAIN;
}
// A builder for woodwork: a piece that lies along the ground's plane, half as long again as it is high, is tagged as level.
class Woodwork extends GB {
  add(shape, color, transform) {
    const e = transform.elements,
      x = Math.hypot(e[0], e[1], e[2]),
      y = Math.hypot(e[4], e[5], e[6]),
      z = Math.hypot(e[8], e[9], e[10]),
      at = x >= y && x >= z ? 0 : y >= z ? 4 : 8,
      long = Math.max(x, y, z),
      tall = Math.max(Math.abs(e[1]), Math.abs(e[5]), Math.abs(e[9])),
      ground = this.tv;
    if (Math.abs(e[at + 1]) < long * 0.5 && long > tall * 1.5) this.tv = ground - levelTag(this.M, e[at], e[at + 1], e[at + 2]);
    super.add(shape, color, transform);
    this.tv = ground;
    return this;
  }
  /** The tag of a board that runs `way`, a unit vector in the frame it is built in (geometry/props/timber.js asks for it). */
  tagAlong([x, y, z]) {
    const e = this.M?.elements,
      up = e ? (e[1] * x + e[5] * y + e[9] * z) / Math.hypot(e[1], e[5], e[9]) : y;
    if (Math.abs(up) >= 0.5) return this.tv;
    return this.tv - levelTag(this.M, x, y, z);
  }
}
const builderOf = kind => (kind === 'timber' ? new TimberBuilder() : kind === 'wood' || kind === 'trim' ? new Woodwork() : new GB());
// A builder for a kind of the kit that is not wanted (a block built without its small parts): the houses are built as ever,
// drawing the same numbers from their seeds, so the other kinds come out the same, but nothing put in it is kept.
class Unkept extends GB {
  add() {
    return this;
  }
  raw() {}
  take() {}
  triangles() {}
}

/**
 * The frame a house kit places its parts in, and its fresh kits. Each house kit has one: the frame is shared by every kit it
 * makes, so parts placed by one builder land where the builder before it moved the frame.
 * @returns {{
 *   kitFrame: import('three').Matrix4,
 *   kitPush: (x: number, y: number, z: number, ry?: number, rz?: number) => void,
 *   kitPop: () => void,
 *   kitTilt: (x: number, y: number, z: number, rx: number) => void,
 *   kitNew: (lean?: boolean, kinds?: number) => object,
 *   kitAt: (kit: object, x: number, y: number, z: number, ry: number, streetLit: boolean, fn: Function, random?: () => number) => void,
 *   kitAtPaced: (kit: object, x: number, y: number, z: number, ry: number, streetLit: boolean, work: Function, random: () => number, breathe: () => Promise<void>) => Promise<void>,
 * }} `kitFrame`, the frame's matrix (stable, read by every builder); `kitPush`, moves it by a translation in metres and turns
 * about y then z in radians, remembering the old one; `kitTilt`, the same but tipped about x; `kitPop`, puts the old one back; `kitNew(lean, kinds)`, a fresh kit of
 * builders, one per kind (`lean`: built for the middle distance, where a house that knows how gives its rounded and finer
 * parts fewer faces; `kinds`: a bit each, {@link EVERY_KIND}'s, the others keep nothing); `kitAt(kit, x, y, z, ry, streetLit, fn, random)`,
 * calls fn(kit, random) with the frame at (x, y, z) turned by ry, its glass lit by street light at height y when `streetLit`;
 * `kitAtPaced`, the same for a prop made in steps (`work(kit, random)`, runtime/frames/in-steps.js) with a breath between two, the frame
 * and the ground's height given back for as long as each breath lasts.
 */
export function createKitFrame() {
  const { matrix: kitFrame, push, pop: kitPop } = createBuilderFrame();
  function kitNew(lean = false, kinds = EVERY_KIND, apart = false) {
    const kit = { lean };
    for (const [i, k] of KIT_KEYS.entries()) {
      const g = (kit[k] = (kinds >> i) & 1 ? builderOf(k) : new Unkept());
      g.M = kitFrame;
      g.apart = apart;
      if (k === 'wall' || k === 'stone' || k === 'wood' || k === 'trim' || k === 'rubble' || k === 'cloth') g.tg = [];
    }
    for (const k of EXTRA_KEYS) {
      kit[k] = new GB();
      kit[k].M = kitFrame;
      kit[k].tg = [];
    }
    return kit;
  }
  function kitPush(x, y, z, ry = 0, rz = 0) {
    push(TRS(x, y, z, 1, 1, 1, ry, 0, rz));
  }
  // Tips the frame about its own x: against a wall that leans.
  function kitTilt(x, y, z, rx) {
    push(TRS(x, y, z, 1, 1, 1, 0, rx));
  }
  function kitAt(B, x, y, z, ry, streetLit, fn, R) {
    tagGround(B, streetLit ? y : y - 1000);
    kitPush(x, y, z, ry);
    fn(B, R);
    kitPop();
  }
  async function kitAtPaced(B, x, y, z, ry, streetLit, work, R, breathe) {
    const own = new Matrix4(), // the prop's frame, as its last step left it
      outer = new Matrix4(),
      steps = work(B, R);
    kitPush(x, y, z, ry);
    own.copy(kitFrame);
    kitPop();
    for (;;) {
      outer.copy(kitFrame);
      tagGround(B, streetLit ? y : y - 1000);
      kitFrame.copy(own);
      const { done } = steps.next();
      own.copy(kitFrame);
      kitFrame.copy(outer);
      if (done) return;
      await breathe();
    }
  }
  return { kitFrame, kitPush, kitPop, kitTilt, kitNew, kitAt, kitAtPaced };
}
