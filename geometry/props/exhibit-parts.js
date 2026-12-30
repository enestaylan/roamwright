/**
 * What an exhibition is hung on and stands on: a plinth, a glass case over it, a screen on feet with pictures on both sides, a frame round a picture,
 * a rail under the ceiling with lamps that point where they are told.
 *
 * ```js
 * import { displayScreen, framedPicture, pictureSpace, plinth, vitrine } from 'roamwright/geometry/props/exhibit-parts.js';
 *
 * const { top } = plinth(into, { wide: 0.4, high: 1.05 });
 * vitrine(into, { at: top.at, fits: top, high: 0.35 }); // glass over what lies there
 * pictureSpace({ ceiling: true, high: 0.8, wireDrop: 0.2 }); // includes the top half of the rail
 * framedPicture(into, { ceiling: true, wireDrop: 0.2, broad: 0, mount: 0, shows: 'poster' }); // a banner at an exhibition
 * framedPicture(into, { wireDrop: 0.6, shows: 'plan', broad: 0 }); // on wires from a picture rail
 * framedPicture(into, { wireDrop: 1.2, wide: 2, high: 1, shows: 'land' });
 * framedPicture(into, { wide: 0.7, high: 0.9, shows: 'fields', frame: 0x1c1b1a }); // on a wall, its middle at the joint
 * ```
 *
 * @level part
 * @need an exhibition, a museum or a showroom: plinths, glass cases, screens, framed pictures and the lamps on them
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { drawnSheet } from './drawn-sheet.js';
import { metalBench } from './sheet-metal.js';
import { timber } from './timber.js';

const REVEAL = 0.03, // metres a plinth's foot stands back, so that it seems to float
  PANE = 0.008;

/** A plinth: a plain block on a foot that stands back. Joint: `top`. */
export const plinth = definePart(
  'plinth',
  {
    wide: [0.45, 0.05, 20, 'm'],
    deep: [null, 0.05, 20, 'm'], // null, as deep as it is wide
    high: [0.95, 0.03, 12, 'm'],
    foot: [0.05, 0, 1, 'm'], // how high the part that stands back is; 0 for none
    of: ['cloth'], // painted board; 'stone', 'wood', 'iron'
    color: [0xe9e7e2],
    ease: [0.003, 0, 0.1, 'm'],
  },
  (into, own) => {
    const { wide, high, foot, of, color, ease } = own,
      deep = own.deep ?? wide;
    within(into, of, own, builder => {
      const paint = C(color),
        block = (low, top, back, tone) =>
          timber(
            builder,
            [0, low, 0],
            [0, top, 0],
            { wide: wide - back * 2, thick: deep - back * 2, ease, end: 1, tones: [tone, 1] },
            paint,
          );
      if (foot) block(0, foot, REVEAL, 0.35);
      block(foot, high, 0, 0.93);
    });
    return {
      top: standAt(own, [0, high, 0], wide, deep),
      // of whoever looks at what is shown on it
      stations: [-1, 1].map(s => standAt(own, [0.12 * s, 0, s * (deep / 2 + 0.75)], undefined, undefined, { turn: s > 0 ? Math.PI : 0 })),
    };
  },
);

