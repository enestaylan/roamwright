/**
 * What tells people something from afar: a board with the ways to places, the floors of a house and what is on each, a clock on a wall, the points of a game.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { clockFace, floorsBoard, pointsBoard, wayBoard } from 'roamwright/geometry/props/telling-parts.js';
 *
 * wayBoard(new GeometryBuilder(), { rows: ['< LIBRARY', 'SPORTS HALL >'] }); // on two posts
 * wayBoard(new GeometryBuilder(), { rows: ['EXIT >'], posts: 0, wide: 0.9, each: 0.25, high: 0.3, color: 0x1f7a4a }); // on a wall
 * wayBoard(new GeometryBuilder(), { rows: ['P'], barred: true, wide: 0.34, each: 0.36, high: 1.1, posts: 1, deep: 0.32 }); // portable
 * floorsBoard(new GeometryBuilder(), { title: 'TOWN HALL', floors: [{ name: 'First floor', rooms: ['REGISTRY'] }, { name: 'Ground floor', tag: 'East', rooms: ['CASH DESK', 'LIFTS'] }] });
 * clockFace(new GeometryBuilder(), { wide: 0.4, hour: 10.15 });
 * pointsBoard(new GeometryBuilder(), { home: 48, away: 52, left: '07:35' });
 * ```
 *
 * @level part
 * @need a signpost or direction board, a directory of a building's floors, a wall clock, a scoreboard
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sidesFor } from '../meshes/round-sides.js';
import { standAt, within } from './craft.js';
import { arcOf, paintedLine } from './painted-line.js';
import { metalBench } from './sheet-metal.js';
import { letterRow } from './stroke-letters.js';
import { turned } from './turned.js';

const TAU = Math.PI * 2;

/** Boards one under the other, each with a place and an arrow (`<` or `>` in its words), on posts, or on a wall for `posts: 0`. Joint: `top`. */
export const wayBoard = definePart(
  'wayBoard',
  {
    rows: [['PLACE >']],
    wide: [1.8, 0.2, 12, 'm'],
    each: [0.32, 0.05, 3, 'm'], // how high one board is
    gap: [0.02, 0, 1, 'm'],
    high: [2.6, 0.1, 12, 'm'], // the upper edge over the ground
    posts: [2, 0, 6],
    post: [0.07, 0.02, 0.5, 'm'],
    deep: [0, 0, 3, 'm'], // depth of a shared steel foot for a portable board, zero for fixed posts
    sleeve: [null], // a cone on the foot, in bands of these colours from the ground up
    barred: [false], // circle and slash through the top row
    founded: [0, 0, 5, 'm'], // how far they go into the ground
    of: ['iron'],
    color: [0x1f4f9a],
    ink: [0xf2f3f0],
    metal: [0x9ba0a2],
  },
  (into, own) => {
    const { rows, wide, each, gap, high, posts, post, deep, sleeve, barred, founded, of, color, ink, metal, detail } = own,
      face = posts ? post / 2 + 0.025 : 0.025;
    within(into, 'iron', own, builder => {
      const { tube, casing } = metalBench(builder, own, metal),
        sole = posts && deep ? Math.min(0.055, high * 0.08) : 0;
      if (sole) casing([-wide / 2, 0, -deep / 2], [wide / 2, sole, deep / 2]);
      if (sole && posts === 1 && sleeve?.length) {
        const height = high - rows.length * (each + gap) - sole,
          base = Math.min(wide, deep) * 0.39,
          neck = post * 0.64,
          edge = t => [base + (neck - base) * t, sole + height * t];
        if (height > 0 && base > neck)
          sleeve.forEach((paint, i) => {
            const strip = [edge(i / sleeve.length), edge((i + 1) / sleeve.length)];
            if (i + 1 === sleeve.length) strip.push([post / 2, sole + height]);
            turned(builder, strip, { sides: sidesFor(base, detail) }, C(paint));
          });
      }
      for (let i = 0; i < posts; i++) {
        const x = posts > 1 ? (i / (posts - 1) - 0.5) * wide * 0.72 : 0;
        tube([[x, sole || -founded, 0], [x, high, 0]], { thick: post }); // prettier-ignore
      }
    });
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color);
      rows.forEach((_, i) => casing([-wide / 2, high - (i + 1) * each - i * gap, face - 0.025], [wide / 2, high - i * (each + gap), face]));
    });
    if (barred && rows.length && detail < 2)
      within(into, 'cloth', own, builder => {
        const r = Math.min(wide, each) * 0.39,
          middle = high - each / 2,
          reach = r * Math.SQRT1_2,
          stroke = { wide: r * 0.12, over: face + 0.004 };
        paintedLine(builder, arcOf(r, { middle: [0, middle], each: 0.14 }), { ...stroke, closed: true }, C(ink));
        paintedLine(builder, [[-reach, middle + reach], [reach, middle - reach]], stroke, C(ink)); // prettier-ignore
      });
    if (detail < 2)
      rows.forEach((text, i) => {
        const align = text.startsWith('<') ? 'left' : text.endsWith('>') ? 'right' : 'middle',
          x = { left: -1, middle: 0, right: 1 }[align] * (wide / 2 - each * 0.3),
          y = high - (i + 1) * each - i * gap + each * 0.31;
        letterRow(into, {
          at: standAt(own, [x, y, face]).at,
          bone: own.bone,
          text,
          align,
          high: each * 0.38,
          fit: barred && !i ? Math.min(wide, each) * 0.46 : wide - each * 0.6,
          color: ink,
          detail,
        });
      });
    return { top: standAt(own, [0, high, 0], wide, post) };
  },
);

