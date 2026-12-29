/**
 * The stonework of a great building: a mass of wall with its bands, the four walls of a house one can walk into, a drum with its bands, a pillar, a flight of steps before a door, a wall
 * round a yard with its piers, a solid wedge for a roof of slabs. Single stones, laid or fallen, are in block-parts.js. They are few large shapes, for palaces, temples and halls that are seen from
 * all over a town, and stand among the house's own parts (house-parts.js) in one recipe. Each stands upright on its joint, its front to +z,
 * and is built into a house's site (`houseKit.site`). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { gableRoof } from 'roamwright/geometry/towns/house-parts.js';
 * import { doorSteps, pillar, wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 4 });
 * const { top, front } = wallMass(into, { wide: 12, deep: 18, high: 9, wall: 0xb39d82, bands: [[0, 0.5, 0.3], [8.5, 0.4, 0.25]] });
 * gableRoof(into, { at: top.at, fits: top, rise: 3, lights: false });
 * doorSteps(into, { at: front.at, wide: 12, count: 5, deep: 5 });
 * pillar(into, { at: front.at, ahead: 2, up: 0.95, row: 4, gap: 3.4, high: 8 }); // four in a row
 * ```
 *
 * @level part
 * @need a temple, a palace or a great hall: walls with bands, pillars, steps before the door, a roof of solid stone
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';

const PLAIN_STONE = 0xb3a186,
  PLAIN_MASS = 0xcabfa6;

/**
 * A color for one stone of many.
 * @param {number[]} color Linear.
 * @param {number} vary How far its lightness may stray, as `C` takes it.
 * @param {() => number} chance
 * @returns {number[]}
 */
export const shaded = (color, vary, chance) => {
  if (!vary) return color;
  const bright = 1 + (chance() - 0.5) * 2 * vary;
  return color.map(channel => channel * bright);
};

/**
 * The color a part of stone is told, or its house's trimmings.
 * @param {object} into The site.
 * @param {number | object | null} told The part's own word; null leaves it to the house.
 * @returns {number[]} Linear.
 */
export const stoneOf = (into, told) => (told === null ? (into.house.trim ?? paint(into, PLAIN_STONE)) : paint(into, told));

/**
 * What stops a walker at a part, as its word `solid` says: the size it has, that and a number told more all round, or the one told,
 * `[wide, deep]`; none where it is told false.
 * @param {object} own What the part was told.
 * @param {number} wide
 * @param {number} deep
 * @param {object} [joint] What else the joint says.
 * @returns {object[]}
 */
export const solidsOf = (own, wide, deep, joint = {}) => {
  if (!own.solid) return [];
  const more = typeof own.solid === 'number' ? own.solid * 2 : 0,
    [across, along] = Array.isArray(own.solid) ? own.solid : [wide + more, deep + more];
  return [uprightJoint(own, [0, 0, 0], { wide: across, deep: along, high: own.high, ...joint })];
};
/**
 * The color of a mass: what its row says, or its house's, or a plain one's where the house has none.
 * @param {object} into The site.
 * @param {number | object | null} told The part's own word; null leaves it to the house.
 * @returns {number[]} Linear.
 */
export const wallOf = (into, told) => (told === null ? (into.house.col ?? paint(into, PLAIN_MASS)) : paint(into, told));

// Bands round a mass or a drum: `[up, high, out, color]`, metres; the color may be left out.
const BANDS = {
  bands: [null], // a list of `[how far up, how high, how far out, its color]`; the color may be left out
  stone: [null], // the bands'; null, the house's trimmings
};

/**
 * A mass of wall: one block from under the ground to its eaves, with bands of stone round it.
 *
 * Its joints: `top`, and the faces `front`, `back`, `right` and `left`, for windows, doors and whatever leans on it; `treads`, its top, where that is `walked`. By more than one at once:
 * `sides`, the right and the left, `ends`, the front and the back, `others`, all but the front, and `faces`, all four. `outer` is the side that looks away from the
 * middle, of a wing.
 */
