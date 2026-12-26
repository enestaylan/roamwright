/**
 * What an insect is put together from when it is large or seen from close by: a chest of plates, a head with its eyes, feelers, jaws and palps, a jointed limb with
 * spines, a tail of rings with claspers at its tip, and a clear wing with its root. Each is drawn into one skin (`HideBuilder`) in the place its numbers say, so the parts
 * of two animals can be mixed.
 *
 * ```js
 * import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';
 * import { insectLimb, ringedTail } from 'roamwright/geometry/animals/insect-parts.js';
 *
 * const builder = new HideBuilder();
 * ringedTail(builder, { from: [0, 0.3, 0], to: [0, 0.5, -2], thick: [0.2, 0.05], rings: 9, hues: [0x2a524c, 0x5e5030], rim: 0x10161a });
 * for (const side of [-1, 1])
 *   insectLimb(builder, { joints: [[side * 0.2, 0.3, 0], [side * 0.5, 0.7, 0.2], [side * 0.6, 0, 0.3]], thick: [0.05, 0.03, 0.01], colour: 0x22342c });
 * const geometry = geometryOf(builder.parts({ skinned: false }));
 * ```
 *
 * Metres, Y up, the animal facing +z. A colour is 0xrrggbb or linear; a `hide` is the skin's chart (hide-tags.js). `plain` draws one of few triangles, for far off. Small
 * insects of the wayside, whole, are in `FLIER_BODIES` (winged-insects.js).
 *
 * @level part
 * @need a great insect, or a part of one for a creature of my own
 * @module
 */
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { C } from '../builder/primitives.js';
import { chain } from './arthropod-parts.js';
import { blend, mottle, shade } from './hide-colours.js';
import { HIDE, PUPIL, VEINS } from './hide-tags.js';
import { plateShade, platedBody } from './plated-body.js';

/** Hides of an insect: the shell of its body, the rings of its tail and the horn of its limbs. */
export const INSECT_HIDES = Object.freeze({
  shell: Object.freeze([46, 0.55, HIDE.chitin, 0.62]),
  rings: Object.freeze([60, 0.4, HIDE.chitin, 0.72]),
  horn: Object.freeze([30, 0.4, HIDE.chitin, 0.75]),
});
const { shell: SHELL, rings: RINGS, horn: HORN } = INSECT_HIDES;
// a bump round `middle`, so wide
const bump = (v, middle, wide) => Math.exp(-(((v - middle) / wide) ** 2));

/**
 * The chest, in plates whose rims stand over the next: darker below, with a seam down the back and a bloom of another hue on it.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin.
 * @param {object} o
 * @param {number[][]} o.rows Its form from the neck back: `[x, y, z, half-width, half-height above, half-height below]` …
 * @param {number[]} o.plates How long each plate is against the others.
 * @param {number} [o.flare=0.05] How far a rim stands out, as a share of the breadth.
 * @param {{ back: number, under: number, seam: number, bloom: number }} o.hues
 * @param {number} [o.seam=0.12] How far to each side the seam reaches, metres.
 * @param {number} [o.clouds=5] How fine the mottling is, to a metre.
 * @param {number} [o.sides=18] Points round it.
 * @param {boolean} [o.plain=false]
 * @param {number[]} [o.hide]
 */
export function insectChest(
  builder,
  { rows, plates, flare = 0.05, hues, seam = 0.12, clouds = 5, sides = 18, plain = false, hide = SHELL },
) {
  const [back, under, ridge, bloom] = [hues.back, hues.under, hues.seam, hues.bloom].map(hue => C(hue));
  platedBody(builder, rows, {
    plates,
    flare,
    sides,
    plain,
    color: (plate, a, t, [x, y, z]) => {
      const cloud = mottle(x * clouds, y * clouds, z * clouds),
        above = sstep(-0.1, 0.35, y),
        base = blend(blend(under, back, 0.4 + 0.6 * above), ridge, 0.55 * sstep(seam, 0.02, Math.abs(x)) * above);
      return shade(blend(base, bloom, 0.35 * cloud * above), plateShade(t) * lerp(0.75, 1.3, cloud));
    },
    hide: () => hide,
  });
}

/**
 * A tail of rings, each running from one hue to another, with a keel down its back and a tip that can sting.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin.
 * @param {object} o
 * @param {number[]} o.from Where its middle line begins,
 * @param {number[]} o.to and ends; it rises or sinks the more the nearer its end.
 * @param {[number, number]} o.thick Its radius at both ends.
 * @param {number | number[]} [o.rings=12] How many rings, all as long, or how long each is against the others.
 * @param {number} [o.flare=0.13] How far a ring's rim stands out.
 * @param {number} [o.keel=0.1] How high the keel is, as a share of the radius.
 * @param {number[]} o.hues What runs down its length, one into the next.
 * @param {number} o.rim The colour of the rims and of the tip,
 * @param {number} [o.under] and of its belly; the rims' if not said.
 * @param {number} [o.tip=0.36] How long the tip is, metres; 0 for none.
 * @param {boolean} [o.claspers=true] Whether two claspers stand about the tip.
 * @param {number} [o.sides=18]
 * @param {boolean} [o.plain=false]
 * @param {number[]} [o.hide]
 */
