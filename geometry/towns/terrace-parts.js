/**
 * What a terrace, a stair head or a formal garden is furnished with in stone: a balustrade of turned balusters between newels, an urn with a
 * clipped bush, a bench, a round basin with its fountain, the bowls of a great one. Each stands on its joint, its front to +z, is built into a house's site
 * (`houseKit.site`), and says what stops a walker. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { balustrade, fountainTiers, gardenBasin, stoneBench, stoneUrn } from 'roamwright/geometry/towns/terrace-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * const { newels } = balustrade(into, { line: [[-6, 0], [-6, 5], [6, 5], [6, 0]] }); // round three sides of a terrace
 * for (const { at } of newels) stoneUrn(into, { at });
 * stoneBench(into, { ahead: 2, aside: 3, pair: true });
 * const { water } = gardenBasin(into, { ahead: 12, wide: 5, spout: 2.2 }); // where the world lays its water, `wide` across
 * gardenBasin(into, { ahead: 24, wide: 6 });
 * const { bowls } = fountainTiers(into, { ahead: 24 }); // a great fountain's middle, two bowls one over the other
 * ```
 *
 * @level part
 * @need a balustrade round a terrace or a roof, an urn, a stone bench, a garden pool with a fountain, a square's great fountain of bowls
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { bedPlant } from '../plants/plant-ways.js';
import { turned } from '../props/turned.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';
import { shaded, solidsOf, stoneOf } from './stonework-parts.js';

const TAU = Math.PI * 2;
// Outlines from the foot to the head: `[radius, height]`, shares of half the breadth and of the height.
const BALUSTER = [
    [0.8, 0],
    [0.8, 0.07],
    [0.45, 0.12],
    [1, 0.34],
    [0.5, 0.62],
    [0.42, 0.84],
    [0.8, 0.92],
    [0.8, 1],
  ],
  URN = [
    [0.62, 0],
    [0.62, 0.08],
    [0.28, 0.17],
    [0.34, 0.27],
    [0.82, 0.5],
    [0.92, 0.8],
    [0.86, 0.88],
    [1, 0.95],
    [1, 1],
  ],
  SPOUT = [
    [1, 0],
    [1, 0.07],
    [0.45, 0.13],
    [0.34, 0.5],
    [0.44, 0.62],
  ];
const FINIAL = [
  [0.14, 0.12],
  [0.2, 0.16],
  [0.12, 0.24],
  [0.26, 0.42],
  [0.27, 0.56],
  [0.17, 0.78],
  [0.05, 0.95],
];
const scaled = (outline, wide, high, foot = 0) => outline.map(([radius, up]) => [(radius * wide) / 2, foot + up * high]);

// The runs of a line of points: each one's middle, its length and its way.
const runsOf = line =>
  line.slice(1).map(([bx, bz], i) => {
    const [ax, az] = line[i];
    return { x: (ax + bx) / 2, z: (az + bz) / 2, long: Math.hypot(bx - ax, bz - az), turn: Math.atan2(az - bz, bx - ax) };
  });

/**
 * A balustrade: turned balusters between a plinth and a handrail, and a newel at each point of its line. The handrail's own way is along x; told
 * `line`, it goes round corners. Its joints: `newels`, the head of each in the line's order, and `solids`, its runs.
 */
export const balustrade = placedPart(
  'balustrade',
  {
    long: [6, 0.3, 400, 'm'],
    line: [null], // in place of `long`: `[aside, ahead]` of each newel, mirrored for the other of a pair
    high: [0.98, 0.3, 4, 'm'], // to the top of its handrail
    wide: [0.15, 0.02, 2, 'm'], // one baluster
    apart: [0.3, 0.05, 10, 'm'], // from one to the next
    plinth: [0.14, 0, 4, 'm'], // how high
    rail: [0.12, 0.02, 2, 'm'], // how thick
    deep: [0.32, 0.03, 4, 'm'], // the plinth and the handrail
    newel: [0.46, 0, 6, 'm'], // how broad, 0 for none
    newelHigh: [1, 0.1, 10, 'm'], // without its cap
    sides: [8, 3, 24], // of a baluster
    stone: [null],
    copingStone: [null], // of the plinth, the handrail and the caps; null, the same
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { long, high, wide, apart, plinth, rail, deep, newel, newelHigh, sides } = own,
      line = own.line?.map(([x, z]) => [x * own.side, z]) ?? [
        [-long / 2, 0],
        [long / 2, 0],
      ],
      stone = stoneOf(into, own.stone),
      coping = own.copingStone === null ? stone : stoneOf(into, own.copingStone),
      builder = into[own.stuff],
      outline = scaled(BALUSTER, wide, high - plinth - rail, plinth),
      runs = runsOf(line);
    for (const { x, z, long: run, turn } of runs)
      inFrame(into, uprightJoint(own, [x, 0, z], {}, turn), () => {
        if (plinth) builder.box(0, 0, 0, run, plinth, deep * 0.94, coping);
        builder.box(0, high - rail, 0, run + 0.04, rail, deep, coping);
      });
    for (const { x, z, long: run, turn } of runs) {
      const clear = run - newel,
        count = Math.max(1, Math.round(clear / apart));
      for (let i = 0; i < count; i++) {
        const along = ((i + 0.5) / count - 0.5) * clear;
        inFrame(into, uprightJoint(own, [x + Math.cos(turn) * along, 0, z - Math.sin(turn) * along]), () =>
          turned(builder, outline, { sides }, stone),
        );
      }
    }
    if (newel)
      inFrame(into, own, () => {
        for (const [x, z] of line) {
          builder.box(x, 0, z, newel, newelHigh, newel, stone);
          builder.box(x, newelHigh, z, newel + 0.1, 0.1, newel + 0.1, coping);
        }
      });
    return {
      newels: line.map(([x, z]) => uprightJoint(own, [x, newel ? newelHigh + 0.1 : high, z], { wide: newel + 0.1, deep: newel + 0.1 })),
      solids: own.solid ? runs.map(({ x, z, long: run, turn }) => uprightJoint(own, [x, 0, z], { wide: run + newel, deep }, turn)) : [],
    };
  },
);

