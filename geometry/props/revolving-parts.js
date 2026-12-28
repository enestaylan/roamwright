/**
 * What a door that revolves is made from: the drum it stands in, with its two mouths, and the wings that turn in it about their shaft. Both
 * stand upright on the floor at the shaft, one mouth to +z. The drum never moves; the wings are built into a builder of their own where they
 * are to turn, as `createDoorRevolving` (`motion/rooms/door-revolving.js`) says. The same two make a hotel's door, a wide one with a motor,
 * and a turnstile of bars as high as a man.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { doorDrum, drumWalls, revolvingWings } from 'roamwright/geometry/props/revolving-parts.js';
 *
 * const still = new GeometryBuilder(),
 *   turning = new GeometryBuilder();
 * doorDrum(still, { radius: 1.1, high: 2.2, color: 0x4a3222 });
 * revolvingWings(turning, { radius: 1.1, high: 2.2, color: 0x4a3222 }); // a mesh whose rotation.y is the door's angle
 * const solids = drumWalls({ radius: 1.1 }); // what stops a visitor, beside the wings: `[x0, z0, x1, z1]` each
 * ```
 *
 * @level part
 * @need a door that revolves, its drum and its wings, or a turnstile of bars
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { OVER, standAt, UNDER, within } from './craft.js';
import { metalBench, RUBBER } from './sheet-metal.js';
import { turned } from './turned.js';
import { C } from '../builder/primitives.js';

const TAU = Math.PI * 2,
  ENDS = [...OVER, ...UNDER],
  PIECE = 0.2, // metres: about how long each flat piece of a drum's wall is
  LEAF = 0.008, // metres: a pane
  AIR = 0.012; // metres between a wing and what it turns in, closed by a brush

/** What the drum and its wings take alike. */
export const REVOLVES = {
  radius: [1.1, 0.4, 4, 'm'], // to the wall of the drum
  high: [2.2, 0.6, 5, 'm'], // the room a visitor has
  wings: [4, 2, 6],
  filled: ['glass'], // 'bars' for a turnstile, 'panel' for one that nobody sees through
  frame: [0.06, 0.01, 0.3, 'm'],
  color: [0x4b3425],
  glass: [0xb9c9c8],
};

/**
 * Where the drum's wall stands, for what draws it and for what stops a visitor.
 *
 * @param {object} [told]
 * @param {number} [told.radius=1.1] Metres.
 * @param {number} [told.mouth] Half the angle of each of its two openings, radians; as wide as four wings leave shut, if not said.
 * @param {number} [told.piece=0.2] About how long each straight piece is, metres.
 * @returns {number[][]} `[x0, z0, x1, z1]` metres from the shaft, one mouth to +z.
 */
export function drumWalls({ radius = 1.1, mouth = Math.PI / 4, piece = PIECE } = {}) {
  const wide = Math.PI - mouth * 2,
    pieces = Math.max(2, Math.ceil((wide * radius) / piece)),
    walls = [];
  for (const from of [mouth, Math.PI + mouth])
    for (let i = 0; i < pieces; i++) {
      const [a, b] = [i, i + 1].map(at => from + (at / pieces) * wide);
      walls.push([Math.sin(a) * radius, Math.cos(a) * radius, Math.sin(b) * radius, Math.cos(b) * radius]);
    }
  return walls;
}

/**
 * The drum: two curved walls with a mouth before and behind, a roof with a band round it, and a round mat in the floor. Joints: `axle` (where
 * the wings stand), `front` and `back` (the middle of each mouth, on the floor), `sign` (the band over the front mouth), `lamp` (under its
 * roof).
 */
