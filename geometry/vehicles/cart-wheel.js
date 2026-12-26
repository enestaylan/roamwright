/**
 * The wheel of a cart, a wagon, a coach, a barrow or an engine of war: a hub turned from one block, spokes that lean out to a rim of
 * felloes, and a tyre of iron round it; or, without spokes, a disc of planks. Worker-safe.
 *
 * ```js
 * const yard = new GeometryBuilder();
 * wheel(yard, { high: 1.4, spokes: 12 });
 * wheel(yard, { at: new THREE.Matrix4().makeTranslation(2, 0, 0), high: 0.5, spokes: 0 }); // a disc of planks
 * ```
 *
 * @level part
 * @need a wheel of wood, for a cart, a barrow or a wall to lean on
 * @module
 */
import { Matrix4 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart, jointAt } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { acrossAt, beam, turned, within } from './part-stuffs.js';

const TYRE = 0.017, // metres: how thick the iron is
  PROUD = 0.004, // metres it stands out beside the wood
  BROAD = 0.072, // the breadth of the rim of a wheel a metre high; larger ones grow by the root of their height
  WOODS = 12; // how many pieces of wood of their own tone a wheel is made of, taken by turns

// Two spokes stand in each felloe, so their number is even: 8 in a barrow's wheel, 10 to 12 in a cart's, 16 in the largest.
const spokesFor = high => Math.min(16, 2 * Math.round(3.2 + 1.9 * high)),
  piecesFor = (high, detail) => (detail > 1 ? 12 : detail || high < 0.7 ? 16 : high < 1.6 ? 20 : 28);

// Lays the faces of a rim that begins and ends at angles: each from ring to ring, `[radius, along]`, its light `[out, along]`.
function rimPiece(builder, faces, from, to) {
  for (const { color, ring0, ring1, normal } of faces) {
    const corner = ([r, z], angle) => {
      const c = Math.cos(angle),
        s = Math.sin(angle);
      builder.raw(c * r, s * r, z, c * normal[0], s * normal[0], normal[1], ...color(from));
    };
    corner(ring0, from);
    corner(ring0, to);
    corner(ring1, to);
    corner(ring0, from);
    corner(ring1, to);
    corner(ring1, from);
  }
}

// The iron on the ground and before the rim, and the wood's front, back and inner face.
function rimFaces({ radius, inner, half, tone, metal }) {
  const edge = radius - TYRE,
    grey = () => metal;
  return [
    { color: grey, ring0: [radius, -half - PROUD], ring1: [radius, half + PROUD], normal: [1, 0] },
    { color: grey, ring0: [radius, half + PROUD], ring1: [edge, half + PROUD], normal: [0, 1] },
    { color: tone, ring0: [edge, half], ring1: [inner, half], normal: [0, 1] },
    { color: tone, ring0: [inner, -half], ring1: [radius, -half], normal: [0, -1] },
    { color: tone, ring0: [inner, half], ring1: [inner, -half], normal: [-1, 0] },
  ];
}

// The planks of a disc, side by side, and the two battens that hold them together.
function planks(wood, { radius, half, tones }) {
  const count = Math.max(3, Math.round(radius * 6)),
    edge = radius - TYRE,
    wide = (2 * edge) / count;
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * wide - edge,
      tall = Math.sqrt(Math.max(0.01, edge ** 2 - (Math.abs(x) + wide * 0.4) ** 2));
    beam(
      wood,
      [
        [x, -tall, 0],
        [x, tall, 0],
      ],
      [wide - 0.01, 2 * half],
      tones[i % WOODS],
    );
  }
  for (const y of [-0.42, 0.42]) beam(wood, acrossAt(radius * 0.8, y * radius, half), [0.05, radius * 0.17], dim(tones[9], 0.8));
}

