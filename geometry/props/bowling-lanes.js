/**
 * A pair of lanes from the pin deck to the foul line, facing +z. The middle of their footprint is the origin.
 * The default dimensions follow the USBC Equipment Specifications, figure 28. Both decks share a covered return.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 * import { lanePair, tenpin } from 'roamwright/geometry/props/bowling-lanes.js';
 *
 * buildThing(new GeometryBuilder(), 'bowlingPair', { first: 5, text: 'Club' });
 * buildThing(new GeometryBuilder(), 'bowlingPair', { run: 12, left: [7, 10], right: [], mural: null });
 * const into = new GeometryBuilder();
 * const { spots } = lanePair(into, { run: 8, maple: 0xdabb8e });
 * for (const spot of spots) tenpin(into, { at: spot.at, stripe: 0x295470 });
 * ```
 *
 * @level part
 * @need paired bowling lanes with gutters, pin spots, tenpins and a numbered masking unit
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { arcOf, paintedLine } from './painted-line.js';
import { addSheet, writeShared } from './shared-corners.js';
import { metalBench } from './sheet-metal.js';
import { letterRow } from './stroke-letters.js';
import { turned } from './turned.js';

const LANE = 1.054,
  GUTTER = 0.235,
  RETURN = 0.32,
  CENTRE = (LANE + RETURN) / 2 + GUTTER,
  DECK = 0.105,
  SPACING = 0.3048,
  BEHIND = 1.18, // metres from the head pin to the back of the pit
  LENGTH = 18.288,
  BOARDS = 39,
  SIDES = [-1, 1],
  ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/**
 * Footprint in metres. The approach meets the foul line at z = deep/2, at the height of the boards (`deck`).
 * @param {{run?:number, high?:number}} [options] Distance to the head pin and height to the top of the mask, metres.
 * @returns {{wide:number, deep:number, high:number, deck:number, axis:number, run:number}} Width includes both outside dividers. Each lane runs from the foul line to the head pin at ±axis from the centre.
 */
export function bowlingSize({ run = LENGTH, high = 3 } = {}) {
  return { wide: 3.52, deep: run + BEHIND, high, deck: DECK, axis: CENTRE, run };
}

/** Ten pin centres in order, across and back from the head pin, in metres. */
export const PIN_SPOTS = Object.freeze(
  Array.from({ length: 4 }, (_, row) =>
    Array.from({ length: row + 1 }, (_, i) => Object.freeze([(i - row / 2) * SPACING, (row * SPACING * Math.sqrt(3)) / 2])),
  ).flat(),
);

// Cut adjacent lengths of maple out of one surface. There is no second floor between their ends.
function alley(builder, own, x, half, random) {
  const corners = [],
    triangles = [],
    board = LANE / BOARDS,
    ink = C(own.ink),
    start = x - LANE / 2,
    line = half - 0.02;
  for (let i = 0; i < BOARDS; i++) {
    const left = start + i * board,
      right = left + board;
    let z = -half;
    while (z < line) {
      const end = own.detail ? line : Math.min(line, z + 2 + 4 * random());
      addSheet(
        corners,
        triangles,
        [
          [left, DECK, z],
          [left, DECK, end],
          [right, DECK, end],
          [right, DECK, z],
        ],
        [0, 1, 0],
        0.86 + random() * 0.26,
      );
      z = end;
    }
  }
  addSheet(
    corners,
    triangles,
    [
      [start, DECK, line],
      [start, DECK, half],
      [start + LANE, DECK, half],
      [start + LANE, DECK, line],
    ],
    [0, 1, 0],
    ink,
  );
  writeShared(builder, corners, triangles, C(own.maple));
  for (let i = -3; i <= 3; i++) {
    const at = x + i * 5 * board,
      z = half - (0.25 - 0.014 * Math.abs(i)) * own.run,
      y = DECK + 0.002;
    writeShared(
      builder,
      [
        [at - board / 2, y, z, 0, 1, 0, 1],
        [at + board / 2, y, z, 0, 1, 0, 1],
        [at, y, z - 0.125, 0, 1, 0, 1],
      ],
      [0, 1, 2],
      ink,
    );
  }
}

// The normal turns continuously across the hollow. Both rims meet the deck at its full height.
function channel(builder, own, x, half) {
  const corners = [],
    triangles = [],
    n = [16, 10, 6][own.detail],
    depth = DECK - 0.014;
  for (let i = 0; i <= n; i++) {
    const angle = (Math.PI * i) / n,
      c = Math.cos(angle),
      s = Math.sin(angle),
      nx = c * depth,
      ny = (s * GUTTER) / 2,
      length = Math.hypot(nx, ny);
    for (const z of [-half, half]) corners.push([x - (c * GUTTER) / 2, DECK - s * depth, z, nx / length, ny / length, 0, 0.93 - 0.33 * s]);
    const a = i * 2;
    if (i) triangles.push(a - 2, a - 1, a, a, a - 1, a + 1);
  }
  writeShared(builder, corners, triangles, C(own.gutter));
}

