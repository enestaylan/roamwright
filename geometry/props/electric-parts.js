/**
 * Lamps that burn by electricity: a case under a ceiling with a milky sheet, a grid of slats or bare tubes; a spot sunk into a ceiling, set under it or turned
 * at a wall; a shade over a bulb on its cord; a low post beside a path; and a sign that shines from within. Lit they glow, unlit they are pale glass; the joint `flame` says where the light
 * is, as with every lamp.
 *
 * And the round loudspeaker of a hall, on its bracket. What hangs or is let into a ceiling has the ceiling at its joint and is below it.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { cordShade, lightCase } from 'roamwright/geometry/props/electric-parts.js';
 *
 * cordShade(new GeometryBuilder(), { shape: 'drum', wide: 0.92, high: 0.18, twin: true, diffuser: true }); // a gallery
 * cordShade(new GeometryBuilder(), { shape: 'cone', drop: 0.4 }); // over a kitchen table
 * cordShade(new GeometryBuilder(), { shape: 'bell', wide: 0.26, color: 0x586b5b, drop: 1.6 }); // a reading booth
 * lightCase(new GeometryBuilder(), { wide: 0.6, deep: 0.6, front: 'slats' }); // an office's
 * lightCase(new GeometryBuilder(), { wide: 0.18, deep: 1.5, front: 'tubes', tubes: 1, drop: 0.6 }); // a workshop's, on two wires
 * ```
 *
 * @level part
 * @need the lamps of a school, an office, a shop, a workshop, a station: ceiling lights, spots, shades, exit signs
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { OVER, standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { bentRod, turned, turnedAt } from './turned.js';
import { paintedLine } from './painted-line.js';

const DAYLIGHT = 0xf0f3f9,
  WARM = 0xffe6c4,
  DULL = 0xcfd2d0,
  WIRE = 0x3a3c3e,
  FOIL = 0xf6f7f7; // the bright slats under a tube

const shines = { lit: [true], dull: [DULL] };
const below = (own, y, more) => ({ flame: { ...standAt(own, [0, y, 0]), ...more } });

/** A case of tubes under a ceiling, let into it, or hung on two wires. Joint: `flame`. */
export const lightCase = definePart(
  'lightCase',
  {
    wide: [0.6, 0.04, 6, 'm'],
    deep: [0.6, 0.04, 12, 'm'],
    high: [0.08, 0, 1, 'm'], // 0 lies level with the ceiling
    drop: [0, 0, 20, 'm'], // the wires it hangs on
    front: ['milky'], // or 'slats', 'tubes'
    tubes: [2, 1, 12], // of 'slats' and 'tubes'
    rim: [0.02, 0.002, 0.4, 'm'],
    ...shines,
    glass: [DAYLIGHT], // as it shines
    of: ['iron'],
    color: [0xe9eae8],
  },
  (into, own) => {
    const { wide, deep, drop, front, tubes, rim, lit, glass, dull, of, color, detail } = own,
      high = own.high || 0.004,
      [x, z] = [wide / 2, deep / 2],
      top = -drop,
      low = top - high,
      sunk = front === 'milky' ? 0.004 : Math.min(0.045, high * 0.7);
    if (!['milky', 'slats', 'tubes'].includes(front))
      throw new Error(`lightCase has no front "${front}". It is one of milky, slats, tubes.`);
    const open = front === 'tubes';
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color),
        roofed = drop ? {} : { against: OVER };
      if (open) casing([-x, low + sunk, -z], [x, top, z], roofed);
      else {
        for (const s of [-1, 1]) {
          casing([s > 0 ? x - rim : -x, low, -z], [s > 0 ? x : -x + rim, top, z], roofed);
          casing([-x + rim, low, s > 0 ? z - rim : -z], [x - rim, top, s > 0 ? z : -z + rim], roofed);
        }
        casing([-x + rim, top - 0.003, -z + rim], [x - rim, top, z - rim], roofed);
      }
      if (front === 'slats' && !detail) {
        const [across, along] = [Math.max(1, Math.round(wide / 0.15)), Math.max(1, Math.round(deep / 0.15))],
          [w, d] = [(wide - rim * 2) / across, (deep - rim * 2) / along],
          foil = metalBench(builder, { ...own, detail: 2 }, FOIL).casing;
        for (let i = 1; i < across; i++)
          foil([-x + rim + i * w - 0.0015, low, -z + rim], [-x + rim + i * w + 0.0015, low + sunk * 0.8, z - rim]);
        for (let i = 1; i < along; i++)
          foil([-x + rim, low, -z + rim + i * d - 0.0015], [x - rim, low + sunk * 0.8, -z + rim + i * d + 0.0015]);
      }
      if (drop) for (const s of [-1, 1]) bentRod(builder, wide > deep ? [[s * x * 0.8, top, 0], [s * x * 0.8, 0, 0]] : [[0, top, s * z * 0.8], [0, 0, s * z * 0.8]], { thick: 0.004, sides: 3, sunk: true }, C(WIRE)); // prettier-ignore
    });
    const shade = C(lit ? glass : dull),
      stuff = lit ? 'glow' : 'polished';
    within(into, stuff, own, builder => {
      if (front === 'milky') return void metalBench(builder, { ...own, detail: 2 }, lit ? glass : dull).casing([-x + rim, low + sunk, -z + rim], [x - rim, low + sunk + 0.002, z - rim], { against: OVER }); // prettier-ignore
      const lies = wide > deep, // tubes lie along the longer side
        [long, broad] = lies ? [wide, deep] : [deep, wide],
        thick = Math.min(0.026, (broad / tubes) * 0.8);
      for (let i = 0; i < tubes; i++) {
        const side = ((i + 0.5) / tubes - 0.5) * (broad - rim * 2),
          end = long / 2 - rim - 0.01,
          y = low + (open ? sunk - thick / 2 - 0.004 : Math.max(sunk, thick / 2 + 0.004));
        bentRod(builder, lies ? [[-end, y, side], [end, y, side]] : [[side, y, -end], [side, y, end]], { thick, across: lies ? [0, 0, 1] : [1, 0, 0], sides: detail ? 4 : 8 }, shade); // prettier-ignore
      }
    });
    return below(own, low - 0.02);
  },
);

