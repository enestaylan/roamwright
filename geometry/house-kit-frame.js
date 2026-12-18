// The house kit's builders, one per material, and the frame its parts are placed in: kitPush and kitPop move it, facePut
// places on a wall. Worker-safe: no DOM, no WebGL.
import { boxFacePlacer, createBuilderFrame } from './builder-frame.js';
import { GB } from './builder.js';
import { TRS } from './primitives.js';
import { dim } from '../math/color.js';

/**
 * The kinds of a house kit, one geometry builder and one material each, in the order every kit's arrays are given.
 * `trim` is woodwork too small to cast a shadow worth drawing (window frames, shutters, door leaves); `stain` holds the
 * see-through weathering decals; `rubble`, the unsquared stone of the meanest houses.
 * @type {ReadonlyArray<string>}
 */
export const KIT_KEYS = Object.freeze(['wall', 'stone', 'wood', 'roof', 'glass', 'cloth', 'trim', 'stain', 'rubble']);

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
 * @param {object} s - The house's spec.
 * @param {number} x - The house's x.
 * @param {number} base - The foot of the far walls, in y.
 * @param {number} y - The house's floor, in y.
 * @param {number} z - The house's z.
 * @param {number} rot - The house's turn, in radians.
 * @param {number[] | null} dress - The drum's window dressing (the house kit's farDress), or none.
 * @param {number} overhang - Metres the cone reaches past the drum all round.
 * @returns {Array[]} The ids of the drum and the cone.
 */
export function farRoundTower(add, s, x, base, y, z, rot, dress, overhang) {
  const d = s.w * 2 * ROUND_TOWER.radius,
    top = y + s.h + ROUND_TOWER.lift;
  return [
    add('cyl16', x, base, z, d, top - base, d, rot, dim(s.col, 0.86), 0, 0, 0, dress),
    add('cone', x, top, z, d + overhang, s.rise, d + overhang, rot, s.rc),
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
 * A placer on one face of a box (the engine's `boxFacePlacer`): `put(builder, shape, colour, along, height, outward, sx, sy, sz, roll, pitch)`.
 * Faces are numbered +Z, -Z, +X, -X.
 */
export const facePut = boxFacePlacer;

// A builder for a kind of the kit that is not wanted (a block built without its small parts): the houses are built as ever,
// drawing the same numbers from their seeds, so the other kinds come out the same, but nothing put in it is kept.
class Unkept extends GB {
  add() {
    return this;
  }
  raw() {}
  take() {}
}

/**
 * The frame a house kit places its parts in, and its fresh kits. Each house kit has one: the frame is shared by every kit it
 * makes, so parts placed by one builder land where the builder before it moved the frame.
 * @returns {{
 *   kitFrame: import('three').Matrix4,
 *   kitPush: (x: number, y: number, z: number, ry?: number, rz?: number) => void,
 *   kitPop: () => void,
 *   kitNew: (lean?: boolean, kinds?: number) => object,
 *   kitAt: (kit: object, x: number, y: number, z: number, ry: number, streetLit: boolean, fn: Function, random?: () => number) => void,
 * }} `kitFrame`, the frame's matrix (stable, read by every builder); `kitPush`, moves it by a translation in metres and turns
 * about y then z in radians, remembering the old one; `kitPop`, puts the old one back; `kitNew(lean, kinds)`, a fresh kit of
 * builders, one per kind (`lean`: built for the middle distance, where a house that knows how gives its rounded and finer
 * parts fewer faces; `kinds`: a bit each, {@link EVERY_KIND}'s, the others keep nothing); `kitAt(kit, x, y, z, ry, streetLit, fn, random)`,
 * calls fn(kit, random) with the frame at (x, y, z) turned by ry, its glass lit by street light at height y when `streetLit`.
 */
export function createKitFrame() {
  const { matrix: kitFrame, push, pop: kitPop } = createBuilderFrame();
  function kitNew(lean = false, kinds = EVERY_KIND) {
    const kit = { lean };
    for (const [i, k] of KIT_KEYS.entries()) {
      const g = (kit[k] = (kinds >> i) & 1 ? new GB() : new Unkept());
      g.M = kitFrame;
      if (k === 'wall' || k === 'stone' || k === 'wood' || k === 'trim' || k === 'rubble') g.tg = [];
    }
    return kit;
  }
  function kitPush(x, y, z, ry = 0, rz = 0) {
    push(TRS(x, y, z, 1, 1, 1, ry, 0, rz));
  }
  function kitAt(B, x, y, z, ry, streetLit, fn, R) {
    for (const k of KIT_KEYS) B[k].tv = streetLit ? y : y - 1000;
    kitPush(x, y, z, ry);
    fn(B, R);
    kitPop();
  }
  return { kitFrame, kitPush, kitPop, kitNew, kitAt };
}