/**
 * A wheel, its axis along z and its outer side to +z. On the end of an axle (`ends` of `axle`) it is as high as that asks; by itself it
 * stands on the ground, `at` where it touches. The rim
 * is over the joint and the hub `dish` metres further in, as spokes lean out to stand against a cart's sway. `spokes` is their number, 0
 * for a disc of planks; `hub` how long the hub is; `broken` the share of the rim and its spokes that is gone; `cap` the colour its hub is painted, the wood's unless given. Joint: `hub`, its outer end.
 */
export const wheel = definePart(
  'wheel',
  {
    high: [null, 0.08, 8, 'm'],
    thick: [null, 0.01, 1, 'm'],
    spokes: [null, 0, 48],
    dish: [null, 0, 0.5, 'm'],
    hub: [null, 0.02, 1.5, 'm'],
    broken: [0, 0, 1],
    cap: [null],
    wood: [0x5a4632],
    iron: [0x34322f],
  },
  (into, own) => {
    const { fits, detail, seed, broken } = own,
      high = own.high ?? fits?.deep ?? 1.12,
      radius = high / 2,
      thick = own.thick ?? BROAD * Math.sqrt(high),
      half = thick / 2,
      spokes = own.spokes ?? spokesFor(high),
      dish = spokes ? (own.dish ?? high * 0.035) : 0,
      long = own.hub ?? 0.26 * Math.sqrt(high),
      inner = spokes ? radius - Math.min(radius * 0.3, thick) : radius - TYRE - 0.03,
      pieces = piecesFor(high, detail),
      wood = C(own.wood),
      metal = C(own.iron),
      random = mulberry32(seed),
      tones = Array.from({ length: WOODS }, () => dim(wood, 0.86 + random() * 0.28)),
      crack = random(), // where round it, in shares of a turn, a broken wheel broke
      whole = share => (share + crack) % 1 >= broken;
    const stood = fits ? own : { ...own, at: (own.at?.clone() ?? new Matrix4()).multiply(new Matrix4().makeTranslation(0, radius, 0)) };
    // iron and wood in one builder, so that a wheel that turns is one draw
    within(into, stood, ['wood'], timber => {
      const tone = angle => tones[Math.floor((angle / TAU) * (spokes / 2) + 0.01) % WOODS],
        faces = rimFaces({ radius, inner, half, tone, metal });
      for (let i = 0; i < pieces; i++) if (whole((i + 0.5) / pieces)) rimPiece(timber, faces, (i / pieces) * TAU, ((i + 1) / pieces) * TAU);
      if (!spokes) planks(timber, { radius, half, tones });
      const stem = long * 0.38,
        reach = (radius + inner) / 2;
      for (let i = 0; i < spokes; i++) {
        const share = (i + 0.5) / spokes,
          c = Math.cos(share * TAU),
          s = Math.sin(share * TAU);
        if (whole(share))
          spoke(timber, [c * stem * 0.8, s * stem * 0.8, -dish], [c * reach, s * reach, 0], thick, dim(tones[(i * 5) % WOODS], 0.92));
      }
      const ring = (z, r, color) => [z * long - dish, r * stem, color],
        dark = own.cap === null ? dim(wood, 0.8) : C(own.cap);
      turned(
        timber,
        [
          ring(-0.62, 0.66, metal),
          ring(-0.46, 0.74, dark),
          ring(-0.16, 1, dark),
          ring(0.16, 1, dark),
          ring(0.44, 0.7, metal),
          ring(0.62, 0.62, dim(metal, 0.7)),
          ring(0.62, 0),
        ],
        detail ? 6 : 8,
      );
    });
    return { hub: jointAt(stood, 0.62 * long - dish, long * 0.5, long * 0.5) };
  },
);

// A spoke, broad along the axle where it bears the load and narrowed to the rim.
function spoke(builder, foot, top, thick, color) {
  beam(builder, [foot, top], [thick * 0.72, thick * 0.52], color, { taper: 0.72, ends: false, side: [0, 0, 1] });
}
