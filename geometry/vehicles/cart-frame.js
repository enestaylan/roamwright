/**
 * What a cart or a wagon stands and is loaded on: its axles, the frame that holds them together, the bed of planks, and the sides round
 * it. Worker-safe.
 *
 * ```js
 * const cart = new GeometryBuilder();
 * const under = axle(cart, { high: 0.8, wide: 1 }); // as high as wheels of 0.8 m carry it
 * const { deck } = bed(cart, { at: under.bed.at, long: 1.4, wide: 0.8 });
 * sides(cart, { at: deck.at, fits: deck, high: 0.25 });
 * ```
 *
 * @level part
 * @need a bed of planks on an axle, with sides, to make a cart of my own
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { acrossAt, alongAt, beam, jointOn, sideJoint, within, woodOf } from './part-stuffs.js';

const AXLE = 0.13, // metres: how thick an axle's timber is
  SILL = [0.09, 0.08], // the two long timbers under a bed, across and high
  PLANK = 0.03; // the planks laid on them

// The wood under a vehicle, out of the sun and full of mud.
function under({ wood, seed }) {
  const tone = woodOf(wood, seed);
  return () => dim(tone(), 0.82);
}

/**
 * What holds a vehicle's axles together: a beam from the last to the foremost with a brace to each side, and on each axle a bolster that
 * brings the bed level. `axles` has a row for each, from the front: `[metres before the middle, how high its wheels are]`; `bolster` lifts the
 * bed off the highest, so that wheels can turn under it. Joints: `fore`, the pin the foremost axle turns on, and `aft`, a list of the others,
 * each as `deep` as its wheels are high and as `wide` as the `track` from wheel to wheel; `bed`, where a bed lies.
 */
export const frame = definePart(
  'frame',
  {
    axles: [
      [
        [1.25, 1.24],
        [-1.2, 1.4],
      ],
    ],
    track: [1.96, 0.2, 6, 'm'],
    bolster: [0.07, 0, 1, 'm'],
    thick: [AXLE, 0.02, 0.6, 'm'],
    wood: [0x5a4632],
  },
  (into, own) => {
    const { axles, track, thick, bolster, detail } = own,
      tone = under(own),
      top = Math.max(...axles.map(([, high]) => high / 2)) + thick * 0.55 + bolster,
      [front] = axles,
      back = axles.at(-1),
      half = track / 2 - 0.12;
    within(into, own, ['wood'], timber => {
      for (const [z, high] of axles) {
        const low = high / 2 + thick * 0.5;
        if (top - low > 0.03) beam(timber, acrossAt(half, (top + low) / 2, z), [thick * 0.8, top - low], tone());
      }
      beam(
        timber,
        [
          [0, back[1] / 2, back[0]],
          [0, front[1] / 2 + thick * 0.6, front[0]],
        ],
        [thick * 0.75, thick * 0.75],
        tone(),
      );
      if (!detail)
        for (const side of [-1, 1])
          beam(
            timber,
            [
              [side * track * 0.3, back[1] / 2, back[0]],
              [0, back[1] / 2 + 0.02, back[0] + track * 0.45],
            ],
            [thick * 0.5, thick * 0.6],
            tone(),
          );
    });
    const [fore, ...aft] = axles.map(([z, high]) => jointOn(own, [0, high / 2, z], track, high));
    return { fore, aft, bed: jointOn(own, [0, top, 0], track) };
  },
);

/**
 * One axle: a timber with an arm of iron through each hub. By itself it stands on its wheels, `high` metres each; on a `frame` it has the
 * height and the track that asks for. Joints: `ends`, its two ends, each as `deep` as a wheel is high; `front`, its middle, looking ahead;
 * `bed`, where a bed lies on it.
 */
export const axle = definePart(
  'axle',
  { wide: [null, 0.1, 6, 'm'], high: [null, 0.08, 8, 'm'], thick: [AXLE, 0.01, 0.6, 'm'], wood: [0x5a4632], iron: [0x34322f] },
  (into, own) => {
    const { fits, thick } = own,
      wide = own.wide ?? fits?.wide ?? 1.68,
      high = own.high ?? fits?.deep ?? 1.12,
      y = fits ? 0 : high / 2;
    within(into, own, ['wood'], timber => {
      beam(
        timber,
        [
          [thick - wide / 2, y, 0],
          [wide / 2 - thick, y, 0],
        ],
        [thick * 0.9, thick * 1.1],
        under(own)(),
      );
      for (const side of [-1, 1])
        beam(
          timber,
          [
            [side * (wide / 2 - thick), y, 0],
            [side * (wide / 2 + thick), y, 0],
          ],
          [thick * 0.36, thick * 0.36],
          C(own.iron),
        );
    });
    return {
      ends: [-1, 1].map(side => sideJoint(own, side, [(side * wide) / 2, y, 0], high, high)),
      front: jointOn(own, [0, y, 0], thick, thick),
      bed: jointOn(own, [0, y + thick * 0.55, 0], wide),
    };
  },
);