/** A round spot sunk into the floor (`up`) or ceiling, `out` of it in its own can, or turned aside by `tilt` on a stem. Joint: `flame`. */
export const spotCan = definePart(
  'spotCan',
  {
    wide: [0.12, 0.02, 2, 'm'],
    up: [false], // stands on its foot instead of hanging from its head
    out: [0, 0, 2, 'm'], // how long the can under the ceiling is; 0 for one sunk into it
    stem: [0, 0, 6, 'm'], // what the can hangs by
    tilt: [0, -1.6, 1.6, 'radians'], // turned towards +z; it needs a stem
    ...shines,
    glass: [WARM],
    of: ['iron'],
    color: [0xe4e5e3],
  },
  (into, own) => {
    const { wide, up, out, stem, tilt, lit, glass, dull, of, color, detail } = own,
      radius = wide / 2,
      sides = detail > 1 ? 6 : detail ? 9 : 16,
      long = out || 0.004,
      sign = up ? 1 : -1,
      pose = new Matrix4().makeRotationX(up ? tilt : Math.PI - tilt).setPosition(0, sign * stem, 0); // the can is turned about its top, its mouth along its own +y
    within(into, of, own, builder => {
      const can = out ? [[0, 0], [radius, 0], [radius, long], [radius * 0.86, long], [radius * 0.78, long - Math.min(0.03, long * 0.3)]] : [[radius * 1.16, 0], [radius * 1.16, 0.002], [radius, long], [radius * 0.86, 0.001]]; // prettier-ignore
      turnedAt(builder, pose, can, { sides }, C(color));
      if (stem) bentRod(builder, [[0, 0, 0], [0, sign * (stem + 0.004), 0]], { thick: Math.min(0.018, wide * 0.2), sides: 5, sunk: true }, C(color)); // prettier-ignore
    });
    const face = out ? long - Math.min(0.03, long * 0.3) : 0.0012;
    within(into, lit ? 'glow' : 'polished', own, builder => turnedAt(builder, pose, [[radius * 0.86, face - 0.001], [0, face]], { sides }, C(lit ? glass : dull))); // prettier-ignore
    const at = standAt(own, [0, sign * (stem + Math.cos(tilt) * (long + 0.02)), Math.sin(tilt) * (long + 0.02)]);
    return { flame: at };
  },
);

// Half outlines of shades from the neck to the rim: shares of half the breadth and of the height down.
const SHADES = {
  dome: [[0.12, 0], [0.3, 0.03], [0.5, 0.1], [0.68, 0.22], [0.83, 0.4], [0.94, 0.64], [1, 1]], // prettier-ignore
  cone: [[0.14, 0], [0.18, 0.1], [1, 1]], // prettier-ignore
  drum: [[0.96, 0], [1, 1]], // prettier-ignore
  bell: [[0.16, 0], [0.3, 0.06], [0.44, 0.3], [0.56, 0.6], [0.78, 0.86], [1, 1]], // prettier-ignore
};