/** An urn of stone on a foot, with a clipped bush in it. Its joint: `top`, its rim. */
export const stoneUrn = placedPart(
  'stoneUrn',
  {
    wide: [0.6, 0.05, 20, 'm'],
    high: [0.56, 0.05, 20, 'm'],
    sides: [14, 3, 48],
    stone: [null],
    leaf: [0x466a3a], // null, nothing grows in it
    grows: [0.64, 0.05, 10, 'm'], // how high and how wide the bush is
    vary: [0.08, 0, 1],
    stuff: ['stone'],
    solid: [false],
  },
  (into, own) => {
    const { wide, high, sides, leaf, grows } = own,
      chance = mulberry32(own.seed),
      rim = wide / 2;
    inFrame(into, own, () => {
      turned(
        into[own.stuff],
        [...scaled(URN, wide, high), [rim * 0.84, high, 0.8], [rim * 0.8, high * 0.86, 0.5], [0, high * 0.86, 0.45]],
        { sides },
        stoneOf(into, own.stone),
      );
      if (leaf !== null && into.plant)
        bedPlant(into.plant, [0, high * 0.86, 0], {
          leaf: shaded(paint(into, leaf), own.vary, chance),
          wide: grows,
          tall: grows * 1.05,
          turn: chance() * TAU,
        });
    });
    return { top: uprightJoint(own, [0, high, 0], { wide, deep: wide }), solids: solidsOf(own, wide, wide, { round: true }) };
  },
);

/** A bench of stone: a slab on two blocks. Its joint: `seat`. */
export const stoneBench = placedPart(
  'stoneBench',
  {
    wide: [2, 0.3, 40, 'm'],
    deep: [0.5, 0.1, 6, 'm'],
    high: [0.49, 0.1, 4, 'm'],
    slab: [0.09, 0.02, 2, 'm'],
    foot: [0.22, 0.03, 4, 'm'], // how broad each block is
    stone: [null],
    slabStone: [null],
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { wide, deep, high, slab, foot } = own,
      stone = stoneOf(into, own.stone),
      top = own.slabStone === null ? stone : stoneOf(into, own.slabStone),
      builder = into[own.stuff];
    inFrame(into, own, () => {
      for (const side of [-1, 1]) builder.box(side * (wide * 0.375), 0, 0, foot, high - slab, deep * 0.8, stone);
      builder.box(0, high - slab, 0, wide, slab, deep, top);
    });
    return { seat: uprightJoint(own, [0, high, 0], { wide, deep }), solids: solidsOf(own, wide, deep) };
  },
);

/**
 * A round basin with a kerb one can sit on, and, where it is told a `spout`, a turned pedestal with a bowl in its middle. It holds no water
 * itself: `water` is where a world lays its own, `wide` across.
 */
