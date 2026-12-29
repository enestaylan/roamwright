/**
 * A sheet of paper, card or canvas with something on it: a plan of a building, a page of words, a sketch of a head or a pot, blocks of colour, a hill
 * against a sky, a poster, a notice that can be read. What is on it comes from its seed, so a wall of them has no two alike.
 *
 * ```js
 * import { drawnSheet } from 'roamwright/geometry/props/drawn-sheet.js';
 *
 * drawnSheet(into, { wide: 0.84, high: 0.59, shows: 'plan' }); // pinned to a wall, its lower edge at the joint
 * drawnSheet(into, { wide: 0.6, high: 0.8, shows: 'fields', paper: 0xd8c7a0, inks: [0x8a3b2a, 0x274a5e, 0xd09a3a], lies: true });
 * drawnSheet(into, { text: 'Chess club\nThursday 17.30\nroom 104', paper: 0xf2e39a }); // a notice, its first row the largest
 * ```
 *
 * @level part
 * @need a drawing, a plan, a poster, a painting or a page of print for a wall, a table or a board, each another
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { arcOf, paintedLine } from './painted-line.js';
import { standAt, within } from './craft.js';
import { drawStudy } from './drawn-study.js';
import { writeShared } from './shared-corners.js';
import { strokesOf } from './stroke-letters.js';

const NOTICE = { top: 0.93, title: 0.12, body: 0.05, broad: 0.82, stroke: 0.15, run: { gap: 0.3 } }; // shares of a notice's height, and of its breadth
const LAYER = 0.0005; // metres between two strokes over each other: less, and across a large hall the depth buffer cannot tell them apart
const LAYERS = 11; // at the most, or what is drawn would stand off its sheet and into the next one over it
const CURLED = 0.012; // metres a sheet's free corner stands off what it is pinned to

// A pen that writes on a sheet: places as shares of its breadth and height, so that a sketch fits a page of any size.
function penOver(builder, { wide, high, lies, over }) {
  const at = ([u, v]) => (lies ? [(u - 0.5) * wide, (0.5 - v) * high] : [(u - 0.5) * wide, v * high]);
  let layer = 0;
  const liftOf = (isNext = true) => {
    if (isNext) layer++;
    return over + LAYER * Math.min(layer, LAYERS);
  };
  return {
    line: (points, color, broad = 0.003, closed = false) =>
      paintedLine(builder, points.map(at), { wide: broad, closed, lies, over: liftOf() }, color),
    // letters: they never cross, so all lie at one height
    write(strokes, color, broad) {
      const lift = liftOf();
      for (const points of strokes) paintedLine(builder, points.map(at), { wide: broad, closed: points.closed, lies, over: lift }, color);
    },
    // `isBeside`: it does not cross the one before it, and lies as high
    patch(points, color, isBeside = false) {
      const lift = liftOf(!isBeside || !layer),
        corners = points.map(at).map(([x, y]) => (lies ? [x, lift, y, 0, 1, 0, 1] : [x, y, lift, 0, 0, 1, 1])),
        middle = corners[0].map((_, axis) => corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length),
        triangles = corners.flatMap((_, i) => [corners.length, i, (i + 1) % corners.length]);
      writeShared(builder, [...corners, middle], triangles, color);
    },
  };
}

const oval = (u, v, wide, high, points = 14) =>
  Array.from({ length: points }, (_, i) => [
    u + Math.cos((i / points) * Math.PI * 2) * wide,
    v + Math.sin((i / points) * Math.PI * 2) * high,
  ]);

// What a poster has over its lines, on its one colour: a disc, bars, hills under a sun, rows of dots, or leaves that cross.
const box = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; // prettier-ignore
const MOTIFS = [
  (pen, one) => pen.patch(oval(0.5, 0.58, 0.28, 0.24, 22), one),
  (pen, one) => {
    for (let i = 0; i < 4; i++) pen.patch(box(0.12, 0.34 + i * 0.14, 0.88 - 0.16 * i, 0.42 + i * 0.14), one, i > 0);
  },
  (pen, one, two, chance) => {
    pen.patch(oval(0.3 + 0.4 * chance(), 0.74, 0.12, 0.09, 18), one);
    const peak = 0.3 + 0.3 * chance();
    pen.patch([[0, 0.3], [1, 0.3], [1, 0.42], [peak + 0.3, 0.6], [0, 0.36]], two); // prettier-ignore
    pen.patch([[0, 0.28], [1, 0.28], [1, 0.34], [peak, 0.5], [0, 0.44]], one); // prettier-ignore
  },
  (pen, one, two, chance) => {
    let drawn = 0;
    for (let row = 0; row < 5; row++)
      for (let column = 0; column < 4; column++)
        if (chance() < 0.8)
          pen.patch(oval(0.2 + column * 0.2, 0.36 + row * 0.12, 0.066, 0.044, 12), chance() < 0.25 ? two : one, drawn++ > 0);
  },
  (pen, one, two) => {
    for (let i = 0; i < 5; i++) pen.patch(oval(0.26 + i * 0.12, 0.44 + (i % 2) * 0.16 + i * 0.03, 0.055, 0.15, 14), i % 2 ? two : one);
  },
];

/** @type {Object<string, (pen: object, inks: number[][], chance: () => number, shape: { ratio: number }) => void>} What a sheet can show. */
const SHOWS = {
  // rooms cut out of an outline by walls, each with a door's swing
  plan(pen, [ink], chance) {
    const [left, right, low, high] = [0.12, 0.72 + chance() * 0.12, 0.16, 0.86];
    pen.line(
      [
        [left, low],
        [right, low],
        [right, high],
        [left, high],
      ],
      ink,
      0.006,
      true,
    );
    const cut = (x0, y0, x1, y1, deep) => {
      if (!deep || (x1 - x0) * (y1 - y0) < 0.03) return;
      const share = 0.35 + 0.3 * chance();
      if (x1 - x0 > y1 - y0) {
        const x = x0 + (x1 - x0) * share;
        pen.line(
          [
            [x, y0],
            [x, y1 - 0.09],
          ],
          ink,
          0.004,
        );
        pen.line(arcOf(0.08, { middle: [x, y1], from: -Math.PI / 2, to: 0, each: 0.4 }), ink, 0.0015);
        cut(x0, y0, x, y1, deep - 1);
        cut(x, y0, x1, y1, deep - 1);
      } else {
        const y = y0 + (y1 - y0) * share;
        pen.line(
          [
            [x0, y],
            [x1 - 0.07, y],
          ],
          ink,
          0.004,
        );
        cut(x0, y0, x1, y, deep - 1);
        cut(x0, y, x1, y1, deep - 1);
      }
    };
    cut(left, low, right, high, 4);
    for (let i = 0; i < 5; i++)
      pen.line(
        [
          [right + 0.04, 0.2 + i * 0.03],
          [0.96 - 0.05 * chance(), 0.2 + i * 0.03],
        ],
        ink,
        0.0015,
      );
    pen.line(
      [
        [left, low - 0.05],
        [right, low - 0.05],
      ],
      ink,
      0.0015,
    );
  },
  words(pen, [ink], chance) {
    pen.line(
      [
        [0.12, 0.9],
        [0.5 + 0.35 * chance(), 0.9],
      ],
      ink,
      0.009,
    );
    for (let v = 0.8; v > 0.1; v -= 0.045)
      if (chance() > 0.12)
        pen.line(
          [
            [0.12, v],
            [0.6 + 0.28 * chance(), v],
          ],
          ink,
          0.0022,
        );
  },
  sketch(pen, [ink], chance, { ratio }) {
    const u = 0.5 + 0.06 * (chance() - 0.5),
      sway = () => 0.01 * (chance() - 0.5);
    if (chance() < 0.5) {
      // a head on its neck and shoulders, gone over twice
      for (let i = 0; i < 2; i++) pen.line(oval(u + sway(), 0.62 + sway(), 0.15 / Math.max(0.7, ratio), 0.19), ink, 0.0026, true);
      pen.line(
        [
          [u - 0.06, 0.45],
          [u - 0.07, 0.36],
          [u - 0.26, 0.28],
          [u - 0.31, 0.12],
        ],
        ink,
        0.003,
      );
      pen.line(
        [
          [u + 0.06, 0.45],
          [u + 0.07, 0.36],
          [u + 0.26, 0.28],
          [u + 0.31, 0.12],
        ],
        ink,
        0.003,
      );
      pen.line(
        [
          [u, 0.68],
          [u + 0.015, 0.59],
          [u - 0.012, 0.585],
        ],
        ink,
        0.002,
      );
      pen.line(
        [
          [u - 0.04, 0.53],
          [u, 0.522],
          [u + 0.04, 0.53],
        ],
        ink,
        0.002,
      );
      for (const side of [-1, 1])
        pen.line(
          [
            [u + side * 0.09, 0.66],
            [u + side * 0.055, 0.672],
            [u + side * 0.025, 0.66],
          ],
          ink,
          0.002,
        );
    } else {
      // a pot with its shadow
      const wide = [0.09, 0.19, 0.22, 0.15, 0.07, 0.1],
        side = way => wide.map((half, i) => [u + way * half, 0.2 + i * 0.12]);
      pen.line([...side(-1), ...side(1).reverse()], ink, 0.003, true);
      for (let i = 0; i < 9; i++)
        pen.line(
          [
            [u + 0.05 + i * 0.012, 0.3 + i * 0.03],
            [u + 0.13 + i * 0.006, 0.26 + i * 0.045],
          ],
          ink,
          0.0016,
        );
    }
  },
  fields(pen, inks, chance) {
    const count = 3 + Math.floor(chance() * 4);
    for (let i = 0; i < count; i++) {
      const [u, v, wide, high] = [0.08 + chance() * 0.45, 0.08 + chance() * 0.45, 0.15 + chance() * 0.32, 0.12 + chance() * 0.34],
        slant = 0.08 * (chance() - 0.5);
      if (chance() < 0.25) pen.patch(oval(u + wide / 2, v + high / 2, wide / 2, high / 2, 20), inks[i % inks.length]);
      else
        pen.patch(
          [
            [u, v],
            [u + wide, v + slant],
            [u + wide - slant, v + high],
            [u, v + high],
          ],
          inks[i % inks.length],
        );
    }
  },
  land(pen, inks, chance) {
    const [sky, far, near] = [inks[0], inks[1 % inks.length], inks[2 % inks.length]];
    pen.patch(
      [
        [0.03, 0.03],
        [0.97, 0.03],
        [0.97, 0.97],
        [0.03, 0.97],
      ],
      sky,
    );
    for (const [height, ink] of [
      [0.5, far],
      [0.3, near],
    ]) {
      const rises = 0.1 * chance(),
        bend = i => height + rises * Math.sin(i * 0.9 + height * 20) + 0.02 * chance(),
        line = Array.from({ length: 9 }, (_, i) => [0.03 + (0.94 * i) / 8, bend(i)]);
      for (let i = 0; i < 8; i++) pen.patch([[line[i][0], 0.03], [line[i + 1][0], 0.03], line[i + 1], line[i]], ink);
    }
  },
  poster(pen, inks, chance) {
    const main = inks[Math.floor(chance() * inks.length)],
      second = inks[(inks.indexOf(main) + 1) % inks.length];
    pen.patch(
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      main,
    );
    const third = inks[(inks.indexOf(main) + 2) % inks.length];
    MOTIFS[Math.floor(chance() * MOTIFS.length)](pen, second, third, chance);
    for (const [v, broad] of [
      [0.2, 0.02],
      [0.13, 0.006],
      [0.09, 0.006],
    ])
      pen.line(
        [
          [0.12, v],
          [0.55 + 0.3 * chance(), v],
        ],
        second,
        broad,
      );
  },
  // the days across and the hours down, some of its fields taken
  timetable(pen, inks, chance) {
    const [columns, rows] = [5, 9],
      [left, right, low, high] = [0.14, 0.94, 0.08, 0.8],
      [across, down] = [(right - left) / columns, (high - low) / rows],
      own = [0, 1, 2].map(i => inks[1 + ((i + Math.floor(chance() * 3)) % Math.max(1, inks.length - 1))].map(value => 0.45 + 0.55 * value));
    pen.line([[0.14, 0.92], [0.5 + 0.3 * chance(), 0.92]], inks[0], 0.007); // prettier-ignore
    pen.line([[0.14, 0.87], [0.4 + 0.2 * chance(), 0.87]], inks[0], 0.003); // prettier-ignore
    for (let column = 0; column < columns; column++)
      for (let row = 0; row < rows; row++) {
        if (chance() > 0.42 || row === 4) continue; // nobody teaches at noon
        const [x, y] = [left + column * across, low + row * down];
        pen.patch([[x, y], [x + across, y], [x + across, y + down], [x, y + down]], own[Math.floor(chance() * own.length)]); // prettier-ignore
      }
    for (let i = 0; i <= columns; i++) pen.line([[left + i * across, low], [left + i * across, high]], inks[0], 0.0008); // prettier-ignore
    for (let i = 0; i <= rows; i++) {
      pen.line([[left, low + i * down], [right, low + i * down]], inks[0], 0.0008); // prettier-ignore
      if (i < rows) pen.line([[0.05, low + (i + 0.5) * down], [0.115, low + (i + 0.5) * down]], inks[0], 0.0025); // prettier-ignore
    }
  },
  study: drawStudy,
  blank() {},
};

