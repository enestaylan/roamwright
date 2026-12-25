/**
 * Carved stone on a front or in a square: a grotesque crouching on a capital or a gatepost, masks between curled leaves in a column of blocks,
 * a worm or a serpent coiled in relief, a standing figure in a long robe, the feet of a colossus that is gone, a limb or a horn along a line of its own,
 * and any shape a world has, a beast or a flower, as a border round a door. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { carvedMasks, grotesque, robedFigure } from 'roamwright/geometry/towns/carved-parts.js';
 * import { pillar } from 'roamwright/geometry/towns/stonework-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * for (const { top } of pillar(into, { aside: 2.2, pair: true, square: true, high: 7 })) grotesque(into, { at: top.at, stone: 0x585453 });
 * carvedMasks(into, { aside: 3.3, pair: true, count: 6 });
 * robedFigure(into, { ahead: 4, high: 2.1 }); // a statue before it
 * ```
 *
 * @level part
 * @need a gargoyle or a stone beast on a pillar; a statue of a robed figure; what is left of a fallen colossus; masks carved up a doorway; a coiled serpent carved on a wall; the arms and horns of a great idol; beasts carved round a door
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS, stick } from '../builder/primitives.js';
import { bentRod } from '../props/turned.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { sweepTube } from '../shapes/swept-tube.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';
import { shaded, stoneOf } from './stonework-parts.js';
import { madeBy } from './yard-parts.js';

/** A stone beast crouching, its forepaws at the edge, horned, with folded wings. A metre and a half high as it is; `size` makes it larger. */
export const grotesque = placedPart(
  'grotesque',
  {
    size: [1, 0.05, 40], // how many times that
    looks: [0.26, -2, 2, 'rad'], // how far the horns, and so the look of its head, lie to the side
    stone: [0x585453],
    wings: [0x758391],
    eyes: [0x534337],
  },
  (into, own) => {
    const { size, side } = own,
      color = stoneOf(into, own.stone),
      wing = paint(into, own.wings),
      eye = paint(into, own.eyes),
      { sph, rock, cone6, cyl6, taper } = into.shapes,
      at = (x, y, z, wide, high, deep, ...turned) => TRS(x * size, y * size, z * size, wide * size, high * size, deep * size, ...turned);
    const { stone } = into;
    inFrame(into, own, () => {
      stone.add(sph, color, at(0, 0.49, 0, 0.91, 0.99, 0.84));
      stone.add(rock, color, at(0, 1.02, 0.28, 0.81, 0.78, 0.75));
      for (const s of [-1, 1]) {
        stone.add(cone6, color, at(s * 0.23, 1.21, 0.32, 0.19, 0.47, 0.21, side * own.looks, -0.47, -s * 0.47));
        stick(stone, [s * 0.34 * size, 0.79 * size, 0.23 * size], [s * 0.48 * size, 0.09 * size, 0.57 * size], 0.19 * size, color);
        stone.add(sph, color, at(s * 0.38, 0.28, 0.04, 0.47, 0.55, 0.64));
        stone.add(cone6, wing, at(s * 0.25, 0.57, -0.21, 0.57, 1.33, 0.31, 0, -0.33, -s * 0.68));
        stone.add(cyl6, eye, at(s * 0.147, 1.12, 0.61, 0.083, 0.04, 0.083, 0, Math.PI / 2));
      }
      stone.add(taper, color, at(0, 0.94, 0.48, 0.35, 0.42, 0.28, 0, 1.79));
    });
    return { top: uprightJoint(own, [0, 1.4 * size, 0]) };
  },
);

