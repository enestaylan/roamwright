/**
 * What lies about where nobody clears up, and what has stood too long: spoil tipped over a hollow, the wheel of a broken cart, stones laid for a
 * path or round a lawn, a street's cobbles, a mound of clay over a grave, a dead tree's limbs. Each is a part of a recipe, and those that lie on the
 * ground follow it. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { cartWheel, flagPath, graveMound, heavedPaving, kerbStones, spoil } from 'roamwright/geometry/towns/rough-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * spoil(into, { wide: 9, deep: 7, count: 60, onGround: true });
 * cartWheel(into, { aside: 2, up: 0.2, wide: 1.1, spokes: 9 });
 * flagPath(into, { points: [[0, 4], [1, 9], [4, 12]], wide: 1.6 });
 * heavedPaving(into, { ahead: 24, lanes: 4, drifts: 0.3 }); // an old road, half under sand
 * graveMound(into, { ahead: -6, wide: 4.6, limb: 4 });
 * kerbStones(into, { ahead: 20, points: [[-6, -4], [6, -4], [6, 4], [-6, 4]], gaps: [[0, -4, 2.4]] }); // round a lawn, a walk into it
 * ```
 *
 * @level part
 * @need a rubbish tip, a broken wheel, a path of flagstones, an old road's broken paving, a kerb round a lawn, a street's cobbles or a burial mound beside a house
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { groundUnder, placedPart } from '../builder/placed-part.js';
import { growRootBranch } from '../plants/plant-roots.js';
import { TRS, defaultUnitShapes, stick } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { woodOf } from './front-parts.js';
import { weedTufts } from './garden-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded, stoneOf } from './stonework-parts.js';
import { trodGround } from './yard-parts.js';

const GOLDEN = 2.4; // radians from one thing thrown down to the next, so that no side of a tip stays bare

/**
 * A low kerb round a lawn, a bed or a yard, or along a path: lengths of dressed stone from point to point, left out where a way crosses it. Each
 * length lies as high as the ground under its middle where it stands `onGround`.
 */
export const kerbStones = placedPart(
  'kerbStones',
  {
    points: [
      [
        [-3, -2],
        [3, -2],
        [3, 2],
        [-3, 2],
      ],
    ],
    closed: [true], // whether the last point is joined to the first
    gaps: [null], // where ways cross it: `[x, z, wide]`, each a round piece in which none is laid
    long: [2.2, 0.1, 60, 'm'], // each length, about
    wide: [0.24, 0.02, 10, 'm'],
    high: [0.16, 0.01, 10, 'm'], // over the ground
    sunk: [0.12, 0, 10, 'm'],
    joint: [0.01, 0, 2, 'm'],
    stone: [null],
    vary: [0.1, 0, 1],
    stuff: ['stone'],
  },
  (into, own) => {
    const { points, gaps, wide, high, sunk, joint } = own,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      under = groundUnder(into, own),
      ends = own.closed ? [...points, points[0]] : points,
      // what is left of the line from one point to the next once its gaps are cut: shares of it, in order
      kept = ([ax, az], [bx, bz]) => {
        const run = Math.hypot(bx - ax, bz - az);
        let rest = [[0, run]];
        for (const [x, z, across] of gaps ?? []) {
          const along = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / run,
            aside = Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / run,
            half = Math.sqrt(Math.max(0, (across / 2) ** 2 - aside ** 2));
          if (half)
            rest = rest.flatMap(([from, to]) =>
              [
                [from, Math.min(to, along - half)],
                [Math.max(from, along + half), to],
              ].filter(([start, end]) => end - start > 0.05),
            );
        }
        return rest.map(piece => piece.map(metres => metres / run));
      };
    inFrame(into, own, () => {
      for (let i = 1; i < ends.length; i++) {
        const [[ax, az], [bx, bz]] = [ends[i - 1], ends[i]],
          run = Math.hypot(bx - ax, bz - az),
          way = Math.atan2(-(bz - az), bx - ax);
        if (run < 1e-6) continue;
        for (const [from, to] of kept(ends[i - 1], ends[i])) {
          const many = Math.max(1, Math.round(((to - from) * run) / own.long)),
            length = ((to - from) * run) / many;
          for (let j = 0; j < many; j++) {
            const share = from + ((j + 0.5) / many) * (to - from),
              [x, z] = [ax + (bx - ax) * share, az + (bz - az) * share];
            into[own.stuff].box(x, under(x, z) - sunk, z, length - joint, sunk + high, wide, shaded(stone, own.vary, chance), way);
          }
        }
      }
    });
    return {};
  },
);

