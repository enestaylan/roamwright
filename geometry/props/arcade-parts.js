/**
 * What a hall of shops is dressed with: the front of a shop in its frame with panes, a way in, its name over it and a shutter; walls of framed panels that are all of unlike sizes; an open
 * grid for a ceiling, with boxes of light under it; boards that hang over a way; a band along a wall that names what is sold under it; a kerb with a bumper before what trolleys
 * run into. Each stands at its joint, x along it and its front to +z.
 *
 * ```js
 * import { shopFront } from 'roamwright/geometry/props/arcade-parts.js';
 * import { letterRow } from 'roamwright/geometry/props/stroke-letters.js';
 *
 * const { name } = shopFront(into, { wide: 7, high: 4, door: 2, at: null });
 * letterRow(into, { at: name.at, text: 'PAPATYA', high: 0.34, of: 'glow', color: 0xffffff });
 * shopFront(into, { wide: 5, high: 3.4, shut: 1 }); // after hours
 * ```
 *
 * @level part
 * @need the front of a shop in a mall, a roller shutter, wall panels, an open grid ceiling, a sign that hangs over a way, the names of departments along a wall, a bumper along a counter
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { FACES, standAt, within } from './craft.js';
import { metalBench, RUBBER, STEEL } from './sheet-metal.js';

const BLACK = 0x1d1f21,
  PANE = 0xcfdcdc;

/**
 * A shop's front that stands in the open side of its room: a frame, panes from the floor up, a way in without a leaf, a brow with its name. Joints: `name`, the foot of the letters on the brow; `door`, the middle of the way in; `panes`,
 * each with its breadth, for what is set behind it; `bars`, what a walker is held by; `side`, a box that stands out at its left end, for a second sign, where it has one.
 */
export const shopFront = definePart(
  'shopFront',
  {
    wide: [6, 1.2, 40, 'm'],
    high: [4, 2, 8, 'm'], // with its brow
    brow: [0.8, 0.1, 3, 'm'],
    door: [1.8, 0, 20, 'm'], // the breadth of its way in; 0 for none
    along: [0.5, 0, 1], // where that is, 0 at its left end
    each: [1.6, 0.4, 5, 'm'], // the breadth of a pane, at most
    deep: [0.14, 0.04, 0.6, 'm'],
    frame: [0.06, 0.015, 0.3, 'm'],
    shut: [0, 0, 1], // how far its shutter is down
    side: [false], // whether a box with a sign stands out
    color: [BLACK],
    browColor: [null], // as its frame unless told
    shutter: [0x8d9294],
    lit: [null], // the colour of a line of light under its brow
  },
  (into, own) => {
    const { wide, high, brow, door, along, each, deep, frame, shut, side, color, browColor, shutter, lit, detail } = own,
      [x, z] = [wide / 2, deep / 2],
      head = high - brow,
      room = wide - frame * 2 - door,
      from = door ? -x + frame + Math.min(room, Math.max(0, along * (wide - frame * 2) - door / 2)) : x - frame,
      stretches = [[-x + frame, from], ...(door ? [[from + door, x - frame]] : [])].filter(([a, b]) => b - a > 0.12), // prettier-ignore
      panes = stretches.flatMap(([a, b]) => {
        const many = Math.max(1, Math.ceil((b - a) / each - 0.05));
        return Array.from({ length: many }, (_, i) => [a + ((b - a) * i) / many, a + ((b - a) * (i + 1)) / many]);
      }),
      down = shut * head;
    within(into, 'polished', own, builder => {
      const { casing } = metalBench(builder, own, color),
        bar = detail ? { ease: 0 } : {};
      for (const s of [-1, 1]) casing([Math.min(s * x, s * (x - frame)), 0, -z], [Math.max(s * x, s * (x - frame)), head, z], bar);
      for (const [a, b] of stretches) casing([a, 0, -z * 0.6], [b, frame * 1.4, z * 0.6], bar);
      for (const [a, b] of panes) {
        if (a > -x + frame + 0.01) casing([a - frame / 2, frame * 1.4, -z * 0.6], [a + frame / 2, head, z * 0.6], bar);
        if (door && Math.abs(b - from) < 0.01) casing([b - frame / 2, 0, -z * 0.8], [b + frame / 2, head, z * 0.8], bar);
      }
      if (side) casing([-x - 0.02, head * 0.62, z], [-x + 0.06, head * 0.62 + 0.6, z + 0.66], {});
    });
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, browColor ?? color);
      casing([-x, head, -z], [x, high, z], {});
      casing([-x + frame, head - 0.05, z * 0.6], [x - frame, head, z], { ease: 0, tone: 0.8 });
    });
    if (lit !== null) within(into, 'glow', own, builder => builder.box(0, head - 0.062, z * 0.8, wide - frame * 2, 0.012, 0.03, C(lit)));
    within(into, 'clear', own, builder => {
      for (const [a, b] of panes) builder.box((a + b) / 2, frame * 1.4, 0, b - a - frame, head - frame * 1.4, 0.012, C(PANE));
    });
    if (down > 0.05)
      within(into, 'iron', own, builder => {
        const { casing } = metalBench(builder, own, shutter),
          slat = detail ? 0.4 : 0.09,
          many = Math.max(1, Math.round(down / slat));
        // before the glass, in rolled slats
        for (let i = 0; i < many; i++)
          casing([-x + frame, head - ((i + 1) * down) / many + 0.004, z], [x - frame, head - (i * down) / many, z + 0.018], {
            ease: detail ? 0 : 0.006,
            tone: 0.94 + 0.08 * (i % 2),
          });
        casing([-x + frame, head - down, z - 0.004], [x - frame, head - down + 0.07, z + 0.03], { tone: 0.75 });
      });
    return {
      name: standAt(own, [0, head + brow * 0.28, z + 0.001], wide * 0.86, undefined, { high: brow * 0.5 }),
      door: standAt(own, [door ? from + door / 2 : 0, 0, 0], door || 1, deep),
      panes: panes.map(([a, b]) => standAt(own, [(a + b) / 2, 0, -z], b - a, 0.6, { high: head })),
      bars:
        shut > 0.6
          ? [standAt(own, [0, 0, 0], wide, deep, { high })]
          : [...stretches, [-x, -x + frame], [x - frame, x]].map(([a, b]) => standAt(own, [(a + b) / 2, 0, 0], b - a, deep, { high })),
      ...(side && { side: standAt(own, [-x + 0.061, head * 0.62 + 0.3, z + 0.33], 0.6, undefined, { turn: Math.PI / 2, high: 0.5 }) }),
    };
  },
);