export function ringedTail(
  builder,
  {
    from,
    to,
    thick,
    rings = 12,
    flare = 0.13,
    keel = 0.1,
    hues,
    rim,
    under = rim,
    tip = 0.36,
    claspers = true,
    sides = 18,
    plain = false,
    hide = RINGS,
  },
) {
  const ROWS = 8, // spans of its path
    tones = hues.map(hue => C(hue)),
    [edge, belly] = [C(rim), C(under)],
    row = u => {
      const r = lerp(thick[0], thick[1], u ** 0.8) * (1 + 0.16 * Math.sin(Math.PI * Math.min(1, u * 2.2)));
      return [lerp(from[0], to[0], u), lerp(from[1], to[1], u * u), lerp(from[2], to[2], u), r, 0.92 * r, 0.86 * r];
    },
    hueAt = u => {
      const at = clamp(u, 0, 1) * (tones.length - 1),
        i = Math.min(tones.length - 2, Math.floor(at));
      return tones.length < 2 ? tones[0] : blend(tones[i], tones[i + 1], at - i);
    };
  platedBody(
    builder,
    Array.from({ length: ROWS + 1 }, (_, i) => row(i / ROWS)),
    {
      plates: rings,
      flare,
      sides,
      plain,
      ridge: (_, a) => keel * bump(a, 0.25, 0.05),
      color: (plate, a, t, [x, y, z]) => {
        const u = (z - from[2]) / (to[2] - from[2]),
          own = hueAt(u + 0.09 * Math.sin(plate * 2.4)), // (no two rings side by side begin with the same)
          below = sstep(0.1, -0.7, Math.sin(a * TAU)),
          tone = blend(blend(own, hueAt(1 - u), 0.3 * sstep(0.3, 0.8, t)), edge, 0.55 * sstep(0.82, 0.97, t));
        return shade(blend(tone, belly, 0.5 * below), plateShade(t) * lerp(0.8, 1.25, mottle(x * 9, y * 9, z * 6)));
      },
      hide: () => hide,
    },
  );
  if (!tip) return;
  const [x, y, z] = row(1),
    long = tip / 0.36, // the claspers' places were measured beside a tip of this length
    horn = { sides: plain ? 3 : 6, steps: plain ? 1 : 3, color: edge, hide: HORN };
  chain(
    builder,
    [
      [x, y, z],
      [x, y + 0.015, z - tip],
    ],
    [0.8 * thick[1], 0.008],
    horn,
  );
  if (plain || !claspers) return;
  for (const side of [-1, 1])
    chain(
      builder,
      [
        [x + side * 0.03 * long, y, z + 0.03 * long],
        [x + side * 0.1 * long, y + 0.03 * long, z - 0.12 * long],
        [x + side * 0.045 * long, y + 0.02 * long, z - 0.27 * long],
      ],
      [0.03 * long, 0.026 * long, 0.006 * long],
      horn,
    );
}

/**
 * An eye of facets, dark, with bands of a sheen lying over them.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin.
 * @param {object} o
 * @param {number[]} o.at Its middle.
 * @param {number[]} o.r Its three half-axes.
 * @param {number} [o.tilt] How it is tipped and turned, radians,
 * @param {number} [o.yaw] as `ball` of the builder takes them.
 * @param {number} o.colour
 * @param {number} o.sheen
 * @param {boolean} [o.plain=false]
 */
export function facetEye(builder, { at, r, tilt = 0, yaw = 0, colour, sheen, plain = false }) {
  const [dark, bright] = [C(colour), C(sheen)],
    FACETS = 4.4; // of the disc's chart to a metre
  builder.ball(at, r, {
    sides: plain ? 6 : 20,
    rings: plain ? 4 : 14,
    tilt,
    yaw,
    color: (v, a, p) => blend(dark, bright, 0.55 * sstep(0.2, 0.9, Math.sin(p[1] * 34 + p[2] * 9)) * sstep(0.1, 0.3, p[1])),
    hide: (v, a, p) => [(p[2] - at[2]) * FACETS, (p[1] - at[1]) * FACETS, HIDE.eye, PUPIL.facets],
  });
}

/**
 * A feeler of many joints along a path.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin.
 * @param {object} o
 * @param {number[][]} o.path Its points from the root.
 * @param {number[]} o.thick Its radius at each.
 * @param {number} o.colour
 * @param {number} [o.joints] How close its rings are, radians from its root to its tip: six and a bit to a ring.
 */