export const wallMass = placedPart(
  'wallMass',
  {
    wide: [8, 0.1, 400, 'm'],
    deep: [8, 0.1, 400, 'm'],
    over: [null, -50, 50, 'm'], // in place of both: how far it stands out all round the mass it stands on, as a course or a cornice does
    high: [6, 0.1, 400, 'm'],
    sunk: [0.5, -50, 200, 'm'], // how far it goes on under its joint
    wall: [null], // its color; null, the house's
    vary: [0, 0, 1],
    stuff: ['wall'], // the kit's builder it goes into
    bandStuff: [null], // and its bands; null, the same
    ...BANDS,
    solid: [true], // whether it stops a walker; so many metres more than it all round; or what does in its place, `[wide, deep]`
    walked: [false], // whether its top carries a visitor: a terrace, a platform, the floor of a belfry
  },
  (into, own) => {
    const { high, sunk, over, fits } = own,
      wide = over === null ? own.wide : (fits?.wide ?? own.wide) + 2 * over,
      deep = over === null ? own.deep : (fits?.deep ?? own.deep) + 2 * over,
      color = shaded(wallOf(into, own.wall), own.vary, mulberry32(own.seed)),
      band = stoneOf(into, own.stone),
      bandStuff = into[own.bandStuff ?? own.stuff],
      face = (x, z, across, turn) => uprightJoint(own, [x, 0, z], { wide: across, deep: high }, turn);
    inFrame(into, own, () => {
      // its foot is in the ground, or on what is under it, unless it is a lintel
      into[own.stuff].add(sunk > 0 ? into.shapes.boxFootless : into.shapes.box, color, TRS(0, -sunk, 0, wide, high + sunk, deep));
      for (const [up, tall, out, tone] of own.bands ?? [])
        bandStuff.box(0, up, 0, wide + out * 2, tall, deep + out * 2, tone === undefined ? band : paint(into, tone));
    });
    const front = face(0, deep / 2, wide, 0),
      back = face(0, -deep / 2, wide, Math.PI),
      right = face(wide / 2, 0, deep, Math.PI / 2),
      left = face(-wide / 2, 0, deep, -Math.PI / 2);
    return {
      top: uprightJoint(own, [0, high, 0], { wide, deep, wall: color }),
      front,
      back,
      right,
      left,
      sides: [right, left],
      ends: [front, back],
      others: [back, right, left],
      faces: [front, right, back, left],
      outer: own.at.elements[12] < 0 ? left : right,
      solids: solidsOf(own, wide, deep),
      treads: own.walked ? [uprightJoint(own, [0, high, 0], { wide, deep })] : [],
    };
  },
);

/**
 * The four walls of a house one can walk into, with a doorway in the front, and a foot of stone round them. What stands on them
 * is as on a `wallMass`; whoever goes in has the ground under them.
 *
 * Its joints: `top`, the faces `front`, `back`, `right` and `left`, `others`, all of them but the front, `flanks`, the front's wall on either side of the doorway, `corners`, its
 * two ends, `doorway`, the outer face of its opening, and `room`, the floor inside.
 */
export const hollowWalls = placedPart(
  'hollowWalls',
  {
    wide: [8, 1, 200, 'm'],
    deep: [7, 1, 200, 'm'],
    high: [3.2, 0.1, 60, 'm'],
    thick: [0.36, 0.05, 6, 'm'],
    sunk: [0.24, 0, 20, 'm'],
    doorWide: [1.6, 0, 40, 'm'], // 0, a front without a doorway
    doorHigh: [2.3, 0.3, 40, 'm'],
    doorAside: [0, -200, 200, 'm'], // from the front's middle, to the right as one looks out of it
    foot: [0.45, 0, 10, 'm'], // how high the stone at their foot is, 0 for none
    out: [0.03, 0, 2, 'm'], // how far that stands out
    wall: [null],
    stone: [null],
    vary: [0, 0, 1],
    stuff: ['wall'],
    footStuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { wide, deep, high, thick, sunk, doorWide, doorHigh, doorAside, foot, out } = own,
      color = shaded(wallOf(into, own.wall), own.vary, mulberry32(own.seed)),
      stone = stoneOf(into, own.stone),
      half = wide / 2,
      // each wall by its middle, its breadth and its depth
      flanks = doorWide
        ? [1, -1].map(side => {
            const flank = half - doorWide / 2 - side * doorAside;
            return [doorAside + (side * (doorWide + flank)) / 2, (deep - thick) / 2, flank, thick];
          })
        : [[0, (deep - thick) / 2, wide, thick]],
      walls = [
        ...flanks,
        [0, (thick - deep) / 2, wide, thick],
        [half - thick / 2, 0, thick, deep - thick * 2],
        [thick / 2 - half, 0, thick, deep - thick * 2],
      ],
      face = (x, z, across, turn) => uprightJoint(own, [x, 0, z], { wide: across, deep: high }, turn);
    inFrame(into, own, () => {
      for (const [x, z, across, along] of walls) {
        into[own.stuff].box(x, -sunk, z, across, high + sunk, along, color);
        if (foot) into[own.footStuff].box(x, -sunk, z, across + out * 2, foot + sunk, along + out * 2, stone);
      }
      if (doorWide && high > doorHigh)
        into[own.stuff].box(doorAside, doorHigh, (deep - thick) / 2, doorWide, high - doorHigh, thick, color);
    });
    return {
      top: uprightJoint(own, [0, high, 0], { wide, deep, wall: color }),
      front: face(0, deep / 2, wide, 0),
      back: face(0, -deep / 2, wide, Math.PI),
      right: face(half, 0, deep, Math.PI / 2),
      left: face(-half, 0, deep, -Math.PI / 2),
      others: [face(0, -deep / 2, wide, Math.PI), face(half, 0, deep, Math.PI / 2), face(-half, 0, deep, -Math.PI / 2)],
      flanks: flanks.map(([x, , across]) => face(x, deep / 2, across, 0)),
      corners: [1, -1].map(side => uprightJoint(own, [side * half, 0, deep / 2])),
      doorway: uprightJoint(own, [doorAside, 0, deep / 2], { wide: doorWide, deep: doorHigh }),
      room: uprightJoint(own, [0, 0, 0], { wide: wide - thick * 2, deep: deep - thick * 2 }),
      solids: own.solid ? walls.map(([x, z, across, along]) => uprightJoint(own, [x, 0, z], { wide: across, deep: along })) : [],
    };
  },
);

