/**
 * What lamps and lanterns are put together from: a bracket on a wall, a post with an arm, a lantern's body, a basket for a fire and a wick; a globe that
 * glows with no fire in it, and a ring of jets. Splayed legs, chains, coals
 * and torches are in `fire-parts.js`; bowls, shafts and cups are `vessel` (vessel-parts.js). What burns gives back the joint `flame`, where its fire is: `lamp` (geometry/rooms/room-flames.js) lights a room from there, and any other fire or light can stand on it.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { bracket, stillFlame, wick } from 'roamwright/geometry/props/light-parts.js';
 *
 * const lamp = new GeometryBuilder();
 * const { hold } = bracket(lamp, { high: 0.4, reach: 0.45, braced: true, hangs: 0 }); // out from the wall behind it, along +z
 * stillFlame(lamp, { at: hold.at, high: 0.3 }); // for one of many lights along a street, which no moving fire can stand for
 * wick(lamp, { at: hold.at });
 * ```
 *
 * @level part
 * @need a bracket on a wall, a lantern, a fire basket, a wick, a glowing globe, a ring of gas jets, or a flame that stands still, for a lamp of my own
 * @module
 */
import { Matrix4 } from 'three';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart, inFrame } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, standing, within } from './craft.js';
import { IRON, spokes } from './fire-parts.js';
import { timber } from './timber.js';
import { bentRod, turned } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

const JET_CUP = [[0, -0.02], [0.03, -0.01], [0.05, 0.05], [0.042, 0.05], [0, 0.02]]; // prettier-ignore

const BASKET_SIDE = [
  [1, 1],
  [0.94, 0.62],
  [0.72, 0.28],
  [0.3, 0],
]; // the curve of a fire basket's bar from its rim down, `[radius, height]`

/**
 * An iron arm out from a wall, its plate flat against it. The wall is behind it, at its joint, and it reaches out along +z. Joints: `hold`, at
 * the end of the arm, where what stands leans out by `lean`, and `hung` under it.
 */
export const bracket = definePart(
  'bracket',
  {
    low: [0, 0, 4, 'm'], // how high its plate begins over its joint
    high: [0.3, 0.02, 3, 'm'], // of the plate
    wide: [0.08, 0.005, 1, 'm'],
    reach: [0.18, 0.01, 4, 'm'],
    arm: [0.7, 0, 1], // how high up the plate the arm is
    thick: [0.024, 0.002, 0.3, 'm'],
    braced: [false], // a stay under the arm
    ring: [0, 0, 1, 'm'], // the breadth of a ring at its end, that holds a torch
    lean: [0, -1.5, 1.5, 'radians'],
    hangs: [0.4, 0, 6, 'm'], // how far under its end the foot of what hangs there is
    of: ['iron'],
    color: [IRON],
  },
  (into, own) => {
    const { low, high, wide, reach, arm, thick, braced, ring, lean, hangs, of, color, detail } = own,
      y = low + high * arm;
    within(into, of, own, builder => {
      const shade = C(color),
        bar = (from, to, broad, deep, across, against) =>
          timber(builder, from, to, { wide: broad, thick: deep, across, ease: detail ? 0 : thick * 0.12, step: 1, against }, shade);
      bar([0, low, thick / 4], [0, low + high, thick / 4], wide, thick / 2, [1, 0, 0], [[0, 0, -1]]);
      bar([0, y, thick / 2], [0, y, reach - ring / 2], thick, thick, [0, 1, 0], [[0, 0, -1]]);
      if (braced)
        bar([0, low + high * 0.1, thick / 2], [0, y - thick / 2, reach * 0.62], thick * 0.7, thick * 0.7, [1, 0, 0], [[0, 0, -1]]);
      if (ring) {
        const around = detail ? 8 : 16;
        bentRod(
          builder,
          Array.from({ length: around }, (_, i) => {
            const angle = (i / around) * TAU;
            return [(Math.sin(angle) * ring) / 2, y, reach + (Math.cos(angle) * ring) / 2];
          }),
          { thick: thick * 0.5, wide: thick, across: [0, 1, 0], sides: 4, closed: true },
          shade,
        );
      }
    });
    const hold = standAt(own, [0, y, reach]);
    hold.at.multiply(new Matrix4().makeRotationX(lean));
    return { hold, hung: standAt(own, [0, y - hangs, reach]) };
  },
);