/** A case of glass over whatever lies at its joint, with a metal edge or bare. Joints: `inside`, `top`. */
export const vitrine = definePart(
  'vitrine',
  {
    wide: [null, 0.05, 10, 'm'], // null, as wide as what it stands on
    deep: [null, 0.05, 10, 'm'],
    high: [0.4, 0.03, 6, 'm'],
    edge: [0, 0, 0.1, 'm'], // the breadth of its metal corners; 0 for glass glued to glass
    shelves: [0, 0, 12],
    glass: [0xd6e6e4],
    metal: [0x2a2b2c],
  },
  (into, own) => {
    const { fits, high, edge, shelves, glass, metal } = own,
      wide = own.wide ?? (fits?.wide ?? 0.45) - 0.02,
      deep = own.deep ?? (fits?.deep ?? 0.45) - 0.02;
    within(into, 'clear', own, builder => {
      const pane = C(glass);
      for (const side of [-1, 1]) {
        builder.box(0, 0, side * (deep / 2 - PANE / 2), wide, high, PANE, pane);
        builder.box(side * (wide / 2 - PANE / 2), 0, 0, PANE, high, deep - PANE * 2, pane);
      }
      builder.box(0, high - PANE, 0, wide - PANE * 2, PANE, deep - PANE * 2, pane);
      for (let i = 1; i <= shelves; i++) builder.box(0, (high * i) / (shelves + 1), 0, wide - PANE * 3, PANE, deep - PANE * 3, pane);
    });
    if (edge)
      within(into, 'iron', own, builder => {
        const { plate } = metalBench(builder, own, metal);
        for (const x of [-1, 1])
          for (const z of [-1, 1]) plate([(x * wide) / 2, 0, (z * deep) / 2], [(x * wide) / 2, high, (z * deep) / 2], edge, edge);
        for (const y of [edge / 2, high]) {
          for (const z of [-1, 1]) plate([-wide / 2, y, (z * deep) / 2], [wide / 2, y, (z * deep) / 2], edge, edge);
          for (const x of [-1, 1]) plate([(x * wide) / 2, y, -deep / 2], [(x * wide) / 2, y, deep / 2], edge, edge);
        }
      });
    return {
      inside: standAt(own, [0, 0, 0], wide - 0.04, deep - 0.04, { high }),
      shelves: Array.from({ length: shelves }, (_, i) =>
        standAt(own, [0, (high * (i + 1)) / (shelves + 1) + PANE, 0], wide - 0.05, deep - 0.05),
      ),
      top: standAt(own, [0, high, 0], wide, deep),
    };
  },
);

// The inks of prints and posters of the last hundred years.
const PALETTES = [
  [0x23262b, 0x9c3b2c, 0x2d5570, 0xc9952f],
  [0x2f4a3e, 0xe2d5b5, 0xc0672f, 0x20302b],
  [0x31507a, 0xe8c86a, 0xb5422f, 0xe9e4d6],
  [0xb98b3e, 0x3a2f2a, 0xe6ddc6, 0x6d8a84],
  [0x7a2e3a, 0xe0b9a0, 0x28343f, 0xd8a24a],
  [0x5d7f8c, 0xf0e6d0, 0xd06a4a, 0x26323a],
];

const RAIL = 0.025; // metres from the lower edge of a picture rail to the ceiling

/**
 * Clearance for a framed picture, including its suspension and the prints on either face.
 *
 * @param {object} [options] The dimensions, `ceiling` and `wireDrop` of `framedPicture`.
 * @param {number} [options.wide=0.6] Outer width in metres.
 * @param {number} [options.high=0.8] Outer height in metres before adding the wires.
 * @param {number} [options.thick=0.03] Frame depth in metres.
 * @param {number} [options.wireDrop=0] Distance in metres from frame top to rail centre.
 * @param {boolean} [options.ceiling=false] Include the rail and reserve space for prints on both sides.
 * @returns {{wide: number, deep: number, high: number, back?: number}} Space in metres for `roomOf`.
 */
export function pictureSpace({ wide = 0.6, high = 0.8, thick = 0.03, wireDrop = 0, ceiling = false } = {}) {
  const deep = Math.max(0.04, thick + 0.016);
  return ceiling ? { wide, deep, high: high + wireDrop + (wireDrop ? RAIL / 2 : 0) } : { wide, deep: Math.max(0.04, thick), high, back: 0 };
}

