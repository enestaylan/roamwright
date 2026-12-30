/**
 * A sheet of paper, card or canvas with something on it: a plan of a building, a page of words, a sketch of a head or a pot, blocks of colour, a hill
 * against a sky, a poster, a notice that can be read. What is on it comes from its seed, so a wall of them has no two alike.
 *
 * ```js
 * import { drawnSheet } from 'roamwright/geometry/props/drawn-sheet.js';
 *
 * drawnSheet(into, { wide: 0.84, high: 0.59, shows: 'plan' }); // pinned to a wall, its lower edge at the joint
 * drawnSheet(into, { wide: 0.6, high: 0.8, shows: 'fields', paper: 0xd8c7a0, inks: [0x8a3b2a, 0x274a5e, 0xd09a3a], lies: true });
 * drawnSheet(into, { shows: 'figure', artSeed: 7, inks: [0x4b4040] }); // a charcoal study
 * drawnSheet(into, { wide: 0.9, high: 0.6, shows: ['elevation', 'axonometric'], lies: true }); // at a drawing office
 * drawnSheet(into, { shows: 'stillLife', paper: 0xe2d7c3, inks: [0x503a29, 0xc88a4c, 0x887459] }); // a kitchen print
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
  let layer = 0,
    told = null;
  const liftOf = (isNext = true) => {
    if (told !== null) return over + LAYER * told;
    if (isNext) layer++;
    return over + LAYER * Math.min(layer, LAYERS);
  };
  const line = (points, color, broad = 0.003, closed = false) =>
    paintedLine(builder, points.map(at), { wide: broad, closed, lies, over: liftOf() }, color);
  return {
    line,
    // what follows lies on this layer, up to LAYERS: for a sheet of many marks that knows which of them lie over which
    layer(count) {
      told = Math.min(count, LAYERS);
    },
    stroke: (x0, y0, x1, y1, color, broad) =>
      line(
        [
          [x0, y0],
          [x1, y1],
        ],
        color,
        broad,
      ),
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
  // An outline divided by partitions, with a door swing where the leaves open into a room.
  plan(pen, [ink], chance) {
    const left = 0.09 + chance() * 0.12,
      right = 0.69 + chance() * 0.12,
      low = 0.16,
      high = 0.69 + chance() * 0.21;
    pen.line(box(left, low, right, high), ink, 0.006, true);
    const cut = (x0, y0, x1, y1, deep) => {
      if (!deep || (x1 - x0) * (y1 - y0) < 0.03) return;
      const share = 0.35 + 0.3 * chance();
      if (x1 - x0 > y1 - y0) {
        const x = x0 + (x1 - x0) * share;
        pen.stroke(x, y0, x, y1 - 0.09, ink, 0.004);
        pen.line(arcOf(0.08, { middle: [x, y1], from: -Math.PI / 2, to: 0, each: 0.4 }), ink, 0.0015);
        cut(x0, y0, x, y1, deep - 1);
        cut(x, y0, x1, y1, deep - 1);
      } else {
        const y = y0 + (y1 - y0) * share;
        pen.stroke(x0, y, x1 - 0.07, y, ink, 0.004);
        cut(x0, y0, x1, y, deep - 1);
        cut(x0, y, x1, y1, deep - 1);
      }
    };
    cut(left, low, right, high, 2 + Math.floor(3 * chance()));
    for (let i = 0; i < 5; i++) {
      const y = 0.2 + i * 0.03;
      pen.stroke(right + 0.04, y, 0.96 - 0.05 * chance(), y, ink, 0.0015);
    }
    pen.stroke(left, low - 0.05, right, low - 0.05, ink, 0.0015);
  },
  words(pen, [ink], chance) {
    pen.stroke(0.12, 0.9, 0.5 + 0.35 * chance(), 0.9, ink, 0.009);
    for (let v = 0.8; v > 0.1; v -= 0.045) if (chance() > 0.12) pen.stroke(0.12, v, 0.6 + 0.28 * chance(), v, ink, 0.0022);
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
      for (let i = 0; i < 9; i++) pen.stroke(u + 0.05 + i * 0.012, 0.3 + i * 0.03, u + 0.13 + i * 0.006, 0.26 + i * 0.045, ink, 0.0016);
    }
  },
  // Charcoal studies. Settle the shoulders over the supporting leg or shift the whole upper body down to sit.
  figure(pen, [ink], chance, { ratio }) {
    const side = chance() < 0.5 ? -1 : 1,
      lean = 0.28 * chance() - 0.14,
      seated = chance() < 0.4,
      bend = 0.1 + 0.1 * chance(),
      weight = 0.004 + 0.004 * chance(),
      at = ([x, y]) => [0.5 + (side * (x + Math.max(0, y - 0.46) * lean)) / Math.max(0.72, ratio), y - (seated ? 0.085 : 0)],
      line = (points, width = weight) => pen.line(points.map(at), ink, width),
      wash = points => pen.patch((side < 0 ? points.reverse() : points).map(at), ink);
    // prettier-ignore
    line([[-0.04, 0.9], [-0.015, 0.79], [0.035, 0.65], [-0.02, 0.48]], 0.0016);
    const head = oval(-0.03, 0.85, 0.054, 0.072);
    pen.line(head.map(at), ink, weight, true);
    if (chance() < 0.68) wash(head.slice(1, 10));
    // prettier-ignore
    line([[-0.037, 0.79], [-0.06, 0.75], [-0.13, 0.73], [-0.17, 0.63], [-0.14, 0.52], [-0.09, 0.49]]);
    // prettier-ignore
    line([[0.01, 0.8], [0.03, 0.76], [0.12, 0.74], [0.1, 0.67], [0.063, 0.59], [0.096, 0.465], [0.04, 0.415], [-0.116, 0.435], [-0.09, 0.53], [-0.05, 0.59], [-0.104, 0.68]]);
    // prettier-ignore
    wash([[-0.107, 0.446], [-0.061, 0.46], [0.009, 0.52], [-0.023, 0.66], [-0.055, 0.59]]);
    if (seated) {
      // prettier-ignore
      line([[-0.18, 0.421], [0.08, 0.421], [0.08, 0.18]], weight * 0.6);
      // prettier-ignore
      line([[0.08, 0.5], [bend + 0.086, 0.46], [bend + 0.08, 0.39], [0.16, 0.206], [0.2, 0.18], [0.13, 0.18], [0.16, 0.39], [-0.085, 0.42]]);
      // prettier-ignore
      line([[0.01, 0.423], [-0.027, 0.263], [-0.062, 0.193], [0.013, 0.19], [0.04, 0.399]], weight * 0.72);
    } else {
      // prettier-ignore
      line([[-0.115, 0.435], [-0.095, 0.32], [-0.103, 0.245], [-0.091, 0.106], [-0.13, 0.078], [-0.062, 0.08], [-0.047, 0.265], [-0.014, 0.38]], weight * 0.8);
      // prettier-ignore
      line([[0.086, 0.45], [bend, 0.296], [bend - 0.112, 0.124], [bend - 0.063, 0.104], [bend - 0.087, 0.14], [bend + 0.028, 0.29], [0.077, 0.473]], weight * 0.72);
    }
    const elbow = 0.51 + 0.23 * chance();
    // prettier-ignore
    if (chance() < 0.8) line([[0.12, 0.739], [0.2, elbow], [0.105, 0.518], [0.081, 0.516]], weight * 0.64);
    // prettier-ignore
    for (let i = 0; i < 2; i++) line([[0.014, 0.64 + i * 0.018], [0.075, 0.674 + i * 0.018]], 0.002);
  },
  // A tabletop, a stoneware bottle and fruit. Retain the construction ellipses under the wash.
  stillLife(pen, inks, chance) {
    const ink = inks[0],
      side = chance() < 0.5 ? 1 : -1,
      u = 0.5 - side * (0.07 + 0.09 * chance()),
      rim = 0.67 + 0.2 * chance(),
      width = 0.095 + chance() * 0.054,
      fruit = 0.5 + side * 0.18,
      neck = 0.025 + 0.06 * chance(),
      brush = 0.002 + 0.003 * chance(),
      colour = i => inks[i % inks.length];
    pen.line(
      [
        [0.055, 0.37],
        [0.58, 0.41],
        [0.94, 0.39],
      ],
      ink,
      brush,
    );
    pen.patch(oval(0.5, 0.23, 0.381, 0.047), colour(2));
    pen.line(oval(u, rim, neck, 0.015, 10), ink, brush, true);
    // prettier-ignore
    const edge = s => [[u + s * neck, rim], [u + s * neck * 0.93, rim - 0.105], [u + s * width, rim - 0.185], [u + s * width * 0.97, 0.31], [u + s * width * 0.78, 0.25], [u, 0.231]];
    for (const s of [-1, 1]) pen.line(edge(s), ink, brush);
    if (chance() > 0.3) pen.patch([[u, rim - 0.18], [u, 0.233], ...edge(1).slice(2, 5).reverse()], colour(3));
    for (let i = 0; i < 2; i++) {
      const x = fruit + (i ? 0.087 : -0.079) * side,
        y = 0.275 - 0.077 * i,
        r = 0.077 + chance() * 0.035;
      const apple = oval(x, y, r, r * 0.92);
      if (i === 0 || chance() > 0.45) pen.patch(apple, colour(1 + i));
      pen.line(apple, ink, brush * 0.75, true);
      pen.stroke(x, y + r * 0.66, x - 0.024, y + r + 0.036, ink, brush);
    }
  },
  elevation(pen, inks, chance) {
    const ink = inks[0],
      floors = 2 + Math.floor(chance() * 3),
      bays = 3 + Math.floor(chance() * 4),
      span = 0.68 / bays,
      height = 0.12 + 0.03 * chance(),
      top = 0.2 + floors * height;
    pen.stroke(0.06, 0.2, 0.94, 0.2, ink, 0.006);
    pen.line(
      [
        [0.16, 0.2],
        [0.16, top],
        [0.84, top],
        [0.84, 0.2],
      ],
      ink,
    );
    for (let i = 0; i < floors; i++) {
      const y = 0.2 + i * height;
      if (i) pen.stroke(0.13, y, 0.87, y, ink, 0.0025);
      for (let j = 0; j < bays; j++) {
        const x = 0.16 + j * span;
        pen.patch(
          box(x + span * 0.15, y + (i || j ? 0.04 : 0), x + span * 0.85, y + height - 0.026),
          inks[(i ? 2 : 1) % inks.length],
          j !== 0,
        );
      }
    }
    pen.stroke(0.16, 0.11, 0.7, 0.11, ink, 0.002);
  },
  // An oblique view with stepped roofs, projected from the same axes for both wings.
  axonometric(pen, inks, chance) {
    const [ink] = inks,
      rise = 0.16 + 0.19 * chance(),
      wing = 0.24 + 0.21 * chance(),
      point = (x, z, h) => [0.09 + x * 0.52 + z * 0.28, 0.29 - x * 0.17 + z * 0.21 + h],
      roof = (x0, x1, h) => [point(x0, 0, h), point(x1, 0, h), point(x1, 1, h), point(x0, 1, h)];
    pen.line(roof(0, 1, 0).slice(0, 3), ink, 0.006);
    for (const [a, b, h] of [
      [0, wing, rise + 0.11],
      [wing, 1, rise],
    ]) {
      const path = roof(a, b, h);
      pen.line([point(a, 0, 0), ...path, path[0]], ink);
      for (let i = 1; i < 4; i++) pen.line([point(a, 0, (h * i) / 4), point(b, 0, (h * i) / 4)], ink, 0.004);
    }
    pen.patch([point(1, 0, 0), point(1, 1, 0), point(1, 1, rise), point(1, 0, rise)], inks[2 % inks.length]);
    pen.line([point(1, 0, 0), point(1, 0, rise)], ink);
    pen.patch(
      [point(wing, 0, rise), point(wing, 1, rise), point(wing, 1, rise + 0.11), point(wing, 0, rise + 0.11)],
      inks[1 % inks.length],
    );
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
      const rises = 0.03 + 0.09 * chance(),
        phase = chance() * Math.PI * 2,
        bend = i => height + rises * Math.sin(i * 0.9 + phase) + 0.035 * chance(),
        line = Array.from({ length: 9 }, (_, i) => [0.03 + (0.94 * i) / 8, bend(i)]);
      for (let i = 0; i < 8; i++) pen.patch([[line[i][0], 0.03], [line[i + 1][0], 0.03], line[i + 1], line[i]], ink, i > 0);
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
    shows: ['plan'], // one of SHEET_SHOWS, or a list to choose from
    artSeed: [0], // change the work on display without disturbing the room or the objects that hold it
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
      edition = (seed ^ Math.imul(own.artSeed, 0x9e3779b1)) >>> 0,
      chance = mulberry32(edition),
      choices = [shows].flat(),
      picked = choices[Math.floor(chance() * choices.length)],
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
          colours = (Array.isArray(inks[0]) ? inks[edition % inks.length] : inks).map(ink => C(ink)),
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