// What carries a visitor on a round floor: bars across it, each turned on from the one before, that fill its sixteen sides.
const ROUND_BARS = 8;
const roundTreads = (own, wide, high) =>
  Array.from({ length: ROUND_BARS }, (_, i) =>
    uprightJoint(
      own,
      [0, high, 0],
      { wide: wide * Math.cos(Math.PI / ROUND_BARS / 2), deep: wide * Math.sin(Math.PI / ROUND_BARS / 2) },
      ((i + 0.5) * Math.PI) / ROUND_BARS,
    ),
  );

/** A drum of wall with bands round it: a rotunda, the ring under a dome, the stump of a round tower. Its joints: `top`, `foot` and `front`. */
export const drumMass = placedPart(
  'drumMass',
  {
    wide: [8, 0.1, 400, 'm'],
    over: [null, -50, 50, 'm'], // in its place: how far it stands out all round what it stands on
    high: [4, 0.02, 400, 'm'],
    sunk: [0, 0, 200, 'm'],
    wall: [null],
    vary: [0, 0, 1],
    stuff: ['wall'],
    bandStuff: [null], // the kit's builder its bands go into; null, the same
    ...BANDS,
    solid: [false],
    walked: [false], // whether one can stand on it
  },
  (into, own) => {
    const { high, sunk, over } = own,
      wide = over === null ? own.wide : (own.fits?.wide ?? own.wide) + 2 * over,
      color = shaded(wallOf(into, own.wall), own.vary, mulberry32(own.seed)),
      band = stoneOf(into, own.stone),
      bandStuff = into[own.bandStuff ?? own.stuff],
      { cyl16 } = into.shapes;
    inFrame(into, own, () => {
      into[own.stuff].add(cyl16, color, TRS(0, -sunk, 0, wide, high + sunk, wide));
      for (const [up, tall, out, tone] of own.bands ?? []) {
        const across = wide + out * 2;
        bandStuff.add(cyl16, tone === undefined ? band : paint(into, tone), TRS(0, up, 0, across, tall, across));
      }
    });
    return {
      top: uprightJoint(own, [0, high, 0], { wide, deep: wide, round: true, wall: color }),
      foot: uprightJoint(own, [0, 0, 0], { wide, deep: wide, round: true }),
      front: uprightJoint(own, [0, 0, wide / 2], { wide: wide / 2, deep: high }),
      solids: solidsOf(own, wide, wide, { round: true }),
      treads: own.walked ? roundTreads(own, wide, high) : [],
    };
  },
);

