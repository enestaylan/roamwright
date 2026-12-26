/**
 * What is written and read: books shut, open and in a row, scrolls, papers and quills. Each lies or stands at its joint, its front to +z.
 *
 * ```js
 * import { bookRow, quills } from 'roamwright/geometry/props/book-parts.js';
 *
 * quills(into, { count: 3, long: 0.3, feather: 0x1c1c24 }); // a crow's
 * bookRow(into, { wide: 0.8 });
 * ```
 *
 * @level part
 * @need books on a shelf of my own, a scroll, papers, a bunch of feathers
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { BEHIND, OVER, standAt, standing, UNDER, within } from './craft.js';
import { writeShared } from './shared-corners.js';
import { flatPiece, timber } from './timber.js';
import { turned } from './turned.js';

const ON_A_SHELF = [...UNDER, ...BEHIND], // of a book that stands there nothing is seen from below or behind
  PAPER = 0xcdbf98,
  LEATHERS = [0x4a2a22, 0x2c3a30, 0x5a4a2a, 0x3a2e44, 0x6a3a22, 0x2a2a30],
  // where a lying book's own axes point once it stands with its spine to the front
  STOOD_UP = [new Vector3(0, 0, -1), new Vector3(-1, 0, 0), new Vector3(0, 1, 0)];

/**
 * A bound book lying shut, its spine to -x, or standing with its spine to the front. Joint: `top`.
 */
export const book = definePart(
  'book',
  {
    wide: [0.17, 0.02, 1.5, 'm'], // from the spine to the edge of its pages
    long: [0.24, 0.03, 2, 'm'],
    thick: [0.045, 0.004, 0.6, 'm'],
    upright: [false],
    clasps: [0, 0, 4],
    corners: [false], // metal at the corners of its covers
    leather: [LEATHERS[0]],
    paper: [PAPER],
    metal: [0x9a7a3c],
  },
  (into, own) => {
    const { wide, long, thick, upright, clasps, corners, leather, paper, metal, detail } = own,
      cover = Math.min(0.006, thick * 0.12),
      // upright, it is turned about its spine: what was its length is its height, and what was its thickness its breadth
      placed = upright
        ? { ...own, at: standAt(own, [0, 0, 0]).at.multiply(new Matrix4().makeBasis(...STOOD_UP).setPosition(thick / 2, long / 2, 0)) }
        : own;
    within(into, 'cloth', placed, builder => {
      const skin = C(leather),
        board = (from, to, w, t, more) => timber(builder, from, to, { wide: w, thick: t, ease: 0, step: 1, end: 1, ...more }, skin);
      // the back is on their edge, and the pages between them; near, a cover is seen to stand out a little over those
      for (const [y, inward] of [
        [cover / 2, OVER],
        [thick - cover / 2, UNDER],
      ])
        board([0, y, -long / 2], [0, y, long / 2], wide, cover, { across: [1, 0, 0], against: [[-1, 0, 0], ...(detail ? inward : [])] });
      board([-wide / 2, thick / 2, -long / 2], [-wide / 2, thick / 2, long / 2], thick * 1.02, 0.007, {
        across: [0, 1, 0],
        ease: detail ? 0 : 0.003,
        against: [[1, 0, 0]],
      });
      timber(
        builder,
        [0.002, thick / 2, -long / 2 + 0.005],
        [0.002, thick / 2, long / 2 - 0.005],
        {
          wide: wide - 0.012,
          thick: thick - cover * 2,
          across: [1, 0, 0],
          ease: 0,
          step: 1,
          end: 0.92,
          against: [...OVER, ...UNDER, [-1, 0, 0]],
        },
        C(paper),
      );
    });
    if (clasps || corners)
      within(into, 'iron', placed, builder => {
        const brass = C(metal),
          bit = (from, to, w, t, across) => timber(builder, from, to, { wide: w, thick: t, across, ease: 0, step: 1, end: 1 }, brass);
        for (let i = 0; i < clasps; i++) {
          const z = ((i + 0.5) / clasps - 0.5) * long;
          bit([wide / 2 + 0.001, 0, z], [wide / 2 + 0.001, thick, z], 0.018, 0.003, [0, 0, 1]);
        }
        if (corners)
          for (const x of [-1, 1])
            for (const z of [-1, 1])
              for (const y of [-0.0008, thick + 0.0008])
                bit(
                  [x * (wide / 2 - 0.016), y, z * long * 0.5],
                  [x * (wide / 2 - 0.016), y, z * (long * 0.5 - 0.032)],
                  0.032,
                  0.002,
                  [1, 0, 0],
                );
      });
    return { top: upright ? standAt(own, [0, long, 0], thick, wide) : standAt(own, [0, thick, 0], wide, long) };
  },
);