/**
 * What is on which floor of a house, on one plate: its name, then a band for each floor with the rows of that floor under it, a hair line between any two rows. A
 * floor's `tag` stands on a light field at the right end of its band. Its joint is the middle of its back, at its lower edge. Joint: `top`.
 */
export const floorsBoard = definePart(
  'floorsBoard',
  {
    title: ['HOUSE'],
    floors: [
      [
        { name: 'First floor', rooms: ['OFFICES'] },
        { name: 'Ground floor', rooms: ['ENTRANCE'] },
      ],
    ], // the uppermost first
    wide: [1.2, 0.2, 8, 'm'],
    each: [0.075, 0.02, 0.6, 'm'], // how high one row is; the title takes two
    deep: [0.012, 0.004, 0.2, 'm'],
    color: [0xf0efea],
    band: [0x7d1a22], // of the floors, and of the plate's upper and lower edge
    ink: [0x26262a],
    bandInk: [0xf4f1ea],
  },
  (into, own) => {
    const { title, floors, wide, each, deep, color, band, ink, bandInk, detail } = own,
      edge = each * 0.32,
      rows = floors.flatMap(({ name, tag, rooms = [] }) => [{ text: name, tag, isFloor: true }, ...rooms.map(text => ({ text }))]),
      high = edge * 2 + each * (2 + rows.length),
      half = wide / 2,
      raised = deep + 0.001, // a band lies on the plate as a foil does
      footOf = i => high - edge - each * (3 + i),
      left = each * 0.3 - half,
      write = (text, at, told) => letterRow(into, { at: standAt(own, at).at, bone: own.bone, detail, text, align: 'left', ...told });
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, color);
      casing([-half, 0, 0], [half, high, deep], { against: [[0, 0, -1]] });
    });
    if (detail > 1) return { top: standAt(own, [0, high, 0], wide, deep) };
    within(into, 'iron', own, builder => {
      const field = (from, to, out, colour) =>
        metalBench(builder, own, colour).casing([...from, deep], [...to, out], { against: [[0, 0, -1]] });
      for (const y of [0, high - edge]) field([-half, y], [half, y + edge], raised, band);
      rows.forEach(({ tag, isFloor }, i) => {
        const y = footOf(i);
        if (isFloor) field([-half, y], [half, y + each], raised, band);
        else if (!detail && rows[i + 1] && !rows[i + 1].isFloor)
          field([left, y - each * 0.01], [-left, y + each * 0.01], deep + 0.0005, ink);
        if (tag) field([half - wide * 0.24, y + each * 0.14], [half - each * 0.14, y + each * 0.86], raised + 0.001, color);
      });
    });
    write(title, [left, footOf(-1) + each * 0.55, deep], { high: each * 0.9, fit: wide - each * 0.6, color: ink });
    rows.forEach(({ text, tag, isFloor = false }, i) => {
      const y = footOf(i) + each * 0.29;
      write(text, [left, y, isFloor ? raised : deep], {
        high: each * 0.42,
        fit: tag ? wide * 0.7 : wide - each * 0.6,
        color: isFloor ? bandInk : ink,
      });
      if (tag)
        write(tag, [half - (wide * 0.24 + each * 0.14) / 2, y, raised + 0.001], {
          align: 'middle',
          high: each * 0.4,
          fit: wide * 0.2,
          color: ink,
        });
    });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