/** A wall dressed in panels, each framed and none like the next: cut again and again, the larger ones first. Joint: `panels`. */
export const patchPanels = definePart(
  'patchPanels',
  {
    wide: [null, 0.2, 80, 'm'],
    high: [null, 0.2, 20, 'm'],
    least: [0.42, 0.1, 3, 'm'], // the shortest side of one
    most: [1.7, 0.2, 8, 'm'], // the longest
    frame: [0.05, 0.004, 0.3, 'm'],
    out: [0.04, 0.005, 0.3, 'm'],
    colors: [[0xb9bbb8, 0xc9cac6, 0xa9acaa]],
    edge: [BLACK],
    of: ['iron'],
  },
  (into, own) => {
    const { fits, least, most, frame, out, colors, edge, of, seed } = own,
      wide = own.wide ?? fits?.wide ?? 4,
      high = own.high ?? fits?.high ?? 3,
      chance = mulberry32(seed),
      panels = [];
    function cut(x0, y0, x1, y1) {
      const [w, h] = [x1 - x0, y1 - y0],
        isWide = w > h * (0.6 + 0.8 * chance()),
        long = isWide ? w : h;
      if (long < least * 2 + 0.02 || (long < most && chance() < 0.3)) return void panels.push([x0, y0, x1, y1]);
      const at = Math.min(long - least, Math.max(least, long * (0.28 + 0.44 * chance())));
      if (isWide) {
        cut(x0, y0, x0 + at, y1);
        cut(x0 + at, y0, x1, y1);
      } else {
        cut(x0, y0, x1, y0 + at);
        cut(x0, y0 + at, x1, y1);
      }
    }
    cut(-wide / 2, 0, wide / 2, high);
    within(into, of, own, builder =>
      metalBench(builder, own, edge).casing([-wide / 2, 0, 0], [wide / 2, high, out * 0.7], { ease: 0, against: [[0, 0, -1]] }),
    );
    within(into, of, own, builder => {
      for (const [x0, y0, x1, y1] of panels) {
        const { casing } = metalBench(builder, { ...own, seed: own.seed + panels.length }, colors[Math.floor(chance() * colors.length)]);
        casing([x0 + frame / 2, y0 + frame / 2, out * 0.7], [x1 - frame / 2, y1 - frame / 2, out], {
          ease: 0,
          tone: 0.95 + 0.1 * chance(),
          against: [[0, 0, -1]],
        });
      }
    });
    return { panels: panels.map(([x0, y0, x1, y1]) => standAt(own, [(x0 + x1) / 2, y0, out], x1 - x0, undefined, { high: y1 - y0 })) };
  },
);

