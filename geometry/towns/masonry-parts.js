/**
 * Dressed masonry as parts: a wall laid in courses, whole or ruined and with an opening, a wall with an arched way through it, a stepped
 * buttress, a round tower, a long flight of steps, a floor of flags, a parapet with its merlons, spikes along a wall's head. They stand among a house's own parts in one recipe, each on its joint, its front to +z, and are built into a house's site (`houseKit.site`).
 * Where a wall is seen only from afar, `yardWall` (stonework-parts.js) is one block and far lighter. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { battlement, courseWall, flagFloor, roundTower, stairFlight } from 'roamwright/geometry/towns/masonry-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 4 });
 * const { top } = courseWall(into, { long: 14, high: 4, thick: 1, opening: [6, 8, 2.6] }); // a doorway 2 m wide in its middle
 * battlement(into, { at: top.at, long: 14 });
 * flagFloor(into, { ahead: 3, wide: 14, deep: 5, size: 1.2 });
 * roundTower(into, { aside: 9, pair: true, wide: 5, high: 9, loops: 6 });
 * stairFlight(into, { ahead: -9, long: 6, rise: 3, wide: 4, cheek: 0.5 }); // up to its back
 * ```
 *
 * @level part
 * @need a wall of dressed stone, a buttress, a round tower, an arched gateway, a long stair, a paved floor, a parapet with merlons, spikes on a wall against climbers
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { archLine } from './arch-line.js';
import { addRoundTower } from './fort-parts.js';
import { archStones } from './front-parts.js';
import { facePut } from './house-kit-frame.js';
import { uprightJoint } from './house-parts.js';
import { buildAshlarWall, buildFlagstones } from './ruins-masonry.js';
import { stoneStairFlight } from './stone-stairs.js';
import { shaded, stoneOf } from './stonework-parts.js';

const ON_FACE = facePut(0, 0, 0);

/** A wall of dressed blocks in courses along x, its middle over the joint. Its joints: `top`, and `solids` on either side of its opening. */
export const courseWall = placedPart(
  'courseWall',
  {
    long: [8, 0.3, 400, 'm'],
    high: [3, 0.2, 60, 'm'],
    thick: [0.6, 0.05, 20, 'm'],
    course: [0.42, 0.05, 4, 'm'],
    block: [0.975, 0.1, 40, 'm'], // how long a stone is, one with another
    ragged: [0, 0, 1], // how far its top has fallen
    opening: [null], // `[from, to, high]`, metres from its left end
    trimmed: [false], // whether its blocks are cut to the opening's edges, or end where they end as in a wall that was broken through
    coping: [0, 0, 4, 'm'], // how high a slab lies along its top, 0 for none
    out: [0.05, 0, 2, 'm'], // how far that stands out
    copingStone: [null],
    stone: [null],
    vary: [0.07, 0, 1],
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { long, high, thick, course, block, ragged, opening, trimmed, coping, out, vary } = own,
      stone = stoneOf(into, own.stone),
      up = high - coping,
      half = long / 2;
    inFrame(into, own, () => {
      buildAshlarWall(into[own.stuff], mulberry32(own.seed), {
        x0: -half,
        z0: 0,
        x1: half,
        z1: 0,
        height: up,
        thickness: thick,
        course,
        block,
        ragged,
        gap: opening,
        trimmed,
        seed: own.seed,
        color: (_, strays, chance) => (strays ? shaded(stone, vary, chance) : stone),
      });
      if (coping) into[own.stuff].box(0, up, 0, long + out * 2, coping, thick + out * 2, stoneOf(into, own.copingStone));
    });
    const runs = opening
      ? [
          [-half, opening[0] - half],
          [opening[1] - half, half],
        ]
      : [[-half, half]];
    return {
      top: uprightJoint(own, [0, high, 0], { wide: long, deep: thick }),
      solids: own.solid
        ? runs
            .filter(([from, to]) => to > from)
            .map(([from, to]) => uprightJoint(own, [(from + to) / 2, 0, 0], { wide: to - from, deep: thick }))
        : [],
    };
  },
);