/** A clock on a wall, round or square, with strokes for its hours. Its joint is in the wall behind its middle. Joint: `face`. */
export const clockFace = definePart(
  'clockFace',
  {
    wide: [0.34, 0.04, 8, 'm'],
    square: [false],
    deep: [0.05, 0.005, 1, 'm'],
    hour: [10.15, 0, 24], // of the clock, with its minutes as a share: 10.5 is half past ten
    numbers: [false],
    of: ['iron'],
    color: [0x2b2d2f],
    dial: [0xefeee8],
    ink: [0x1c1d1e],
  },
  (into, own) => {
    const { wide, square, deep, hour, numbers, of, color, dial, ink, detail } = own,
      half = wide / 2,
      rim = wide * 0.05,
      sides = square ? 4 : [32, 16, 10][detail],
      around = radius =>
        Array.from({ length: sides }, (_, i) => {
          const angle = ((i + 0.5) / sides) * TAU,
            far = square ? radius * Math.SQRT2 : radius;
          return [Math.cos(angle) * far, Math.sin(angle) * far];
        }),
      disc = (builder, radius, z, tone) => {
        const edge = around(radius);
        edge.forEach((a, i) => {
          const b = edge[(i + 1) % sides];
          for (const [x, y] of [[0, 0], a, b]) builder.raw(x, y, z, 0, 0, 1, ...tone);
        });
      };
    within(into, of, own, builder => {
      const tone = C(color);
      paintedLine(builder, around(half - rim / 2), { wide: rim, closed: true, over: deep, solid: true }, tone);
    });
    within(into, 'cloth', own, builder => {
      const z = deep * 0.7,
        black = C(ink),
        hand = (turns, far, thick, over) => {
          const [x, y] = [Math.sin(turns * TAU), Math.cos(turns * TAU)];
          paintedLine(builder, [[-x * far * 0.18, -y * far * 0.18], [x * far, y * far]], { wide: thick, over: z + over }, black); // prettier-ignore
        };
      disc(builder, half - rim, z, C(dial));
      hand(hour / 12, half * 0.5, wide * 0.045, 0.004);
      hand(hour % 1, half * 0.74, wide * 0.03, 0.006);
      if (detail > 1) return;
      for (let i = 0; i < 12; i++) {
        if (numbers && i % 3 === 0) continue;
        const [x, y] = [Math.sin((i / 12) * TAU), Math.cos((i / 12) * TAU)];
        paintedLine(builder, [[x * half * 0.72, y * half * 0.72], [x * half * 0.84, y * half * 0.84]], { wide: wide * (i % 3 ? 0.016 : 0.032), over: z + 0.002 }, black); // prettier-ignore
      }
    });
    if (numbers && detail < 2)
      [12, 3, 6, 9].forEach((text, i) => {
        const [x, y] = [Math.sin((i / 4) * TAU), Math.cos((i / 4) * TAU)].map(way => way * half * 0.72);
        letterRow(into, {
          at: standAt(own, [x, y - wide * 0.05, deep * 0.7]).at,
          bone: own.bone,
          text: String(text),
          high: wide * 0.1,
          color: ink,
          detail,
        });
      });
    return { face: standAt(own, [0, 0, deep], wide, deep) };
  },
);

/** The points of a game in figures that shine, with the time left between them. Its joint is in the wall under its middle. Joint: `face`. */
export const pointsBoard = definePart(
  'pointsBoard',
  {
    wide: [2.4, 0.3, 30, 'm'],
    high: [1.1, 0.15, 15, 'm'],
    deep: [0.1, 0.01, 1, 'm'],
    home: [0, 0, 999],
    away: [0, 0, 999],
    left: ['10:00'], // the time, or null
    names: [['EV', 'KONUK']],
    lamps: [0xff5a2a],
    clock: [0xffc23a],
    color: [0x17191b],
    ink: [0xe8e8e2],
  },
  (into, own) => {
    const { wide, high, deep, home, away, left, names, lamps, clock, color, ink, detail } = own,
      frame = Math.min(wide, high) * 0.03;
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, color);
      casing([-wide / 2, 0, 0], [wide / 2, high, deep]);
    });
    within(into, 'cloth', own, builder => {
      const edge = [[-1, 0], [-1, 1], [1, 1], [1, 0]].map(([x, y]) => [x * (wide / 2 - frame * 1.5), frame * 1.5 + y * (high - frame * 3)]); // prettier-ignore
      if (detail < 2) paintedLine(builder, edge, { wide: frame * 0.5, closed: true, over: deep + 0.002 }, C(ink));
    });
    const told = (text, x, y, size, tone, of) =>
      letterRow(into, {
        at: standAt(own, [x, y, deep]).at,
        bone: own.bone,
        text,
        of,
        color: tone,
        detail,
        high: size,
        fit: wide * 0.3,
        stroke: 0.17,
        over: 0.004,
      });
    [home, away].forEach((points, i) => {
      const x = (i ? 1 : -1) * wide * 0.3;
      told(String(points).padStart(2, '0'), x, high * 0.16, high * 0.42, lamps, 'glow');
      if (names[i]) told(names[i], x, high * 0.74, high * 0.12, ink, 'cloth');
    });
    if (left) told(left, 0, high * 0.5, high * 0.2, clock, 'glow');
    return { face: standAt(own, [0, high / 2, deep], wide, deep) };
  },
);