/** A shade over a bulb, hung on a cord from the ceiling. Its joint is on the ceiling. Joint: `flame`, in the shade's mouth. */
export const cordShade = definePart(
  'cordShade',
  {
    wide: [0.42, 0.04, 6, 'm'],
    high: [0.24, 0.02, 4, 'm'],
    drop: [0.9, 0, 30, 'm'], // from the ceiling to its neck
    shape: ['dome'], // or 'cone', 'drum', 'bell'
    twin: [false], // two suspension rods on the crosspiece of a drum
    diffuser: [false], // a sheet of opal glass across its mouth in place of a bare bulb
    bulb: [0.09, 0.01, 1, 'm'],
    ...shines,
    glass: [WARM],
    of: ['iron'],
    color: [0x2a2b2d],
    lining: [0xf0ece2],
    cord: [0x1d1e1f],
  },
  (into, own) => {
    const { wide, high, drop, shape, twin, diffuser, bulb, lit, glass, dull, of, color, lining, cord, detail } = own,
      half = SHADES[shape],
      sides = detail > 1 ? 8 : detail ? 12 : 22,
      wall = 0.003;
    if (twin && shape !== 'drum') throw new Error('Twin rods need a drum shade');
    if (!half) throw new Error(`cordShade has no shape "${shape}". It is one of ${Object.keys(SHADES).join(', ')}.`);
    const outside = half.map(([r, y]) => [(r * wide) / 2, -drop - y * high]),
      steps = detail > 1 ? [outside[0], outside.at(-1)] : outside;
    within(into, of, own, builder => {
      turned(builder, [...steps].reverse(), { sides }, C(color));
      if (shape !== 'drum')
        turned(builder, [[steps[0][0], -drop], [steps[0][0] * 0.7, -drop + 0.03], [0, -drop + 0.032]], { sides: 8 }, C(color)); // prettier-ignore
      else
        for (let i = 0; i < (twin ? 4 : 3); i++) {
          const turn = (i * Math.PI * 2) / (twin ? 4 : 3);
          const [a, b] = [Math.cos(turn), Math.sin(turn)].map(share => (share * wide * 0.96) / 2);
          bentRod(builder, [[0, -drop, 0], [a, -drop - 0.004, b]], { thick: 0.005, across: [0, 1, 0], sides: 3, sunk: true }, C(cord)); // prettier-ignore
        }
      if (drop && twin) {
        for (const x of [-wide / 10, wide / 10]) {
          bentRod(builder, [[x, -drop, 0], [x, 0, 0]], { thick: 0.012, sides: detail ? 4 : 8, sunk: true }, C(cord)); // prettier-ignore
          turnedAt(builder, [x, 0, 0], [[0, -0.014], [0.035, -0.014], [0.035, 0]], { sides: 10 }, C(color)); // prettier-ignore
        }
      } else if (drop) {
        bentRod(builder, [[0, -drop + (shape === 'drum' ? 0 : 0.02), 0], [0, -0.01, 0]], { thick: 0.007, sides: 4, sunk: true }, C(cord)); // prettier-ignore
        turned(builder, [[0, -0.022], [0.045, -0.02], [0.05, 0]], { sides: 10 }, C(color)); // prettier-ignore
      }
    });
    within(into, 'cloth', own, builder => turned(builder, steps.map(([r, y]) => [Math.max(0.001, r - wall), y - 0.001]), { sides }, C(lining))); // prettier-ignore
    if (diffuser) {
      const low = -drop - high + 0.006,
        rim = steps.at(-1)[0] - wall / 2;
      within(into, lit ? 'glow' : 'polished', own, builder =>
        turned(builder, [[0, low], [rim, low], [rim, low + 0.004], [0, low + 0.004]], { sides }, C(lit ? glass : dull))); // prettier-ignore
      return below(own, low, { clear: 0.004 });
    }
    const middle = -drop - high * 0.62,
      ball = Array.from({ length: detail ? 5 : 8 }, (_, i) => {
        const angle = (i / (detail ? 4 : 7)) * Math.PI;
        return [(Math.sin(angle) * bulb) / 2, middle - (Math.cos(angle) * bulb) / 2];
      });
    within(into, lit ? 'glow' : 'polished', own, builder => turned(builder, ball, { sides: detail ? 6 : 12 }, C(lit ? glass : dull)));
    return below(own, middle, { clear: bulb / 2 });
  },
);