export function feeler(builder, { path, thick, colour, joints = 95 }) {
  const tone = C(colour);
  chain(builder, path, thick, {
    sides: 6,
    steps: 6,
    color: (u, a) => shade(tone, 0.8 + 0.7 * sstep(0.4, 0.6, Math.sin(u * joints) + 0.1 * a)),
    hide: HORN,
  });
}

/**
 * One side of the jaws: a sickle that darkens toward its point, with teeth along its inner edge.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin.
 * @param {object} o
 * @param {number[][]} o.path Its points from the root.
 * @param {number[]} o.thick Its radius at each.
 * @param {number} o.colour Of its root,
 * @param {number} o.tip and of its point and teeth.
 * @param {Array<{ at: number[], to: number[] }>} [o.teeth] Where each tooth stands and where it points.
 */
export function sickleJaw(builder, { path, thick, colour, tip, teeth = [] }) {
  const [root, point] = [C(colour), C(tip)];
  chain(builder, path, thick, { sides: 8, steps: 5, round: 0.8, color: u => blend(root, point, sstep(0.3, 0.9, u)), hide: HORN });
  for (const { at, to } of teeth) builder.bristle(at, to, 0.02, point, { hide: HORN });
}

/**
 * A head: the skull with a seam down the brow, and on each side of it an eye, a feeler, a jaw and a palp. What is said of one side is of the right (+x), and is
 * turned over for the other. A plain one has eyes alone.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin.
 * @param {object} o
 * @param {number[][]} o.skull Its form from the neck forward: `[x, y, z, half-width, half-height above, half-height below]` …
 * @param {[number, number]} [o.seam] From which z to which the seam grows to its full depth.
 * @param {{ shell: number, cloud: number, face: number, legs: number, claws: number, eyes: number, sheen: number }} o.hues Of the skull, its mottling, its face, its feelers, the
 *   points of its jaws, and its eyes.
 * @param {[number, number]} o.face From which z to which the skull takes the face's hue.
 * @param {{ at: number[], r: number[], tilt?: number, yaw?: number }} [o.eye]
 * @param {{ path: number[][], thick: number[] }} [o.feeler]
 * @param {{ path: number[][], thick: number[], teeth?: Array<{ at: number[], to: number[] }> }} [o.jaw]
 * @param {{ path: number[][], thick: number[] }} [o.palp] The feeler of its mouth.
 * @param {number} [o.sides=18]
 * @param {boolean} [o.plain=false]
 * @param {number[]} [o.hide]
 */
export function insectHead(builder, { skull, seam, hues, face, eye, feeler: antenna, jaw, palp, sides = 18, plain = false, hide = SHELL }) {
  const [shell, cloudy, front] = [C(hues.shell), C(hues.cloud), C(hues.face)],
    CLOUDS = 8; // mottles to a metre
  builder.loft(skull, {
    sides,
    steps: plain ? 1 : 4,
    swell: plain || !seam ? undefined : (row, a) => -0.05 * bump(a, 0.25, 0.02) * sstep(seam[0], seam[1], row[2]),
    color: (u, a, [x, y, z]) => {
      const cloud = mottle(x * CLOUDS, y * CLOUDS, z * CLOUDS);
      return shade(blend(blend(shell, cloudy, 0.5 * cloud), front, 0.7 * sstep(face[0], face[1], z)), lerp(0.7, 1.3, cloud));
    },
    hide: () => hide,
  });
  for (const side of [-1, 1]) {
    const over = ([x, y, z]) => [side * x, y, z],
      there = part => ({ ...part, path: part.path.map(over) });
    if (eye) facetEye(builder, { ...eye, at: over(eye.at), yaw: side * (eye.yaw ?? 0), colour: hues.eyes, sheen: hues.sheen, plain });
    if (plain) continue;
    if (antenna) feeler(builder, { ...there(antenna), colour: hues.legs });
    if (jaw)
      sickleJaw(builder, {
        ...there(jaw),
        teeth: (jaw.teeth ?? []).map(({ at, to }) => ({ at: over(at), to: over(to) })),
        colour: hues.face,
        tip: hues.claws,
      });
    if (palp) chain(builder, there(palp).path, palp.thick, { sides: 5, steps: 3, color: C(hues.legs), hide: HORN });
  }
}

/**
 * One limb through its joints: a thigh that swells, a shin set with spines and a foot, as thin as canes.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin.
 * @param {object} o
 * @param {number[][]} o.joints Its points from the hip.
 * @param {number[]} o.thick Its radius at each.
 * @param {number} o.colour At its hip,
 * @param {number} [o.tip] and toward its foot, as its spines are; the same if not said.
 * @param {number} [o.spines=0] How many stand on its shin, to either side.
 * @param {number[]} [o.hide]
 */
