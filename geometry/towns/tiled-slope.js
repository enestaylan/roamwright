/**
 * One slope of a roof, tile by tile: courses of tiles, slates or shingles that lie one over another, a hole blown or fallen through them, and what of them
 * is strewn about it. For a roof that is seen from close by or stood upon; a street's roofs have their tiles in the picture on them (`gableRoof`).
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { tiledSlope } from 'roamwright/geometry/towns/tiled-slope.js';
 *
 * const roof = new GeometryBuilder();
 * // two slopes of a ridge 2.4 m over eaves 8 m apart, the one torn open
 * tiledSlope(roof, { ahead: 4, wide: 9, long: 4.66, pitch: 0.54, hole: { x: 1, up: 2.6, wide: 2, long: 1.6 } });
 * tiledSlope(roof, { ahead: -4, turn: Math.PI, wide: 9, long: 4.66, pitch: 0.54 });
 * ```
 *
 * @level part
 * @need a roof whose tiles are seen one by one, whole or with a hole in it
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, sstep } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';
import { placedPart } from '../builder/placed-part.js';
import { standAt, within } from '../props/craft.js';

// The faces of one tile that are seen: its back, its foot and its two sides. Corners by [across, up the slope, thickness].
const FACES = [
  [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], // prettier-ignore
  [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], // prettier-ignore
  [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]], // prettier-ignore
  [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], // prettier-ignore
];

// How far a place on the slope lies outside a hole, metres: under nought within it.
const outsideOf = ({ x, up, wide, long }, across, along) =>
  ((((2 * Math.abs(across - x)) / wide) ** 3 + ((2 * Math.abs(along - up)) / long) ** 3) ** (1 / 3) - 1) * (Math.min(wide, long) / 2);

/** The slope: the middle of its eaves at the joint, falling towards the front. Joint: `ridge`, the middle of its upper edge. */
export const tiledSlope = placedPart(
  'tiledSlope',
  {
    wide: [6, 0.3, 200, 'm'], // along the eaves
    long: [3, 0.2, 60, 'm'], // from the eaves to its upper edge, up the slope
    pitch: [0.5, 0, 1.55, 'rad'],
    tile: [[0.3, 0.42]], // `[breadth, length]` of one
    thick: [0.03, 0.004, 0.4, 'm'],
    lap: [0.3, 0, 0.9], // the share of a tile that the course above covers
    staggered: [true], // every other course is set half a tile over
    uneven: [0.06, 0, 1], // how far one lies askew, its loose neighbour more: radians, and a tenth as much raised at its foot
    missing: [0, 0, 1], // the share that has slid off
    colors: [[0x6b4637, 0x5d4034, 0x774f3c]],
    vary: [0.12, 0, 1],
    under: [0x15110e], // what is seen where one is missing; false for nothing there
    hole: [null], // `{ x, up, wide, long, ragged, dark }`: its middle, from the slope's own middle and up from the eaves, its size, how ragged its edge is
    // (0.35 m), and the color it is burnt to round it, if it is
    flung: [0, 0, 600], // so many broken bits lie about the hole, or anywhere where there is none
    soiled: [0, 0, 4000], // so many runs and spots of what the gulls leave
    soil: [0x9d998c],
    stuff: ['stone'],
  },
  (into, own) => {
    const { wide, long, pitch, thick, lap, staggered, uneven, missing, vary, hole, flung, soiled, detail } = own,
      [broad, tall] = own.tile,
      chance = mulberry32(own.seed),
      colors = own.colors.map(color => C(color)),
      burnt = hole?.dark !== undefined ? C(hole.dark) : null,
      ragged = hole?.ragged ?? 0.35,
      step = tall * (1 - lap),
      courses = Math.max(1, Math.round(long / step)),
      rise = long / courses,
      along = Math.max(1, Math.round(wide / broad)),
      each = wide / along,
      tone = color => {
        const bright = 1 + (chance() - 0.5) * 2 * vary;
        return color.map(v => v * bright);
      },
      // x across, y up the slope from the eaves, z out of it
      slope = (own.at?.clone() ?? new Matrix4()).multiply(new Matrix4().makeRotationX(pitch - Math.PI / 2));
    within(into, own.stuff, { ...own, at: slope }, builder => {
      // a tile by its foot's middle, its size, its lift at the foot and its turn on the slope
      const lay = (x, up, w, h, depth, lifted, turn, color, faces = FACES) => {
        const [c, s] = [Math.cos(turn), Math.sin(turn)],
          at = ([a, b, d]) => {
            const [dx, dy] = [(a - 0.5) * w, b * h];
            return [x + dx * c - dy * s, up + dx * s + dy * c, lifted * (1 - b) + d * depth];
          };
        for (const face of faces) {
          const [p, q, r, t] = face.map(at),
            u = q.map((v, i) => v - p[i]),
            w_ = t.map((v, i) => v - p[i]),
            n = [u[1] * w_[2] - u[2] * w_[1], u[2] * w_[0] - u[0] * w_[2], u[0] * w_[1] - u[1] * w_[0]],
            size = Math.hypot(...n) || 1;
          for (const corner of [p, q, r, p, r, t]) builder.raw(...corner, ...n.map(v => v / size), ...color);
        }
      };
      if (own.under !== false) {
        const bare = C(own.under);
        lay(0, 0, wide, long, 0.001, 0, 0, bare, [FACES[0]]);
      }
      for (let course = 0; course < courses; course++)
        for (let i = 0, shifted = staggered && course % 2; i < along + (shifted ? 1 : 0); i++) {
          const half = shifted && i % along === 0, // cut to the edge of the roof
            x = -wide / 2 + (shifted ? (half ? (i ? along - 0.25 : 0.25) : i) : i + 0.5) * each,
            up = course * rise,
            far = hole ? outsideOf(hole, x, up + tall / 2) : Infinity,
            loose = 1 - sstep(0, 0.6, far); // beside the hole they are shaken out of their courses
          if (far < (chance() - 0.35) * ragged || chance() < missing) continue;
          const color = tone(burnt && loose > 0.15 ? burnt.map((v, k) => v + (colors[0][k] - v) * (1 - loose) * 0.5) : colors[(chance() * colors.length) | 0]), // prettier-ignore
            askew = (chance() - 0.5) * 2 * (uneven + loose * 0.28);
          lay(x, up - 0.01, (half ? 0.5 : 1) * each * 0.965, Math.min(tall, long - up), thick, thick * 1.05 + (Math.abs(askew) + loose * 0.05 * chance()) * 0.1 * tall, askew, color, detail > 1 ? FACES.slice(0, 2) : FACES); // prettier-ignore
        }
      for (let i = 0; i < flung; i++) {
        const angle = chance() * TAU,
          out = 0.15 + 1.4 * chance() ** 1.5,
          x = hole ? hole.x + Math.cos(angle) * (hole.wide / 2 + out) : (chance() - 0.5) * wide,
          up = hole ? hole.up + Math.sin(angle) * (hole.long / 2 + out) : chance() * long;
        if (Math.abs(x) > wide / 2 || up < 0 || up > long) continue;
        lay(
          x,
          up,
          broad * (0.2 + 0.5 * chance()),
          tall * (0.12 + 0.35 * chance()),
          thick * 1.6,
          thick * 1.7,
          chance() * TAU,
          tone(burnt ?? colors[0]),
        );
      }
      const soil = C(own.soil);
      for (let i = 0; i < soiled; i++)
        lay((chance() - 0.5) * wide * 0.98, chance() * long * 0.95, 0.02 + 0.05 * chance(), 0.04 + 0.32 * chance() ** 2, thick + 0.012, thick, 0, tone(soil), [FACES[0]]); // prettier-ignore
    });
    return { ridge: standAt(own, [0, long * Math.sin(pitch), -long * Math.cos(pitch)], wide) };
  },
);
