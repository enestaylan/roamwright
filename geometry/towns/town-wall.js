/**
 * The wall of an old town along a line of your own, over falling ground: stretches of rampart between towers that stand out from it, square, half round or
 * round, open or under a pointed roof, each a little unlike the next, and gates with their arch, their leaves and a chamber over them. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { townWall } from 'roamwright/geometry/towns/town-wall.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site({ ...houses.kitNew(), groundAt: (x, z) => 0.05 * x }, { seed: 2 });
 * const { gates } = townWall(into, {
 *   line: [[-70, 10], [0, 0], [60, 24]], // its outside to the right of its way
 *   courses: {},
 *   towers: [{ at: 12 }, { at: 45, form: 'half', roof: 'cone' }, { at: 104, form: 'round', high: 14 }],
 *   gates: [{ at: 78, wide: 3.4 }],
 * });
 * // gates[0].front is the foot of its arch on the outside: a bridge goes there
 * ```
 *
 * @level place
 * @need a walled town's or a castle's wall with towers and gates, over a hill
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { archLeaf, archway } from './gate-parts.js';
import { hipRoof, uprightJoint } from './house-parts.js';
import { greatTower } from './great-tower.js';
import { battlement } from './masonry-parts.js';
import { groundUnder, rampart } from './rampart.js';
import { stoneOf } from './stonework-parts.js';

/**
 * A tower of a wall.
 * @typedef {object} WallTower
 * @property {number} at How far along the wall, metres.
 * @property {'square' | 'half' | 'round'} [form='square'] `half` stands before the wall with its back in it, `round` astride it.
 * @property {number} [wide=7]
 * @property {number} [high] To its top; two and a half metres over the wall's walk unless told.
 * @property {number} [out] How far its middle stands before the wall's; by its form unless told.
 * @property {'open' | 'cone'} [roof='open'] A pointed roof, on four slopes over a square one.
 * @property {number} [rise=5] How high that is.
 */
const TOWER = Object.freeze({ form: 'square', wide: 7, high: null, out: null, roof: 'open', rise: 5 });
/**
 * A gate in a wall.
 * @typedef {object} WallGate
 * @property {number} at How far along the wall, metres.
 * @property {number} [wide=3.4] Clear between its jambs.
 * @property {number} [high=4.6] To the crown of its arch.
 * @property {number} [long] The whole piece of wall it stands in; its breadth and 5.6 m unless told.
 * @property {number} [deeper=1.6] How much thicker that is than the wall.
 * @property {number} [over=1.8] How much higher.
 * @property {number} [pointed=0.1]
 * @property {number | null} [ajar=-1.35] How far its leaves stand open, radians; under 0, inward; null for a gate without.
 */
const GATE = Object.freeze({ wide: 3.4, high: 4.6, long: null, deeper: 1.6, over: 1.8, pointed: 0.1, ajar: -1.35 });

// Where a line is so far along, and its bearing: a turn that looks out, to the right of its way.
function placeOn(line, along) {
  let left = along;
  for (let i = 0; i + 1 < line.length; i++) {
    const [[x, z], [toX, toZ]] = [line[i], line[i + 1]],
      long = Math.hypot(toX - x, toZ - z);
    if (left <= long || i === line.length - 2) {
      const [dx, dz] = [(toX - x) / long, (toZ - z) / long];
      return { x: x + dx * left, z: z + dz * left, nx: -dz, nz: dx, turn: Math.atan2(-dz, dx) };
    }
    left -= long;
  }
  throw new Error('A wall runs between two points or more');
}
// The piece of a line between two distances along it.
function pieceOf(line, from, to) {
  const piece = [placeOn(line, from)];
  let along = 0;
  for (let i = 1; i + 1 < line.length; i++) {
    along += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    if (along > from + 0.3 && along < to - 0.3) piece.push({ x: line[i][0], z: line[i][1] });
  }
  return [...piece, placeOn(line, to)].map(({ x, z }) => [x, z]);
}
const lengthOf = line => line.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - line[i][0], z - line[i][1]), 0);

