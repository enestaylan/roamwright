/**
 * What fills a room to train in, beside the weights and the belts of sport-parts.js: a bicycle that stays where it is, a tower with a cable to pull, a pile of mats,
 * a mirror along a wall, and the cup that was won.
 *
 * ```js
 * import { pileOfMats, pedalBike, pullTower, wallMirror, wonCup } from 'roamwright/geometry/props/gym-parts.js';
 *
 * pedalBike(into, { shown: 0x7fb7c8 }); // its joint is the floor under its middle; who rides it faces -z
 * pullTower(into, { seat: 0 }); // without its bench, to stand at
 * pileOfMats(into, { many: 9, colors: [0x2f5f9a, 0x2b2d33] });
 * wallMirror(into, { wide: 6, panes: 4 }); // its joint is the middle of its own foot, the wall behind it: hang it as high as it is to be
 * wonCup(into, { high: 0.42 });
 * ```
 *
 * @level part
 * @need an exercise bicycle, a cable machine, a pile of mats, a mirror along a wall, a trophy
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { RUBBER, metalBench } from './sheet-metal.js';
import { timber } from './timber.js';
import { turnedAt } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

const PLAIN = { ease: 0, step: Infinity, end: 1 };

/** A bicycle that stands still, its wheel in a case. One sits on it facing -z. Joints: `seat`, `panel`. */
export const pedalBike = definePart(
  'pedalBike',
  {
    long: [1.15, 0.5, 2.4, 'm'],
    wide: [0.5, 0.25, 1, 'm'], // of its feet
    high: [1.28, 0.6, 2, 'm'], // of its bars
    seat: [0.98, 0.4, 1.5, 'm'], // how high one sits
    wheel: [0.24, 0.1, 0.6, 'm'], // the radius of its case
    metal: [0x35393d],
    cover: [0x1f2124], // of the case and the saddle
    shown: [0x7fb7c8], // what its panel shows; null for none
  },
  (into, own) => {
    const { long, wide, high, seat, wheel, metal, cover, shown, detail } = own,
      front = -long / 2 + wheel * 1.02, // its case ends where its foot does
      back = long * 0.2,
      hub = wheel + 0.1;
    within(into, 'iron', own, builder => {
      const { tube, plate } = metalBench(builder, own, metal);
      for (const z of [-long / 2 + 0.05, long / 2 - 0.05]) plate([-wide / 2, 0.03, z], [wide / 2, 0.03, z], 0.07, 0.05);
      plate([0, 0.05, -long / 2 + 0.05], [0, 0.05, long / 2 - 0.05], 0.07, 0.05);
      plate([0, 0.06, back - 0.05], [0, seat - 0.08, back + 0.08], 0.055, 0.05);
      plate([0, hub, front], [0, high - 0.06, front + 0.12], 0.06, 0.06);
      const bars = high - 0.03;
      tube(
        [
          [-0.2, bars + 0.05, front + 0.42],
          [-0.23, bars, front + 0.2],
          [0, bars - 0.02, front + 0.12],
          [0.23, bars, front + 0.2],
          [0.2, bars + 0.05, front + 0.42],
        ],
        { thick: 0.03, bend: 0.05 },
      );
      for (const side of [-1, 1]) {
        const [y, z] = [0.33 + side * 0.12, back - 0.24 - side * 0.08];
        plate([side * 0.09, 0.33, back - 0.24], [side * 0.09, y, z], 0.03, 0.02);
        plate([side * 0.1, y, z], [side * 0.2, y, z], 0.09, 0.025);
      }
    });
    within(into, 'polished', own, builder => {
      // the wheel's case: a flat drum on its side, and on to the pedals
      const sides = [18, 12, 8][detail],
        round = Array.from({ length: sides }, (_, i) => (i * 2 * Math.PI) / sides);
      for (const angle of round) {
        const next = angle + (2 * Math.PI) / sides,
          at = a => [0, hub + Math.sin(a) * wheel * 0.52, front + Math.cos(a) * wheel * 0.52];
        timber(
          builder,
          at(angle),
          at(next),
          { wide: wheel * 0.98, thick: 0.1, across: [0, Math.sin(angle), Math.cos(angle)], ...PLAIN },
          C(cover),
        );
      }
      timber(builder, [0, hub - 0.02, front], [0, 0.33, back - 0.24], { wide: 0.08, thick: 0.15, across: [1, 0, 0], ...PLAIN }, C(cover));
      timber(builder, [0, seat - 0.05, back - 0.09], [0, seat - 0.035, back + 0.2], { wide: 0.17, thick: 0.07, across: [1, 0, 0], ...PLAIN }, C(cover)); // prettier-ignore
      timber(builder, [0, high - 0.02, front + 0.13], [0, high + 0.14, front + 0.08], { wide: 0.22, thick: 0.035, across: [1, 0, 0], ...PLAIN }, C(cover)); // prettier-ignore
    });
    if (shown !== null)
      within(
        into,
        'glow',
        own,
        builder =>
        timber(builder, [0, high + 0.01, front + 0.14], [0, high + 0.12, front + 0.106], { wide: 0.15, thick: 0.004, across: [1, 0, 0], ...PLAIN }, C(shown)), // prettier-ignore
      );
    return {
      seat: standAt(own, [0, seat, back + 0.05], 0.17, 0.28, { turn: Math.PI }),
      panel: standAt(own, [0, high + 0.14, front + 0.1], 0.2),
    };
  },
);