export const doorDrum = definePart(
  'doorDrum',
  {
    ...REVOLVES,
    mouth: [null, 0.2, 1.4, 'radians'], // half the angle of each opening; what keeps it shut between two wings, if not said
    band: [0.35, 0, 2, 'm'], // how high the roof's edge is; 0 for no roof
    mat: [0x2b2b2a], // 0xrrggbb, or false for none
    posts: [5, 2, 24], // uprights to each wall
    glow: [null], // a round light in its roof, 0xrrggbb
  },
  (into, own) => {
    const { radius, high, wings, filled, frame, color, glass, band, mat, posts, glow, detail } = own,
      mouth = own.mouth ?? Math.min(Math.PI / wings, 1.2),
      walls = drumWalls({ radius: radius + frame / 2, mouth, piece: detail ? PIECE * 2 : PIECE }),
      floor = 0.004;
    within(into, 'iron', own, builder => {
      const { plate, casing, tube } = metalBench(builder, own, color),
        across = ([x0, z0, x1, z1], y, tall, thick, more) => plate([x0, y, z0], [x1, y, z1], tall, thick, { across: [0, 1, 0], ...more });
      for (const wall of walls) {
        for (const [y, tall] of [
          [frame / 2, frame],
          [high - frame / 2, frame],
        ])
          across(wall, y, tall, frame);
        if (filled === 'panel') across(wall, high / 2, high - frame * 2, frame * 0.5, { tone: 0.92, against: ENDS });
        if (filled === 'bars') for (let y = 0.2; y < high - 0.1; y += 0.2) tube([[wall[0], y, wall[1]], [wall[2], y, wall[3]]], { thick: 0.032, sunk: true }); // prettier-ignore
      }
      // the uprights: at the mouths' edges, and between
      for (let side = 0; side < 2; side++)
        for (let i = 0; i < posts; i++) {
          const angle = side * Math.PI + mouth + (i / (posts - 1)) * (Math.PI - mouth * 2),
            [x, z] = [Math.sin(angle) * (radius + frame / 2), Math.cos(angle) * (radius + frame / 2)],
            broad = i % (posts - 1) ? frame * 0.7 : frame * 1.3;
          plate([x, 0, z], [x, high, z], broad, frame * 1.1, { across: [Math.cos(angle), 0, -Math.sin(angle)], against: ENDS });
        }
      if (band) {
        const roof = detail ? 14 : 40,
          reach = radius + frame * 1.3;
        within(builder, 'iron', { at: standAt({}, [0, high, 0]).at }, roofs =>
          turned(
            roofs,
            [
              [0, 0, 0.7],
              [reach, 0, 0.8],
              [reach, 0],
              [reach, band * 0.12],
              [reach - 0.015, band * 0.14],
              [reach - 0.015, band * 0.86],
              [reach, band * 0.88],
              [reach, band],
              [reach, band],
              [0, band + 0.02],
            ],
            { sides: roof },
            C(color),
          ),
        );
      }
      if (mat !== false)
        within(
          builder,
          'iron',
          { at: standAt({}, [0, 0, 0]).at },
          laid =>
          turned(laid, [[radius, 0, 1.6], [radius, floor, 1.6], [radius - 0.04, floor, 1.6], [radius - 0.04, floor], [0, floor]], { sides: detail ? 14 : 40 }, C(mat)), // prettier-ignore
        );
      if (!band) casing([-0.06, high, -0.06], [0.06, high + 0.06, 0.06]);
      if (!band) for (const s of [-1, 1]) plate([0, high + 0.03, 0], [s * (radius + frame / 2), high + 0.03, 0], 0.06, 0.06);
    });
    if (filled === 'glass')
      within(into, 'clear', own, builder => {
        const { plate } = metalBench(builder, own, glass);
        for (const [x0, z0, x1, z1] of walls)
          plate([x0, high / 2, z0], [x1, high / 2, z1], high - frame * 2, LEAF, { across: [0, 1, 0], ease: 0, against: ENDS });
      });
    if (glow !== null && band)
      within(
        into,
        'glow',
        { ...own, at: standAt(own, [0, high - 0.006, 0]).at },
        builder =>
        turned(builder, [[0, 0], [radius * 0.22, 0], [radius * 0.22, 0.006]], { sides: 20 }, C(glow)), // prettier-ignore
      );
    const reach = radius + frame * 1.3;
    return {
      axle: standAt(own, [0, 0, 0], radius * 2, radius * 2, { high }),
      front: standAt(own, [0, 0, radius], Math.sin(mouth) * radius * 2, undefined, { high }),
      back: standAt(own, [0, 0, -radius], Math.sin(mouth) * radius * 2, undefined, { high, turn: Math.PI }),
      sign: standAt(own, [0, high + band / 2, reach], radius, undefined, { high: band * 0.7 }),
      lamp: glow !== null ? standAt(own, [0, high - 0.02, 0]) : undefined,
      walls: walls.map(([x0, z0, x1, z1]) => standAt(own, [(x0 + x1) / 2, 0, (z0 + z1) / 2], Math.hypot(x1 - x0, z1 - z0), frame, { high, turn: Math.atan2(z0 - z1, x1 - x0) })), // prettier-ignore
    };
  },
);