/** Books side by side on a shelf, some leaning, some laid flat. They stand on a joint as wide as the shelf. Joint: `top` of the row. */
export const bookRow = definePart(
  'bookRow',
  {
    wide: [null, 0.05, 6, 'm'],
    deep: [null, 0.05, 1, 'm'],
    high: [null, 0.08, 1, 'm'], // the room over the shelf
    full: [0.92, 0, 1], // how much of the shelf they fill
    leathers: [LEATHERS],
    paper: [PAPER],
    stamp: [null], // the color of a mark on most spines, none if not said
  },
  (into, own) => {
    const { fits, full, leathers, paper, stamp, seed, detail } = own,
      wide = own.wide ?? fits?.wide ?? 0.8,
      deep = Math.min(0.22, (own.deep ?? fits?.deep ?? 0.24) - 0.01),
      room = Math.min(0.42, own.high ?? fits?.high ?? 0.34) - 0.03,
      front = (fits?.deep ?? deep) / 2 - 0.015,
      chance = mulberry32(seed),
      pages = C(paper),
      end = -wide / 2 + wide * full;
    within(into, 'cloth', own, builder => {
      let x = -wide / 2 + 0.005;
      if (detail > 1) {
        timber(
          builder,
          [x, room * 0.4, front - deep / 2],
          [end, room * 0.4, front - deep / 2],
          { wide: deep, thick: room * 0.8, ease: 0, step: 1 },
          C(leathers[0]),
        );
        return;
      }
      const lay = (from, to, shape) =>
        timber(builder, from, to, { ease: detail ? 0 : 0.004, step: 1, end: pages, ...shape }, C(pickR(chance, leathers), 0.25, chance));
      while (x < end - 0.03) {
        const thick = 0.022 + 0.04 * chance() ** 2 * 1.4,
          tall = room * (0.62 + 0.38 * chance()),
          back = deep * (0.72 + 0.28 * chance()),
          which = chance();
        if (which < 0.05 && x + tall < end) {
          for (let i = 0, y = 0; i < 3 && y < room - 0.08; i++, y += 0.045)
            lay([x + 0.004 * i, y + 0.021, front - back / 2], [x + tall - 0.012 * i, y + 0.021, front - back / 2], {
              wide: back,
              thick: 0.042,
              against: BEHIND,
            });
          x += tall + 0.01;
          continue;
        }
        const lean = which > 0.94 ? 0.16 : 0;
        if (x + thick + lean * tall > end) break;
        const middle = x + thick / 2 + lean * tall;
        lay([middle, 0.001, front - back / 2], [middle - lean * tall, tall, front - back / 2], {
          wide: thick,
          thick: back,
          against: ON_A_SHELF,
        });
        if (stamp !== null && chance() < 0.7) {
          const low = tall * 0.52,
            high = tall * 0.72,
            mark = [
              [-1, low],
              [1, low],
              [1, high],
              [-1, high],
            ].map(([side, y]) => [middle - lean * y + side * 0.0045, y, front + 0.001, 0, 0, 1, 1]);
          writeShared(builder, mark, [0, 1, 2, 0, 2, 3], C(stamp));
        }
        x += thick + lean * tall + 0.0015;
        if (chance() < 0.05) x += 0.05 + 0.08 * chance(); // one is out
      }
    });
    return { top: standAt(own, [0, room, 0], wide, deep) };
  },
);

