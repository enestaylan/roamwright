/**
 * What is in the mouth of a great beast (limbed-body.js, saurian-body.js): two rows of teeth of unlike size, each rooted in a gum that swells round it and
 * sinks between it and the next, and a tongue on the floor of the jaw. The lips, the palate and the jaw itself are the skull's (beast-skull.js).
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { beastHeadFrame, hung } from './beast-skull.js';
import { wayOn } from './head-frame.js';
import { blend, mottle, shade } from './hide-colours.js';
import { HIDE } from './hide-tags.js';
import { hangs, lipAt, lipFront, tooth } from './saurian-head.js';
import { SAURIAN as S } from './saurian-landmarks.js';

const NEAR = 3,
  FLESH = [0.21, 0.075, 0.07], // what a gum's and a tongue's colour go towards where the blood shows
  PALE = [0.34, 0.19, 0.17], // a gum stretched over a root
  PLAQUE = [0.1, 0.07, 0.035], // and the stain at its edge
  uneven = i => Math.abs(Math.sin(i * 2.31 + 0.8)); // how a row's teeth differ

/** One row's teeth, from the nose back: where each stands along the lip, how great it is among them, and how it leans. */
function rowOf({ count, from, start, first, seed }, spread) {
  return Array.from({ length: count }, (_, i) => {
    const u = start + from * ((i + first) / count) ** 1.05;
    return {
      u,
      // the longest a little way back from the nose, and again further on; one here and there worn or broken short
      great:
        lerp(1, lerp(0.42, 1, uneven(i + seed)), spread) *
        lerp(1, 0.5, sstep(0.45, 1, u)) *
        (i === 0 ? 0.62 : 1) *
        (uneven(3 * i + seed + 1) < 0.09 * spread ? 0.45 : 1),
      lean: 0.16 * Math.sin(i * 4.1 + seed),
      out: 0.05 * Math.sin(i * 2.7 + seed),
      stain: uneven(i * 1.7 + seed),
    };
  });
}

/**
 * Draws the gums, the teeth and the tongue into the skin. The two far levels have none, an actor's far skin its teeth alone; nor has a head whose table has
 * no `fangs`.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin they are drawn into, in metres.
 * @param {object} body
 * @param {Object<string, number[]>} body.landmarks Every bone's place in hip heights.
 * @param {{ head: import('./saurian-head.js').SaurianHead, hip: number }} body.build The beast as numbers.
 * @param {object} body.colours Linear colours (`hideColours`); `tooth` and `mouth` are theirs.
 * @param {number} body.level 0 distant to 3 near.
 */
