/**
 * The gate of a palace, a college or a bank as one part: two tall leaves bound with metal, jambs with their heads, a glazed fanlight with its bars
 * and the ring of stones over it. It is a recipe of the parts of front-parts.js and stonework-parts.js (`GREAT_GATE` gives it for a size), and any
 * row of it can be changed or left out by its name. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { archLeaf, archway, greatGate } from 'roamwright/geometry/towns/gate-parts.js';
 * import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * const { front } = wallMass(into, { wide: 16, deep: 12, high: 10 });
 * greatGate(into, { at: front.at });
 * greatGate(into, { at: front.at, aside: 5.4, wide: 2, high: 2.8, parts: { bars: null, plates: null } }); // a plainer one beside it
 * archLeaf(into, { ahead: 26, aside: 6, pair: true, wide: 6, spring: 6, rise: 2, ajar: -1.4 }); // the leaves of a wider gate under a flat arch, thrown open
 * archway(into, { ahead: 20, wide: 8, deep: 4, high: 9, clear: 6 }); // the way in through the wall before it
 * ```
 *
 * @level part
 * @need the great gate of a palace or a hall, with its fanlight and arch
 * @need a way through a town's wall under a deep arch
 * @need the leaves of a town's gate, cut to its arch
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { assemble, inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { paint } from '../builder/stuff.js';
import { archLine } from './arch-line.js';
import { archStones, faceBars, fanBars, leafDoor, windowRows } from './front-parts.js';
import { facePut } from './house-kit-frame.js';
import { uprightJoint } from './house-parts.js';
import { shaded, stoneOf, wallMass } from './stonework-parts.js';

const SILL_UNDER = 0.22, // metres the fanlight's sill lies under the heads of the leaves
  SPRING_OVER = 0.29; // and its arch springs over them

/**
 * The rows of a gate, for `assemble`. Metres and colors, as `greatGate` takes them.
 *
 * @param {object} own What `greatGate` was told.
 * @param {number} own.wide Both leaves together.
 * @param {number} own.high The leaves.
 * @param {number} own.out How far they stand before the wall.
 * @param {number} own.jamb How wide a jamb is.
 * @param {number} own.deep How deep the jambs and the ring are.
 * @param {number | null} own.stone Their color; null, the house's.
 * @param {number} own.metal The window's frame and the stiles.
 * @param {number} own.gilt The bars, the plates and the heads of the jambs.
 * @param {number} own.behind What is seen between them.
 * @param {number | null} own.light Which lamplight burns behind the fanlight; null, none.
 * @returns {Object<string, { part: Function }>}
 */
export const GREAT_GATE = ({ wide, high, out, jamb, stone, metal, gilt, light, deep, behind }) => {
  const spring = high + SPRING_OVER,
    leaf = wide / 2,
    plates = out + 0.075; // on the leaves
  return {
    leaves: { part: leafDoor, leaves: 2, wide, high, out, jamb, jambDeep: deep, stone, stuff: 'stone', behind },
    heads: {
      part: wallMass,
      aside: (wide + jamb) / 2,
      up: high - 0.15,
      ahead: out - 0.12,
      pair: true,
      wide: jamb + 0.24,
      deep: deep + 0.19,
      high: 0.26,
      sunk: 0,
      wall: gilt,
      stuff: 'stone',
      solid: false,
    },
    light: {
      part: windowRows,
      columns: [0],
      sills: [high - SILL_UNDER],
      wide,
      high: leaf + SILL_UNDER + SPRING_OVER,
      arched: true,
      coarse: true,
      frame: metal,
      sill: stone,
      lit: light === null ? 0 : 1,
      light,
    },
    bars: { part: fanBars, up: spring, ahead: 0.1, wide: wide + 0.04, iron: gilt },
    ring: { part: archStones, up: spring, ahead: 0.22, wide: wide + 0.4, count: 15, thick: 0.45, deep, stone },
    stiles: { part: faceBars, aside: 0.13, ahead: plates, pair: true, ups: [0], wide: 0.16, tall: high, out: 0.05, iron: metal },
    plates: {
      part: faceBars,
      aside: leaf / 2,
      ahead: plates,
      pair: true,
      ups: [0.35, high / 2, high - 0.3],
      wide: leaf - 0.06,
      tall: 0.083,
      iron: gilt,
    },
  };
};

/** The gate. It lies on a wall's front, its sill at the joint. Its joints: `head`, over the crown of its arch, and `lamps`, one on either side. */
export const greatGate = placedPart(
  'greatGate',
  {
    wide: [3.78, 1, 60, 'm'], // both leaves together
    high: [3.65, 1.5, 60, 'm'], // the leaves; the arch over them rises half their width more
    out: [0.32, 0.02, 10, 'm'], // how far the leaves stand before the wall
    jamb: [0.46, 0.05, 10, 'm'],
    deep: [0.68, 0.05, 20, 'm'], // the jambs and the ring
    stone: [null],
    metal: [0x547a72], // the window's frame and the stiles of the leaves
    gilt: [0xba9254], // the bars, the plates and the heads of the jambs
    behind: [0x443837], // the dark between the leaves
    light: [null, 0, 40], // which of the kit's lamplights burns behind the fanlight; null, none
    parts: [null], // what differs in one of its rows, by its name; null for the row leaves it out
  },
  (into, own) => {
    // each of its parts stands in the gate's frame
    const { ring } = assemble(into, GREAT_GATE(own), { at: own.at, bone: own.bone, seed: own.seed, ...own.parts }),
      middle = (own.wide + own.jamb) / 2;
    return {
      head: ring?.crown ?? uprightJoint(own, [0, own.high, 0]),
      lamps: [-1, 1].map(side => uprightJoint(own, [side * middle, own.high * 0.72, own.out + own.deep / 2])),
    };
  },
);