/** A low post beside a path with a band of light under its cap, which shines on the ground and not into the eye. It stands at its joint. Joint: `flame`. */
export const lowPost = definePart(
  'lowPost',
  {
    wide: [0.14, 0.05, 1, 'm'],
    high: [0.75, 0.2, 2.5, 'm'],
    band: [0.09, 0.02, 0.6, 'm'], // how high the light is
    ...shines,
    glass: [WARM],
    of: ['iron'],
    color: [0x3a3b3c],
  },
  (into, own) => {
    const { wide, high, band, lit, glass, dull, of, color, detail } = own,
      radius = wide / 2,
      sides = detail > 1 ? 8 : detail ? 12 : 20,
      [low, top] = [high - radius * 0.5 - band, high - radius * 0.5];
    within(into, of, own, builder => {
      turned(builder, [[radius * 1.35, 0], [radius * 1.35, 0.012], [radius, 0.022], [radius, low - 0.008], [radius * 0.94, low], [0, low]], { sides }, C(color)); // prettier-ignore
      turned(builder, [[0, top], [radius * 0.96, top], [radius, top + 0.008], [radius * 0.94, top + radius * 0.3], [radius * 0.6, high - 0.004], [0, high]], { sides }, C(color)); // prettier-ignore
    });
    within(into, lit ? 'glow' : 'polished', own, builder =>
      turned(builder, [[radius * 0.8, low - 0.002], [radius * 0.8, top + 0.002]], { sides }, C(lit ? glass : dull)),
    ); // prettier-ignore
    return below(own, (low + top) / 2, { clear: radius });
  },
);

// Pictures of a lit sign as strokes and dots, in shares of its height from its middle: each breadth, then points.
const FIGURES = {
  // one who runs out through a door
  exit: {
    wide: 1.5,
    strokes: [
      [0.11, [[-0.1, 0.17], [-0.17, -0.08]]], // the body
      [0.075, [[-0.12, 0.15], [0.05, 0.1], [0.12, 0.2]]], [0.075, [[-0.1, 0.16], [-0.28, 0.12], [-0.33, -0.02]]], // the arms
      [0.085, [[-0.17, -0.06], [0.0, -0.15], [-0.02, -0.36]]], [0.085, [[-0.17, -0.06], [-0.26, -0.24], [-0.45, -0.27]]], // the legs
      [0.05, [[0.3, -0.4], [0.3, 0.4], [0.62, 0.4], [0.62, -0.4]]], // the door
    ],
    dots: [[-0.04, 0.3, 0.075]],
  }, // prettier-ignore
  right: { wide: 1, strokes: [[0.1, [[-0.32, 0], [0.32, 0]]], [0.1, [[0.05, 0.27], [0.32, 0], [0.05, -0.27]]]], dots: [] }, // prettier-ignore
  left: { wide: 1, strokes: [[0.1, [[0.32, 0], [-0.32, 0]]], [0.1, [[-0.05, 0.27], [-0.32, 0], [-0.05, -0.27]]]], dots: [] }, // prettier-ignore
  down: { wide: 1, strokes: [[0.1, [[0, 0.32], [0, -0.32]]], [0.1, [[-0.27, -0.05], [0, -0.32], [0.27, -0.05]]]], dots: [] }, // prettier-ignore
  cross: { wide: 1, strokes: [[0.2, [[-0.32, 0], [0.32, 0]]], [0.2, [[0, 0.32], [0, -0.32]]]], dots: [] }, // prettier-ignore
};

/**
 * A box that shines from within with a picture on it: the way out, an arrow, the cross of a chemist. On a wall, or under a ceiling with `hung`. Its joint is its
 * back's middle on the wall, or the ceiling over it. Joints: `flame`, `face` and `foot` for letters of one's own, about its middle or standing under it.
 */