/**
 * A post of wood let into the ground or a deck, a wooden arm near its head with a stay under it. The arm reaches out along +z. Joint: `hung`, under the
 * arm's end, where the foot of what hangs there is.
 */
export const armedPost = definePart(
  'armedPost',
  {
    high: [2.9, 0.3, 20, 'm'], // of the post
    thick: [0.11, 0.02, 1, 'm'],
    sunk: [0.4, 0, 6, 'm'], // how far it goes into what it stands in
    arm: [0.86, 0.1, 1], // how high up the post the arm is
    reach: [0.5, 0.05, 6, 'm'],
    hangs: [0.36, 0, 6, 'm'], // how far under the arm's end that foot is
    wood: [0x5f4d39],
  },
  (into, own) => {
    const { high, thick, sunk, arm, reach, hangs, wood, detail } = own,
      up = high * arm,
      bar = thick * 0.6;
    within(into, 'wood', own, builder => {
      const beam = (from, to, wide) =>
        timber(builder, from, to, { wide, thick: wide, across: [1, 0, 0], ease: detail ? 0 : wide * 0.12, step: 1 }, C(wood));
      beam([0, -sunk, 0], [0, high, 0], thick);
      beam([0, up, 0], [0, up, reach + bar], bar);
      beam([0, up - reach * 0.7, thick / 2], [0, up - bar / 2, reach * 0.66], bar * 0.8);
    });
    return { hung: standAt(own, [0, up - bar / 2 - hangs, reach]) };
  },
);

/**
 * The body of a lantern: panes of glass or horn between bars, a hood over them and a foot. Lit, its panes glow. Joints: `flame`, in its
 * middle, with how far the lantern itself reaches round it (`clear`), and `ring`, on its hood.
 */
export const lanternBody = definePart(
  'lanternBody',
  {
    wide: [0.13, 0.02, 3, 'm'],
    high: [0.21, 0.03, 4, 'm'],
    sides: [6, 3, 16],
    hood: [0.24, 0, 0.6], // its share of the height
    foot: [0.07, 0, 0.5], // likewise
    pointed: [false], // the foot runs down to a point, for one that never stands: of glass too, or what is under it would lie in its shade
    lit: [true],
    of: ['iron'],
    color: [0x9b7a3c],
    glass: [0x997c55], // lit from within: the flame before it is brighter
  },
  (into, own) => {
    const { wide, high, sides, hood, foot, pointed, lit, of, color, glass, detail } = own,
      half = wide / 2,
      low = high * foot,
      top = high * (1 - hood),
      bar = wide * 0.075,
      nail = wide * 0.08;
    within(into, of, own, builder => {
      const shade = C(color);
      if (pointed)
        turned(builder, [[0, 0], [nail, 0], [half * 0.3, low * 0.25], [0, low * 0.25]], { sides }, shade); // prettier-ignore
      else {
        turned(builder, [[half * 1.02, 0], [half * 1.02, low]], { sides }, shade); // prettier-ignore
        turned(builder, [[half * 1.02, low, 0.8], [half * 0.7, low, 0.6]], { sides }, shade); // prettier-ignore
      }
      turned(builder, [[half * 1.06, top, 0.8], [half * 1.06, top + high * 0.02], [nail, high * 0.97], [nail, high], [0, high]], { sides }, shade); // prettier-ignore
      // each bar stands on a corner of the glass with its back to the flame: whatever of it was lit would make the lantern one white shape
      if (detail < 2)
        spokes(sides, (sin, cos) =>
          timber(
            builder,
            [sin * half, low, cos * half],
            [sin * half, top, cos * half],
            {
              wide: bar,
              thick: bar,
              across: [cos, 0, -sin],
              ease: 0,
              step: Infinity,
              against: [
                [0, 1, 0],
                [0, -1, 0],
              ],
            },
            shade,
          ),
        );
      // and runs on down the edges of the glass foot
      if (detail < 2 && pointed)
        spokes(sides, (sin, cos) =>
          timber(
            builder,
            [sin * half * 0.26, low * 0.22, cos * half * 0.26],
            [sin * half, low, cos * half],
            { wide: bar, thick: bar, across: [cos, 0, -sin], ease: 0, step: Infinity },
            shade,
          ),
        );
    });
    within(
      into,
      lit ? 'pane' : 'polished',
      own,
      builder =>
      turned(builder, [...(pointed ? [[half * 0.25, low * 0.24]] : []), [half * 0.97, low], [half * 0.97, top]], { sides }, C(lit ? glass : 0x6a6458)), // prettier-ignore
    );
    return {
      flame: { ...standAt(own, [0, (low + top) / 2, 0]), clear: (low + top) / 2 },
      ring: standAt(own, [0, high, 0], nail * 4, nail * 4),
    };
  },
);

