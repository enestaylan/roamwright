/**
 * What pots, cups and barrels are made from: a body thrown or turned from a profile, one of staves and hoops, and a bail to carry it by. Each stands
 * upright with its foot at the joint. Streets are full of them, so a page's first load has it; baskets, handles and corks are in
 * `ware-parts.js`.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { vessel } from 'roamwright/geometry/props/vessel-parts.js';
 *
 * const into = new GeometryBuilder();
 * vessel(into, { wide: 0.3, high: 0.4 });
 * const pot = into.build();
 * ```
 *
 * @level part
 * @need a pot, a jar or a cask of my own shape among a building's parts
 * @module
 */
import { Matrix4 } from 'three';
import { uniformSpline } from '../../math/plane/curve.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { roundOutline } from './timber.js';
import { bentRod, hollow, plainer, radiusAt, staved, turned } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

const CLAY = 0x9a6a47,
  HOOP_IRON = 0x34302c,
  HEAD_SHADE = 0.72, // how bright a cask's head is, sunk in its rim
  STAVE_STEPS = [8, 4, 2]; // points up the side of a cask, by how near it is, before those that would not be missed go

// An outline with a point more in each of its longer runs, on the curve through them all.
function rounded(outline) {
  const at = i => outline[Math.max(0, Math.min(outline.length - 1, i))];
  return outline.flatMap((point, i) => {
    const next = outline[i + 1];
    if (!next || Math.hypot(next[0] - point[0], next[1] - point[1]) < 0.12) return [point];
    const [radius, height, bright = 1] = [0, 1, 2].map(k => {
      const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(each => at(each)[k] ?? 1);
      return uniformSpline(a, b, c, d, 0.5);
    });
    return [point, [radius, height, bright]];
  });
}

// Where something lies on what a vessel holds.
function afloatAt(own, profile, thick, filled) {
  const y = Math.min(filled, profile.at(-1)[1] - thick),
    across = 2 * (radiusAt(profile, y) - thick);
  return standAt(own, [0, y, 0], across, across);
}

/**
 * The joints of a vessel.
 *
 * @param {object} own What the part was told.
 * @param {number[][]} profile Its outline from the foot to the rim, `[radius, height]`, metres.
 * @param {number} thick How thick its wall is, metres.
 * @param {number} [filled=0] How high what is in it stands, metres.
 * @returns {object} `rim`, `spout`, `inside`, `surface` of what is in it, and `wall`, which also says how wide the body is at each height, for what holds on to it.
 */
export function vesselJoints(own, profile, thick, filled = 0) {
  const high = profile.at(-1)[1],
    rim = profile.at(-1)[0],
    foot = profile[0][1] + thick,
    room = (radiusAt(profile, high * 0.4) - thick) * 2; // what lies in it rests against its sides
  return {
    rim: standAt(own, [0, high, 0], rim * 2, rim * 2),
    spout: standAt(own, [0, high, rim * (1 + (own.lip ?? 0)) * (own.flat ?? 1)]),
    inside: standAt(own, [0, foot, 0], room, room, { high: high - foot }),
    ...(filled && { surface: afloatAt(own, profile, thick, filled) }),
    wall: { ...standAt(own, [0, 0, 0], undefined, undefined, { high }), radiusAt: y => radiusAt(profile, y) },
  };
}

/**
 * A body made round from its profile: thrown, turned, blown or beaten, by its stuff. `full` fills it. Joints: `rim`, `spout`, `inside`, `surface` where it holds something, `wall` (with
 * `radiusAt(height)`).
 */
