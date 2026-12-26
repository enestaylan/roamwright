/**
 * The head of a great beast of the sea or the mud: a flat blunt shield of shell whose whole front edge is a mouth, with rows of thin saw-edged plates for teeth, eyes in
 * clusters on two knobs, feelers from its corners, short arms that push the prey in, and barnacles. The jaw is a skin of its own on a bone of its own.
 *
 * ```js
 * import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';
 * import { shieldHead } from 'roamwright/geometry/animals/shield-head.js';
 *
 * const builder = new HideBuilder();
 * shieldHead(builder, { half: 1.5, long: 2, tall: 0.6, hinge: 0.35, scale: 0.2, barnacles: 20 });
 * const arrays = builder.parts();
 * ```
 *
 * Metres, Y up, its middle at the origin and its mouth to +z.
 *
 * @level part
 * @need a great flat head that is all mouth, for a monster of my own
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { C } from '../builder/primitives.js';
import { chain } from './arthropod-parts.js';
import { barnacle } from './barnacles.js';
import { blend, mottle, shade } from './hide-colours.js';
import { HIDE, PUPIL } from './hide-tags.js';

/** What it is painted with if nothing else is said, 0xrrggbb: `weed`, `worn` and `barnacle` lie over the `armour`, `flesh` and `gullet` are the mouth inside. */
export const SHIELD_HEAD_HUES = Object.freeze({
  armour: 0x3a4038,
  weed: 0x35401d,
  worn: 0x8a8d68,
  belly: 0x7f7a5e,
  chitin: 0x2a2c26,
  joint: 0x6d6440,
  flesh: 0x7a5653,
  gullet: 0x1a0f10,
  tooth: 0xd6ceb2,
  barnacle: 0x9c9886,
});
const HIDES = { shell: [5, 0.9, HIDE.chitin, 0.55], limb: [16, 0.5, HIDE.chitin, 0.7], wet: [9, 0.35, HIDE.grains, 0.9] },
  IRIS = [0.05, 0.036, 0.014], // linear
  // the eyes of one cluster: how far from its middle across and back, and their radius, metres on a head of scale 1
  CLUSTER = [
    [0, 0, 0.34],
    [0.05, 0.06, 0.25],
    [-0.045, 0.05, 0.22],
    [0.01, -0.07, 0.18],
  ],
  // a feeler from each corner, out and back along the water: [share of the half breadth, metres farther out, up, share of the length forward]
  FEELER = [
    [0.9, 0, 0.5, 0.1],
    [1, 1.6, 1.6, 0.06],
    [1, 3.6, 1.4, -0.35],
    [1, 4.6, 0.4, -0.95],
    [1, 4.9, -0.2, -1.5],
  ],
  SAW = 5; // steps up the edge of a tooth

const bump = (x, wide) => Math.exp(-((x / wide) ** 2)),
  // falls to nothing at either side
  edge = u => Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 5));

/**
 * A thin tooth whose edges are a saw's.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin.
 * @param {object} o
 * @param {number[]} o.root The middle of its root.
 * @param {-1 | 1} o.way Whether it points down or up.
 * @param {number} o.tall Metres.
 * @param {number} o.wide Half its breadth at the root.
 * @param {number} [o.thick=0.028] Half its thickness.
 * @param {number} [o.lean=0] How far to the side its point is.
 * @param {number} [o.back=0.16] How far back its point is, of its height.
 * @param {number | number[]} o.colour
 * @param {number | number[]} [o.stained] The colour at its root.
 * @param {number} [o.light=1] How bright this one is among the rest.
 * @param {number} [o.bone=0]
 */