/** A pillar: a shaft, round or square, between a foot and a head of dressed stone. Its joint: `top`. */
export const pillar = placedPart(
  'pillar',
  {
    wide: [0.8, 0.05, 20, 'm'], // its shaft
    deep: [null, 0.05, 20, 'm'], // of a square one; null, as `wide`
    high: [6, 0.2, 200, 'm'], // foot and head with it
    sunk: [0, 0, 20, 'm'],
    square: [false],
    fine: [false], // sixteen sides in place of ten
    foot: [0.5, 0, 10, 'm'], // how high its foot is, 0 for none
    head: [0.5, 0, 10, 'm'],
    out: [0.18, 0, 5, 'm'], // how far both stand out
    slab: [0, 0, 5, 'm'], // a thin slab on each, so high, and a little wider
    color: [null], // the shaft's; null, the stone's
    headColor: [null], // the head's; null, the stone's
    stone: [null],
    slabColor: [null],
    stuff: ['wall'],
    solid: [true],
  },
  (into, own) => {
    const { wide, high, sunk, foot, head, out, slab } = own,
      deep = (own.square && own.deep) || wide,
      stone = stoneOf(into, own.stone),
      shaft = own.color === null ? stone : paint(into, own.color),
      slabs = own.slabColor === null ? shaft : paint(into, own.slabColor),
      headTone = own.headColor === null ? stone : paint(into, own.headColor),
      block = wide + out * 2,
      blockDeep = deep + out * 2,
      builder = into[own.stuff];
    inFrame(into, own, () => {
      if (own.square) builder.box(0, -sunk, 0, wide, high + sunk, deep, shaft);
      else builder.add(own.fine ? into.shapes.cyl16 : into.shapes.cyl, shaft, TRS(0, -sunk, 0, wide, high + sunk - head * 0.5, wide));
      for (const [up, tall, tone] of [
        [-sunk, foot + (foot && sunk), stone],
        [high - head, head, headTone],
      ])
        if (tall) {
          builder.box(0, up, 0, block, tall - slab, blockDeep, tone);
          if (slab) builder.box(0, up + tall - slab, 0, block + slab, slab, blockDeep + slab, slabs);
        }
    });
    return {
      top: uprightJoint(own, [0, high, 0], { wide: block, deep: blockDeep }),
      solids: solidsOf(own, Math.max(wide, foot ? block : 0), Math.max(deep, foot ? blockDeep : 0)),
    };
  },
);

/**
 * A flight of steps up to a door, solid under each. It stands on the foot of a wall's front and comes out from it. Its joints: `top`, where the
 * door's sill is, and `treads`, one for each step.
 */
export const doorSteps = placedPart(
  'doorSteps',
  {
    wide: [3, 0.3, 200, 'm'], // its lowest step
    count: [3, 1, 200, 'steps'],
    rise: [0.19, 0.02, 1, 'm'],
    run: [0.38, 0.05, 4, 'm'], // how far each step comes out before the one over it
    deep: [2.4, 0.1, 60, 'm'], // from the wall to the foot of the flight
    narrows: [0.16, 0, 4, 'm'], // how much less wide each step is than the one under it
    sunk: [0.1, 0, 20, 'm'],
    stone: [null],
    wet: [null], // the color of the lowest `wetSteps`, which stand in water or are washed by it
    wetSteps: [0, 0, 200, 'steps'],
    vary: [0, 0, 1],
    stuff: ['wall'],
  },
  (into, own) => {
    const { wide, count, rise, run, deep, narrows, sunk, wetSteps } = own,
      stone = stoneOf(into, own.stone),
      wet = own.wet === null ? stone : paint(into, own.wet),
      chance = mulberry32(own.seed),
      { boxFootless } = into.shapes,
      treads = [];
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++) {
        const long = deep - i * run,
          across = wide - i * narrows,
          tread = i === count - 1 ? long : run;
        into[own.stuff].add(
          boxFootless,
          shaded(i < wetSteps ? wet : stone, own.vary, chance),
          TRS(0, i ? i * rise : -sunk, long / 2, across, i ? rise : rise + sunk, long),
        );
        treads.push(uprightJoint(own, [0, (i + 1) * rise, long - tread / 2], { wide: across, deep: tread }));
      }
    });
    return { top: uprightJoint(own, [0, count * rise, 0], { wide: wide - (count - 1) * narrows }), treads };
  },
);

/**
 * A wall round a yard, a garden or a quay, or a parapet on a wall's edge: one straight run with its coping, piers along it, and spikes on it. Its joints: `top`,
 * `ends`, where the posts of a gate stand, and `piers`, the foot of each on its front.
 */