/** Square flags over a floor, its middle at the joint and their upper face level with it. */
export const flagFloor = placedPart(
  'flagFloor',
  {
    wide: [4, 0.2, 400, 'm'],
    deep: [4, 0.2, 400, 'm'],
    size: [1, 0.05, 20, 'm'], // one flag's side
    stone: [null],
    others: [null], // the stone of every second flag, by chance; null, all alike
    border: [0, 0, 40, 'm'], // how broad a border of another stone runs round it
    borderStone: [null],
    bed: [null], // the color of what they are laid in, seen in the joints between them: for a floor with no ground under it; null for none
    vary: [0, 0, 1],
    stuff: ['stone'],
    walked: [false], // whether it carries a visitor
  },
  (into, own) => {
    const { wide, deep, size, border, vary } = own,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      others = own.others === null ? null : stoneOf(into, own.others),
      edge = own.borderStone === null ? dim(stone, 0.93) : stoneOf(into, own.borderStone),
      [x, z] = [wide / 2, deep / 2],
      [inX, inZ] = [x - border, z - border],
      lay = (x0, z0, x1, z1, tone) =>
        buildFlagstones(into[own.stuff], { x0, z0, x1, z1, size, seed: own.seed, color: () => shaded(tone(), vary, chance) });
    inFrame(into, own, () => {
      if (own.bed !== null) into[own.stuff].box(0, -0.12, 0, wide, 0.09, deep, paint(into, own.bed));
      lay(-inX, -inZ, inX, inZ, () => (others && chance() < 0.5 ? others : stone));
      if (!border) return;
      for (const [x0, z0, x1, z1] of [
        [-x, -z, x, -inZ],
        [-x, inZ, x, z],
        [-x, -inZ, -inX, inZ],
        [inX, -inZ, x, inZ],
      ])
        lay(x0, z0, x1, z1, () => edge);
    });
    const top = uprightJoint(own, [0, 0, 0], { wide, deep });
    return { top, treads: own.walked ? [top] : [] };
  },
);

/** A parapet along x with merlons on it, its middle over the joint. */
export const battlement = placedPart(
  'battlement',
  {
    long: [8, 0.5, 400, 'm'],
    high: [0.95, 0, 10, 'm'], // the parapet between the merlons, 0 for none
    thick: [0.8, 0.05, 10, 'm'],
    apart: [2.5, 0.1, 40, 'm'], // from one merlon to the next, about: a run is filled evenly
    wide: [1.5, 0.05, 30, 'm'], // one merlon
    tall: [1, 0.05, 20, 'm'],
    broken: [0, 0, 1], // the share of them that have lost their upper part
    cap: [0, 0, 4, 'm'], // how high a slab lies on each, 0 for none
    out: [0.06, 0, 2, 'm'], // how far that stands out
    stone: [null],
    vary: [0.09, 0, 1],
    stuff: ['stone'],
    solid: [false],
  },
  (into, own) => {
    const { long, high, thick, apart, wide, tall, broken, cap, out, vary } = own,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      builder = into[own.stuff],
      count = Math.max(1, Math.round(long / apart));
    inFrame(into, own, () => {
      if (high) builder.box(0, 0, 0, long, high, thick, shaded(stone, vary, chance));
      for (let i = 0; i < count; i++) {
        const whole = chance() >= broken,
          stands = whole ? tall : tall * 0.4,
          x = ((i + 0.5) / count - 0.5) * long;
        builder.box(x, high, 0, wide, stands, thick, shaded(stone, vary, chance));
        if (cap && whole) builder.box(x, high + stands, 0, wide + out * 2, cap, thick + out * 2, dim(stone, 1.06));
      }
    });
    return { solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide: long, deep: thick })] : [] };
  },
);