/** Horned masks one over another, each on a block of its own over two curled leaves. It lies on a wall's front, its foot at the joint. */
export const carvedMasks = placedPart(
  'carvedMasks',
  {
    count: [6, 1, 100],
    wide: [1.14, 0.1, 20, 'm'], // a block
    high: [1.11, 0.1, 20, 'm'],
    out: [0.28, 0.02, 5, 'm'],
    stone: [null], // the blocks'
    mask: [0xa08a72],
    leaves: [0x758391],
    eyes: [0x534337],
  },
  (into, own) => {
    const { count, wide, high, out, side } = own,
      block = stoneOf(into, own.stone),
      mask = paint(into, own.mask),
      leaf = paint(into, own.leaves),
      eye = paint(into, own.eyes),
      size = Math.min(wide, high) / 1.11,
      { boxF, rock, cone6, cyl6, taper } = into.shapes,
      { stone, trim } = into,
      on = (x, y, z, across, tall, deep, ...turned) =>
        TRS(x * size, y * size, out / 2 + (z - 0.14) * size, across * size, tall * size, deep * size, ...turned);
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++) {
        const up = (i * high) / size;
        stone.add(boxF, block, TRS(0, i * high, 0, wide, high, out));
        stone.add(rock, mask, on(0, up + 0.49, 0.21, 0.54, 0.71, 0.41, side * 0.17));
        for (const s of [-1, 1]) {
          stone.add(cone6, mask, on(s * 0.12, up + 0.69, 0.26, 0.14, 0.32, 0.17, 0, 0, -s * 0.41));
          trim.add(cyl6, eye, on(s * 0.088, up + 0.54, 0.374, 0.06, 0.04, 0.062, 0, Math.PI / 2));
          stone.add(taper, leaf, on(0, up + 0.15, 0.17, 0.27, 0.78, 0.19, 0, 0, -s * (0.53 + 0.12 * Math.sin(i))));
        }
      }
    });
    return {};
  },
);

const CURL = [0, 0.6, 1.2, 1.8, 2.4, 3, 3.6]; // radians round a tail's curl, from its root

/**
 * One shape carved over and over round a door: side-on up both jambs, each looking the other way from the one under it and lying a little askew, and
 * along the lintel, all from its middle. It stands on the door's sill, before the wall it lies on.
 */
export const carvedBorder = placedPart(
  'carvedBorder',
  {
    shape: [null], // gives the geometry that is carved, on y = 0 and facing +z: `() => geometry`, or its name (`madeBy`, yard-parts.js)
    size: [[1, 1, 1]], // times the geometry: how flat it lies, how high, how long
    wide: [4, 0.5, 100, 'm'], // from the middle of one jamb to the other's
    count: [6, 1, 100], // up each jamb
    foot: [0.4, 0, 20, 'm'], // how far up the lowest is
    apart: [0.7, 0.05, 20, 'm'],
    askew: [0.4, 0, 2, 'rad'],
    high: [4.6, 0.5, 100, 'm'], // the lintel's row
    over: [[0.6, 1.7]], // where they lie along it, from the middle, to either side
    lintelSize: [null], // as `size`, if they are cut otherwise there
    before: [0.3, -5, 10, 'm'], // how far the lintel stands out before the jambs
    tail: [0, 0, 20, 'm'], // how far behind its middle a tail begins that turns back on itself; 0 for none
    tailThick: [0.036, 0.003, 2, 'm'],
    stone: [null],
    tailStone: [null],
  },
  (into, own) => {
    if (!own.shape) throw new Error('A carvedBorder needs `shape`, which gives the geometry it is carved of: () => geometry');
    const relief = madeBy(into, own.shape)(),
      color = stoneOf(into, own.stone),
      tailColor = own.tailStone === null ? color : paint(into, own.tailStone),
      chance = mulberry32(own.seed),
      [flat, tall, long] = own.size,
      [flatOver, tallOver, longOver] = own.lintelSize ?? own.size,
      { stone } = into;
    // round from the root, a quarter of its length high
    const curled = way => CURL.map(a => [-way * own.tail * (1 + 0.25 * Math.sin(a)), own.tail * (0.3 - 0.245 * Math.cos(a)), 0]);
    for (const side of [-1, 1])
      for (let i = 0; i < own.count; i++) {
        const way = side * (i % 2 ? -1 : 1),
          at = TRS((side * own.wide) / 2, own.foot + i * own.apart, 0, 1, 1, 1, 0, 0, (chance() - 0.5) * 2 * own.askew).clone();
        inFrame(into, { ...own, at: at.premultiply(own.at) }, () => {
          stone.add(relief, color, TRS(0, 0, 0, flat, tall, long, (way * Math.PI) / 2));
          if (own.tail) bentRod(stone, curled(way), { thick: own.tailThick, across: [0, 0, 1], sides: 5 }, tailColor);
        });
      }
    inFrame(into, own, () => {
      for (const side of [-1, 1])
        for (const x of own.over)
          stone.add(relief, color, TRS(side * x, own.high, own.before, flatOver, tallOver, longOver, (-side * Math.PI) / 2));
    });
    return {};
  },
);