/** An open grid that hangs under a floor, one sees through between its blades. It hangs at its joint, its underside at y 0. Joint: `under`. */
export const gridCeiling = definePart(
  'gridCeiling',
  {
    wide: [6, 0.4, 80, 'm'],
    deep: [6, 0.4, 80, 'm'],
    cell: [0.3, 0.05, 2, 'm'],
    blade: [0.012, 0.002, 0.1, 'm'],
    high: [0.07, 0.01, 0.6, 'm'],
    main: [1.2, 0, 10, 'm'], // from one stronger blade to the next; 0 for none
    color: [0xdedfdc],
  },
  (into, own) => {
    const { wide, deep, blade, high, main, color, detail } = own,
      cell = own.cell * (detail + 1),
      [across, down] = [Math.max(1, Math.round(wide / cell)), Math.max(1, Math.round(deep / cell))],
      every = main ? Math.max(1, Math.round(main / cell)) : Infinity,
      strong = i => (i % every === 0 ? 2.4 : 1);
    within(into, 'iron', own, builder => {
      const paint = C(color),
        put = (x, z, w, d, k) => builder.box(x, k > 1 ? -0.012 : 0, z, w, high + (k > 1 ? 0.012 : 0), d, paint);
      for (let i = 0; i <= across; i++) put(-wide / 2 + (i / across) * wide, 0, blade * strong(i), deep, strong(i));
      for (let j = 0; j <= down; j++) put(0, -deep / 2 + (j / down) * deep, wide, blade * strong(j) * 0.98, strong(j));
    });
    return { under: standAt(own, [0, 0, 0], wide, deep) };
  },
);

/** A shallow box of light that hangs level, seen from below: a frame and a face that shines. It hangs at its joint, its face at y 0. Joints: `lamp`, `wires`. */
export const glowBox = definePart(
  'glowBox',
  {
    wide: [1.2, 0.1, 10, 'm'],
    deep: [1.2, 0.1, 10, 'm'],
    high: [0.16, 0.02, 1, 'm'],
    band: [0.12, 0, 2, 'm'], // its white rim; the face within it shines in its own colour
    drop: [0.5, 0, 6, 'm'], // the length of its wires
    color: [0xf2f2ee],
    lit: [0xffc27a],
    power: [0.6, 0, 3],
  },
  (into, own) => {
    const { wide, deep, high, band, drop, color, lit, power } = own,
      [x, z] = [wide / 2, deep / 2];
    within(into, 'iron', own, builder => {
      const { casing, plate } = metalBench(builder, own, color);
      if (band) {
        for (const s of [-1, 1]) {
          casing([-x, 0, Math.min(s * z, s * (z - band))], [x, high, Math.max(s * z, s * (z - band))], { ease: 0 });
          casing([Math.min(s * x, s * (x - band)), 0, -z + band], [Math.max(s * x, s * (x - band)), high, z - band], {
            ease: 0,
            against: FACES,
          });
        }
      }
      casing([-x + band, high - 0.01, -z + band], [x - band, high, z - band], { ease: 0 });
      if (drop) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) plate([u * (x - 0.03), high, v * (z - 0.03)], [u * (x - 0.03), high + drop, v * (z - 0.03)], 0.004, 0.004, { ease: 0, tone: 0.5 }); // prettier-ignore
    });
    within(into, 'glow', own, builder =>
      builder.box(
        0,
        0.02,
        0,
        wide - band * 2,
        high - 0.03,
        deep - band * 2,
        C(lit).map(value => value * power),
      ),
    );
    return { lamp: standAt(own, [0, 0, 0], wide, deep), wires: standAt(own, [0, high + drop, 0], wide, deep) };
  },
);