const PIER_OVER = 1; // metres: about how broad each upright piece of the wall over a flat arch is
// The stones of a flat arch through the whole of its wall, and that wall made up over their backs in upright pieces, each from the back's line.
function flatArch(into, own, wall) {
  const { long, high, thick, way, spring, rise, ringThick, out } = own,
    { over } = archLine(way, rise),
    builder = into[own.stuff],
    count = Math.ceil(way / PIER_OVER),
    flank = (long - way) / 2;
  archStones(into, {
    ...{ up: spring, wide: way, rise, thick: ringThick, deep: thick + out * 2, count: own.stones },
    ...{ seed: own.seed, stone: own.stone, stuff: own.ringStuff },
  });
  for (let k = 0; k < count; k++) {
    const x = ((k + 0.5) / count - 0.5) * way,
      foot = spring + over(x, ringThick) - ringThick * 0.37; // in behind the stones, so that nothing is seen between them
    if (foot < high) builder.box(x, foot, 0, way / count + 0.02, high - foot, thick, wall);
  }
  if (flank > 0.02) for (const side of [1, -1]) builder.box((side * (way + flank)) / 2, spring, 0, flank, high - spring, thick, wall);
}

/**
 * A wall along x with an arched way through its middle, round, pointed or flat, and a ring of stones round the arch on both faces. Its joints: `top`,
 * the faces `front` and `back`, and `solids` on either side of the way.
 */
export const archWall = placedPart(
  'archWall',
  {
    long: [12, 0.5, 400, 'm'],
    high: [7, 0.5, 100, 'm'],
    thick: [1.2, 0.05, 40, 'm'],
    way: [3, 0.3, 60, 'm'], // clear between the jambs
    spring: [2.6, 0.05, 60, 'm'], // where the arch begins
    pointed: [0, 0, 1],
    rise: [null, 0.02, 60, 'm'], // how high the crown of a flat arch is over where it springs; half its breadth, if not said
    ringThick: [0.5, 0.03, 10, 'm'], // the stones of a flat arch; a round one's ring is slight
    stones: [15, 3, 99], // how many a flat arch has
    out: [0.06, 0, 4, 'm'], // how far the ring stands out before each face
    sunk: [0.4, 0, 60, 'm'],
    wall: [null], // null, the stone's
    stone: [null], // the ring's
    stuff: ['stone'],
    ringStuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { long, high, thick, way, spring, pointed, rise, out, sunk } = own,
      stone = stoneOf(into, own.stone),
      wall = own.wall === null ? stone : stoneOf(into, own.wall),
      half = long / 2,
      flank = half - way / 2,
      flanks = flank > 0.02 ? [1, -1].map(side => side * (way / 2 + flank / 2)) : [], // none where it stands between two towers
      [builder, ring] = [into[own.stuff], into[own.ringStuff]];
    inFrame(into, own, () => {
      for (const x of flanks) builder.box(x, -sunk, 0, flank, spring + sunk, thick, wall);
      if (rise !== null && rise < way / 2) {
        flatArch(into, own, wall);
        return;
      }
      into.tools.archOpening(builder, ring, ON_FACE, wall, stone, 0, spring, way / 2, 0, thick + out * 2, pointed, half, high);
    });
    return {
      top: uprightJoint(own, [0, high, 0], { wide: long, deep: thick }),
      front: uprightJoint(own, [0, 0, thick / 2], { wide: long, deep: high }),
      back: uprightJoint(own, [0, 0, -thick / 2], { wide: long, deep: high }, Math.PI),
      solids: own.solid ? flanks.map(x => uprightJoint(own, [x, 0, 0], { wide: flank, deep: thick })) : [],
    };
  },
);