/** A book lying open: two banks of pages that fall away to the sides, with lines of writing. Joint: `top`. */
export const openBook = definePart(
  'openBook',
  {
    wide: [0.36, 0.05, 2, 'm'], // both pages
    long: [0.25, 0.04, 2, 'm'],
    thick: [0.04, 0.004, 0.5, 'm'],
    lines: [9, 0, 40], // of writing on each page
    leather: [LEATHERS[0]],
    paper: [PAPER],
    ink: [0x2a221a],
    gilt: [null], // the outer edge of its pages, where that is gilded
    corners: [null], // the metal its cover's corners are bound with, where they are
  },
  (into, own) => {
    const { wide, long, thick, lines, leather, paper, ink, gilt, corners, detail, seed } = own,
      half = wide / 2,
      cover = 0.005,
      chance = mulberry32(seed),
      // how high the page lies, from the fold to its edge
      page = share => cover + thick * (0.5 + 0.5 * Math.sin(Math.min(1, share * 2.6) * (Math.PI / 2)) - 0.4 * share);
    within(into, 'cloth', own, builder => {
      for (const side of [-1, 1]) {
        timber(
          builder,
          [side * half * 0.51, cover / 2, -long / 2 - 0.006],
          [side * half * 0.51, cover / 2, long / 2 + 0.006],
          { wide: half * 1.04, thick: cover, across: [1, 0, 0], step: 1, end: 1 },
          C(leather),
        );
        pageBank(builder, side * half, long, page, detail ? 3 : 8, C(paper));
        // a plate `size` metres wide and as high as `high`, its middle at x, from one z to another
        const plate = (x, low, high, size, from, to, color) =>
          timber(builder, [side * x, (low + high) / 2, from], [side * x, (low + high) / 2, to], { wide: size, thick: high - low, across: [1, 0, 0], step: 1, end: 1 }, C(color)); // prettier-ignore
        if (gilt !== null) plate(half, cover, page(1) - 0.001, 0.002, -long / 2 + 0.001, long / 2 - 0.001, gilt);
        if (corners !== null)
          for (const end of [-1, 1]) {
            const [near, far] = [(end * long) / 2 - end * 0.018, (end * long) / 2 + end * 0.009];
            plate(half * 1.03 - 0.01, -0.0015, cover + 0.0025, 0.027, Math.min(near, far), Math.max(near, far), corners);
          }
        const written = (from, to, z) => {
          const across = share => [side * half * share, page(share) + 0.0004, z],
            line = { wide: 0.004, thick: 0.0006, ease: 0, step: 1 };
          timber(builder, across(from), across(0.45), line, C(ink));
          timber(builder, across(0.45), across(to), line, C(ink));
        };
        for (let i = 0; i < (detail ? 0 : lines); i++)
          written(0.16, 0.86 - (chance() < 0.25 ? 0.3 * chance() : 0), long * (-0.4 + (0.8 * i) / Math.max(1, lines - 1)));
      }
    });
    return { top: standAt(own, [0, thick, 0], wide, long) };
  },
);

// The pages on one side of an open book as one body: the page on top, curved, and the edges of those under it. `reach` is how far it goes
// along x, to either side.
function pageBank(builder, reach, long, page, steps, color) {
  const corners = [],
    triangles = [],
    front = reach > 0,
    quad = (a, b, c, d) => (front ? triangles.push(a, b, c, a, c, d) : triangles.push(a, c, b, a, d, c));
  for (let i = 0; i <= steps; i++) {
    const share = i / steps,
      y = page(share),
      slope = (page(Math.min(1, share + 0.02)) - page(Math.max(0, share - 0.02))) / (reach * (share > 0.98 || share < 0.02 ? 0.02 : 0.04)),
      flat = Math.hypot(slope, 1),
      shade = 0.82 + 0.18 * Math.min(1, share * 6); // dark in the fold
    for (const s of [-1, 1]) corners.push([reach * share, y, (s * long) / 2, -slope / flat, 1 / flat, 0, shade]);
    for (const s of [-1, 1])
      for (const [height, tone] of [
        [y, 0.92],
        [0.004, 0.72],
      ])
        corners.push([reach * share, height, (s * long) / 2, 0, 0, s, tone]);
    if (!i) continue;
    const at = i * 6,
      was = at - 6;
    quad(was, was + 1, at + 1, at);
    quad(was + 2, at + 2, at + 3, was + 3);
    quad(was + 5, at + 5, at + 4, was + 4);
  }
  const edge = corners.length,
    side = Math.sign(reach);
  for (const [y, tone] of [
    [page(1), 0.9],
    [0.004, 0.7],
  ])
    for (const s of [-1, 1]) corners.push([reach, y, (s * long) / 2, side, 0, 0, tone]);
  quad(edge, edge + 1, edge + 3, edge + 2);
  writeShared(builder, corners, triangles, color);
}