/** Spoil tipped out over a round piece of ground: earth and stones, with a share of boards and of broken pots, thinner towards its edge. */
export const spoil = placedPart(
  'spoil',
  {
    wide: [8, 0.3, 400, 'm'],
    deep: [null, 0.3, 400, 'm'], // null, as `wide`
    count: [60, 1, 4000],
    size: [1.36, 0.05, 20, 'm'], // the largest lump
    boards: [0.2, 0, 1],
    pots: [0.2, 0, 1],
    board: [1.4, 0.1, 20, 'm'], // the longest
    earth: [0x5c4d34],
    wood: [null],
    clay: [0x975841],
    vary: [0.24, 0, 1],
    stuff: ['rubble'],
  },
  (into, own) => {
    const { wide, count, size, boards, pots, vary } = own,
      deep = own.deep ?? wide,
      chance = mulberry32(own.seed),
      under = groundUnder(into, own),
      { rock, taper } = into.shapes,
      wood = woodOf(into, own.wood),
      [earth, clay] = [own.earth, own.clay].map(color => paint(into, color));
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++) {
        const angle = i * GOLDEN,
          off = chance(),
          x = (Math.cos(angle) * off * wide) / 2,
          z = (Math.sin(angle) * off * deep) / 2,
          y = under(x, z),
          kind = chance(),
          across = size * (1 - 0.8 * off) * (0.35 + 0.65 * chance());
        if (kind < boards)
          into.wood.box(x, y - 0.05, z, 0.23, 0.14, own.board * (0.3 + 0.7 * chance()), shaded(wood, vary, chance), angle, 0.26);
        else if (kind < boards + pots)
          into.stone.add(taper, shaded(clay, vary, chance), TRS(x, y - 0.03, z, 0.36, 0.28, 0.31, angle, 1.16));
        else into[own.stuff].add(rock, shaded(earth, vary, chance), TRS(x, y, z, across, across * 0.64, across * 1.31, angle));
      }
    });
    return {};
  },
);

/** A cart's wheel standing on its edge, its axle across: spokes and the felloes round them. Its joint: `hub`. */
export const cartWheel = placedPart(
  'cartWheel',
  {
    wide: [1.1, 0.1, 10, 'm'],
    spokes: [9, 3, 40],
    thick: [0.1, 0.01, 1, 'm'],
    broken: [0, 0, 1], // the share of its rim that is gone, with the outer half of the spokes there
    wood: [null],
    vary: [0.19, 0, 1],
    stuff: ['wood'],
  },
  (into, own) => {
    const { wide, spokes, thick, broken } = own,
      chance = mulberry32(own.seed),
      wood = woodOf(into, own.wood),
      builder = into[own.stuff],
      { box } = into.shapes ?? defaultUnitShapes(), // a thing on its own has no house's shapes
      half = wide / 2,
      long = 2 * half * Math.tan(Math.PI / spokes);
    inFrame(into, own, () => {
      for (let i = 0; i < spokes; i++) {
        const angle = (i * Math.PI * 2) / spokes,
          y = half + Math.cos(angle) * (half - thick / 2),
          z = Math.sin(angle) * (half - thick / 2),
          tone = shaded(wood, own.vary, chance),
          isGone = i >= spokes * (1 - broken);
        stick(builder, [0, half, 0], isGone ? [0, (y + half) / 2, z / 2] : [0, y, z], thick * 0.65, wood);
        if (isGone) continue;
        builder.add(
          box,
          tone,
          TRS(0, y - Math.cos(angle) * thick * 0.45, z - Math.sin(angle) * thick * 0.45, thick, thick * 0.9, long, 0, angle),
        );
      }
    });
    return { hub: uprightJoint(own, [0, half, 0]) };
  },
);

/**
 * A street's cobbles where they still show: stones set close and nearly flush, strewn over a piece of ground, their tops `proud` of it. Where
 * dust or mud lies between them, the ground's own color does the rest.
 */
export const cobbles = placedPart(
  'cobbles',
  {
    wide: [4, 0.2, 200, 'm'],
    deep: [8, 0.2, 400, 'm'],
    count: [240, 1, 20000],
    size: [0.27, 0.05, 3, 'm'], // the largest, from side to side
    proud: [0.05, 0, 1, 'm'],
    askew: [0.15, 0, 3.2, 'rad'],
    stones: [null], // their colors, one after another; null, the house's stone
    vary: [0.08, 0, 1],
    stuff: ['stone'],
  },
  (into, own) => {
    const { wide, deep, count, size, proud, askew, vary } = own,
      chance = mulberry32(own.seed),
      stones = (own.stones ?? [null]).map(stone => stoneOf(into, stone)),
      under = groundUnder(into, own),
      foot = 0.04;
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++) {
        const [x, z] = [(chance() - 0.5) * wide, (chance() - 0.5) * deep],
          across = size * (0.75 + 0.25 * chance());
        into[own.stuff].add(
          into.shapes.boxFootless,
          shaded(stones[i % stones.length], vary, chance),
          TRS(
            x,
            under(x, z) - foot,
            z,
            across,
            foot + proud + 0.004 * (i % 5),
            across * (0.76 + 0.18 * chance()),
            (chance() - 0.5) * 2 * askew,
          ),
        );
      }
    });
    return {};
  },
);