/** A pier that holds a high wall up, in `stages`, each less wide and less deep than the one under it. It stands on the foot of a wall's front. */
export const buttress = placedPart(
  'buttress',
  {
    wide: [1.6, 0.1, 40, 'm'], // its lowest stage
    deep: [1.8, 0.1, 40, 'm'], // out from the wall
    high: [8, 0.3, 200, 'm'],
    stages: [3, 1, 40],
    narrows: [0.2, 0, 10, 'm'], // how much less wide each is
    recedes: [0.45, 0, 10, 'm'], // how much less deep
    slab: [0.3, 0, 4, 'm'], // how high the stone is that sheds the rain at the head of each, 0 for none
    out: [0.1, 0, 2, 'm'], // how far that stands out
    sunk: [0.4, 0, 60, 'm'],
    stone: [null],
    slabStone: [null], // null, the stone's, a little lighter
    vary: [0.05, 0, 1],
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { wide, deep, high, stages, narrows, recedes, slab, out, sunk } = own,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      cap = own.slabStone === null ? dim(stone, 1.08) : stoneOf(into, own.slabStone),
      each = high / stages,
      builder = into[own.stuff];
    inFrame(into, own, () => {
      for (let i = 0; i < stages; i++) {
        const across = Math.max(0.1, wide - i * narrows),
          along = Math.max(0.1, deep - i * recedes),
          under = i ? 0 : sunk;
        builder.box(0, i * each - under, along / 2, across, each - slab + under, along, shaded(stone, own.vary, chance));
        if (slab) builder.box(0, (i + 1) * each - slab, (along + out) / 2, across + out * 2, slab, along + out, cap);
      }
    });
    return {
      top: uprightJoint(own, [0, high, 0], { wide: wide - (stages - 1) * narrows }),
      solids: own.solid ? [uprightJoint(own, [0, 0, deep / 2], { wide, deep })] : [],
    };
  },
);

/** A round tower of a wall or a castle: a battered foot, a shaft, a ring standing out under its head, merlons and slits. Its joints: `top` and `front`. */
export const roundTower = placedPart(
  'roundTower',
  {
    wide: [8, 0.5, 100, 'm'],
    high: [12, 0.5, 400, 'm'], // to its platform
    sunk: [3, 0, 200, 'm'],
    foot: [1.4, 0, 60, 'm'], // how high its wider foot is
    footOut: [0.5, 0, 20, 'm'],
    head: [0.6, 0.02, 20, 'm'], // the ring's height
    headOut: [0.4, 0, 20, 'm'],
    apart: [2.3, 0.2, 40, 'm'], // from one merlon to the next, about
    merlon: [1.2, 0.05, 20, 'm'], // how wide each is
    tall: [1.1, 0, 20, 'm'], // how high; 0 for none
    thick: [0.6, 0.05, 10, 'm'],
    loops: [0, 0, 200], // slits round it
    wall: [null], // null, the stone's
    stone: [null],
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { wide, high } = own;
    inFrame(into, own, () =>
      addRoundTower(into[own.stuff], {
        x: 0,
        z: 0,
        diameter: wide,
        height: high,
        deep: own.sunk,
        color: stoneOf(into, own.wall ?? own.stone),
        cylinder: into.shapes.cyl16,
        footRise: own.foot,
        footOver: own.footOut * 2,
        headHeight: own.head,
        headDrop: own.head / 2,
        headOver: own.headOut * 2,
        merlonPitch: own.tall ? own.apart : Infinity,
        merlonWidth: own.merlon,
        merlonHeight: own.tall,
        merlonDepth: own.thick,
        merlonRise: own.head / 2,
        loops: own.loops,
      }),
    );
    const solid = wide + own.footOut * 2;
    return {
      top: uprightJoint(own, [0, high + own.head / 2, 0], { wide, deep: wide, round: true }),
      front: uprightJoint(own, [0, 0, wide / 2], { wide: wide / 2, deep: high }),
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide: solid, deep: solid, round: true })] : [],
    };
  },
);