// A notice: its first row large, each other as long as it is at one height, and small print under them.
function writeNotice(pen, inks, chance, { text, ratio, high: sheetHigh }) {
  const rows = text.split('\n').map(row => strokesOf(row, NOTICE.run)),
    main = inks[1 + Math.floor(chance() * (inks.length - 1))] ?? inks[0],
    fit = (row, most) => Math.min(most, (NOTICE.broad * ratio) / Math.max(0.1, row.wide)), // as shares of the sheet's height
    [title, ...others] = rows,
    body = others.reduce((least, row) => fit(row, least), NOTICE.body);
  let foot = NOTICE.top;
  rows.forEach((row, i) => {
    const high = i ? body : fit(title, NOTICE.title);
    foot -= high * (i ? 1.75 : 1);
    pen.write(
      row.strokes.map(points => Object.assign(points.map(([x, y]) => [0.5 + ((x - row.wide / 2) * high) / ratio, foot + y * high]), { closed: points.closed })), // prettier-ignore
      i ? inks[0] : main,
      high * sheetHigh * NOTICE.stroke,
    );
  });
  for (let v = foot - 0.07; v > 0.1; v -= 0.04) pen.line([[0.12, v], [0.66 + 0.2 * chance(), v]], inks[0], 0.0016); // prettier-ignore
}