export function sawTooth(
  builder,
  { root, way, tall, wide, thick = 0.028, lean = 0, back = 0.16, colour, stained = colour, light = 1, bone = 0 },
) {
  const [ivory, gum] = [C(colour), C(stained)],
    notch = wide * (0.02 / 0.135),
    edgeOf = side =>
      Array.from({ length: SAW + 1 }, (_, s) => {
        const t = s / SAW,
          saw = s % 2 ? notch : 0;
        return [root[0] + side * (wide * (1 - t) ** 0.8 + saw * (1 - t)) + lean * t, root[1] + way * tall * t, root[2] - back * t * tall];
      }),
    [left, right] = [edgeOf(-1), edgeOf(1)];
  builder.blade([left, left.map((p, s) => p.map((q, c) => (q + right[s][c]) / 2)), right], {
    thick: (across, t) => thick * Math.sin(Math.PI * across) * (1 - 0.8 * t),
    color: (_, t) => shade(blend(ivory, gum, 0.55 * sstep(2.5, 0, t)), light),
    hide: () => [40, 0.3, HIDE.chitin, 0.85],
    bones: () => [bone, 0, 1],
  });
}

/**
 * Draws the head and its jaw into a skin.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin.
 * @param {object} o
 * @param {number} o.half Half its breadth, metres.
 * @param {number} o.long Its length.
 * @param {number} o.tall Its height at the back.
 * @param {number} o.hinge How far before its back edge the jaw is hung.
 * @param {number} [o.scale=1] How large what stands on it is, its teeth, eyes, feelers and swellings: 1 for one of fifteen metres across.
 * @param {number} [o.neck=5.5] Half the breadth of its back edge, metres.
 * @param {Partial<typeof SHIELD_HEAD_HUES>} [o.hues] 0xrrggbb or linear.
 * @param {{ shell?: number[], limb?: number[], wet?: number[] }} [o.hides] The skin's charts (hide-tags.js).
 * @param {{ head: number, jaw: number }} [o.bones]
 * @param {{ u: number, v: number }} [o.eyes] Where the knob with the eyes is: a share of the half breadth out, and of the length back from the lip.
 * @param {{ rows?: number, many?: number, fewer?: number, lower?: number }} [o.teeth] How many rows, how many teeth in the first and how many fewer in each next one, and how
 *   tall those of the jaw are beside the upper ones.
 * @param {number[][]} [o.arms] The short arms at each corner of the mouth: `[share of the length forward, reach in metres]` …
 * @param {number} [o.barnacles=150] How many grow on it, in clusters of four.
 * @param {(a: number, b: number, seed: number) => number} [o.hash] The world's own chance (math/numbers/random.js, `createHash`).
 */