export const gardenBasin = placedPart(
  'gardenBasin',
  {
    wide: [5, 0.4, 200, 'm'], // over its kerb
    high: [0.6, 0.05, 10, 'm'],
    sunk: [0.4, 0, 20, 'm'],
    kerb: [0.36, 0.03, 6, 'm'], // how broad
    full: [0.8, 0, 1], // how high the water stands in it, a share
    spout: [0, 0, 40, 'm'], // how high the pedestal is, 0 for none
    bowl: [0.9, 0.05, 40, 'm'], // how wide its bowl
    sides: [28, 6, 96],
    stone: [null],
    spoutStone: [null],
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { wide, high, sunk, kerb, full, spout, bowl, sides } = own,
      stone = stoneOf(into, own.stone),
      builder = into[own.stuff],
      out = wide / 2,
      clear = out - kerb,
      lip = Math.min(0.1, high / 3);
    inFrame(into, own, () => {
      // the wall, the kerb that stands out over it, and the dark of the basin's floor
      turned(
        builder,
        [
          [out - 0.05, -sunk],
          [out - 0.05, high - lip],
          [out, high - lip],
          [out, high],
          [clear, high],
          [clear, high - lip],
          [clear + 0.04, high - lip, 0.8],
          [clear + 0.04, 0.05, 0.5],
          [0, 0.05, 0.5],
        ],
        { sides },
        stone,
      );
      if (!spout) return;
      const top = spout - bowl * 0.24;
      turned(
        builder,
        [
          ...scaled(SPOUT, bowl * 0.6, top),
          [bowl * 0.1, top],
          [bowl * 0.4, top + bowl * 0.1],
          [bowl * 0.5, spout],
          [bowl * 0.43, spout, 0.9],
          [bowl * 0.12, top + bowl * 0.08, 0.7],
          [0, top + bowl * 0.08, 0.7],
        ],
        { sides: Math.max(8, sides >> 1) },
        own.spoutStone === null ? stone : stoneOf(into, own.spoutStone),
      );
    });
    return {
      water: uprightJoint(own, [0, high * full, 0], { wide: clear * 2, deep: clear * 2, round: true }),
      jet: uprightJoint(own, [0, spout || high, 0]),
      solids: solidsOf(own, wide, wide, { round: true }),
    };
  },
);

/**
 * The middle of a great fountain: a pedestal, a shaft, and bowls one over another, each spilling into the one below, under a finial. It stands in
 * a basin's water (`gardenBasin`). Its joints: `bowls`, one for each from the lowest, at the face of the water in it: `wide` is that water, `lip`
 * the breadth of the bowl's rim and `over` how high the rim stands above it. `createFountainWater` (rendering/towns/fountain-water.js) lays the
 * water in them and lets it fall.
 */
export const fountainTiers = placedPart(
  'fountainTiers',
  {
    foot: [1.7, 0.1, 60, 'm'], // how wide its pedestal is
    footHigh: [0.74, 0.02, 40, 'm'],
    stem: [0.62, 0.03, 40, 'm'], // the shaft under the lowest bowl; over it, in the measure of the bowls
    bowls: [
      [
        [3.08, 2.08, 0.42],
        [1.54, 2.98, 0.28],
      ],
    ], // each `[wide, how high its rim is, deep]`, from the lowest
    full: [0.2, 0.01, 0.9], // how far the water lies under a rim, as a share of the bowl's depth
    finial: [0.54, 0, 20, 'm'], // how high the bud over the last bowl is, 0 for none
    sides: [28, 6, 96],
    stone: [null],
    stuff: ['stone'],
  },
  (into, own) => {
    const { foot, footHigh, bowls, full, finial, sides } = own,
      widest = bowls[0][0],
      line = [
        [foot / 2, 0],
        [foot / 2, footHigh * 0.82],
        [foot * 0.54, footHigh * 0.86],
        [foot * 0.54, footHigh],
      ],
      joints = [];
    for (const [wide, up, deep] of bowls) {
      const stem = (own.stem * Math.sqrt(wide / widest)) / 2,
        face = up - deep * full;
      line.push(
        [stem * 1.25, (line.at(-1)[1] * 6 + up - deep) / 7],
        [stem, (line.at(-1)[1] * 3 + up - deep) / 4],
        [stem, up - deep * 1.2],
        [stem * 1.4, up - deep],
        [wide * 0.32, up - deep * 0.72],
        [wide * 0.46, up - deep * 0.3],
        [wide * 0.485, up - deep * 0.16],
        [wide * 0.5, up - deep * 0.1],
        [wide * 0.5, up],
        [wide * 0.455, up, 0.95],
        [wide * 0.44, face - deep * 0.12, 0.7],
        [stem, face - deep * 0.14, 0.7],
      );
      joints.push(uprightJoint(own, [0, face, 0], { wide: wide * 0.9, lip: wide, over: up - face }));
    }
    const [last, head] = line.at(-1);
    line.push(...(finial ? FINIAL.map(([radius, up]) => [radius * finial, head + up * finial]) : [[last * 0.7, head + last]]), [
      0,
      head + (finial || last),
    ]);
    inFrame(into, own, () => turned(into[own.stuff], line, { sides }, stoneOf(into, own.stone)));
    return { bowls: joints, top: uprightJoint(own, [0, head + finial, 0]) };
  },
);