/** The names `shows` takes. */
export const SHEET_SHOWS = Object.freeze(Object.keys(SHOWS));

/** The sheet. Hung, its lower edge stands on the joint and it looks to +z; `lies`, it lies on it. Joint: `face`, its middle. */
export const drawnSheet = definePart(
  'drawnSheet',
  {
    wide: [0.42, 0.03, 20, 'm'],
    high: [0.594, 0.03, 20, 'm'],
    shows: ['plan'], // or 'words', 'sketch', 'fields', 'land', 'poster', 'timetable', 'study', 'blank'; a list, and its seed picks
    titles: [null], // of studies, of which its seed picks one
    text: [null], // what is written on it, rows parted by \n, in place of what it shows
    paper: [0xf3f0e6],
    inks: [[0x23262b, 0x9c3b2c, 0x2d5570, 0xc9952f]], // or several such lists, of which its seed picks one
    lies: [false],
    over: [0.0015, 0, 0.2, 'm'], // off what it is pinned to
    curls: [0.4, 0, 1], // how far its lower corners have come away
  },
  (into, own) => {
    const { wide, high, shows, text, titles, paper, inks, lies, over, curls, seed, detail } = own,
      chance = mulberry32(seed),
      picked = [shows].flat()[Math.floor(chance() * [shows].flat().length)],
      sheet = C(paper);
    if (!SHOWS[picked]) throw new Error(`A sheet shows ${SHEET_SHOWS.join(', ')}, not "${picked}"`);
    within(into, 'cloth', own, builder => {
      const lift = lies || detail || picked === 'poster' ? 0 : curls * CURLED * chance(),
        corner = (x, y, up) => (lies ? [x, over + up, -y, 0, 1, 0, 1] : [x, y, over + up, 0, 0, 1, 1]),
        [low, top] = lies ? [-high / 2, high / 2] : [0, high],
        fold = low + high * 0.06; // only its lowest edge curls, so that what is drawn on it lies flat
      writeShared(
        builder,
        [
          corner(-wide / 2, low, lift),
          corner(wide / 2, low, lift * chance()),
          corner(wide / 2, fold, 0),
          corner(-wide / 2, fold, 0),
          corner(wide / 2, top, 0),
          corner(-wide / 2, top, 0),
        ],
        [0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5],
        sheet,
      );
      if (detail < 2) {
        const pen = penOver(builder, { wide, high, lies, over }),
          colours = (Array.isArray(inks[0]) ? inks[seed % inks.length] : inks).map(ink => C(ink)),
          ratio = wide / high;
        if (text && !detail) writeNotice(pen, colours, chance, { text, ratio, high });
        else
          SHOWS[text ? 'words' : picked](pen, colours, chance, {
            ratio,
            high,
            title: detail ? null : titles?.[Math.floor(chance() * titles.length)],
          });
      }
    });
    return { face: standAt(own, lies ? [0, over, 0] : [0, high / 2, over], wide, lies ? high : undefined, { high }) };
  },
);