/** A strand wound up a round shaft from its foot at the joint: a gilt band on a column, a vine on a post, a rope on a mast. */
export const windingBand = placedPart(
  'windingBand',
  {
    wide: [0.7, 0.02, 40, 'm'], // the shaft it lies on
    high: [6, 0.1, 200, 'm'],
    turns: [5, 0.1, 400],
    thick: [0.06, 0.002, 4, 'm'],
    steps: [12, 4, 64], // straight pieces to a turn
    stone: [null],
    stuff: ['stone'],
  },
  (into, own) => {
    const { wide, high, turns, thick } = own,
      count = Math.ceil(turns * own.steps),
      color = stoneOf(into, own.stone),
      point = i => {
        const a = (i / count) * turns * Math.PI * 2;
        return [(Math.cos(a) * wide) / 2, (high * i) / count, (Math.sin(a) * wide) / 2];
      };
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++) stick(into[own.stuff], point(i), point(i + 1), thick, color, into.shapes.box);
    });
    return {};
  },
);

const ROUND_COIL = 9, // sides of the coil's body
  COIL_STEPS = 16; // pieces to a turn

/**
 * A worm or a serpent coiled up in relief on a wall or a lintel, its rings standing out of its body, thickest at its outer end. Its joint: `middle`, before
 * the end it winds in to.
 */
export const carvedCoil = placedPart(
  'carvedCoil',
  {
    wide: [2.4, 0.05, 60, 'm'],
    high: [null, 0.05, 60, 'm'], // null, seven tenths of its breadth
    turns: [1.6, 0.3, 12],
    thick: [0.42, 0.01, 10, 'm'], // its body at the outer end
    thin: [0.5, 0.05, 1], // and at the inner one, as a share of that
    out: [0.6, 0.05, 2], // how far it stands out, as a share of how thick it is
    rings: [27, 0, 400], // along it, 0 for a smooth one
    stone: [null],
    stuff: ['stone'],
  },
  (into, own) => {
    const { wide, turns, thick, thin, out, rings } = own,
      high = own.high ?? wide * 0.7,
      steps = Math.max(8, Math.round(turns * COIL_STEPS), rings * 2),
      // the middle of its body from its inner end out, first about its own middle, then drawn out to the breadth and height it is told
      winding = share => {
        const a = share * turns * Math.PI * 2,
          reach = lerp(0.12, 1, share);
        return [Math.sin(a) * reach, Math.cos(a) * reach];
      },
      along = Array.from({ length: steps + 1 }, (_, i) => winding(i / steps)),
      [across, tall] = [0, 1].map(axis => {
        const reached = along.map(point => point[axis]);
        return [Math.min(...reached), Math.max(...reached)];
      }),
      fitted = (at, [low, top], size) => ((at - low) / (top - low) - 0.5) * (size - thick),
      spine = share => {
        const [x, y] = winding(share);
        return [fitted(x, across, wide), high / 2 + fitted(y, tall, high)];
      };
    inFrame(into, own, () =>
      sampleSurface(
        into[own.stuff],
        ROUND_COIL,
        steps,
        (u, v) => {
          const [x, y] = spine(v),
            [[ax, ay], [bx, by]] = [spine(Math.max(0, v - 0.01)), spine(Math.min(1, v + 0.01))],
            length = Math.hypot(bx - ax, by - ay) || 1,
            // it closes at both ends, and draws in a little between two rings
            ends = Math.min(1, Math.min(v, 1 - v) * steps),
            body = (thick / 2) * lerp(thin, 1, v) * ends * (rings ? 0.86 + 0.14 * Math.abs(Math.sin(v * rings * Math.PI)) : 1),
            a = u * Math.PI * 2;
          return [
            x + (Math.cos(a) * body * (by - ay)) / length,
            y - (Math.cos(a) * body * (bx - ax)) / length,
            Math.sin(a) * body * 2 * out,
          ];
        },
        stoneOf(into, own.stone),
      ),
    );
    return { middle: uprightJoint(own, [spine(0)[0], spine(0)[1], thick * thin * out]) };
  },
);

// A robe from its hem to the neck, of a figure one metre high: how high, half how broad and half how deep.
const ROBE = [
    [0, 0.17, 0.15],
    [0.3, 0.145, 0.12],
    [0.55, 0.125, 0.095],
    [0.7, 0.15, 0.105],
    [0.785, 0.15, 0.08],
    [0.825, 0.085, 0.055],
    [0.865, 0.038, 0.038],
  ],
  // a sleeve from the shoulder to the hands laid together
  SLEEVE = [
    [0.13, 0.77, 0],
    [0.175, 0.61, 0.03],
    [0.1, 0.565, 0.115],
    [0.012, 0.58, 0.135],
  ];