/** A board that hangs over a way and is read from both sides. It hangs from its joint. Joints: `faces`, the foot of the words on each side; `lines`, one under another on the front, then on the back; `ends`, for a number on each side of the end panel. */
export const hungBoard = definePart(
  'hungBoard',
  {
    wide: [1.6, 0.2, 12, 'm'],
    high: [0.5, 0.1, 4, 'm'],
    thick: [0.05, 0.005, 0.4, 'm'],
    drop: [0.8, 0, 8, 'm'], // the length of its wires
    rows: [1, 1, 8],
    end: [0, 0, 0.8], // share of the board reserved for a number at its left end, seen from the front
    head: [0, 0, 1], // the share of its height that is of its second colour, from the top
    color: [0x2b5d46],
    band: [0xb3262b],
    of: ['iron'],
  },
  (into, own) => {
    const { wide, high, thick, drop, rows, head, end, color, band, of } = own,
      panel = wide * end,
      low = -drop - high,
      each = (high * (1 - head)) / rows;
    within(into, of, own, builder => {
      const { casing, plate } = metalBench(builder, own, color);
      casing([panel - wide / 2, low, -thick / 2], [wide / 2, low + high * (1 - head), thick / 2]);
      if (drop) for (const s of [-1, 1]) plate([s * wide * 0.42, -drop, 0], [s * wide * 0.42, 0, 0], 0.006, 0.006, { ease: 0, tone: 0.6 });
    });
    if (head || end)
      within(into, of, own, builder => {
        const { casing } = metalBench(builder, own, band);
        if (head) casing([panel - wide / 2, low + high * (1 - head), -thick / 2], [wide / 2, low + high, thick / 2]);
        if (end) casing([-wide / 2, low, -thick / 2], [panel - wide / 2, low + high, thick / 2]);
      });
    const on = (turn, y, room, x = panel / 2, span = wide - panel) =>
      standAt(own, [x, y, (Math.cos(turn) * thick) / 2], span * 0.88, undefined, { turn, high: room });
    return {
      ends: end ? [0, Math.PI].map(turn => on(turn, low + high * 0.22, high * 0.56, (panel - wide) / 2, panel)) : [],
      faces: [0, Math.PI].map(turn => on(turn, low + high * 0.28, high * 0.5)),
      heads: head ? [0, Math.PI].map(turn => on(turn, low + high * (1 - head * 0.76), high * head * 0.52)) : [],
      lines: [0, Math.PI].flatMap(turn =>
        Array.from({ length: rows }, (_, i) => on(turn, low + high * (1 - head) - (i + 0.74) * each, each * 0.5)),
      ),
    };
  },
);

/**
 * A band along a wall over what is sold there, its middle at the joint and its back on the wall: boards with a strip of another colour at their foot, and light along the upper edge. Joints: `name`, the foot of
 * the letters on it, with their room; `foot`, the middle of its lower edge.
 */
export const wallBand = definePart(
  'wallBand',
  {
    wide: [6, 0.4, 80, 'm'],
    high: [0.7, 0.1, 3, 'm'],
    thick: [0.08, 0.01, 0.6, 'm'],
    strip: [0.14, 0, 0.9], // the share of its height that is of its second colour, at its foot
    each: [2.4, 0.4, 12, 'm'], // the length of one board, at most
    glow: [0.5, 0, 3], // how bright the light over it is; 0 for none
    color: [0xe9e5da],
    band: [0x2b5d46],
    lit: [0xffe2b8],
    of: ['iron'],
  },
  (into, own) => {
    const { wide, high, thick, strip, each, glow, color, band, lit, of } = own,
      boards = Math.max(1, Math.ceil(wide / each)),
      share = wide / boards,
      [foot, seam] = [-high / 2, -high / 2 + high * strip],
      hidden = { against: [[0, 0, -1]] };
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color);
      for (let i = 0; i < boards; i++)
        casing([-wide / 2 + i * share + 0.002, seam, 0], [-wide / 2 + (i + 1) * share - 0.002, high / 2, thick], hidden);
    });
    if (strip)
      within(into, of, own, builder =>
        metalBench(builder, own, band).casing([-wide / 2, foot, 0], [wide / 2, seam, thick + 0.012], hidden),
      );
    if (glow) {
      const bright = C(lit).map(value => value * glow);
      within(into, 'glow', own, builder => builder.box(0, high / 2, thick / 2, wide - 0.06, 0.02, thick * 0.4, bright));
    }
    return {
      name: standAt(own, [0, seam + (high / 2 - seam) * 0.26, thick], wide * 0.86, undefined, { high: (high / 2 - seam) * 0.48 }),
      foot: standAt(own, [0, foot, thick / 2], wide, thick),
    };
  },
);

/**
 * What keeps trolleys and mops off a cabinet, along the foot of its face: a low kerb, and a bumper on brackets that stands out before it. Its joint is the foot of that face; `rail` is the middle of the bumper's outer side.
 */