/**
 * A long flight of steps outdoors, its foot at the joint, climbing ahead: each step solid down to the ground, and a wall at either side that goes
 * up with it. `doorSteps` (stonework-parts.js) is the short one before a door. Its joints: `top`; `solids`, the two walls; and `treads`, one floor
 * that slopes over all its steps, where it is told `walked`.
 */
export const stairFlight = placedPart(
  'stairFlight',
  {
    wide: [4, 0.3, 400, 'm'], // the steps
    long: [6, 0.2, 2000, 'm'], // over the ground
    rise: [3, 0.05, 1000, 'm'],
    to: [null, -200, 1000, 'm'], // in place of `rise`: how high over the foot of the whole it climbs, wherever `onGround` sets its own foot
    count: [null, 1, 4000], // null, steps some 0.18 m high
    sunk: [0.4, 0, 400, 'm'], // how far each goes on under the foot of the flight
    slabs: [0, 0, 40, 'm'], // how long each stone of a step is, no two alike; 0, a step is of one
    landing: [0, 0, 400, 'm'], // how far the topmost goes on beyond the flight
    nosing: [0, 0, 2, 'm'], // how long the worn, paler lip at each step's edge is, 0 for none
    cheek: [0, 0, 20, 'm'], // how thick the walls at its sides are, 0 for none
    cheekAt: [[-1, 1]], // which sides have one: -1 the left as one looks down it, 1 the right
    tall: [0.9, 0, 40, 'm'], // how high they stand over the steps, their coping with them
    footed: [false], // they go down to the ground, as the sides of a stair that stands free do
    piece: [1.8, 0.1, 40, 'm'], // how long each block of theirs is: they climb block by block
    coping: [0.16, 0, 4, 'm'],
    out: [0.04, 0, 2, 'm'], // how far that stands out
    stone: [null],
    cheekStone: [null], // null, the steps'
    copingStone: [null],
    vary: [0.07, 0, 1],
    stuff: ['stone'],
    solid: [true],
    walked: [false], // whether it carries a walker
  },
  (into, own) => {
    const { wide, long, sunk, nosing, cheek, cheekAt, tall, coping, out, vary } = own,
      rise = own.to === null ? own.rise : Math.max(0.05, own.to - own.at.elements[13]),
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      side = own.cheekStone === null ? stone : stoneOf(into, own.cheekStone),
      top = own.copingStone === null ? dim(side, 1.08) : stoneOf(into, own.copingStone),
      steps = own.count ?? Math.max(1, Math.round(rise / 0.18)),
      pieces = Math.max(1, Math.round(long / own.piece)),
      builder = into[own.stuff];
    inFrame(into, own, () => {
      if (own.slabs)
        for (let i = 0; i < steps; i++) {
          const run = long / steps + (i === steps - 1 ? own.landing : 0),
            most = Math.max(1, Math.round(wide / own.slabs)),
            cuts = Array.from({ length: most }, (_, k) => (k ? wide * ((k + (chance() - 0.5) * 0.56) / most - 0.5) : -wide / 2));
          for (const [k, from] of cuts.entries()) {
            const to = cuts[k + 1] ?? wide / 2;
            builder.box((from + to) / 2, -sunk, (i * long) / steps + run / 2 + 0.008 * chance(), to - from - 0.008, sunk + (rise * (i + 1)) / steps, run, shaded(stone, vary, chance)); // prettier-ignore
          }
        }
      else
        stoneStairFlight(builder, {
          from: [0, 0],
          to: [0, long],
          width: wide,
          steps,
          baseY: 0,
          topY: rise,
          footY: -sunk,
          color: () => shaded(stone, vary, chance),
        });
      if (own.landing && !own.slabs)
        builder.box(0, -sunk, long + own.landing / 2, wide, sunk + rise, own.landing, shaded(stone, vary, chance));
      if (nosing)
        for (let i = 0; i < steps; i++)
          builder.box(0, (rise * (i + 1)) / steps - 0.04, (long * i) / steps + nosing / 2 - 0.01, wide, 0.05, nosing, dim(stone, 1.12));
      if (!cheek) return;
      for (let i = 0; i < pieces; i++) {
        const z = ((i + 0.5) * long) / pieces,
          over = (rise * (i + 1)) / pieces + tall - coping, // over the highest step beside it
          under = own.footed ? over + sunk : Math.min(over, tall + rise / pieces + 0.4);
        for (const s of cheekAt) {
          const x = (s * (wide + cheek)) / 2;
          builder.box(x, over - under, z, cheek, under, long / pieces, shaded(side, vary, chance));
          if (coping) builder.box(x, over, z, cheek + out * 2, coping, long / pieces - 0.01, shaded(top, vary, chance));
        }
      }
    });
    return {
      top: uprightJoint(own, [0, rise, long], { wide }),
      treads: own.walked ? [uprightJoint(own, [0, rise / 2, long / 2], { wide, deep: long, slope: rise / long })] : [],
      solids:
        cheek && own.solid ? cheekAt.map(s => uprightJoint(own, [(s * (wide + cheek)) / 2, 0, long / 2], { wide: cheek, deep: long })) : [],
    };
  },
);