function robeAt(up) {
  const i = Math.max(
      1,
      ROBE.findIndex(([y]) => y >= up),
    ),
    [low, high] = [ROBE[i - 1], ROBE[i]],
    share = (up - low[0]) / (high[0] - low[0]);
  return [1, 2].map(k => low[k] + (high[k] - low[k]) * share);
}

/**
 * A standing figure of stone in a long robe, its hands laid together before it, bareheaded or in a hood, as a mason leaves it: the folds and the
 * face are there, no more. Give it a plinth of its own (`wallMass`, `post`). Its joints: `top` and `solids`.
 */
export const robedFigure = placedPart(
  'robedFigure',
  {
    high: [1.75, 0.1, 100, 'm'],
    broad: [1, 0.4, 3, 'times'],
    hood: [true],
    folds: [9, 0, 40], // round its hem
    worn: [0.3, 0, 1], // how far weather has taken the folds and the face
    lumps: [null], // what stands out of the stone, growths or bosses: a list of `[aside, up, ahead, wide]` for a figure one metre high, each on both sides
    stone: [null],
    lumpStone: [null], // null, the figure's
    stuff: ['stone'],
    solid: [false],
  },
  (into, own) => {
    const { high, broad, folds, worn } = own,
      stone = stoneOf(into, own.stone),
      lump = own.lumpStone === null ? stone : stoneOf(into, own.lumpStone),
      builder = into[own.stuff],
      cut = 1 - worn,
      phase = own.seed % 7;
    inFrame(into, own, () => {
      const at = (x, y, z) => [x * high * broad, y * high, z * high * broad];
      sampleSurface(
        builder,
        folds ? 24 : 16,
        12,
        (u, v) => {
          const angle = -u * Math.PI * 2,
            up = v * 0.865,
            [wide, deep] = robeAt(up),
            fold = 1 + 0.09 * cut * (1 - v) * Math.sin(angle * folds + phase + 2 * v);
          return at(Math.sin(angle) * wide * fold, up, Math.cos(angle) * deep * fold);
        },
        stone,
      );
      sampleSurface(
        builder,
        16,
        10,
        (u, v) => {
          const angle = (0.5 - u) * Math.PI * 2, // its face in the middle of the sheet
            tilt = (v - 0.5) * Math.PI,
            nose = 0.02 * Math.exp(-((angle / 0.3) ** 2) - ((tilt + 0.1) / 0.3) ** 2),
            eyes = 0.012 * Math.exp(-(((Math.abs(angle) - 0.5) / 0.25) ** 2) - ((tilt - 0.12) / 0.18) ** 2),
            off = Math.cos(tilt) * (1 + (nose - eyes) * cut * 14),
            jaw = 1 - 0.22 * Math.max(0, -Math.sin(tilt));
          return at(Math.sin(angle) * off * 0.056 * jaw, 0.915 + Math.sin(tilt) * 0.083, Math.cos(angle) * off * 0.068 * jaw + 0.006);
        },
        stone,
      );
      if (own.hood)
        sampleSurface(
          builder,
          14,
          6,
          (u, v) => {
            const angle = Math.PI + (0.5 - u) * Math.PI * 1.5, // open before the face
              tilt = -0.75 + v * (Math.PI / 2 + 0.75),
              spread = 1 + 0.5 * Math.max(0, -tilt);
            return at(
              Math.sin(angle) * Math.cos(tilt) * 0.076 * spread,
              0.915 + Math.sin(tilt) * 0.1,
              Math.cos(angle) * Math.cos(tilt) * 0.09 * spread,
            );
          },
          stone,
          { back: true },
        );
      for (const side of [-1, 1]) {
        const arm = SLEEVE.map(([x, y, z]) => at(side * x, y, z));
        bentRod(builder, arm, { thick: 0.062 * high * broad, wide: 0.075 * high * broad, across: [0, 0, 1], sides: 7 }, stone);
        for (const [x, y, z, wide] of own.lumps ?? []) {
          const size = wide * high;
          builder.add(into.shapes.sph, lump, TRS(...at(side * x, y, z), size, size, size));
        }
      }
    });
    return {
      top: uprightJoint(own, [0, high, 0]),
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide: 0.36 * high * broad, deep: 0.32 * high * broad, round: true })] : [],
    };
  },
);