/** Flagstones laid one after another along a line of points, `[aside, ahead]` metres, each a little askew, on ground worn dark. */
export const flagPath = placedPart(
  'flagPath',
  {
    points: [
      [
        [0, 0],
        [0, 6],
      ],
    ],
    wide: [2, 0.1, 40, 'm'],
    long: [0.92, 0.1, 20, 'm'], // about how long each is
    thick: [0.07, 0.01, 2, 'm'], // how far they stand out of the ground
    joint: [0.043, 0, 2, 'm'],
    askew: [0.03, 0, 1, 'rad'],
    worn: [0.45, 0, 20, 'm'], // how far out on either side the ground is worn dark; 0, not
    stone: [null],
    vary: [0.17, 0, 1],
    stuff: ['stone'],
  },
  (into, own) => {
    const { points, wide, thick, joint, askew, worn } = own,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      under = groundUnder(into, own);
    inFrame(into, own, () => {
      for (const [i, [x, z]] of points.slice(1).entries()) {
        const [fromX, fromZ] = points[i],
          length = Math.hypot(x - fromX, z - fromZ),
          many = Math.max(1, Math.round(length / own.long)),
          way = Math.atan2(x - fromX, z - fromZ),
          [midX, midZ] = [(x + fromX) / 2, (z + fromZ) / 2];
        if (worn)
          trodGround(into, {
            at: uprightJoint(own, [midX, under(midX, midZ), midZ], {}, way).at,
            ...{ bone: own.bone, wide: wide + 2 * worn, deep: length },
          });
        for (let j = 0; j < many; j++) {
          const along = (j + 0.5) / many,
            [stoneX, stoneZ] = [fromX + (x - fromX) * along, fromZ + (z - fromZ) * along];
          into[own.stuff].box(
            stoneX + (chance() - 0.5) * 0.14,
            under(stoneX, stoneZ) - 0.17,
            stoneZ,
            wide * (0.89 + 0.11 * chance()),
            0.17 + thick * (0.6 + 0.4 * chance()),
            length / many - joint,
            shaded(stone, own.vary, chance),
            way + (chance() - 0.5) * 2 * askew,
          );
        }
      }
    });
    return {};
  },
);

/**
 * A stretch of an old road's paving, as far as it still shows: flags laid in lanes along its front, each heaved a little its own way, some gone,
 * between kerbs; where sand has drifted over it only a flag here and there stands out. Laid end to end, `onGround`, its lengths follow the land.
 */
export const heavedPaving = placedPart(
  'heavedPaving',
  {
    long: [24, 1, 2000, 'm'], // forward
    lanes: [5, 1, 40],
    flag: [1.05, 0.1, 20, 'm'], // across, from one to the next
    each: [1.25, 0.1, 20, 'm'], // along, from one to the next
    joint: [0.05, 0, 2, 'm'],
    thick: [0.26, 0.02, 4, 'm'],
    proud: [0.06, 0, 2, 'm'], // how far their tops stand out of the ground
    uneven: [0.05, 0, 1, 'm'], // how much farther one may stand out than another
    heaved: [0.03, 0, 0.6, 'rad'],
    lost: [0.12, 0, 1], // the share that is gone
    drifts: [0, 0, 1], // the share of its lengths that lies under a drift
    drift: [9, 0.5, 400, 'm'], // how long each of those is
    bare: [0.15, 0, 1], // the share of the flags that still shows there; of the kerbs, twice that
    kerb: [0.34, 0, 10, 'm'], // across, 0 for none
    kerbUp: [0.27, 0, 4, 'm'], // how far that stands out
    stone: [null],
    vary: [0.12, 0, 1],
    stuff: ['stone'],
  },
  (into, own) => {
    const { long, lanes, flag, each, joint, thick, proud, uneven, heaved, lost, drifts, bare, kerb, kerbUp, vary } = own,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      under = groundUnder(into, own),
      builder = into[own.stuff],
      many = Math.max(1, Math.round(long / each)),
      step = long / many,
      tilt = () => (chance() - 0.5) * 2 * heaved,
      covered = Array.from({ length: Math.ceil(long / own.drift) }, () => chance() < drifts);
    inFrame(into, own, () => {
      for (let i = 0; i < many; i++) {
        const z = (i + 0.5) * step - long / 2,
          shows = covered[Math.floor(((i + 0.5) * step) / own.drift)] ? bare : 1;
        for (let lane = 0; lane < lanes; lane++) {
          if (chance() < 1 - shows * (1 - lost)) continue;
          const x = (lane - (lanes - 1) / 2) * flag;
          builder.box(
            ...[x, under(x, z) + proud - thick, z, flag - joint, thick + uneven * chance(), step - joint],
            shaded(stone, vary, chance),
            ...[0, tilt(), tilt()],
          );
        }
        if (kerb)
          for (const side of [-1, 1]) {
            if (chance() > Math.min(1, shows * 2)) continue;
            const x = side * ((lanes * flag + kerb) / 2);
            builder.box(x, under(x, z) + kerbUp - thick * 1.6, z, kerb, thick * 1.6, step - joint / 2, shaded(stone, vary, chance));
          }
      }
    });
    return {};
  },
);