/** A square tower: its walls, its floor and, if told, its pointed roof. Its joint is the middle of its foot; its own: `top`, its floor, and `solids`. */
export const squareTower = placedPart(
  'squareTower',
  {
    wide: [7, 1, 100, 'm'],
    deep: [null, 1, 100, 'm'], // null, as wide
    high: [12, 1, 200, 'm'], // to its floor, behind the merlons
    thick: [1, 0.1, 20, 'm'],
    sunk: [2, 0, 60, 'm'],
    courses: [null], // of `rampart`, as the two below
    mended: [null],
    joints: [null],
    slits: [3.4, 0, 100, 'm'],
    parapet: ['merlons'],
    roof: [0, 0, 100, 'm'], // how high its pointed roof is, 0 for none
    roofColor: [null],
    ruin: [0, 0, 1],
    wall: [null],
    stuff: ['rubble'],
    solid: [true],
  },
  (into, own) => {
    const { wide, high, thick, sunk, courses, mended, joints, slits, parapet, ruin, roof, wall, stuff, seed, at, bone } = own,
      deep = own.deep ?? wide,
      [x, z] = [(wide - thick) / 2, (deep - thick) / 2],
      line = [
        [-x, -z],
        [-x, z],
        [x, z],
        [x, -z],
      ],
      merlons = { merlon: 1.1, crenel: 0.8, parapetThick: 0.42 };
    rampart(into, { at, bone, seed, wall, stuff, line, closed: true, high, level: high, sunk, thick, courses, mended, joints, slits, parapet, ruin, ...merlons, solid: false }); // prettier-ignore
    if (!ruin) inFrame(into, own, () => into[stuff].box(0, high - 0.35, 0, wide - thick, 0.3, deep - thick, stoneOf(into, wall)));
    if (roof) {
      const head = uprightJoint(own, [0, high + 1.75, 0]); // on the merlons
      hipRoof(into, { at: head.at, bone, seed, wide, deep, rise: roof, over: 0.35, finial: 0.6, roof: own.roofColor });
    }
    return {
      top: uprightJoint(own, [0, high, 0], { wide, deep }),
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide, deep })] : [],
    };
  },
);

/**
 * The whole wall. Its joints: `gates`, for each its `front` and `back`, the foot of its arch on either face, and `top`; `towers`, the top of each;
 * `walk`, the stretches of its walk; and `solids`.
 */