/** A tower of plates with a cable over a wheel and a bar to pull down, its back to -z. Joints: `bar`, `seat` (none where it has no bench). */
export const pullTower = definePart(
  'pullTower',
  {
    wide: [0.72, 0.3, 3, 'm'],
    deep: [1.15, 0.4, 3, 'm'], // of its foot
    high: [2.2, 1, 3.5, 'm'],
    plates: [14, 1, 40], // of its weight, one over the other
    bar: [1.1, 0.1, 2.4, 'm'],
    hangs: [0.42, 0.05, 2, 'm'], // the bar, under the top
    seat: [0.48, 0, 0.9, 'm'], // how high its bench is; 0 for none
    metal: [0xd7d9d8],
    weights: [0x24272a],
    pad: [0x1b1d20],
  },
  (into, own) => {
    const { wide, deep, high, plates, bar, hangs, seat, metal, weights, pad, detail } = own,
      back = -deep / 2,
      out = back + 0.62, // where the cable falls
      grip = high - hangs;
    within(into, 'iron', own, builder => {
      const { plate } = metalBench(builder, own, metal);
      for (const side of [-1, 1]) {
        const x = side * (wide / 2 - 0.04);
        plate([x, 0, back + 0.08], [x, high - 0.01, back + 0.08], 0.08, 0.06);
        plate([x, 0.03, back], [x, 0.03, deep / 2], 0.07, 0.06, { across: [1, 0, 0] });
      }
      plate([-wide / 2 - 0.004, high - 0.04, back + 0.08], [wide / 2 + 0.004, high - 0.04, back + 0.08], 0.08, 0.08);
      plate([0, high - 0.05, back + 0.08], [0, high - 0.03, out + 0.05], 0.06, 0.08);
    });
    within(into, 'iron', own, builder => {
      const { plate, tube } = metalBench(builder, own, weights),
        each = Math.min(0.035, (high * 0.6) / plates),
        drawn = detail > 1 ? 1 : plates;
      for (let i = 0; i < drawn; i++) {
        const low = 0.14 + ((i * plates) / drawn) * each;
        plate([-wide / 2 + 0.1, low + (each * plates) / drawn / 2, back + 0.13], [wide / 2 - 0.1, low + (each * plates) / drawn / 2, back + 0.13], 0.13, (each * plates) / drawn - 0.006, { across: [0, 0, 1] }); // prettier-ignore
      }
      for (const x of [-0.12, 0.12]) tube([[x, 0.08, back + 0.13], [x, high - 0.06, back + 0.13]], { thick: 0.02 }); // prettier-ignore
      tube([[0, 0.14 + plates * each, back + 0.13], [0, high - 0.02, back + 0.13], [0, high - 0.02, out], [0, grip, out]], { thick: 0.007 }); // prettier-ignore
      tube(
        [
          [-bar / 2, grip - 0.09, out],
          [-bar / 2 + 0.16, grip, out],
          [bar / 2 - 0.16, grip, out],
          [bar / 2, grip - 0.09, out],
        ],
        { thick: 0.03, bend: 0.03 },
      );
    });
    if (seat) {
      within(into, 'cloth', own, builder => builder.box(0, seat - 0.07, out + 0.1, 0.3, 0.07, 0.42, C(pad)));
      within(into, 'iron', own, builder => {
        const { plate } = metalBench(builder, own, metal);
        plate([0, 0.03, out + 0.1], [0, seat - 0.07, out + 0.1], 0.07, 0.07);
        plate([-wide / 2 + 0.04, 0.03, out + 0.1], [wide / 2 - 0.04, 0.03, out + 0.1], 0.06, 0.05);
      });
    }
    return {
      bar: standAt(own, [0, grip, out], bar),
      ...(seat && { seat: standAt(own, [0, seat, out + 0.1], 0.3, 0.42, { turn: Math.PI }) }),
    };
  },
);