export const vessel = definePart(
  'vessel',
  {
    wide: [0.24, 0.01, 3, 'm'], // at its widest
    high: [0.3, 0.005, 4, 'm'],
    outline: [
      [
        [0.55, 0],
        [1, 0.5],
        [0.7, 1],
      ],
    ], // from the foot to the rim: `[radius, height, brightness]`, as shares of half its breadth and of its height
    thick: [0.007, 0.0005, 0.2, 'm'],
    flat: [1, 0.1, 1, 'times'], // how deep it is beside its breadth
    lip: [0, 0, 1, 'times'], // how far its rim is drawn out in front, to pour
    closed: [false], // nothing is seen of its inside
    full: [0, 0, 1], // how high what is in it stands
    of: ['clay'], // the stuff, whose builder it goes into: 'iron', 'wood', 'stone', 'polished' or 'cloth' likewise; 'clear' for glass, through which what is in it shows
    wear: [0.3, 0, 1], // how far a hand's work strays from round
    color: [CLAY],
    drink: [0x4a2416],
  },
  (into, own) => {
    const { wide, high, outline, thick, flat, lip, closed, full, of, wear, color, drink, detail, seed } = own,
      profile = plainer(
        (detail ? outline : rounded(outline)).map(([radius, share, bright = 1]) => [(radius * wide) / 2, share * high, bright]),
        detail,
      ),
      sides = sidesFor(wide / 2, detail),
      foot = [[0, 0, 0.7], [profile[0][0], 0, 0.8], ...profile],
      open = !closed && detail < 2,
      stray = 0.012 * wear,
      drawn = (angle, y) =>
        1 +
        stray * Math.sin(angle * 2 + (seed % 7) + (y / high) * 5) +
        lip * Math.max(0, (y / high - 0.78) / 0.22) ** 2 * Math.max(0, Math.cos(angle)) ** 6;
    within(into, of, own, builder =>
      turned(builder, open ? hollow(foot, thick, detail) : [...foot, [0, high, 0.9]], { sides, flat, drawn }, C(color)),
    );
    if (full && open && of === 'clear')
      within(into, 'cloth', own, builder => {
        const top = high * full,
          body = [...profile.filter(([, y]) => y < top), [radiusAt(profile, top), top]].map(([radius, y]) => [
            Math.max(0.0005, radius - thick * 1.2),
            Math.max(thick, y),
          ]);
        turned(builder, [[0, thick], ...body, [0, top]], { sides, flat }, C(drink));
      });
    else if (full && open)
      within(into, 'cloth', own, builder => {
        const y = Math.min(high * full, high - thick) || thick,
          radius = Math.max(0.002, radiusAt(profile, y) - thick * 0.8);
        turned(builder, [...(detail ? [] : [[radius, y - 0.001]]), [detail ? radius : radius * 0.8, y], [0, y]], { sides, flat }, C(drink)); // prettier-ignore
      });
    return vesselJoints(own, profile, thick, full * high);
  },
);

/**
 * A body of staves held by hoops: a barrel, a bucket, a tub, a tankard. Joints: `top` of one that stands shut, `rim`, `inside`, `wall` (with `radiusAt(height)`).
 */