/** The bare limb of a dead tree, or a root that has come up out of the ground: it wanders, tapers and forks. `leans` and `turn` say which way. */
export const deadLimb = placedPart(
  'deadLimb',
  {
    long: [4, 0.1, 60, 'm'],
    thick: [0.64, 0.02, 10, 'm'], // across its foot
    leans: [0.4, -3.2, 3.2, 'rad'], // from the upright
    lies: [false], // it runs along the ground instead, half in it
    forks: [4, 0, 40],
    curl: [0.74, 0, 4], // how much it wanders
    rise: [0.47, -2, 2], // how its forks turn upwards
    sides: [6, 3, 24],
    wood: [null],
    stuff: ['wood'],
  },
  (into, own) => {
    const { long, thick, lies, forks, curl, sides } = own,
      leans = lies ? Math.PI / 2 : own.leans;
    inFrame(into, own, () =>
      growRootBranch(into[own.stuff], mulberry32(own.seed), [0, 0, 0], {
        direction: [0, Math.cos(leans), Math.sin(leans)],
        length: long,
        radius: thick / 2,
        color: woodOf(into, own.wood),
        step: Math.max(0.2, long / 8),
        ...{ curl, sides, branches: forks, depth: forks ? 2 : 0 },
        rise: lies ? 0 : own.rise,
        ...(lies && { ground: () => 0, pull: [0, -0.3, 0] }),
        share: 0.72,
        minR: 0.016,
      }),
    );
    return {};
  },
);

/** A mound of clay heaped over a grave, slumped to one side, with dry grass on it and, where `limb` says how long, a dead tree out of it. */
export const graveMound = placedPart(
  'graveMound',
  {
    wide: [4.9, 0.3, 60, 'm'],
    deep: [null, 0.3, 60, 'm'], // null, 0.77 of `wide`
    high: [null, 0.05, 20, 'm'], // null, 0.22 of `wide`
    grass: [12, 0, 400],
    limb: [0, 0, 60, 'm'],
    clay: [0x8b6b45],
    color: [0x8a7640], // the grass's
    wood: [null],
    vary: [0.16, 0, 1],
    stuff: ['wall'], // of a landmark it is `plaster`: its `wall` is masonry
    solid: [true],
  },
  (into, own) => {
    const { wide, grass, limb, at, bone } = own,
      deep = own.deep ?? wide * 0.77,
      high = own.high ?? wide * 0.22,
      chance = mulberry32(own.seed),
      clay = paint(into, own.clay),
      { sph } = into.shapes,
      slumped = wide * 0.09;
    inFrame(into, own, () => {
      into[own.stuff].add(sph, shaded(clay, own.vary, chance), TRS(0, -high * 0.36, 0, wide, high * 2.6, deep, chance() * 0.3));
      into[own.stuff].add(
        sph,
        shaded(clay, own.vary, chance),
        TRS(slumped, high * 0.1, 0, wide * 0.75, high * 1.8, deep * 0.8, chance() * 0.3),
      );
    });
    if (grass)
      // on the crown, its feet in the clay
      weedTufts(into, {
        at: uprightJoint({ at, bone }, [slumped, high * 0.72, 0]).at,
        ...{ bone, seed: own.seed, count: grass, wide: wide * 0.42, deep: deep * 0.42, size: wide * 0.19, high: 0.92, color: own.color },
      });
    if (limb)
      deadLimb(into, {
        at: uprightJoint({ at, bone }, [wide * 0.12, high * 0.2, 0], {}, chance() * 6).at,
        ...{ bone, seed: own.seed, long: limb },
        ...(own.wood !== null && { wood: own.wood }),
      });
    return {
      top: uprightJoint(own, [0, high, 0]),
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide: wide * 0.67, deep: deep * 0.65 })] : [],
    };
  },
);
