/**
 * A board with what people have pinned to it: sheets of many sizes, a little askew, over each other's edges where it is full. In a frame on a wall, behind
 * glass, or out of doors on two posts under a little roof.
 *
 * ```js
 * import { noticeBoard } from 'roamwright/geometry/props/notice-parts.js';
 *
 * noticeBoard(into, { wide: 2.4, high: 1.56, full: 1, sizes: [[0.594, 0.841], [0.42, 0.594]] }); // fill down to the smaller format
 * noticeBoard(into, { wide: 2.4, full: 0.9 }); // a corridor's, in term time
 * noticeBoard(into, { wide: 1.9, stands: true, both: true }); // in the middle of a hall, read from both its sides
 * noticeBoard(into, { wide: 1.2, stands: true, roofed: true, surface: 0x4a3626, shows: ['words'] }); // a village's
 * ```
 *
 * @level part
 * @need a notice board with its papers, in a corridor, at a gate, a harbour or a village green
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { drawnSheet } from './drawn-sheet.js';
import { timber } from './timber.js';

const OVER = 0.0075, // metres one sheet hangs over the next, with all that is drawn on that
  CROSS = 0.012, // metres apart at which two that hang askew may cross
  BACK = 0.018, // metres of the board itself
  LEAST_NOTICE = 0.05, // square metres of a sheet that is written on to be read
  ASKEW = 0.035; // radians a sheet may hang from upright

// Where the sheets hang: columns filled from the top, each as wide as its widest sheet.
function pinned(wide, high, full, sizes, chance) {
  const places = [],
    gap = 0.03,
    formats =
      full === 1 &&
      sizes.flatMap(([w, h]) => [
        [w, h],
        [h, w],
      ]);
  let x = gap;
  while (x < wide - 0.12) {
    let y = high - gap - 0.03 * chance(),
      broad = 0;
    const fits = ([a, b]) => x + a <= wide - gap / 2 && y - b >= gap / 2;
    while (y > 0.16) {
      const [w, h] = sizes[Math.floor(chance() * sizes.length)],
        lies = chance() < 0.2;
      let paper = lies ? [h, w] : [w, h];
      if (!fits(paper)) {
        // Where every space is wanted, try the other formats before leaving the foot of a column bare.
        if (full === 1) {
          paper = formats.find(fits);
          if (!paper) break;
        } else {
          y -= 0.1;
          continue;
        }
      }
      const [across, tall] = paper;
      if (chance() < full) {
        places.push({ x: x + across / 2 - wide / 2, y: y - tall, wide: across, high: tall });
        broad = Math.max(broad, across);
      }
      y -= tall + gap * (0.3 + chance());
    }
    x += (broad || 0.2) + gap * (0.4 + chance());
  }
  return places;
}

// Which sheets hang over others that they cross, turned a little as they are: each on the lowest level that none of those has.
function heaped(sheets) {
  const done = [];
  for (const sheet of sheets) {
    const isNear = (at, long, other, itsLong) => at < other + itsLong + CROSS && other < at + long + CROSS,
      taken = done
        .filter(
          ({ x, y, wide, high }) =>
            isNear(x - wide / 2, wide, sheet.x - sheet.wide / 2, sheet.wide) && isNear(y, high, sheet.y, sheet.high),
        )
        .map(({ level }) => level);
    let level = 0;
    while (taken.includes(level)) level++;
    done.push({ ...sheet, level });
  }
  return done;
}

/** The board. On a wall its joint is under its lower edge, the wall behind it; on posts, on the ground. Joints: `face`, the middle of its surface, `sheets`, the middle of each paper. */
export const noticeBoard = definePart(
  'noticeBoard',
  {
    wide: [1.8, 0.2, 30, 'm'],
    high: [1.1, 0.2, 6, 'm'],
    up: [null, 0, 6, 'm'], // its lower edge over the joint; null, 0.95 on posts and 0 on a wall
    surface: [0xa8835a], // cork; felt 0x2f4a6a, boards 0x6a4f36
    frame: [0x8f9497],
    pane: [0xdfe8e6], // the glass before it, where it is glazed
    of: ['iron'], // its frame's stuff; 'wood'
    rim: [0.035, 0, 0.3, 'm'],
    glazed: [false], // behind panes that slide
    stands: [false], // on two posts out of doors
    both: [false], // hung on both its sides, as one stands in the middle of a hall
    roofed: [false],
    roof: [0x6a3a2c],
    heading: [null], // the colour of a strip along its upper edge, for a name; null for none
    full: [0.7, 0, 1],
    sizes: [
      [
        [0.21, 0.297],
        [0.21, 0.297],
        [0.297, 0.42],
        [0.148, 0.21],
        [0.42, 0.594],
      ],
    ], // of the sheets, metres
    artSeed: drawnSheet.takes.artSeed,
    shows: [['words', 'words', 'poster', 'fields', 'plan']],
    texts: [[]], // notices to be read, rows parted by \n, each on a sheet of its own; the other sheets show something
    papers: [[0xf3f0e6, 0xf3f0e6, 0xf2e39a, 0xbfd9e6, 0xf0c3b4]],
    pins: [[0xb03a2e, 0x2f5f9a, 0xd8b23a]],
  },
  (into, own) => {
    const {
        wide,
        high,
        surface,
        frame,
        of,
        rim,
        glazed,
        stands,
        both,
        roofed,
        roof,
        heading,
        full,
        sizes,
        shows,
        texts,
        papers,
        pins,
        seed,
        detail,
      } = own,
      up = own.up ?? (stands ? 0.95 : 0),
      chance = mulberry32(seed),
      strip = heading === null ? 0 : 0.12,
      [inWide, inHigh] = [wide - rim * 2, high - rim * 2 - strip],
      z = stands ? 0 : BACK / 2 + 0.005,
      front = z + BACK / 2,
      rimAt = both ? z : z + 0.012; // a frame seen from both sides stands out on both
    within(into, 'cloth', own, builder => {
      builder.box(0, up + rim * 0.5, z, wide - rim, high - rim, BACK, C(surface));
      if (strip) builder.box(0, up + high - rim - strip, front + 0.002, inWide, strip, 0.006, C(heading));
    });
    within(into, of, own, builder => {
      const color = C(frame),
        stick = (from, to, broad, thick, across) =>
          timber(builder, from, to, { wide: broad, thick, across, ease: detail ? 0 : 0.003, step: Infinity }, color);
      for (const s of rim ? [-1, 1] : []) {
        const x = (s * (wide - rim)) / 2,
          y = up + high / 2 + (s * (high - rim)) / 2;
        stick([x, up, rimAt], [x, up + high, rimAt], rim, BACK + 0.026, [1, 0, 0]);
        stick([-wide / 2 + rim, y, rimAt], [wide / 2 - rim, y, rimAt], rim, BACK + 0.026, [0, 1, 0]);
      }
      if (stands)
        for (const s of [-1, 1])
          stick([(s * (wide + 0.09)) / 2, 0, z], [(s * (wide + 0.09)) / 2, up + high + 0.1, z], 0.09, 0.09, [1, 0, 0]);
      if (glazed) for (const x of [0]) stick([x, up + rim, front + 0.03], [x, up + high - rim, front + 0.03], 0.03, 0.012, [1, 0, 0]);
    });
    if (roofed)
      within(into, 'wood', own, builder => {
        const top = up + high + 0.34,
          half = 0.36;
        for (const s of [-1, 1])
          for (let i = 0; i < 3; i++) {
            const at = share => [top - 0.26 * share, s * half * share],
              [y0, z0] = at(i / 3),
              [y1, z1] = at((i + 1.12) / 3);
            timber(
              builder,
              [-wide / 2 - 0.22, (y0 + y1) / 2 + (2 - i) * 0.006, z + (z0 + z1) / 2],
              [wide / 2 + 0.22, (y0 + y1) / 2 + (2 - i) * 0.006, z + (z0 + z1) / 2],
              { wide: Math.hypot(y1 - y0, z1 - z0), thick: 0.018, across: [0, y0 - y1, z0 - z1], seed: seed + i, tones: [0.9, 1] },
              C(roof),
            );
          }
      });
    const sheets = [],
      unread = [...texts];
    for (const side of detail > 1 ? [] : both ? [1, -1] : [1])
      for (const { x, y, level, ...size } of heaped(pinned(inWide, inHigh, full, sizes, chance))) {
        const text = size.wide * size.high >= LEAST_NOTICE ? (unread.splice(Math.floor(chance() * unread.length), 1)[0] ?? null) : null;
        const off = BACK / 2 + 0.001 + OVER * level,
          turned = standAt(own, [side * x, up + rim + y, z + side * off], undefined, undefined, { turn: side < 0 ? Math.PI : 0 }).at;
        turned.multiply(
          turned
            .clone()
            .identity()
            .makeRotationZ((chance() - 0.5) * 2 * ASKEW),
        );
        const { face } = drawnSheet(into, {
          artSeed: own.artSeed,
          ...size,
          at: turned,
          bone: own.bone,
          shows,
          text,
          paper: papers[Math.floor(chance() * papers.length)],
          seed: Math.floor(chance() * 1e6),
          detail,
        });
        sheets.push(face);
        if (!detail)
          within(into, 'polished', { ...own, at: turned }, builder =>
            builder.box(0, size.high - 0.022, 0.004, 0.012, 0.012, 0.008, C(pins[Math.floor(chance() * pins.length)])),
          );
      }
    if (glazed) within(into, 'clear', own, builder => builder.box(0, up + rim, front + 0.03, inWide, high - rim * 2, 0.005, C(own.pane)));
    return { face: standAt(own, [0, up + high / 2, front], inWide, undefined, { high: inHigh }), sheets };
  },
);