/**
 * Spikes along the head of a wall, against climbers: rods or cuttings of iron set by chance into a bed of clay, or, with `missing`, `lean`
 * and `uneven` at 0, a neat row. It runs along x on the wall's top.
 */
export const wallSpikes = placedPart(
  'wallSpikes',
  {
    long: [null, 0.1, 2000, 'm'], // null, as long as what it stands on
    deep: [1.3, 0.02, 40, 'm'], // the bed
    bed: [0.22, 0, 4, 'm'], // how high that is, 0 for none
    lines: [3, 1, 40], // of spikes, side by side
    apart: [0.27, 0.03, 20, 'm'], // from one to the next along the wall
    high: [0.48, 0.02, 10, 'm'], // the longest
    uneven: [0.58, 0, 1], // how much shorter the shortest is, a share
    thick: [0.05, 0.004, 1, 'm'],
    lean: [0.35, 0, 1.5, 'rad'], // how far one may lean
    missing: [0.25, 0, 1], // the share that is not there
    clay: [0x8f6c4c],
    irons: [[0x5a2e1c, 0x6a3a22, 0x4a2a1a, 0x3a2418]], // rust, by chance
    vary: [0.15, 0, 1],
    stuff: ['trim'],
    bedStuff: ['wall'],
  },
  (into, own) => {
    const { deep, bed, lines, apart, high, uneven, thick, lean, missing, irons, vary, fits } = own,
      long = own.long ?? fits?.wide ?? 4,
      chance = mulberry32(own.seed),
      stray = most => (chance() - 0.5) * 2 * most,
      tones = irons.map(iron => paint(into, iron)),
      count = Math.max(1, Math.round(long / apart)),
      { pyr } = into.shapes;
    inFrame(into, own, () => {
      if (bed) into[own.bedStuff].box(0, 0, 0, long, bed, deep, paint(into, own.clay));
      for (let i = 0; i < count; i++)
        for (let line = 0; line < lines; line++) {
          if (chance() < missing) continue;
          const x = ((i + 0.5) / count - 0.5) * long + stray(apart * 0.2),
            z = ((line + 0.5) / lines - 0.5) * deep * 0.86 + stray(deep * 0.05),
            size = thick * (0.6 + 0.6 * chance()),
            tone = shaded(tones[Math.floor(chance() * tones.length)], vary, chance);
          into[own.stuff].add(
            pyr,
            tone,
            TRS(x, bed * 0.6, z, size, bed * 0.4 + high * (1 - uneven * chance()), size, chance() * 3, stray(lean), stray(lean)),
          );
        }
    });
    return { top: uprightJoint(own, [0, bed + high, 0], { wide: long, deep }) };
  },
);