export const footKerb = definePart(
  'footKerb',
  {
    wide: [null, 0.2, 80, 'm'], // as the face is, if not said
    out: [0.11, 0.03, 0.5, 'm'], // how far the bumper stands out of the face
    up: [0.26, 0.08, 1, 'm'], // to the bumper's middle
    step: [0.07, 0, 0.4, 'm'], // the height of the kerb; 0 for none
    bumper: [0.07, 0, 0.3, 'm'], // the breadth of its rail, seen from before; 0 for none
    every: [1.1, 0.2, 6, 'm'], // from one bracket to the next, at most
    stepColor: [RUBBER],
    railColor: [STEEL],
    of: ['polished'],
  },
  (into, own) => {
    const { out, up, step, bumper, every, stepColor, railColor, of } = own,
      wide = own.wide ?? own.fits?.wide ?? 2.5,
      x = wide / 2,
      end = Math.min(0.15, wide / 4), // from an end to its bracket
      fields = Math.max(1, Math.ceil((wide - end * 2) / every));
    if (step)
      within(into, 'iron', own, builder =>
        metalBench(builder, own, stepColor).casing([-x, 0, 0], [x, step, out * 0.55], { tone: 1.6, against: [[0, 0, -1]] }),
      );
    if (bumper)
      within(into, of, own, builder => {
        const { casing } = metalBench(builder, own, railColor);
        casing([-x, up - bumper / 2, out - 0.022], [x, up + bumper / 2, out]);
        for (let i = 0; i <= fields; i++) {
          const at = -x + end + (i / fields) * (wide - end * 2);
          casing([at - 0.015, up - 0.018, 0], [at + 0.015, up + 0.018, out - 0.022], { ease: 0, tone: 0.8, against: [[0, 0, 1]] });
        }
      });
    return { rail: standAt(own, [0, up, out], wide) };
  },
);

/**
 * A lit cross that stands out from a wall on two arms, seen from both ways along it: a dark case with a bright line round it and others within, as a chemist's is.
 * Its joint is on the wall. Joints: `face`, its middle towards +x, `under`, for a board below it.
 */
export const crossSign = definePart(
  'crossSign',
  {
    wide: [0.8, 0.2, 3, 'm'], // from tip to tip
    arm: [0.34, 0.15, 0.6], // how broad an arm is, as a share of that
    thick: [0.14, 0.03, 0.5, 'm'],
    out: [0.12, 0, 2, 'm'], // from the wall to its nearer tip
    lines: [3, 0, 8], // of light, one within the other
    line: [0.022, 0.004, 0.1, 'm'],
    color: [0x16211b],
    lit: [0x35e07a],
  },
  (into, own) => {
    const { wide, arm, thick, out, lines, line, color, lit, detail } = own,
      [reach, half, middle] = [wide / 2, (wide * arm) / 2, out + wide / 2],
      // the bars of a cross `within` metres inside its edge, as `[z0, z1, y0, y1]` from its middle
      bars = inset => {
        const [far, near] = [reach - inset, half - inset];
        return [[-far, far, -near, near], [-near, near, near, far], [-near, near, -far, -near]]; // prettier-ignore
      };
    within(into, 'iron', own, builder => {
      const { casing, tube } = metalBench(builder, own, color);
      for (const [z0, z1, y0, y1] of bars(0)) casing([-thick / 2, y0, middle + z0], [thick / 2, y1, middle + z1], { ease: 0 });
      if (out) for (const y of [-half * 0.6, half * 0.6]) tube([[0, y, 0], [0, y, out + 0.02]], { thick: 0.03, sunk: true }); // prettier-ignore
    });
    within(into, 'glow', own, builder => {
      const shades = C(lit);
      for (let i = 0; i < (detail > 1 ? Math.min(1, lines) : lines); i++) {
        const inset = 0.012 + (i * half) / Math.max(1, lines),
          [far, near] = [reach - inset, half - inset],
          round = [[near, far], [near, near], [far, near], [far, -near], [near, -near], [near, -far], [-near, -far], [-near, -near], [-far, -near], [-far, near], [-near, near], [-near, far]]; // prettier-ignore
        round.forEach(([z, y], k) => {
          const [toZ, toY] = round[(k + 1) % round.length],
            tone = 1 - i * 0.16;
          builder.box(0, (y + toY) / 2, middle + (z + toZ) / 2, thick + 0.008, Math.abs(toY - y) + line, Math.abs(toZ - z) + line, shades.map(value => value * tone)); // prettier-ignore
        });
      }
    });
    return {
      face: standAt(own, [thick / 2 + 0.006, 0, middle], wide, undefined, { turn: Math.PI / 2, high: wide }),
      under: standAt(own, [0, -reach, middle], thick, wide),
    };
  },
);