/** A frame with its picture, mounted in a card or filled to the edge. Its joint is the middle of its back, on a wall, or the top of the rail on a ceiling. Joint: `face`. */
export const framedPicture = definePart(
  'framedPicture',
  {
    wide: [0.6, 0.05, 12, 'm'],
    high: [0.8, 0.05, 12, 'm'],
    frame: [0x2b2522],
    of: ['wood'], // its frame's stuff; 'iron'
    broad: [0.025, 0, 0.5, 'm'], // of the frame; 0 for a stretched canvas
    thick: [0.03, 0.004, 0.3, 'm'],
    ceiling: [false], // hung from above and seen from both sides
    wireDrop: [0, 0, 10, 'm'], // from a rail down to the top of the frame
    wireColor: [0x88847f],
    mount: [0.07, 0, 0.5, 'm'], // the card round the picture
    artSeed: drawnSheet.takes.artSeed,
    shows: [['fields', 'sketch', 'land', 'poster', 'stillLife', 'figure']],
    titles: [null], // of studies, where it shows one
    paper: [0xf3f0e6],
    inks: [PALETTES], // the colours of one, or several lists of them of which its seed picks one
  },
  (into, own) => {
    const { wide, high, frame, of, broad, thick, mount, shows, titles, paper, inks, detail, ceiling, wireDrop } = own;
    if (ceiling) {
      const drop = pictureSpace(own).high - high / 2;
      own = { ...own, at: standAt(own, [0, -drop, -thick / 2]).at };
    }
    within(
      into,
      'cloth',
      own,
      builder => builder.box(0, (broad - high) / 2, thick * 0.35, wide - broad, high - broad, thick * 0.6, C(paper)), // its edge within the frame's
    );
    if (broad)
      within(into, of, own, builder => {
        const color = C(frame),
          stick = (from, to, across) =>
            timber(builder, from, to, { wide: broad, thick, ease: detail ? 0 : 0.002, step: Infinity, end: 1, across }, color);
        for (const s of [-1, 1]) {
          stick([(s * (wide - broad)) / 2, -high / 2, thick / 2], [(s * (wide - broad)) / 2, high / 2, thick / 2], [1, 0, 0]);
          stick(
            [-wide / 2 + broad, (s * (high - broad)) / 2, thick / 2],
            [wide / 2 - broad, (s * (high - broad)) / 2, thick / 2],
            [0, 1, 0],
          );
        }
      });
    if (wireDrop)
      within(into, 'iron', own, builder => {
        const { plate, tube } = metalBench(builder, own, own.wireColor),
          top = high / 2 + wireDrop,
          out = thick / 2;
        plate([-wide / 2, top, out], [wide / 2, top, out], RAIL, thick, ceiling ? { across: [0, 1, 0] } : undefined);
        for (const x of [-wide * 0.38, wide * 0.38])
          tube(
            [
              [x, high / 2, out],
              [x, top, out],
            ],
            { thick: 0.004, sunk: true },
          );
      });
    const inner = (broad + mount) * 2,
      sheet = { wide: Math.max(0.03, wide - inner), high: Math.max(0.03, high - inner) };
    for (const back of ceiling ? [false, true] : [false])
      drawnSheet(into, {
        artSeed: own.artSeed,
        ...sheet,
        at: standAt(own, [0, -sheet.high / 2, thick * (back ? 0.04 : 0.66)], undefined, undefined, { turn: back ? Math.PI : 0 }).at,
        bone: own.bone,
        ...{ shows, titles },
        paper,
        inks,
        curls: 0,
        seed: own.seed + (back ? 1 : 0),
        detail,
      });
    return { face: standAt(own, [0, 0, thick], wide, undefined, { high }) };
  },
);