const ON_FACE = facePut(0, 0, 0);

/**
 * A way through a thick wall under a round arch, as deep as the wall: its jambs, the wall over it, a ring of dressed stones that stands out on
 * either face, and a coping. Its middle is on the joint, the way goes along it. What stops a walker is its jambs. Its joints: `front` and `back`,
 * at the foot of either face, and `top`.
 */
export const archway = placedPart(
  'archway',
  {
    wide: [8, 1, 200, 'm'], // the piece of wall, jambs and all
    deep: [4, 0.2, 100, 'm'],
    high: [9.9, 1.5, 200, 'm'], // to its coping
    clear: [6.4, 0.5, 190, 'm'], // the way between its jambs
    spring: [3.4, 0, 190, 'm'], // how far up the arch springs
    pointed: [0, 0, 1],
    sunk: [0.45, 0, 50, 'm'],
    ringThick: [0.65, 0.05, 10, 'm'], // the stones that show on its faces
    stones: [19, 3, 99], // in each ring
    coping: [0.35, 0, 10, 'm'],
    copingOut: [0.5, 0, 10, 'm'], // how far that stands out at its two ends
    wall: [null],
    stone: [null],
    stuff: ['wall'],
    ringStuff: [null], // of the stones that show; null, as the wall
    solid: [true],
  },
  (into, own) => {
    const { wide, deep, high, clear, spring, pointed, sunk, ringThick, coping, copingOut } = own,
      dressed = into[own.ringStuff ?? own.stuff],
      builder = into[own.stuff],
      wall = own.wall === null ? stoneOf(into, null) : paint(into, own.wall),
      stone = stoneOf(into, own.stone),
      radius = clear / 2,
      jamb = (wide - clear) / 2,
      { archOpening, archRing } = into.tools;
    inFrame(into, own, () => {
      archOpening(builder, builder, ON_FACE, wall, stone, 0, spring, radius, 0, deep, pointed, wide / 2, high);
      for (const side of [-1, 1]) {
        const x = (side * (clear + jamb)) / 2;
        archRing(
          dressed,
          ON_FACE,
          stone,
          0,
          spring,
          radius + 0.18,
          (side * (deep - 0.3)) / 2,
          ringThick,
          0.36,
          pointed,
          into.shapes.box,
          own.stones,
        );
        builder.box(x, -sunk, 0, jamb, spring + sunk, deep, wall);
        dressed.box(x, spring - 0.2, 0, jamb + 0.2, 0.27, deep + 0.25, stone);
      }
      if (coping) dressed.box(0, high - 0.15, 0, wide + copingOut * 2, coping, deep + 0.15, stone);
    });
    const face = side => uprightJoint(own, [0, 0, (side * deep) / 2], { wide, deep: high }, side > 0 ? 0 : Math.PI);
    return {
      top: uprightJoint(own, [0, high - 0.15 + coping, 0], { wide, deep }),
      front: face(1),
      back: face(-1),
      solids: own.solid ? [-1, 1].map(side => uprightJoint(own, [(side * (clear + jamb)) / 2, 0, 0], { wide: jamb, deep })) : [],
    };
  },
);

/**
 * One leaf of a gate that closes half of a flat arch: planks, each cut to the arch's line, with straps of iron on both its faces. It hangs at its
 * joint, the foot of the jamb, and closes towards the middle; `pair` gives both. Its joints: `edge`, the free side's foot, and `solids`.
 */
export const archLeaf = placedPart(
  'archLeaf',
  {
    wide: [3, 0.3, 60, 'm'], // half the way
    spring: [3, 0.3, 60, 'm'], // how high it is at its hinges
    rise: [1, 0.02, 60, 'm'], // how much higher at its free side
    thick: [0.2, 0.02, 2, 'm'],
    planks: [9, 1, 80],
    seam: [0.02, 0, 1, 'm'],
    straps: [[0.7, 2.6, 4.6]], // how high each lies
    strap: [0.16, 0.01, 2, 'm'], // how broad
    ajar: [0, -3.1, 3.1, 'rad'], // how far it stands open to the front; less than 0, to the back
    clear: [0.05, 0, 2, 'm'], // under it, and between it and the arch
    wood: [0x5a4430],
    iron: [0x3b3a3b],
    vary: [0.08, 0, 1],
    stuff: ['wood'],
    ironStuff: ['trim'],
    solid: [true],
  },
  (into, own) => {
    const { wide, spring, rise, thick, planks, seam, straps, strap, ajar, clear } = own,
      { over } = archLine(wide * 2, Math.min(rise, wide)),
      chance = mulberry32(own.seed),
      wood = paint(into, own.wood),
      iron = paint(into, own.iron),
      each = wide / planks,
      leaf = uprightJoint(own, [0, 0, 0], {}, Math.atan2(-Math.sin(ajar), -own.side * Math.cos(ajar)));
    inFrame(into, leaf, () => {
      for (let k = 0; k < planks; k++) {
        const from = (k + 0.5) * each,
          high = spring + over(wide - from) - clear * 2;
        into[own.stuff].box(from, clear, 0, each - seam, high, thick, shaded(wood, own.vary, chance));
      }
      for (const up of straps) into[own.ironStuff].box(wide / 2, up, 0, wide - 0.1, strap, thick + 0.08, iron);
    });
    return {
      edge: uprightJoint(leaf, [wide, 0, 0]),
      solids: own.solid ? [uprightJoint(leaf, [wide / 2, 0, 0], { wide, deep: thick })] : [],
    };
  },
);