export const townWall = placedPart(
  'townWall',
  {
    line: [
      [
        [-40, 0],
        [40, 0],
      ],
    ], // `[x, z]`, its outside to the right of its way
    high: [9, 1, 200, 'm'], // to its walk
    thick: [2.2, 0.3, 60, 'm'],
    towers: [[]], // rows of `WallTower`
    gates: [[]], // rows of `WallGate`
    courses: [null], // of brick, in the wall and its towers (`rampart`)
    mended: [null], // the stone it was patched with, and `joints`, what grows out of it, both of `rampart`
    joints: [null],
    slits: [9, 0, 200, 'm'],
    parapet: ['merlons'],
    ruin: [0, 0, 1],
    lost: [0.06, 0, 1],
    wall: [null],
    trim: [null], // the dressed stone of its gates; null, the house's
    roof: [null], // the colour of its pointed roofs
    stuff: ['rubble'],
    solid: [true],
    walked: [false],
  },
  (into, own) => {
    const { line, high, thick, courses, mended, joints, slits, parapet, ruin, lost, wall, trim, roof, stuff, bone } = own,
      groundAt = groundUnder(into, own.at),
      chance = mulberry32(own.seed),
      same = () => ({ bone, seed: Math.floor(chance() * 1e6), wall, stuff }),
      total = lengthOf(line),
      gates = own.gates.map(row => ({ ...GATE, ...row })).sort((a, b) => a.at - b.at),
      solids = [],
      treads = [],
      made = { gates: [], towers: [], walk: [] },
      take = joints => {
        if (own.solid) solids.push(...(joints.solids ?? []));
        treads.push(...(joints.treads ?? []));
        return joints;
      },
      // a joint on the wall's line, moved out from it, at the height of the ground under it
      standing = (along, out = 0) => {
        const { x, z, nx, nz, turn } = placeOn(line, along),
          [atX, atZ] = [x + nx * out, z + nz * out];
        return uprightJoint(own, [atX, groundAt(atX, atZ), atZ], {}, turn);
      };

    let from = 0;
    for (const gate of [...gates, null]) {
      const long = gate && (gate.long ?? gate.wide + 5.6),
        to = gate ? gate.at - long / 2 : total;
      if (to - from > 0.5) {
        const piece = pieceOf(line, from, to),
          told = { line: piece, high, thick, courses, mended, joints, slits, parapet, ruin, lost, solid: own.solid, walked: own.walked };
        made.walk.push(...take(rampart(into, { at: own.at, ...same(), ...told })).walk);
      }
      if (gate) made.gates.push(raiseGate(gate, long));
      from = gate ? gate.at + long / 2 : total;
    }
    for (const row of own.towers) made.towers.push(raiseTower({ ...TOWER, ...row }));

    function raiseGate({ at, wide, high: crown, deeper, over, pointed, ajar }, long) {
      const foot = standing(at),
        deep = thick + deeper,
        spring = crown - (wide / 2) * (1 + pointed),
        told = {
          wide: long,
          deep,
          high: high + over,
          clear: wide,
          spring,
          pointed,
          sunk: 2,
          stone: trim,
          ringStuff: 'stone',
          copingOut: 0.08,
          ringThick: 0.5,
        },
        way = take(archway(into, { at: foot.at, ...same(), ...told }));
      for (const [face, side] of [
        [deep / 2 - 0.3, 1],
        [-deep / 2 + 0.3, -1],
      ])
        // prettier-ignore
        battlement(into, { at: way.top.at, bone, seed: 1 + side, ahead: face, long, thick: 0.5, stone: wall, stuff });
      if (ajar !== null) {
        const leaf = { wide: wide / 2, spring, rise: crown - spring, ajar, straps: [0.7, spring * 0.6, spring] };
        for (const joints of [archLeaf(into, { at: foot.at, bone, aside: wide / 2, ahead: -deep * 0.2, pair: true, ...leaf })].flat())
          take(joints);
      }
      return { front: way.front, back: way.back, top: way.top };
    }
    function raiseTower({ at, form, wide, high: told, out, roof: head, rise }) {
      const tall = told ?? high + 2.5,
        pointed = head === 'cone' ? rise : 0;
      if (form === 'square') {
        const { at: foot } = standing(at, out ?? wide * 0.22);
        return take(
          squareTower(into, {
            at: foot,
            ...same(),
            wide,
            high: tall,
            courses,
            mended,
            joints,
            parapet,
            ruin,
            roof: pointed,
            roofColor: roof,
          }),
        ).top;
      }
      if (form !== 'half' && form !== 'round') throw new Error(`A wall's tower is square, half or round, not "${form}"`);
      const { at: foot } = standing(at, out ?? (form === 'half' ? thick / 2 : 0)),
        bands = courses ? [{ up: tall * 0.3, high: 0.42 }, { up: tall * 0.62, high: 0.42 }] : [], // prettier-ignore
        windows = [{ up: tall * 0.42, count: 7, wide: 0.22, high: 1.2, stray: 0.4 }],
        drum = pointed ? { drum: 2.2, setBack: 0.75, drumWindows: [{ up: 0.6, count: 8, wide: 0.5, high: 0.9 }], cone: pointed, roof } : { drum: 0, cone: 0 }; // prettier-ignore
      return take(
        greatTower(into, { at: foot, ...same(), wide, high: tall, narrows: 0.95, sunk: 2.5, bands, windows, out: 0.35, door: 0, ...drum }),
      ).gallery;
    }
    return { ...made, solids, treads };
  },
);