export const litSign = definePart(
  'litSign',
  {
    wide: [0.36, 0.04, 20, 'm'],
    high: [0.18, 0.03, 10, 'm'],
    thick: [0.05, 0.005, 2, 'm'],
    shows: [['exit', 'right']], // side by side: 'exit', 'left', 'right', 'down', 'cross'; [] for none
    hung: [false], // under a ceiling, to be read from both sides
    drop: [0.12, 0, 6, 'm'],
    lit: [true],
    ground: [0x1f8a4c],
    ink: [0xf4fbf5],
    of: ['iron'],
    color: [0xe5e6e3],
  },
  (into, own) => {
    const { wide, high, thick, shows, hung, drop, lit, ground, ink, of, color, detail } = own,
      y = hung ? -drop - high / 2 : 0,
      z = hung ? 0 : thick / 2,
      strength = lit ? 0.55 : 0.8,
      shade = hex => C(hex).map(value => value * strength),
      figures = shows.map(name => {
        if (!FIGURES[name]) throw new Error(`litSign has no picture "${name}". It is one of ${Object.keys(FIGURES).join(', ')}.`);
        return FIGURES[name];
      }),
      all = figures.reduce((sum, figure) => sum + figure.wide, 0),
      size = all ? Math.min(high * 0.92, (wide * 0.92) / all) : 0;
    within(into, of, own, builder => {
      metalBench(builder, own, color).casing([-wide / 2, y - high / 2, z - thick / 2], [wide / 2, y + high / 2, z + thick / 2]);
      if (hung && drop) for (const s of [-1, 1]) bentRod(builder, [[s * wide * 0.36, y + high / 2, 0], [s * wide * 0.36, 0, 0]], { thick: 0.006, sides: 4, sunk: true }, C(WIRE)); // prettier-ignore
    });
    for (const side of hung ? [1, -1] : [1]) {
      const face = standAt(own, [0, y, z + (side * thick) / 2], undefined, undefined, { turn: side > 0 ? 0 : Math.PI });
      within(into, lit ? 'glow' : 'cloth', { ...own, at: face.at }, builder => {
        const [w, h] = [wide / 2 - 0.006, high - 0.012];
        paintedLine(builder, [[-w, 0], [w, 0]], { wide: h, over: 0.0008 }, shade(ground)); // prettier-ignore
        let from = (-all * size) / 2;
        for (const figure of detail > 1 ? [] : figures) {
          const middle = from + (figure.wide * size) / 2,
            put = ([a, b]) => [middle + a * size, b * size];
          for (const [broad, points] of figure.strokes)
            paintedLine(builder, points.map(put), { wide: broad * size, over: 0.0016 }, shade(ink));
          for (const [a, b, radius] of figure.dots) {
            const round = Array.from({ length: 7 }, (_, i) => put([a - radius + (radius * 2 * i) / 6, b])),
              tall = i => 2 * size * Math.sqrt(Math.max(0, radius ** 2 - (radius * (1 - i / 3)) ** 2));
            for (let i = 0; i < 6; i++) paintedLine(builder, [round[i], round[i + 1]], { wide: Math.max(tall(i), tall(i + 1)) * 0.93, over: 0.0016 }, shade(ink)); // prettier-ignore
          }
          from += figure.wide * size;
        }
      });
    }
    return {
      ...below({ ...own, at: standAt(own, [0, y, z + thick]).at }, 0),
      face: standAt(own, [0, y, z + thick / 2 + 0.001], wide, undefined, { high }),
      foot: standAt(own, [0, y - high * 0.24, z + thick / 2 + 0.001], wide, undefined, { high }), // of a row of letters half as high as it
    };
  },
);

/** A round loudspeaker on a bracket at a wall, turned down to who sits there. Its lower edge is at the joint. Joint: `cone`. */
export const roundSpeaker = definePart(
  'roundSpeaker',
  {
    radius: [0.17, 0.05, 1, 'm'],
    tilt: [0.35, -1, 1.2, 'radians'],
    color: [0x1f2022],
    mesh: [0x35373a],
  },
  (into, own) => {
    const { radius, tilt, color, mesh, detail } = own,
      out = radius * 0.95,
      frame = new Matrix4().makeRotationX(Math.PI / 2 + tilt).setPosition(0, radius, out);
    within(into, 'iron', own, builder => {
      const { plate } = metalBench(builder, own, color),
        sides = detail ? 14 : 32;
      plate([0, radius * 0.7, 0.006], [0, radius * 1.3, 0.006], radius * 0.7, 0.012);
      plate([0, radius, 0.01], [0, radius, out * 0.7], 0.03, 0.022);
      turnedAt(builder, frame, [[radius * 0.45, -radius * 0.6, 0.7], [radius * 0.8, -radius * 0.45], [radius, -0.03], [radius, 0.012], [radius * 0.94, 0.02]], { sides }, C(color)); // prettier-ignore
      turnedAt(builder, frame, [[radius * 0.94, 0.02], [radius * 0.9, 0.008], [radius * 0.4, 0.02], [0, 0.026]], { sides }, C(mesh)); // prettier-ignore
    });
    return { cone: standAt(own, [0, radius, out]) };
  },
);