/**
 * A bed of planks on two long timbers. Joints: `deck`, the middle of its top, `wide` and `deep` as it is; `front`, the middle
 * of its front end at the height of the timbers under it; `edge`, its front edge at the height of its top.
 */
export const bed = definePart(
  'bed',
  {
    long: [2.4, 0.3, 14, 'm'],
    wide: [1.25, 0.2, 5, 'm'],
    planks: [null, 1, 30],
    gone: [null], // of a wreck, the planks that are, by their numbers from the left: `[1, 2]`
    wood: [0x5a4632],
  },
  (into, own) => {
    const { long, wide, detail } = own,
      count = detail > 1 ? 1 : (own.planks ?? Math.round(wide / 0.27)),
      each = wide / count,
      tone = woodOf(own.wood, own.seed),
      top = SILL[1] + PLANK;
    within(into, own, ['wood'], timber => {
      for (const side of [-1, 1]) {
        const x = side * wide * 0.33;
        beam(timber, alongAt(x, SILL[1] / 2, long / 2 + 0.05), SILL, dim(tone(), 0.8));
      }
      for (let i = 0; i < count; i++) {
        const x = (i + 0.5) * each - wide / 2,
          color = tone();
        if (own.gone?.includes(i)) continue;
        beam(timber, alongAt(x, top - PLANK / 2, long / 2), [each - 0.012, PLANK], color);
      }
    });
    return {
      deck: jointOn(own, [0, top, 0], wide, long),
      front: jointOn(own, [0, SILL[1] / 2, long / 2], wide, top),
      edge: jointOn(own, [0, top, long / 2], wide, top),
    };
  },
);

/**
 * The sides round a deck: boards laid one over the other with a `gap` between them (a wide one for a hay cart's rails), held by staves outside,
 * leaning outward by `flare` radians. `front` and `tail` say whether its ends are boarded too. Joints: `top`, the middle of the opening at
 * the height of its upper edge, `wide` and `deep` as that is; `front`, the middle of the front's upper edge.
 */
export const sides = definePart(
  'sides',
  {
    long: [null, 0.2, 14, 'm'],
    wide: [null, 0.2, 5, 'm'],
    high: [0.46, 0.05, 3, 'm'],
    boards: [3, 1, 12],
    gap: [0.012, 0, 0.6, 'm'],
    staves: [null, 2, 20],
    flare: [0.1, -0.3, 0.8, 'radians'],
    front: [true],
    tail: [true],
    gone: [null], // of a wreck, the boards that are, from the left side's lowest up and then the right's; its ends are `front` and `tail`
    wood: [0x5a4632],
    iron: [0x34322f],
  },
  (into, own) => {
    const { fits, high, gap, flare, front, tail, detail } = own,
      long = own.long ?? fits?.deep ?? 2.4,
      wide = own.wide ?? fits?.wide ?? 1.25,
      boards = detail > 1 ? 1 : own.boards,
      staves = own.staves ?? Math.max(3, Math.round(long / 0.62) + 1),
      each = high / boards,
      tone = woodOf(own.wood, own.seed),
      lean = Math.tan(flare),
      thick = 0.026,
      outAt = y => wide / 2 + y * lean;
    within(into, own, ['wood', 'trim'], (timber, iron) => {
      const metal = C(own.iron);
      for (const side of [-1, 1]) {
        const tilt = [side * Math.sin(flare), Math.cos(flare), 0];
        for (let i = 0; i < boards; i++) {
          const y = (i + 0.5) * each,
            x = side * outAt(y),
            color = tone();
          if (own.gone?.includes(side < 0 ? i : boards + i)) continue;
          beam(timber, alongAt(x, y, long / 2), [each - gap, thick], color, { side: tilt });
        }
        if (detail > 1) continue;
        for (let k = 0; k < staves; k++) {
          const z = (k / (staves - 1) - 0.5) * (long - 0.16),
            out = 0.045;
          beam(
            timber,
            [
              [side * (outAt(-0.1) + out), -0.1, z],
              [side * (outAt(high + 0.05) + out), high + 0.05, z],
            ],
            [0.06, 0.05],
            dim(tone(), 0.84),
            {
              side: [0, 0, 1],
            },
          );
        }
      }
      for (const [end, boarded] of [
        [1, front],
        [-1, tail],
      ]) {
        if (!boarded) continue;
        const z = end * (long / 2 - 0.03);
        for (let i = 0; i < boards; i++) {
          const y = (i + 0.5) * each,
            half = outAt(y) - thick;
          beam(timber, acrossAt(half, y, z), [thick, each - gap], tone());
        }
        if (!detail)
          for (const side of [-1, 1])
            beam(
              iron,
              [
                [side * wide * 0.3, 0, z + end * 0.018],
                [side * wide * 0.3, high, z + end * 0.018],
              ],
              [0.05, 0.012],
              metal,
            );
      }
    });
    return {
      top: jointOn(own, [0, high, 0], 2 * outAt(high), long),
      front: jointOn(own, [0, high, long / 2], 2 * outAt(high), high),
    };
  },
);
