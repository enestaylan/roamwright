/**
 * A cowled shade that hangs in the air upright: a narrow pointed cowl, open and hollow in front, gaunt shoulders, a shroud swept back that ends in rags, thin wisps
 * streaming from it and two sleeves that reach ahead. A ghost, a wraith or a soul that circles somebody, where `shadeKnot` of torn-shade.js runs over the ground. It
 * faces +z, its hem over the origin. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { cowledShade } from 'roamwright/geometry/props/cowled-shade.js';
 *
 * const ghost = new GeometryBuilder();
 * cowledShade(ghost, { high: 1.8, wisps: 5, tones: { core: 0x9aa4b0, cloth: 0xb9c2ca, rim: 0xdfe5ea } }); // a pale one
 * ```
 *
 * @level part
 * @need one ghost, wraith or spirit that floats before somebody
 * @module
 */
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

const NECK = 0.28, // how far down the shroud its cowl reaches, of 1
  SLIT = 0.12, // how far to each side it is open in front, of half a turn
  TONES = { core: 0x2a2632, cloth: 0x453f4a, rim: 0x6a6162 };

/**
 * Lays one into a builder. All its measures but the numbers of things are of its height.
 *
 * @param {import('../builder/builder.js').GB} builder
 * @param {object} [options]
 * @param {number} [options.high=1.42] Metres from its hem to the tip of its cowl.
 * @param {number} [options.sweep=0.34] How far its hem is swept back behind its cowl.
 * @param {number} [options.torn=0.25] How deep the rags of its hem are: they hang as far under the origin as they are torn up over it.
 * @param {number} [options.wisps=3] How many wisps stream from its shoulders.
 * @param {number} [options.trail=0.53] How long the shortest of them is.
 * @param {number} [options.reach=0.24] How far its sleeves reach ahead; 0, it has none.
 * @param {{ core?: number, cloth?: number, rim?: number }} [options.tones] sRGB hex: its hollow, its folds, and its edges and rags.
 */
export function cowledShade(builder, { high = 1.42, sweep = 0.34, torn = 0.25, wisps = 3, trail = 0.53, reach = 0.24, tones = {} } = {}) {
  const { core, cloth, rim } = Object.fromEntries(Object.entries({ ...TONES, ...tones }).map(([name, hex]) => [name, C(hex)])),
    mix = (a, b, share) => a.map((channel, i) => channel + (b[i] - channel) * share),
    draw = (columns, rows, at, color) =>
      sampleSurface(builder, columns, rows, (u, v) => at(u, v).map(measure => measure * high), color, { blend: true });

  const shroud = (u, v) => {
    const angle = Math.PI * (SLIT + u * 2 * (1 - SLIT)),
      column = u * 14,
      down = (v - NECK) / (1 - NECK), // from the neck to the hem
      wide = v < NECK ? 0.02 + Math.sin((v / NECK) * Math.PI * 0.78) * 0.078 : 0.099 + Math.sin(down * Math.PI * 0.65) * 0.092,
      deep = v < NECK ? 0.028 + Math.sin((v / NECK) * Math.PI * 0.82) * 0.085 : 0.092 + down * 0.071,
      folds = 1 + 0.14 * Math.sin(column * 3 + v * 4.2) * Math.min(1, v * 1.6),
      rag = Math.max(0, (v - 0.55) / 0.45) * torn * (0.67 * Math.sin(column * 2.7 + 0.6) + 0.33 * Math.cos(column * 5.1)),
      swept = v < 0.25 ? (0.25 - v) * 0.155 : -((v - 0.25) ** 2) * sweep * 1.78,
      ahead = Math.cos(angle);
    return [Math.sin(angle) * wide * folds, 1 - v + rag, ahead * deep * folds + swept - (ahead < 0 ? v * 0.127 : 0)];
  };
  draw(14, 9, shroud, (u, v) => {
    const open = 1 - Math.min(1, Math.min(u, 1 - u) * 7),
      hem = Math.max(0, (v - 0.7) / 0.3) * 0.85;
    return mix(mix(core, cloth, v * 0.8), rim, Math.max(open, hem, v < 0.18 ? 0.4 : 0));
  });

  for (let k = 0; k < wisps; k++) {
    const side = wisps > 1 ? (2 * k) / (wisps - 1) - 1 : 0,
      middle = 1 - Math.abs(side), // the middle ones are the longest, and hang the lowest
      long = trail + 0.17 * middle;
    draw(
      1,
      5,
      (u, v) => [
        side * (0.1 + v * 0.085) + Math.sin(v * 4.5 + k * 2.1) * 0.035 * v + (u * 2 - 1) * (0.056 - v * 0.046),
        0.577 + 0.1 * middle - v * (0.34 + 0.127 * middle) - u * v * 0.02,
        -0.1 - v * long,
      ],
      (u, v) => (u ? mix(core, cloth, 0.3 + v * 0.5) : mix(cloth, rim, 0.2 + v * 0.7)),
    );
  }

  if (!reach) return;
  for (const side of [-1, 1])
    draw(
      1,
      4,
      (u, v) => [
        side * (0.106 + v * 0.063 - v * v * 0.042 - u * 0.014),
        0.69 - v * 0.155 - u * (0.07 - v * 0.046),
        0.028 + v * reach - u * 0.035,
      ],
      (u, v) => (u ? mix(core, cloth, 0.3 + v * 0.4) : mix(cloth, rim, 0.25 + v * 0.5)),
    );
}