/** Joints: `spots` for the standing pins, `screens` for the two masks, `foul` for the approach and `bars` for the playing surface and pinsetter. */
export const lanePair = definePart(
  'lanePair',
  {
    run: [LENGTH, 5, 30, 'm'],
    high: [3, 2.1, 6, 'm'],
    left: [ALL],
    right: [ALL], // numbers of pins standing, from the head pin
    maple: [0xcbb38c],
    gutter: [0x585960],
    cover: [0xc4c3bc],
    ink: [0x211e20],
    hood: [0x9699a4],
  },
  (into, own) => {
    const { run, high, seed, detail } = own,
      { wide, deep } = bowlingSize(own),
      half = deep / 2,
      edge = wide / 2,
      head = half - run,
      post = CENTRE + LANE / 2 + GUTTER,
      back = head + 0.44,
      random = mulberry32(seed),
      spots = [],
      screens = [];
    within(into, 'polished', own, builder => {
      for (const side of SIDES) {
        const x = side * CENTRE;
        alley(builder, own, x, half, random);
        for (const sign of SIDES) channel(builder, own, x + (sign * (LANE + GUTTER)) / 2, half);
        const pins = side < 0 ? own.left : own.right;
        for (const [i, [across, behind]] of PIN_SPOTS.entries())
          if (pins.includes(i + 1)) spots.push(standAt(own, [x + across, DECK, head - behind]));
        screens.push(standAt(own, [(side * wide) / 4, DECK + 0.52, back], wide / 2, 0.1, { high: high - DECK - 0.52 }));
      }
      // Rounded nose of the tunnel where the balls disappear between the two pits.
      turned(
        builder,
        [
          [0.14, 0],
          [0.14, 0.095],
          [0.13, 0.15],
          [0.1, 0.19],
          [0.058, 0.22],
          [0, 0.23],
        ],
        { at: [0, DECK + 0.03, back + 1.2], flat: 1.65, sides: [24, 16, 10][detail] },
        C(own.hood),
      );
    });
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, own.ink);
      casing([-edge, 0, -half], [edge, high, -half + 0.12]);
      casing([-edge, DECK + 0.52, -half + 0.12], [edge, high, back], { ease: 0 });
      for (const side of SIDES) {
        const a = side * post,
          b = side * edge;
        casing([Math.min(a, b), 0, -half + 0.12], [Math.max(a, b), DECK + 0.055, half]);
        const x = side * (RETURN / 2 - 0.014);
        for (let z = half - 0.12; z > back; z -= 0.68)
          casing([x - 0.009, DECK + 0.03, z - 0.02], [x + 0.009, DECK + 0.082, z + 0.02], { ease: 0 });
        casing([x - 0.01, DECK + 0.082, back], [x + 0.01, DECK + 0.1, half]);
      }
      casing([-RETURN / 2, 0, -half + 0.12], [RETURN / 2, DECK + 0.52, back]);
      metalBench(builder, own, own.cover).casing([-RETURN / 2, 0, back], [RETURN / 2, DECK + 0.03, half]);
      // Close the front of the gutters where the approach starts.
      casing([-post, 0, half - 0.018], [post, DECK - 0.003, half], { ease: 0 });
    });
    return {
      spots,
      screens,
      mask: standAt(own, [0, DECK + 0.52, back]),
      foul: standAt(own, [0, DECK, half], wide, 0),
      bars: [
        standAt(own, [0, 0, (back + half) / 2], wide, half - back, { high: DECK + 0.1 }),
        standAt(own, [0, 0, (back - half) / 2], wide, back + half, { high }),
      ],
    };
  },
);

// The two red rings replace the neck between their edges. The same outline is painted on the mask.
const PIN = [
  [0.026, 0],
  [0.033, 0.012],
  [0.052, 0.066],
  [0.06, 0.108],
  [0.059, 0.13],
  [0.05, 0.17],
  [0.033, 0.218],
  [0.026, 0.248],
  [0.024, 0.262],
  [0.024, 0.274],
  [0.025, 0.285],
  [0.027, 0.297],
  [0.037, 0.322],
  [0.038, 0.344],
  [0.034, 0.36],
  [0.025, 0.373],
  [0.014, 0.379],
  [0, 0.381],
];