/** An open basket of iron bars for a fire, on a bracket or a pole. Joints: `inside`, for its coals, and `rim`. */
export const fireBasket = definePart(
  'fireBasket',
  {
    wide: [0.36, 0.05, 3, 'm'],
    high: [0.3, 0.03, 3, 'm'],
    bars: [8, 4, 40],
    thick: [0.014, 0.002, 0.2, 'm'],
    of: ['iron'],
    color: [IRON],
  },
  (into, own) => {
    const { wide, high, bars, thick, of, color, detail } = own,
      half = wide / 2,
      side = detail ? BASKET_SIDE.filter((_, i) => i !== 1) : BASKET_SIDE;
    within(into, of, own, builder => {
      const shade = C(color),
        hoop = (radius, y, broad) => {
          const around = detail ? 8 : 20;
          bentRod(
            builder,
            Array.from({ length: around }, (_, i) => [Math.sin((i / around) * TAU) * radius, y, Math.cos((i / around) * TAU) * radius]),
            { thick: thick * 0.6, wide: broad, across: [0, 1, 0], sides: 4, closed: true },
            shade,
          );
        };
      spokes(detail > 1 ? 4 : bars, (sin, cos) =>
        bentRod(
          builder,
          side.map(([radius, share]) => [sin * radius * half, share * high, cos * radius * half]),
          { thick, across: [cos, 0, -sin], sides: detail ? 3 : 4, sunk: true },
          shade,
        ),
      );
      hoop(half, high - thick, thick * 2);
      hoop(half * 0.72, high * 0.28, thick * 1.4);
      turned(builder, [[0, 0], [half * 0.32, thick * 0.4], [0, thick * 0.8]], { sides: detail ? 6 : 8 }, shade); // prettier-ignore
    });
    return {
      inside: standAt(own, [0, high * 0.3, 0], wide * 0.76, wide * 0.76, { high: high * 0.7 }),
      rim: standAt(own, [0, high, 0], wide, wide),
    };
  },
);

/** The end of a wick, standing in oil or out of a spout. Joint: `flame`. */
export const wick = definePart(
  'wick',
  {
    tip: [0.012, 0, 0.3, 'm'], // how much of it shows
    thick: [0.006, 0.001, 0.1, 'm'],
    over: [0.018, 0, 1, 'm'], // how far above it the middle of the flame is
    color: [0x1a1410],
  },
  (into, own) => {
    const { tip, thick, over, color, detail } = own;
    if (tip && !detail)
      within(into, 'cloth', own, builder => turned(builder, [[thick / 2, 0], [thick * 0.4, tip], [0, tip]], { sides: 5 }, C(color))); // prettier-ignore
    return { flame: standAt(own, [0, tip + over, 0]) };
  },
);