export function insectLimb(builder, { joints, thick, colour, tip = colour, spines = 0, hide = HORN }) {
  const [tone, end] = [C(colour), C(tip)];
  joints.slice(1).forEach((to, i) => {
    const from = joints[i],
      [wide, thin] = [thick[i], thick[i + 1]],
      way = unit(to.map((v, c) => v - from[c])),
      mid = from.map((v, c) => lerp(v, to[c], 0.35));
    builder.loft(
      [
        [...from.map((v, c) => v - 0.02 * way[c]), 0.7 * wide, 0.7 * wide, 0.7 * wide],
        [...mid, i ? wide : 1.25 * wide, i ? wide : 1.45 * wide, wide],
        [...to.map((v, c) => v - 0.05 * way[c]), 0.95 * thin, 0.95 * thin, 0.95 * thin],
        [...to, 1.3 * thin, 1.3 * thin, 1.3 * thin], // the joint, a knob
      ],
      {
        sides: 7,
        steps: 2,
        up: [0, 1, 0.01],
        color: u => shade(blend(tone, end, 0.25 * i + 0.5 * sstep(0.85, 1, u)), lerp(0.75, 1.2, sstep(0, 0.4, u))),
        hide: () => hide,
      },
    );
    for (let k = 0; i === 1 && k < spines; k++) {
      const u = (k + 0.8) / (spines + 0.6),
        root = from.map((v, c) => lerp(v, to[c], u)),
        out = k % 2 ? 0.05 : -0.05;
      builder.bristle(root, [root[0] + out, root[1] - 0.03, root[2] - 0.045], 0.008, end, { hide });
    }
  });
}

/** The outline of a long, clear wing: `[how far out, its fore edge, its hind edge]`, the edges as shares of its breadth. */
export const CLEAR_WING = Object.freeze([
  [0, 0.106, -0.102],
  [0.13, 0.264, -0.315],
  [0.42, 0.409, -0.491],
  [0.756, 0.374, -0.429],
  [0.87, 0.302, -0.351],
  [0.957, 0.163, -0.222],
  [1, 0.017, -0.061],
]);

/**
 * A clear wing with its veins and a dark mark by the tip, flat, on a knob of shell at the chest. Each of its points carries how far out from the hinge it lies (`limb`), by
 * which whoever beats it turns it.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin.
 * @param {object} o
 * @param {-1 | 1} o.side Which side it is on.
 * @param {number[]} o.hinge Where it is hung, on the right.
 * @param {number} o.long How long it is, metres,
 * @param {number} o.wide and how broad.
 * @param {number} [o.swept=0] How much farther forward its tip is than its root.
 * @param {number[][]} [o.outline]
 * @param {number} [o.veins] One of `VEINS` (hide-tags.js); a net if not said.
 * @param {{ wing: number, knob: number, spar: number }} o.hues Of the wing, the knob at its root and the spar that runs out from there.
 * @param {[number, number]} [o.sheet=[14, 4]] In how many pieces it is, out and across.
 */
export function clearWing(
  builder,
  { side, hinge, long, wide, swept = 0, outline = CLEAR_WING, veins = VEINS.net, hues, sheet: [along, across] = [14, 4] },
) {
  const [x, y, z] = hinge,
    tone = C(hues.wing),
    edges = u => {
      let i = 0;
      while (i < outline.length - 2 && outline[i + 1][0] < u) i++;
      const [from, to] = [outline[i], outline[i + 1]],
        t = (u - from[0]) / (to[0] - from[0]);
      return [lerp(from[1], to[1], t), lerp(from[2], to[2], t)];
    },
    out = r => 1 - (1 - r / along) ** 1.3; // finer toward the tip, where it is rounder
  builder.grid(
    Array.from({ length: along + 1 }, (_, r) => {
      const u = out(r),
        [lead, trail] = edges(u);
      return Array.from({ length: across + 1 }, (_, c) => [side * (x + u * long), y, z + swept * u + wide * lerp(lead, trail, c / across)]);
    }),
    {
      flip: side < 0,
      limb: r => out(r) * long,
      color: () => tone,
      hide: (r, c) => {
        const [u, v] = [out(r), c / across],
          marked = u > 0.8 && u < 0.92 && v < 0.2;
        return [u, v + 2 * veins, HIDE.wing, marked ? 0.95 : 0.06];
      },
    },
  );
  builder.ball([side * (x - 0.09), y - 0.02, z], [0.14, 0.09, 0.15], { sides: 7, rings: 5, color: C(hues.knob), hide: SHELL });
  chain(
    builder,
    [
      [side * (x - 0.02), y, z + 0.09 * wide],
      [side * (x + 0.4), y + 0.004, z + swept * 0.11 + 0.24 * wide],
    ],
    [0.035, 0.012],
    { sides: 5, steps: 2, color: C(hues.spar), hide: HORN },
  );
}