/**
 * The wings about their shaft, each a pane in its frame with a bar to push at the height of a hand and brushes at its edges, or a rank of
 * bars. The first lies along +x; `angle` turns them all where they stand still with the drum. They stand on the drum's `axle`. Joints:
 * `bars` (where hands push), `shaft` (its head).
 */
export const revolvingWings = definePart(
  'revolvingWings',
  {
    ...REVOLVES,
    shaft: [0.06, 0.01, 0.6, 'm'], // through it
    angle: [Math.PI / 4, -7, 7, 'radians'],
    push: [1, 0, 2, 'm'], // how high the bar is, 0 for none
    bar: [0xa8925a], // its colour, and that of the shaft's caps
    brush: [RUBBER],
  },
  (into, own) => {
    const { radius, high, wings, filled, frame, color, glass, shaft, angle, push, bar, brush, detail } = own,
      reach = radius - AIR,
      top = high - AIR,
      places = Array.from({ length: wings }, (_, i) => standAt(own, [0, 0, 0], undefined, undefined, { turn: angle + (i * TAU) / wings })),
      from = shaft / 2;
    within(into, 'iron', own, builder => {
      metalBench(builder, own, color).tube([[0, 0.004, 0], [0, high, 0]], { thick: shaft, sunk: true }); // prettier-ignore
    });
    for (const { at } of places) {
      const placed = { ...own, at };
      within(into, 'iron', placed, builder => {
        const { casing, tube } = metalBench(builder, own, color),
          deep = frame * 0.42;
        if (filled === 'bars') {
          for (let y = 0.25; y < top; y += 0.2) tube([[0, y, 0], [reach - 0.03, y, 0]], { thick: 0.032 }); // prettier-ignore
          return;
        }
        casing([from, 0.012, -deep], [from + frame, top, deep]);
        casing([reach - frame, 0.012, -deep], [reach, top, deep]);
        casing([from + frame, 0.012, -deep], [reach - frame, 0.012 + frame * 1.8, deep], { against: [[1, 0, 0], [-1, 0, 0]] }); // prettier-ignore
        casing([from + frame, top - frame, -deep], [reach - frame, top, deep], { against: [[1, 0, 0], [-1, 0, 0]] }); // prettier-ignore
        if (filled === 'panel') casing([from + frame, frame * 1.8, -deep * 0.5], [reach - frame, top - frame, deep * 0.5], { tone: 0.9 });
      });
      if (filled !== 'bars' && detail < 2)
        within(into, 'iron', placed, builder => {
          const { casing } = metalBench(builder, own, brush);
          casing([reach, 0.012, -0.004], [radius - 0.002, top, 0.004], { ease: 0 });
          casing([from, 0.003, -0.004], [reach, 0.013, 0.004], { ease: 0 });
        });
      if (filled !== 'bars' && push)
        within(into, 'polished', placed, builder => {
          const { tube } = metalBench(builder, own, bar),
            [a, b] = [from + frame * 0.5, reach - frame * 0.5];
          for (const s of [-1, 1]) tube([[a, push, s * 0.02], [a, push, s * 0.07], [b, push, s * 0.07], [b, push, s * 0.02]], { thick: 0.026, bend: 0.03, sunk: true }); // prettier-ignore
        });
      if (filled === 'glass')
        within(into, 'clear', placed, builder =>
          metalBench(builder, own, glass).casing([from + frame, 0.012 + frame * 1.8, -LEAF / 2], [reach - frame, top - frame, LEAF / 2], {
            ease: 0,
          }),
        );
    }
    return {
      bars: places.map(({ at }) => standAt({ at, bone: own.bone }, [radius * 0.55, push, 0.07], radius * 0.8)),
      shaft: standAt(own, [0, high, 0], shaft, shaft),
    };
  },
);