/** A stem on a broad foot whose arms curve out and up, a cup at the end of each and, with `crown`, one on the stem. Joint: `cups`, one for each candle. */
export const branches = definePart(
  'branches',
  {
    wide: [0.4, 0.05, 6, 'm'], // from cup to cup
    high: [0.32, 0.05, 6, 'm'], // of the cups
    arms: [4, 1, 24],
    crown: [false],
    thick: [0.018, 0.003, 0.3, 'm'], // an arm
    foot: [0.22, 0.02, 3, 'm'], // across it
    cup: [0.075, 0.01, 0.6, 'm'],
    turn: [Math.PI / 4, -7, 7, 'radians'], // where the first of them points, from the front
    of: ['iron'],
    color: [0x9b7a3c],
  },
  (into, own) => {
    const { wide, high, arms, crown, thick, foot, cup, turn, of, color, detail } = own,
      shade = C(color),
      sides = detail ? 7 : 14,
      reach = (wide - cup) / 2,
      rises = high * 0.62, // where the arms leave the stem
      places = Array.from({ length: arms }, (_, i) => {
        const angle = turn + (i / arms) * Math.PI * 2;
        return [Math.sin(angle) * reach, high, Math.cos(angle) * reach];
      });
    if (crown) places.push([0, high * 1.24, 0]);
    within(into, of, own, builder => {
      const tall = crown ? high * 1.24 : high * 0.9,
        half = thick * 0.75;
      turned(
        builder,
        [[foot / 2, 0], [foot / 2, thick * 0.5], [foot * 0.32, thick * 1.3], [half * 1.6, thick * 2.4], [half, high * 0.22], [half * 1.9, high * 0.3], [half, high * 0.38], [half, rises - thick], [half * 2, rises], [half, rises + thick], [half, tall], [0, tall + (crown ? 0 : thick)]], // prettier-ignore
        { sides },
        shade,
      );
      for (const [x, y, z] of places) {
        const steps = detail ? 3 : 7;
        if (x || z)
          bentRod(
            builder,
            Array.from({ length: steps + 1 }, (_, i) => {
              const share = i / steps; // down from the stem, out, and up under the cup
              return [x * share, rises + (y - rises) * share ** 3 - high * 0.16 * Math.sin(Math.PI * share), z * share];
            }),
            { thick, across: [z / reach, 0, -x / reach], sides: detail ? 4 : 7, sunk: true },
            shade,
          );
        const before = builder.M;
        builder.M = standAt({ at: before }, [x, y - cup * 0.12, z]).at;
        turned(builder, [[thick * 0.3, 0, 0.8], [cup * 0.4, cup * 0.06], [cup / 2, cup * 0.24], [cup * 0.42, cup * 0.24, 0.8], [0, cup * 0.12, 0.6]], { sides }, shade); // prettier-ignore
        builder.M = before;
      }
    });
    return { cups: places.map(place => standAt(own, place, cup, cup)) };
  },
);

/**
 * A stone cut to a point at both ends that shines by itself, as a crystal in a lamp's cup does. It stands on what holds it and goes a little into it.
 * Joint: `glow`, its middle, for a light there (`lightReaching`, geometry/rooms/room-flames.js); it burns no fire.
 */
export const glowStone = definePart(
  'glowStone',
  {
    wide: [0.2, 0.01, 4, 'm'],
    high: [0.45, 0.01, 8, 'm'],
    sides: [6, 3, 16], // its faces round
    sunk: [0.05, 0, 1, 'm'],
    light: [[0.19, 0.29, 0.55]], // its linear colour
  },
  (into, own) => {
    const { wide, high, sides, sunk, light } = own,
      r = wide / 2,
      outline = [
        [0, 0],
        [r * 0.8, 0.22],
        [r, 0.5],
        [r * 0.72, 0.8],
        [0, 1],
      ].map(([out, up]) => [out, up * high - sunk]);
    within(into, 'glow', own, builder => turned(builder, outline, { sides }, light));
    return { glow: standAt(own, [0, high / 2 - sunk, 0]) };
  },
);

/** A globe of glass or crystal that shines all through, with no fire to be seen, hung or set by its cap at the joint. Joint: `flame`, its middle. */
export const glowGlobe = definePart(
  'glowGlobe',
  {
    wide: [0.3, 0.02, 6, 'm'],
    cap: [0.4, 0, 1, 'times'], // how broad the metal it is held by is beside it
    lit: [true],
    glass: [0xffe3bc], // as it shines,
    dull: [0x8a8478], // and when it is out
    color: [0x9b7a3c], // its cap
  },
  (into, own) => {
    const { wide, cap, lit, glass, dull, color, detail } = own,
      radius = wide / 2,
      steps = detail ? 8 : 14,
      ball = Array.from({ length: steps + 1 }, (_, i) => {
        const angle = (i / steps) * Math.PI;
        return [Math.sin(angle) * radius, -radius * 1.06 - Math.cos(angle) * radius];
      }),
      sides = sidesFor(radius, detail);
    within(into, lit ? 'glow' : 'clear', own, builder => turned(builder, ball, { sides }, C(lit ? glass : dull)));
    if (cap)
      within(
        into,
        'iron',
        own,
        builder =>
        turned(builder, [[radius * cap, -wide * 0.14], [radius * cap, -wide * 0.06], [radius * cap * 0.4, 0], [0, 0.01]], { sides }, C(color)), // prettier-ignore
      );
    return { flame: { ...standAt(own, [0, -radius * 1.06, 0]), clear: radius } };
  },
);