function beastMouth(builder, { landmarks, build, colours, level }) {
  const table = build.head,
    { fangs } = table;
  if (!fangs || level < NEAR - 1) return;
  const head = beastHeadFrame(hangs(landmarks), table),
    way = wayOn(head),
    { hip } = build,
    k = table.long * hip,
    bared = fangs.bared ?? 0.8,
    reach = fangs.from ?? 0.92,
    front = lipFront(table), // the row goes on round the front of the mouth to the middle, where it meets the other side's
    near = level >= NEAR,
    wet = colours.dead ? 0.1 : 0.95,
    gum = shade(blend(colours.mouth, FLESH, colours.dead ? 0 : 0.55), 0.62),
    pale = colours.dead ? shade(colours.belly, 0.55) : PALE,
    lip = shade(blend(colours.face ?? colours.back, colours.belly, 0.4), 0.55), // the skin that comes up to the lower row
    rows = [
      {
        bone: S.head,
        long: fangs.long * lerp(1.2, 1, bared),
        teeth: rowOf({ count: fangs.upper, from: reach + front, start: -front, first: 0.5, seed: 0 }, fangs.uneven),
        // where the middle of the gum is beside the lip's own, in the lip's radii, and so in the head's lengths
        at: u => {
          const [x, up, along, r] = lipAt(table, u);
          return [Math.max(0.3 * x, x + lerp(-0.7, 0.12, bared) * r), up - lerp(0.05, 0.75, bared) * r, along + 0.05 * r, r];
        },
        place: head,
        way: ({ lean, out }, side) => way(side * (0.12 + out), -1, 0.12 + lean),
        down: -1,
      },
      {
        bone: S.jaw,
        long: 0.68 * fangs.long,
        teeth: rowOf({ count: fangs.lower, from: reach + front, start: -front, first: 0.6, seed: 5 }, fangs.uneven),
        at: u => {
          const [x, up, along, r] = lipAt(table, u);
          return [Math.max(0.45 * x, x - lerp(1.35, 0.6, bared) * r), up - 0.8 * r, along - lerp(0.7, 0.3, bared) * r, r];
        },
        place: (x, up, along) => head(...hung(table, x, up, along)),
        way: ({ lean, out }, side, [x, up, along], place) => {
          const at = place(side * x, up, along),
            tip = place(side * (x + 0.018 + 0.1 * out), up + 0.1, along + 0.012 + 0.06 * lean);
          return unit(tip.map((v, c) => v - at[c]));
        },
        down: 1,
      },
    ];
  for (const row of rows.filter(({ teeth }) => teeth.length))
    for (const side of [-1, 1]) {
      for (const one of row.teeth) {
        const [x, up, along, r] = row.at(one.u),
          root = [x, up + 0.3 * r * row.down, along];
        tooth(builder, {
          root: row.place(side * root[0], root[1], root[2]).map(v => v * hip),
          way: row.way(one, side, root, row.place),
          bend: way(0, 0, -1),
          long: row.long * one.great * k,
          thick: fangs.thick * lerp(0.62, 1, one.great) * k,
          colour: blend(colours.tooth, [0.24, 0.17, 0.09], 0.5 * one.stain ** 2),
          bone: row.bone,
          sides: near ? 6 : 3,
          steps: 1,
        });
      }
      if (near) gums(row, side);
    }
  if (near && table.tongue && !colours.dead) tongue();

  // A roll of wet flesh along the row, thick about each root. The lower one goes down into the jaw as a wall, since the rim it stands on is lower at some heads.
  function gums(row, side) {
    const last = Math.min(1, row.teeth.at(-1).u + 0.03),
      many = 3 * row.teeth.length,
      // the first station is in the middle, where the two sides' gums are one round the front of the mouth
      places = Array.from({ length: many + 2 }, (_, i) => lerp(0.005 - front, last, Math.max(0, i - 1) / many)),
      // how near the root of a tooth each is, and how great a one
      roots = places.map(u =>
        row.teeth.reduce((most, one) => Math.max(most, sstep(0.62 / many, 0.12 / many, Math.abs(one.u - u)) * one.great), 0),
      );
    builder.loft(
      places.map((u, i) => {
        const [aside, up, along, lipThick] = row.at(u),
          x = i ? aside : 0,
          root = roots[i],
          size =
            Math.max(0.52 * lipThick, 1.15 * fangs.thick) *
            lerp(0.86, 1.16, root) *
            lerp(0.2, 1, sstep(last, last - 0.14, u)) * // it runs out in the corner of the mouth
            (row.down < 0 ? lerp(0.4, 1, sstep(0, 0.14, u)) : 1); // and lies hidden under the front of the upper lip
        return [
          // the wall of the lower one is too high for its line to rise and fall from root to root: its sections would cross
          ...row.place(side * x, up - (row.down < 0 ? 0.28 * root * lipThick : 0), along).map(v => v * hip),
          size * k,
          1.12 * size * k,
          (row.down > 0 ? 3.2 : 1.12) * size * k,
        ];
      }),
      {
        sides: 8,
        steps: 1,
        // Dark where it leaves the lip and in the pits between the teeth, stretched pale over each root with the blood standing round it, stained along the edge
        // the teeth come out of, and blotched with the hide's own dark. Below the lower row it is the lip that is drawn up to it.
        color: (u, a) => {
          const up = Math.sin(a * TAU) * -row.down, // 1 at the lip, -1 at the teeth
            over = roots[Math.round(u * (many + 1))],
            blotch = sstep(0.42, 0.68, 0.6 * mottle(u * many * 0.9, a * 3, 3) + 0.4 * mottle(u * many * 2.6, a * 9, 7)),
            flesh = blend(shade(gum, lerp(0.55, 0.95, over)), pale, 0.42 * over * sstep(-0.9, -0.2, up) * sstep(0.7, 0.1, up)),
            stained = blend(blend(flesh, colours.mark, 0.62 * blotch), PLAQUE, 0.5 * sstep(-0.55, -0.95, up));
          return shade(row.down > 0 ? blend(stained, lip, sstep(-0.1, 0.35, up)) : stained, lerp(1.12, 0.6, sstep(-0.2, 1, up)));
        },
        hide: (_, a) => [700, 0.45, HIDE.grains, row.down > 0 && Math.sin(a * TAU) < 0.1 ? 0.25 : 0.8 * wet],
        bones: () => [row.bone, 0, 1],
      },
    );
  }

  // The tongue: broad, furrowed down its middle, thin at its edge, with the grain of its buds.
  function tongue() {
    const line = table.tongue,
      place = ([x, up, along, r], lift) => head(...hung(table, x, up + lift * r, along)).map(v => v * hip),
      [tip, root] = [line[0], line.at(-1)];
    builder.loft(
      [
        [tip[0], tip[1], tip[2] + 1.1 * tip[3], 0.35 * tip[3], 0.6, 0.3],
        ...line.map(p => [...p, 0.6, 0.5]),
        [root[0], root[1], root[2] - 0.9 * root[3], 0.85 * root[3], -0.1, 0.5],
        [root[0], root[1], root[2] - 1.9 * root[3], 0.5 * root[3], -1.4, 0.5], // its root goes down the throat
      ].map(p => [...place(p, p[4]), 1.45 * p[3] * k, 0.5 * p[3] * k, p[5] * p[3] * k]),
      {
        sides: 14,
        steps: 4,
        swell: (_, a) => -0.26 * Math.exp(-(((a - 0.25) / 0.05) ** 2)),
        color: (u, a) =>
          shade(blend(colours.mouth, [0.3, 0.12, 0.11], 0.6), lerp(1.05, 0.3, sstep(0.35, 0.95, u)) * (0.9 + 0.2 * Math.cos(a * 12.57))),
        hide: () => [1100, 0.55, HIDE.grains, clamp(wet - 0.1, 0, 1)],
        bones: () => [S.jaw, 0, 1],
      },
    );
  }
}

export { beastMouth };