/** Mats laid one on the other, none quite over the last. Joint: `top`. */
export const pileOfMats = definePart(
  'pileOfMats',
  {
    wide: [1.8, 0.3, 6, 'm'],
    deep: [0.62, 0.2, 4, 'm'],
    thick: [0.05, 0.004, 0.6, 'm'], // of one
    many: [6, 1, 60],
    stray: [0.03, 0, 0.3, 'm'], // how far one lies from its place
    colors: [[0x2f5f9a, 0x2f5f9a, 0x7a2f33]], // by chance
  },
  (into, own) => {
    const { wide, deep, thick, many, stray, colors, detail } = own;
    within(into, 'cloth', own, builder => {
      const { chance } = metalBench(builder, own, RUBBER),
        off = () => (chance() - 0.5) * 2 * stray;
      for (let i = 0; i < many; i++) {
        const [x, z, turn] = [off(), off(), off() * 0.6],
          tone = 0.9 + 0.2 * chance(),
          color = C(colors[Math.floor(chance() * colors.length)]).map(value => Math.min(0.95, value * tone)),
          y = (i + 0.5) * thick;
        timber(
          builder,
          [x - (wide / 2) * Math.cos(turn), y, z + (wide / 2) * Math.sin(turn)],
          [x + (wide / 2) * Math.cos(turn), y, z - (wide / 2) * Math.sin(turn)],
          {
            wide: deep,
            thick: thick * 0.94,
            across: [Math.sin(turn), 0, Math.cos(turn)],
            ease: detail ? 0 : thick * 0.18,
            step: Infinity,
            end: 1,
          },
          color,
        );
      }
    });
    // on one that lies by itself somebody stretches
    return {
      top: standAt(own, [0, many * thick, 0], wide, deep),
      ...(many === 1 && { station: standAt(own, [0, thick, -deep * 0.14]) }),
    };
  },
);

/** A mirror along a wall, in panes side by side, its joint its own foot at that wall. */
export const wallMirror = definePart(
  'wallMirror',
  {
    wide: [3, 0.1, 40, 'm'],
    high: [2, 0.1, 6, 'm'],
    panes: [3, 1, 40],
    gap: [0.006, 0, 0.1, 'm'], // between two of them
    frame: [0, 0, 0.3, 'm'], // the breadth of a frame round it all; 0 for none
    color: [0x3a3d40], // of the frame
    silver: [0xc9d3d8],
  },
  (into, own) => {
    const { wide, high, panes, gap, frame, color, silver } = own,
      each = wide / panes;
    within(into, 'mirror', own, builder => {
      const { casing } = metalBench(builder, own, silver);
      for (let i = 0; i < panes; i++)
        casing([-wide / 2 + i * each + gap / 2, 0, 0], [-wide / 2 + (i + 1) * each - gap / 2, high, 0.011], {
          against: [[0, 0, -1]],
        });
    });
    if (frame)
      within(into, 'iron', own, builder => {
        const { casing } = metalBench(builder, own, color),
          [left, right, low, top] = [-wide / 2, wide / 2, 0, high];
        casing([left - frame, low, 0], [right + frame, low + frame, 0.022]);
        casing([left - frame, top, 0], [right + frame, top + frame, 0.022]);
        casing([left - frame, low, 0], [left, top, 0.022]);
        casing([right, low, 0], [right + frame, top, 0.022]);
      });
    return { face: standAt(own, [0, high / 2, 0.01], wide, undefined, { high }) };
  },
);

/** A cup that was won, on its foot. Joint: `rim`. */
export const wonCup = definePart(
  'wonCup',
  {
    high: [0.32, 0.05, 2, 'm'], // with its foot
    wide: [0.42, 0.15, 1.2], // its bowl's breadth, as a share of its height
    foot: [0.22, 0, 0.6], // the block it stands on, likewise
    handles: [2, 0, 2],
    metal: [0xc7a24a],
    block: [0x2a201a],
  },
  (into, own) => {
    const { high, wide, foot, handles, metal, block, detail } = own,
      base = high * foot,
      tall = high - base,
      round = (high * wide) / 2;
    if (base)
      within(into, 'polished', own, builder => {
        const { casing } = metalBench(builder, own, block);
        casing([-round * 0.72, 0, -round * 0.72], [round * 0.72, base, round * 0.72]);
      });
    within(into, 'iron', own, builder => {
      const profile = [
        [0, 0],
        [round * 0.55, 0],
        [round * 0.5, tall * 0.05],
        [round * 0.14, tall * 0.14],
        [round * 0.12, tall * 0.3],
        [round * 0.5, tall * 0.4],
        [round * 0.88, tall * 0.62],
        [round, tall],
        [round * 0.93, tall],
        [round * 0.8, tall * 0.64, 0.7],
        [0, tall * 0.44, 0.6],
      ];
      turnedAt(builder, [0, base, 0], profile, { sides: sidesFor(round, detail) }, C(metal));
      const { tube } = metalBench(builder, own, metal);
      for (const side of [-1, 1].slice(0, handles)) {
        const at = (out, up) => [side * round * out, base + tall * up, 0];
        tube([at(0.97, 0.92), at(1.5, 0.96), at(1.45, 0.62), at(0.72, 0.5)], { thick: high * 0.03, bend: high * 0.08, sunk: true });
      }
    });
    return { rim: standAt(own, [0, high, 0], round, round) };
  },
);