/**
 * A ring of small jets of gas or oil on spokes round a hub, hung by its hub or set on a shaft. Its jets shine by themselves and one light stands for
 * them all. Joints: `flame`, over its middle, and `hub`, where it hangs.
 */
export const jetRing = definePart(
  'jetRing',
  {
    wide: [2.4, 0.2, 20, 'm'], // from jet to jet
    jets: [12, 3, 60],
    thick: [0.045, 0.01, 0.4, 'm'],
    lit: [true],
    glass: [0xffc070], // the colour of the jets
    color: [0x9b7a3c],
  },
  (into, own) => {
    const { wide, jets, thick, lit, glass, color, detail } = own,
      radius = wide / 2,
      hub = wide * 0.14,
      sides = sidesFor(hub, detail),
      ends = Array.from({ length: jets }, (_, i) => [Math.cos((i / jets) * TAU), Math.sin((i / jets) * TAU)]);
    within(into, 'iron', own, builder => {
      const { board } = joinersBench(builder, { ...own, wear: 0.1 }, color),
        ringed = reach =>
          ends.forEach(([x, z], i) => {
            const [toX, toZ] = ends[(i + 1) % jets];
            board([x * reach, 0, z * reach], [toX * reach, 0, toZ * reach], thick, thick * 0.7);
          });
      turned(builder, [[0, -thick * 2.4], [hub * 0.3, -thick * 2], [hub, -thick * 0.6], [hub, thick * 0.6], [hub * 0.3, thick * 1.6], [0, thick * 1.8]], { sides }, C(color)); // prettier-ignore
      ringed(radius * 0.94);
      for (const [x, z] of ends) {
        board([x * hub * 0.8, 0, z * hub * 0.8], [x * radius * 0.95, 0, z * radius * 0.95], thick * 0.8, thick * 0.8);
        within(builder, 'iron', { at: standing(x * radius, 0, z * radius) }, cup =>
          turned(cup, JET_CUP, { sides: detail ? 6 : 10 }, C(color)),
        );
      }
    });
    if (lit)
      within(into, 'glow', own, builder => {
        for (const [x, z] of ends)
          within(
            builder,
            'glow',
            { at: standing(x * radius, 0.045, z * radius) },
            jet =>
            turned(jet, [[0, 0], [0.024, 0.03], [0.015, 0.075], [0, 0.12]], { sides: detail ? 5 : 7 }, C(glass)), // prettier-ignore
          );
      });
    return { flame: standAt(own, [0, 0.1, 0]), hub: standAt(own, [0, thick * 1.8, 0]) };
  },
);

/**
 * A flame that stands still and shines by itself: for one of many lights far apart, or seen from far, where a moving fire (`flames.js`) would cost
 * more than it shows. A house kit puts it with its lit windows, so that it shines as they do, by night; one that was given a builder of its own for
 * flames (`flame`), in there. Its joint: `flame`, its middle.
 */
export const stillFlame = definePart(
  'stillFlame',
  {
    wide: [0.15, 0.005, 4, 'm'],
    high: [0.32, 0.01, 8, 'm'],
    bright: [2.2, 0, 20, 'times'],
    lean: [0, -1.5, 1.5, 'radians'], // as the wind has it, forward
    color: [0xffd296],
  },
  (into, own) => {
    const { wide, high, bright, lean, color, detail } = own,
      half = wide / 2,
      placed = { ...own, at: standAt(own, [0, 0, 0]).at };
    placed.at.multiply(new Matrix4().makeRotationX(lean));
    const shape = builder =>
      turned(builder, [[0, 0], [half, high * 0.24], [half * 0.62, high * 0.56], [0, high]], { sides: detail ? 5 : 7 }, C(color).map(channel => channel * bright)); // prettier-ignore
    if (into.glass && !into.flame) inFrame(into, placed, () => shape(into.glass));
    else within(into, 'glow', placed, shape);
    return { flame: standAt(placed, [0, high * 0.4, 0]) };
  },
);