/** A turned, enamelled pin, its foot at the origin. The `crown` is the very top of its head. */
export const tenpin = definePart('tenpin', { enamel: [0xf3f4f1], stripe: [0xb63337] }, (into, own) => {
  const sides = [16, 10, 6][own.detail];
  within(into, 'polished', own, builder => {
    for (const [start, end] of [
      [0, 8],
      [8, 9],
      [9, 10],
      [10, 11],
      [11, PIN.length - 1],
    ]) {
      const profile = PIN.slice(start, end + 1).filter((_, i) => !own.detail || i === end - start || i % 2 === 0);
      turned(builder, profile, { sides }, C(start === 8 || start === 10 ? own.stripe : own.enamel));
    }
  });
  return { crown: standAt(own, [0, 0.381, 0]) };
});

/** Numbers painted at the feet of the masks, with a club name beside each. `names` are the centres of the two baselines. */
export const laneNumbers = definePart(
  'laneNumbers',
  {
    first: [1, 1, 998],
    text: [''],
    letters: [0xfaf6ed],
  },
  (into, own) => {
    const names = [];
    for (const [i, side] of SIDES.entries()) {
      const x = (side * bowlingSize().wide) / 4;
      const word = (dx, text, fit, high) => {
        const foot = standAt(own, [x + dx, 0.044, 0]);
        letterRow(into, { at: foot.at, bone: foot.bone, text, capitals: false, color: own.letters, fit, high, stroke: 0.2, over: 0.005 });
        return foot;
      };
      word(-0.66, String(Math.round(own.first) + i), 0.35, 0.113);
      if (own.text) names.push(word(0.09, own.text, 1.02, 0.095));
    }
    return { names };
  },
);

// Paint the flight of a ball past a group of falling pins. Each colour is a single layer of paint.
function disc(builder, x, y, r, z, color, detail) {
  const rim = arcOf(r, { middle: [x, y], each: [0.23, 0.34, 0.5][detail] });
  const fan = [];
  for (let i = 2; i < rim.length; i++) fan.push(0, i - 1, i);
  writeShared(
    builder,
    rim.map(([a, b]) => [a, b, z, 0, 0, 1, 1]),
    fan,
    C(color),
  );
}

/** A sports illustration for a masking unit. `paper` is a choice of grounds, selected by seed. */
export const pinMural = definePart(
  'pinMural',
  {
    paper: [[0x443965, 0x994334, 0x203e60, 0x576b46]],
    sun: [0xe9b565],
    ball: [0xaf3041],
    line: [0x2a212d],
    white: [0xeee3cb],
  },
  (into, own) => {
    const { seed, detail, paper, sun, ball, line, white } = own,
      random = mulberry32(seed);
    const field = paper[Math.floor(random() * paper.length)];
    const left = seed % 2 ? 1 : -1;
    within(into, 'cloth', own, builder => {
      const corners = [],
        faces = [];
      addSheet(
        corners,
        faces,
        [
          [-0.87, 0.21, 0.003],
          [0.87, 0.21, 0.003],
          [0.87, 1.45, 0.003],
          [-0.87, 1.45, 0.003],
        ],
        [0, 0, 1],
      );
      writeShared(builder, corners, faces, C(field));
      const x = left * 0.41;
      disc(builder, x, 1.01, 0.36, 0.006, sun, detail);
      for (const r of [0.22, 0.29])
        paintedLine(builder, arcOf(r, { middle: [x, 1.01] }), { wide: 0.019, closed: true, over: 0.008 }, C(field));
      for (let i = -1; i <= 1; i++) {
        const tilt = i * 0.52 + 0.42 * random() - 0.21,
          height = 1.55 + random() * 0.68,
          c = height * Math.cos(tilt),
          s = height * Math.sin(tilt),
          point = (r, y) => [i * 0.24 - left * 0.11 + r * c + y * s, 0.46 + y * c - r * s],
          edge = PIN.map(([r, y]) => point(r, y)).concat(
            PIN.slice(0, -1)
              .reverse()
              .map(([r, y]) => point(-r, y)),
          );
        paintedLine(builder, edge, { wide: 0.047, closed: true, over: 0.011 }, C(line));
        paintedLine(builder, edge, { wide: 0.025, closed: true, over: 0.014 }, C(white));
        paintedLine(builder, [point(-0.022, 0.28), point(0.022, 0.28)], { wide: 0.042, over: 0.017 }, C(sun));
      }
      disc(builder, x, 0.55, 0.27, 0.02, line, detail);
      disc(builder, x, 0.55, 0.245, 0.023, ball, detail);
      for (const [dx, y] of [
        [-0.09, 0.66],
        [0.01, 0.7],
        [-0.007, 0.57],
      ])
        disc(builder, x + dx, y, 0.034, 0.026, line, detail);
    });
    return {};
  },
);