export function shieldHead(
  builder,
  {
    half,
    long,
    tall,
    hinge,
    scale = 1,
    neck = 5.5 * scale,
    hues,
    hides,
    bones = { head: 0, jaw: 1 },
    eyes = { u: 0.52, v: 0.42 },
    teeth,
    arms = [
      [0.2, 1.5],
      [0.09, 1.15],
    ],
    barnacles = 150,
    hash = createHash(0),
  },
) {
  const tones = Object.fromEntries(Object.entries({ ...SHIELD_HEAD_HUES, ...hues }).map(([name, hue]) => [name, C(hue)])),
    { shell, limb, wet } = { ...HIDES, ...hides },
    lip = 0.3 * scale, // how high the edge of the upper lip lies
    // A place on the head: `u` across it, -1 to 1, `v` from its front edge, a wide bow, to its back one.
    at = (u, v, y) => {
      const front = long / 2 - 2.3 * scale * u * u,
        wide = lerp(half * 0.94, half, sstep(0, 0.4, v)) * lerp(1, neck / half, sstep(0.55, 1, v));
      return [u * wide, y, lerp(front, -long / 2, v)];
    },
    // The shield: a wedge that rises from the lip to its back edge, ridged down the middle and out to either corner, with a knob over each cluster of eyes, grown
    // in rings and dented by a long life
    shield = (u, v) => {
      const side = Math.abs(u),
        grown = 0.035 * Math.sin(v * 46 + 5 * mottle(u * 3, v * 3, 2)) * sstep(0.12, 0.3, v),
        dents = 0.34 * (mottle(u * 6 + 9, v * 5, 4) - 0.5) + 0.14 * (mottle(u * 17, v * 14, 7) - 0.5);
      return (
        lip +
        edge(u) *
          ((tall - lip) * sstep(0, 0.82, v) ** 0.8 * (1 - 0.3 * sstep(0.86, 1, v)) * (0.42 + 0.58 * (1 - side ** 2.4)) +
            scale *
              (0.12 +
                0.34 * bump(u, 0.05) * sstep(0.1, 0.5, v) +
                0.22 * bump(side - 0.3 - 0.5 * v, 0.04) * sstep(0.08, 0.35, v) * sstep(1, 0.8, v) +
                0.62 * bump(side - eyes.u, 0.1) * bump(v - eyes.v, 0.12) +
                sstep(0.02, 0.2, v) * (grown + dents)))
      );
    },
    palate = (u, v) =>
      lip + scale * (-0.34 * (1 - Math.abs(u) ** 2.4) * sstep(0, 0.18, v) + 0.05 * Math.sin(u * 70) * sstep(0.1, 0.3, v) * edge(u)),
    floor = (u, v) =>
      scale * (0.2 - 0.3 * (1 - Math.abs(u) ** 2.4) * sstep(0, 0.2, v) + 0.04 * Math.sin(u * 55) * sstep(0.1, 0.3, v) * edge(u)),
    keel = (u, v) =>
      scale *
      (0.2 -
        1.7 * edge(u) * (1 - 0.5 * u * u) * sstep(0, 0.42, v) ** 0.7 * (1 - 0.3 * sstep(0.7, 1, v)) -
        0.06 * Math.sin(u * 40) * sstep(0.1, 0.4, v) * edge(u)),
    // how far back the jaw's own sheets go
    reach = 1 - hinge / long,
    sheet = (height, { across = 44, along = 22, to = 1, flip, color, hide, bone }) => {
      const back = r => (r / along) ** 1.25 * to; // closer together by the lip
      builder.grid(
        Array.from({ length: along + 1 }, (_, r) =>
          Array.from({ length: across + 1 }, (_, c) => {
            // finer to either side, where it turns under
            const u = Math.sin(((c / across) * 2 - 1) * Math.PI * 0.5) * 0.5 + ((c / across) * 2 - 1) * 0.5,
              v = back(r);
            return at(u, v, height(u, v));
          }),
        ),
        { flip, color: (r, c, point) => color(back(r), point), hide: () => hide, bones: () => [bone, 0, 1] },
      );
    },
    grain = (from, to, fine, [x, y, z]) => lerp(from, to, mottle((x * fine) / scale, (y * fine) / scale, (z * fine) / scale)),
    inside = (v, p) =>
      shade(blend(blend(tones.worn, tones.flesh, sstep(0.01, 0.05, v)), tones.gullet, sstep(0, 0.6, v)), grain(0.7, 1.3, 1.7, p));
  sheet(shield, {
    bone: bones.head,
    hide: shell,
    across: 72,
    along: 44,
    color(v, place) {
      const [x, , z] = place,
        base = blend(tones.armour, tones.weed, 0.75 * sstep(0.42, 0.72, grain(0, 1, 0.6, place)));
      // the lip is worn to the colour of horn, and pale scars run back from it
      return shade(
        blend(
          base,
          tones.worn,
          Math.max(0.6 * sstep(0.1, 0.01, v), 0.3 * sstep(0.68, 0.84, mottle((x * 5) / scale, 3, (z * 0.5) / scale))),
        ),
        grain(0.66, 1.34, 2.3, place),
      );
    },
  });
  sheet(palate, { bone: bones.head, hide: wet, flip: true, color: inside });
  sheet(floor, { bone: bones.jaw, hide: wet, to: reach, color: inside });
  sheet(keel, {
    bone: bones.jaw,
    hide: shell,
    to: reach,
    flip: true,
    color: (v, p) => shade(blend(tones.worn, tones.belly, sstep(0, 0.12, v)), grain(0.6, 1.2, 1.9, p)),
  });

  // Teeth: a row along the lip and more behind it, set close and none like the next.
  const { rows = 3, many = 74, fewer = 12, lower = 0.72 } = teeth ?? {},
    set = ({ bone, height, way, inset, tallest }) => {
      for (let row = 0; row < rows; row++) {
        const count = many - fewer * row;
        for (let k = 0; k < count; k++) {
          const u = ((k + 0.5 + 0.3 * (hash(k, row, 964) - 0.5)) / count) * 1.92 - 0.96,
            v = inset + 0.034 * row;
          sawTooth(builder, {
            root: at(u, v, height(u, v) - way * 0.06 * scale),
            way,
            tall: (0.42 + 0.5 * hash(k, row, 965) ** 1.5) * (1 - 0.18 * row) * (0.55 + 0.45 * edge(u)) * tallest * scale,
            wide: 0.135 * scale,
            thick: 0.028 * scale,
            lean: 0.12 * (hash(k, row, 966) - 0.5) * scale,
            colour: tones.tooth,
            stained: tones.joint,
            light: 0.85 + 0.3 * hash(k, row, 967),
            bone,
          });
        }
      }
    };
  set({ bone: bones.head, height: palate, way: -1, inset: 0.012, tallest: 1 });
  set({ bone: bones.jaw, height: floor, way: 1, inset: 0.045, tallest: lower });

  const jointed = { bone: bones.head, hide: limb };
  for (const side of [-1, 1]) {
    for (const [du, dv, size] of CLUSTER) {
      const [u, v] = [side * (eyes.u + du), eyes.v + dv],
        radius = size * scale;
      builder.eye({
        at: at(u, v, shield(u, v) - 0.25 * radius),
        r: radius,
        face: unit([side * 0.35, 0.85, 0.4]),
        up: [0, 0, 1],
        iris: IRIS,
        pupil: PUPIL.bead,
        disc: 1.4,
        rings: 8,
        sides: 18,
        bones: [bones.head, 0, 1],
      });
    }
    chain(
      builder,
      FEELER.map(([share, out, up, ahead]) => [side * (half * share + out * scale), up * scale, long * ahead]),
      [0.24, 0.19, 0.13, 0.08, 0.02].map(r => r * scale),
      {
        ...jointed,
        sides: 9,
        steps: 14,
        color: u => blend(tones.chitin, tones.joint, 0.7 * sstep(0.5, 0.9, Math.sin(u * 170))),
      },
    );
    for (const [ahead, reached] of arms) {
      const [z, far] = [long * ahead, reached * scale];
      chain(
        builder,
        [
          [side * half * 0.8, 0.1 * scale, z - 0.5 * scale],
          [side * (half * 0.86 + 0.4 * far), -0.35 * scale, z + 0.35 * far],
          [side * (half * 0.78 + 0.1 * far), -0.6 * scale, z + 1.1 * far],
          [side * half * 0.62, -0.5 * scale, z + 1.75 * far],
        ],
        [0.3, 0.26, 0.18, 0.03].map(r => r * scale),
        { ...jointed, sides: 8, steps: 4, color: u => shade(blend(tones.chitin, tones.joint, 0.7 * sstep(0.6, 1, u)), 1.1) },
      );
    }
  }
  for (let k = 0; k < barnacles; k++) {
    const cluster = k >> 2,
      u = hash(cluster, 1, 968) * 1.6 - 0.8 + 0.07 * (hash(k, 4, 969) - 0.5),
      v = 0.16 + hash(cluster, 2, 970) * 0.76 + 0.04 * (hash(k, 5, 971) - 0.5),
      place = at(u, v, shield(u, v));
    barnacle(builder, {
      at: place,
      out: unit([0.5 * u, 1, 0.22]),
      size: (0.1 + 0.32 * hash(k, 3, 972) ** 2) * scale,
      old: hash(place[0] * 7, place[2] * 7, 963),
      colour: tones.barnacle,
      bone: bones.head,
    });
  }
}