/** A screen that stands free, to hang things on: one or several leaves, in a line or in a zigzag. Joints: `faces` (before) and `backs`. */
export const displayScreen = definePart(
  'displayScreen',
  {
    wide: [1.2, 0.2, 12, 'm'], // of each leaf
    high: [2.1, 0.3, 8, 'm'],
    leaves: [3, 1, 40],
    folded: [0.5, 0, 1.5, 'radians'], // how far each turns from the one before it, by turns to either side
    up: [0.12, 0, 2, 'm'], // its lower edge over the floor
    thick: [0.05, 0.01, 0.6, 'm'],
    face: [0xe6e4de],
    metal: [0x8f9395],
  },
  (into, own) => {
    const { wide, high, leaves, folded, up, thick, face, metal } = own,
      faces = [],
      backs = [],
      stations = []; // before what hangs on them, on both sides
    let [x, z] = [(-Math.cos(folded / 2) * wide * leaves) / 2, 0];
    for (let i = 0; i < leaves; i++) {
      const turn = (i % 2 ? 1 : -1) * (folded / 2) * (leaves > 1 ? 1 : 0),
        [dx, dz] = [Math.cos(turn) * wide, -Math.sin(turn) * wide],
        middle = [x + dx / 2, z + dz / 2],
        leaf = standAt(own, [middle[0], 0, middle[1]], wide, thick, { turn }).at,
        lies = { ...own, at: leaf };
      within(into, 'cloth', lies, builder => builder.box(0, up, 0, wide - 0.03, high - up, thick * 0.8, C(face)));
      within(into, 'iron', lies, builder => {
        const { plate } = metalBench(builder, own, metal);
        for (const s of [-1, 1]) {
          plate([(s * (wide - 0.03)) / 2, 0.01, 0], [(s * (wide - 0.03)) / 2, high + 0.01, 0], 0.03, thick);
          plate([(s * (wide - 0.06)) / 2, 0.008, -0.2], [(s * (wide - 0.06)) / 2, 0.008, 0.2], 0.05, 0.016);
        }
      });
      const before = standAt({ ...own, at: leaf }, [0, up + (high - up) / 2, thick * 0.4], wide - 0.1, undefined, { high: high - up }),
        behind = standAt({ ...own, at: leaf }, [0, up + (high - up) / 2, -thick * 0.4], wide - 0.1, undefined, {
          turn: Math.PI,
          high: high - up,
        });
      faces.push(before);
      backs.push(behind);
      for (const s of [-1, 1])
        stations.push(standAt({ ...own, at: leaf }, [0.1, 0, s * 1.25], undefined, undefined, { turn: s > 0 ? Math.PI : 0 }));
      [x, z] = [x + dx, z + dz];
    }
    return { faces, backs, stations };
  },
);

/** A rail under a ceiling with lamps along it, each turned down towards the wall it faces. It hangs from its joint. Joints: `lamps`, where each shines from. */
export const spotRail = definePart(
  'spotRail',
  {
    wide: [3, 0.2, 60, 'm'],
    every: [0.75, 0.1, 6, 'm'],
    tilt: [0.7, 0, 1.5, 'radians'], // from straight down towards the wall before it
    long: [0.16, 0.03, 1, 'm'], // of each lamp
    thick: [0.075, 0.02, 0.5, 'm'],
    drop: [0.05, 0, 6, 'm'], // the rail's distance under the ceiling
    metal: [0x1f2021],
    light: [0xfff0d6],
  },
  (into, own) => {
    const { wide, every, tilt, long, thick, drop, metal, light } = own,
      count = Math.max(1, Math.round(wide / every)),
      lamps = [],
      ends = [];
    within(into, 'iron', own, builder => {
      const { plate, tube } = metalBench(builder, own, metal);
      plate([-wide / 2, -drop - 0.015, 0], [wide / 2, -drop - 0.015, 0], 0.035, 0.03);
      if (drop > 0.06)
        for (const s of [-1, 1])
          tube(
            [
              [(s * wide) / 2.4, 0, 0],
              [(s * wide) / 2.4, -drop, 0],
            ],
            { thick: 0.006, sunk: true },
          );
      for (let i = 0; i < count; i++) {
        const x = ((i + 0.5) * wide) / count - wide / 2,
          neck = -drop - 0.09,
          way = [0, -Math.cos(tilt), Math.sin(tilt)],
          end = [x, neck + way[1] * long, way[2] * long];
        tube(
          [
            [x, -drop - 0.03, 0],
            [x, neck, 0],
          ],
          { thick: 0.018, sunk: true },
        );
        tube([[x, neck - way[1] * long * 0.3, -way[2] * long * 0.3], end], { thick });
        ends.push([end, way]);
      }
    });
    within(into, 'glow', own, builder => {
      const { tube } = metalBench(builder, own, light);
      for (const [end, way] of ends) tube([end, end.map((v, axis) => v + way[axis] * 0.003)], { thick: thick * 0.8 });
    });
    for (const [end] of ends) lamps.push(standAt(own, end));
    return { lamps };
  },
);