export const yardWall = placedPart(
  'yardWall',
  {
    long: [null, 0.2, 2000, 'm'], // null, as long as what it stands on, or 12 m
    high: [2, 0.1, 60, 'm'], // coping with it
    thick: [0.6, 0.05, 20, 'm'],
    sunk: [0.4, 0, 60, 'm'],
    coping: [0.18, 0, 4, 'm'], // how high it is, 0 for none
    out: [0.08, 0, 2, 'm'], // how far it stands out to either side
    apart: [0, 0, 200, 'm'], // from one pier to the next, 0 for none
    pier: [0.72, 0.05, 10, 'm'], // how wide a pier is
    wall: [null],
    stone: [null],
    pierColor: [null],
    spikes: [0, 0, 12, 'a metre'],
    iron: [0x534e49],
    stuff: ['wall'],
    copingStuff: [null], // the kit's builder its coping goes into; null, the wall's
    solid: [true],
  },
  (into, own) => {
    const { high, thick, sunk, coping, out, apart, pier, spikes } = own,
      long = own.long ?? own.fits?.wide ?? 12,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      piers = own.pierColor === null ? stone : paint(into, own.pierColor),
      up = high - coping,
      { shapes } = into,
      count = apart ? Math.floor((long - pier) / apart) + 1 : 0,
      piersAt = Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * apart),
      pierDeep = thick + out * 2 + 0.06;
    inFrame(into, own, () => {
      into[own.stuff].box(0, -sunk, 0, long, up + sunk, thick, wallOf(into, own.wall));
      if (coping) into[own.copingStuff ?? own.stuff].box(0, up, 0, long + out * 2, coping, thick + out * 2, stone);
      for (const x of piersAt) into.stone.box(x, -sunk, 0, pier, up + sunk + 0.03, pierDeep, piers);
      const iron = paint(into, own.iron),
        points = Math.round(long * spikes);
      for (let i = 0; i < points; i++)
        into.trim.add(
          shapes.prism,
          iron,
          TRS(
            ((i + 0.5) / points - 0.5) * long,
            high - 0.03,
            (chance() - 0.5) * (thick - 0.4),
            0.26,
            0.18 + 0.4 * chance(),
            0.09,
            chance() * 3.14,
          ),
        );
    });
    return {
      top: uprightJoint(own, [0, high, 0], { wide: long, deep: thick }),
      ends: [1, -1].map(side => uprightJoint(own, [(side * long) / 2, 0, 0], { wide: thick }, (side * Math.PI) / 2)),
      piers: piersAt.map(x => uprightJoint(own, [x, 0, pierDeep / 2], { wide: pier, deep: up })),
      solids: solidsOf(own, long, thick),
    };
  },
);

/** A gable of masonry, thick, with an inner face too: over a hall that is open to its roof. Its joint: `front`, at its foot. */
export const gableWall = placedPart(
  'gableWall',
  { wide: [8, 0.3, 400, 'm'], rise: [3, 0.1, 200, 'm'], thick: [0.8, 0.05, 20, 'm'], wall: [null], stuff: ['wall'] },
  (into, own) => {
    const { wide, rise, thick } = own,
      color = wallOf(into, own.wall);
    inFrame(into, own, () => into[own.stuff].add(into.shapes.gable, color, TRS(0, 0, 0, wide, rise, thick)));
    return { front: uprightJoint(own, [0, 0, thick / 2], { wide, deep: rise }) };
  },
);

/**
 * A solid wedge of masonry on what it stands on: a roof of stone slabs over a blind mass, the ridge along a wall's head that sheds the rain, the
 * point on a pier. Unlike a `gableRoof` it has no eaves, tiles or boards. Its joint: `top`, at its ridge.
 */
export const wedgeCap = placedPart(
  'wedgeCap',
  {
    wide: [null, 0.05, 400, 'm'], // null, as wide and as deep as what it stands on
    deep: [null, 0.05, 400, 'm'],
    over: [0, -20, 20, 'm'], // how far it stands out beyond that all round
    rise: [2, 0.02, 200, 'm'],
    ridge: ['ahead'], // which way its ridge runs: `ahead`, `aside`, or `none`, four slopes to a point
    wall: [null],
    vary: [0, 0, 1],
    stuff: ['wall'],
  },
  (into, own) => {
    const { rise, over, fits, ridge } = own,
      wide = (own.wide ?? fits?.wide ?? 8) + over * 2,
      deep = (own.deep ?? fits?.deep ?? 8) + over * 2,
      color = shaded(own.wall === null && fits?.wall ? fits.wall : wallOf(into, own.wall), own.vary, mulberry32(own.seed)),
      { prism, pyr } = into.shapes;
    if (!['ahead', 'aside', 'none'].includes(ridge)) throw new Error(`The ridge of a wedgeCap runs ahead, aside or none, not "${ridge}"`);
    inFrame(into, own, () => {
      if (ridge === 'aside') into[own.stuff].add(prism, color, TRS(0, 0, 0, deep, rise, wide, Math.PI / 2));
      else into[own.stuff].add(ridge === 'none' ? pyr : prism, color, TRS(0, 0, 0, wide, rise, deep));
    });
    return {
      top: uprightJoint(own, [0, rise, 0], { wide: ridge === 'aside' ? wide : 0.1, deep: ridge === 'ahead' ? deep : 0.1, wall: color }),
    };
  },
);