export const staveBody = definePart(
  'staveBody',
  {
    wide: [0.6, 0.02, 4, 'm'], // at its widest
    high: [0.82, 0.03, 4, 'm'],
    foot: [0.84, 0.3, 1, 'times'], // how wide its foot and its rim are beside that
    rim: [0.84, 0.3, 1, 'times'],
    belly: [0.5, 0, 1], // how high up it is widest
    staves: [14, 6, 60],
    hoops: [[0.06, 0.24, 0.76, 0.94]], // how high up each lies
    hoop: [0.034, 0.002, 0.3, 'm'],
    thick: [0.022, 0.001, 0.2, 'm'],
    head: [true], // shut at both ends, or open at the top
    lying: [false], // on its side, along z
    full: [0, 0, 1], // how high what is in one that is open stands
    drink: [0x1c2426],
    wood: [0x64503a],
    iron: [HOOP_IRON],
    wear: [0.4, 0, 1],
  },
  (into, own) => {
    const { wide, high, foot, rim, belly, hoops, hoop, thick, head, lying, wood, iron, detail, seed } = own,
      placed = lying ? { ...own, at: standAt(own, [0, wide / 2, -high / 2]).at.multiply(new Matrix4().makeRotationX(Math.PI / 2)) } : own,
      half = wide / 2,
      staves = detail ? sidesFor(half, detail) : own.staves,
      steps = STAVE_STEPS[detail],
      drawnUp = Array.from({ length: steps + 1 }, (_, i) => {
        const share = i / steps,
          end = share < belly ? foot : rim,
          away = share < belly ? 1 - share / (belly || 1) : (share - belly) / (1 - belly || 1);
        return [half * (1 - (1 - end) * away ** 2), share * high, 1 - 0.18 * (1 - share) ** 4];
      }),
      profile = plainer(drawnUp, detail);
    within(into, 'wood', placed, builder => {
      const color = C(wood),
        rimWide = profile.at(-1)[0];
      if (detail) {
        staved(builder, head ? profile : hollow(profile, thick, detail), { staves, seed, plain: true }, color);
        const middle = y => [0, y, HEAD_SHADE],
          edge = (radius, y) => [radius, y, HEAD_SHADE];
        if (head) turned(builder, [edge(rimWide, high), middle(high)], { sides: staves }, color);
        if (head && lying) turned(builder, [middle(0), edge(profile[0][0], 0)], { sides: staves }, color); // one that stands hides it
      } else {
        const wall = head ? profile : hollow(profile, thick).slice(0, -1);
        staved(builder, wall, { staves, seed }, color);
        const { flat } = joinersBench(builder, own, wood),
          chime = Math.min(0.03, high * 0.05);
        flat(roundOutline((profile[0][0] - thick * 0.4) * 2, (profile[0][0] - thick * 0.4) * 2, staves), 0.004, thick, {
          round: 1,
          tone: 0.7,
        });
        if (head) {
          flat(roundOutline((rimWide - 0.004) * 2, (rimWide - 0.004) * 2, staves), high - chime - thick, high - chime, {
            round: 1,
            tone: 0.86,
          });
          turned(
            builder,
            [
              [rimWide, high],
              [rimWide - thick * 0.7, high, 0.9],
              [rimWide - thick * 0.7, high - chime, 0.6],
            ],
            { sides: staves },
            color,
          );
        }
      }
    });
    if (detail < 2)
      within(into, 'iron', placed, builder => {
        for (const share of hoops) {
          const y = share * high,
            out = high * 0.004 + 0.002,
            low = Math.max(0.001, y - hoop / 2),
            top = Math.min(high - 0.001, y + hoop / 2),
            [under, over] = [radiusAt(profile, low), radiusAt(profile, top)],
            face = [
              [under + out, low],
              [over + out, top],
            ];
          turned(
            builder,
            detail ? face : [[under, low], face[0], ...face, face[1], [over, top]],
            { sides: detail ? staves : Math.max(16, staves) },
            C(iron),
          );
        }
      });
    if (own.full && !head && detail < 2)
      within(into, 'cloth', placed, builder => {
        const y = Math.max(thick * 2, high * own.full);
        turned(builder, [[radiusAt(profile, y) - thick * 0.9, y], [0, y]], { sides: staves }, C(own.drink)); // prettier-ignore
      });
    const joints = vesselJoints(placed, profile, thick, own.full * high),
      across = profile.at(-1)[0] * 2;
    return head && !lying ? { ...joints, top: standAt(own, [0, high, 0], across, across) } : joints;
  },
);

/** A bail: a hoop from one side of a rim over to the other, to carry or hang it by. It stands on a `rim`. Joint: `grip`. */
export const bail = definePart(
  'bail',
  {
    wide: [null, 0.02, 4, 'm'],
    rise: [0.16, 0, 2, 'm'],
    thick: [0.008, 0.001, 0.1, 'm'],
    lying: [false], // let down against the rim
    of: ['iron'],
    color: [HOOP_IRON],
  },
  (into, own) => {
    const { fits, rise, thick, lying, of, color, detail } = own,
      half = (own.wide ?? fits?.wide ?? 0.3) / 2,
      steps = detail ? 6 : 12,
      points = Array.from({ length: steps + 1 }, (_, i) => {
        const angle = (i / steps) * Math.PI,
          up = Math.sin(angle) * (lying ? half : rise);
        return [-Math.cos(angle) * half, lying ? 0.004 : up, lying ? up : 0];
      });
    if (detail < 2)
      within(into, of, own, builder =>
        bentRod(builder, points, { thick, across: lying ? [0, 1, 0] : [0, 0, 1], sides: detail ? 4 : 6, sunk: true }, C(color)),
      );
    return { grip: standAt(own, points[steps >> 1]) };
  },
);