/**
 * A round limb of carved stone: the arm, the folded leg or the horn of an idol, a serpent, a root. With `pair` its fellow is the mirror of it.
 * Its joint: `end`, at the last of its points.
 */
export const carvedLimb = placedPart(
  'carvedLimb',
  {
    line: [
      [
        [0, 0, 0, 0.12],
        [0, 0.4, 0.1, 0.09],
      ],
    ], // its points from end to end, `[x, y, z, how thick]`: metres from the joint, and the limb's radius there; 0 is a point
    thick: [null, 0.0005, 20, 'm'], // across, all along, where its points do not say: a wire, a cord, a bent rail
    sides: [10, 3, 48],
    stone: [null],
    vary: [0, 0, 1],
    stuff: ['stone'],
  },
  (into, own) => {
    const { line, side, thick } = own,
      color = shaded(stoneOf(into, own.stone), own.vary, mulberry32(own.seed)),
      path = line.map(([x, y, z]) => [x * side, y, z]);
    inFrame(into, own, () =>
      sweepTube(into[own.stuff], path, { sides: own.sides, radius: (_, i) => line[i][3] ?? (thick ?? 0.1) / 2, color }),
    );
    return { end: uprightJoint(own, path.at(-1)) };
  },
);

/**
 * The feet of a statue that has fallen or been broken off above the ankles, on what it stood on, their toes to +z. Its joint: `top`, over the plinth.
 */
export const colossusFeet = placedPart(
  'colossusFeet',
  {
    long: [2.9, 0.1, 60, 'm'], // a foot
    apart: [2.26, 0, 60, 'm'], // from the middle of one to the other's
    turned: [0.09, -1.5, 1.5, 'rad'], // how far its toes point out
    ankle: [1.4, 0, 60, 'm'], // how high over its sole the lower of the two is broken
    plinth: [[6, 1.25, 5.2]], // how wide, high and deep; false for none
    slab: [0.32, 0, 10, 'm'], // on that
    stone: [null],
    plinthStone: [null], // null, the feet's
    solid: [false],
  },
  (into, own) => {
    const { long, apart, turned, ankle, plinth, slab } = own,
      color = stoneOf(into, own.stone),
      under = own.plinthStone === null ? color : paint(into, own.plinthStone),
      chance = mulberry32(own.seed),
      { sph, rock, taper } = into.shapes,
      { stone } = into,
      [wide, high, deep] = plinth || [0, 0, 0],
      stands = high + (plinth ? slab : 0),
      broad = long * 0.42;
    inFrame(into, own, () => {
      if (plinth) {
        stone.box(0, 0, 0, wide, high, deep, under);
        if (slab) stone.box(0, high, 0, wide + slab, slab, deep + slab, color);
      }
      for (const side of [-1, 1]) {
        const way = side * turned,
          [sin, cos] = [Math.sin(way), Math.cos(way)],
          put = (shape, tone, x, y, z, across, up, along, tip = 0) =>
            stone.add(
              shape,
              tone,
              TRS(side * (apart / 2) + (side * x * cos + z * sin) * long, stands + y * long, (z * cos - side * x * sin) * long, across * long, up * long, along * long, way, tip), // prettier-ignore
            ),
          broken = (ankle / long) * (1 + 0.35 * chance());
        put(sph, color, 0, 0.13, -0.3, 0.33, 0.34, 0.38); // the heel
        put(sph, color, 0, 0.12, -0.02, 0.38, 0.3, 0.72, 0.22); // the instep, higher behind
        put(sph, color, 0.01, 0.08, 0.2, 0.44, 0.19, 0.36); // the ball
        put(taper, color, 0, 0.12, -0.24, 0.32, broken * 0.8, 0.34);
        put(rock, color, 0, broken * 0.86, -0.24, 0.27, 0.16, 0.3); // where it is broken off
        for (let toe = 0; toe < 5; toe++) {
          const x = -broad / long / 2 + 0.06 + toe * 0.078, // the great toe is the inner one
            size = toe ? 0.105 - toe * 0.007 : 0.14;
          put(sph, color, x, size * 0.45, 0.42 - toe * toe * 0.0085, size * 0.82, size * 0.85, size * 1.5);
        }
      }
    });
    return {
      top: uprightJoint(own, [0, stands, 0], { wide, deep }),
      solids: own.solid && plinth ? [uprightJoint(own, [0, 0, 0], { wide, deep })] : [],
    };
  },
);