/** A scroll rolled up, along x, on a rod with a knob at each end or without. Joint: `top`. */
export const scroll = definePart(
  'scroll',
  {
    long: [0.3, 0.03, 3, 'm'],
    thick: [0.045, 0.005, 0.5, 'm'],
    knobs: [false],
    ends: [2, 1, 2], // how many of its ends are seen: 1, the one at +x, of a scroll in a rack
    ribbon: [null], // a ribbon's color, none if not said
    paper: [PAPER],
    wood: [0x5a3a24],
  },
  (into, own) => {
    const { long, thick, knobs, ends, ribbon, paper, wood, detail } = own,
      half = thick / 2,
      sides = detail ? 6 : 12,
      along = { ...own, at: standAt(own, [-long / 2, half, 0]).at.multiply(new Matrix4().makeRotationZ(-Math.PI / 2)) },
      // its turns show at its ends, near at hand
      rolled = detail
        ? [
            [0, 0.003, 0.5],
            [half, 0],
            [half, long],
            [0, long - 0.003, 0.5],
          ]
        : [
            [0, 0.004, 0.4],
            [half * 0.55, 0, 0.6],
            [half * 0.6, 0, 1.05],
            [half * 0.95, 0.001],
            [half, 0.004],
            [half, long - 0.004],
            [half * 0.95, long - 0.001],
            [half * 0.6, long, 1.05],
            [half * 0.55, long, 0.6],
            [0, long - 0.004, 0.4],
          ];
    within(into, 'cloth', along, builder => {
      turned(builder, ends > 1 ? rolled : rolled.slice(detail ? 1 : 4), { sides }, C(paper));
      if (ribbon !== null)
        turned(
          builder,
          [
            [half + 0.0012, long * 0.47],
            [half + 0.0012, long * 0.53],
          ],
          { sides },
          C(ribbon),
        );
    });
    if (knobs)
      within(into, 'wood', along, builder => {
        for (const [from, way] of [
          [0, -1],
          [long, 1],
        ]) {
          const rows = [
            [half * 0.3, 0],
            [half * 0.3, half * 0.7],
            [half * 0.62, half],
            [half * 0.5, half * 1.7],
            [0, half * 1.9],
          ].map(([radius, out]) => [radius, from + way * out]);
          turned(builder, way > 0 ? rows : rows.reverse(), { sides: 8 }, C(wood));
        }
      });
    return { top: standAt(own, [0, thick, 0], long, thick) };
  },
);

/** Loose sheets, one over another, each turned a little. Joint: `top`. */
export const papers = definePart(
  'papers',
  {
    wide: [0.22, 0.03, 2, 'm'],
    long: [0.3, 0.03, 2, 'm'],
    count: [5, 1, 40],
    strewn: [0.05, 0, 1, 'm'], // how far one lies from another
    paper: [PAPER],
  },
  (into, own) => {
    const { wide, long, count, strewn, paper, seed } = own,
      chance = mulberry32(seed);
    within(into, 'cloth', own, builder => {
      for (let i = 0; i < count; i++) {
        const turn = (chance() - 0.5) * (strewn ? 0.7 : 0.1),
          x = (chance() - 0.5) * 2 * strewn,
          z = (chance() - 0.5) * 2 * strewn,
          sin = Math.sin(turn),
          cos = Math.cos(turn),
          corners = [
            [-1, -1],
            [-1, 1],
            [1, 1],
            [1, -1],
          ].map(([a, b]) => [x + (a * wide * cos + b * long * sin) / 2, z + (b * long * cos - a * wide * sin) / 2]);
        flatPiece(builder, corners, { low: i * 0.0016, high: i * 0.0016 + 0.0013, ease: 0, tone: 0.9 + 0.2 * chance() }, C(paper));
      }
    });
    return { top: standAt(own, [0, count * 0.0016, 0], wide, long) };
  },
);

/** Quill pens stood in a well or a jar, each leaning its own way: the shaft, and its feather cut short at the grip. Joint: `top`. */
export const quills = definePart(
  'quills',
  {
    count: [1, 0, 12],
    long: [0.26, 0.05, 1, 'm'],
    broad: [0.024, 0.004, 0.2, 'm'], // across the feather
    lean: [0.35, 0, 1.2, 'radians'],
    feather: [0xd8d2c0],
  },
  (into, own) => {
    const { count, long, broad, lean, feather, seed, detail } = own,
      chance = mulberry32(seed),
      color = C(feather);
    for (let i = 0; i < count; i++) {
      const turn = standing(0, 0, 0, (i / count + 0.2 * chance()) * Math.PI * 2),
        // its own frame: z along the shaft, y through the flat of the feather
        frame = turn.multiply(new Matrix4().makeRotationX(lean * (0.7 + 0.3 * chance()) - Math.PI / 2)),
        at = own.at ? own.at.clone().multiply(frame) : frame;
      within(into, 'cloth', { ...own, at }, builder => {
        if (!detail) timber(builder, [0, 0, 0], [0, 0, long * 0.96], { wide: 0.0035, thick: 0.0035, ease: 0, step: 1 }, color);
        const vane = [
          [0.1, 0.32],
          [0.5, 0.42],
          [0.46, 0.8],
          [0.12, 1],
          [-0.3, 0.86],
          [-0.42, 0.4],
        ].map(([x, z]) => [x * broad, z * long]);
        flatPiece(builder, vane, { low: -0.0006, high: 0.0006, ease: 0, tone: 0.9 + 0.15 * chance() }, color);
      });
    }
    return { top: standAt(own, [0, long * Math.cos(lean), 0]) };
  },
);
