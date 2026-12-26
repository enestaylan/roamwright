/**
 * The tent of people who live by herds on open grass: felt lashed over a round wall of lattice, with a low cone of a roof and a painted door. For
 * hides over poles, a cone or a dome, see `hideTent` of geometry/props/tent-parts.js.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { feltTent } from 'roamwright/geometry/props/plains-tents.js';
 *
 * const into = new GeometryBuilder();
 * feltTent(into, { wide: 6.2, wall: 1.6, rise: 1.3, door: 0x8a3a24 });
 * ```
 *
 * @level part
 * @need a yurt or a ger: the tent of a people of the plains
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp, sstep } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within } from './craft.js';
import { limb } from './limb.js';

const tones = (own, names) => names.map(name => C(own[name]));
const dyed = (color, by) => color.map(value => value * by);

/** Joints: `door`, at its sill, towards +z; `crown`, the ring over its hearth; `solids`. */
export const feltTent = definePart(
  'feltTent',
  {
    wide: [6.2, 1.5, 40, 'm'],
    wall: [1.6, 0.5, 8, 'm'], // how high its wall is
    rise: [1.3, 0.2, 10, 'm'], // how much higher its crown is
    crown: [1, 0.1, 10, 'm'], // how broad the ring there is
    eaves: [0.18, 0, 2, 'm'], // how far the felt of the roof hangs out over the wall
    bands: [2, 0, 8], // the ropes round its wall
    ropes: [8, 0, 60], // and those over its roof, tied down to the uppermost of them
    pegs: [0, 0, 60], // stakes round it that some of those run out to
    doorWide: [0.95, 0.2, 6, 'm'],
    doorHigh: [1.4, 0.3, 6, 'm'],
    felt: [0xb8a888],
    band: [0x4a3226],
    door: [0x8a3a24],
    wood: [0x6a5034],
    vary: [0.05, 0, 1],
  },
  (into, own) => {
    const { wide, wall, rise, crown, eaves, bands, ropes, pegs, doorWide, doorHigh, vary, detail } = own,
      chance = mulberry32(own.seed),
      [felt, band, door, wood] = tones(own, ['felt', 'band', 'door', 'wood']),
      sides = detail ? 14 : 32,
      ring = (r, up) => u => [Math.sin(u * TAU) * r, up, Math.cos(u * TAU) * r],
      half = wide / 2,
      lap = Array.from({ length: 6 }, () => 1 + (chance() - 0.5) * 2 * vary), // the pieces of felt it is made of
      piece = (u, by = 1) => dyed(felt, lap[Math.floor(((u % 1) + 1) * lap.length) % lap.length] * by),
      // the roof's line from the eaves to the ring: a little hollow, as felt lies on its ribs
      roofAt = v => [lerp(half + eaves, crown / 2, v), wall - 0.06 + rise * (v - 0.12 * Math.sin(v * Math.PI))],
      onRoof = (angle, v, out) => {
        const [r, up] = roofAt(v);
        return [Math.sin(angle) * (r + out * 0.3), up + out, Math.cos(angle) * (r + out * 0.3)];
      };
    within(into, 'cloth', own, builder => {
      const turned = (rows, line, color) =>
        sampleSurface(
          builder,
          sides,
          rows,
          (u, v) => {
            const [r, up] = line(v);
            return ring(r * (1 + 0.006 * Math.sin(u * TAU * 11)), up)(u);
          },
          color,
          { flip: true, back: dyed(felt, 0.4) },
        );
      turned(3, v => [half + 0.03 * Math.sin(v * Math.PI), v * wall], (u, v) => piece(u, lerp(0.8, 1, sstep(0, 0.35, v)))); // prettier-ignore
      turned(5, roofAt, (u, v) => piece(u + 0.08, 0.95 - 0.35 * sstep(0.8, 1, v)));
      turned(
        1,
        v => [half + eaves, wall - 0.2 + v * 0.14],
        u => piece(u + 0.08, 0.8),
      ); // the edge of the roof's felt
      const rope = (points, thick) => limb(builder, points, { thick, tip: 1, sides: detail ? 3 : 5, chance }, band);
      for (let k = 0; k < bands; k++) {
        const up = lerp(wall * 0.24, wall * 0.8, bands > 1 ? k / (bands - 1) : 0.5);
        // in front it is tied to the door's posts
        const from = Math.asin(Math.min(1, (doorWide / 2 + 0.08) / half));
        rope(Array.from({ length: sides + 1 }, (_, i) => ring(half + 0.045, up)(lerp(from, TAU - from, i / sides) / TAU)), 0.06); // prettier-ignore
      }
      for (let k = 0; k < ropes; k++) {
        const angle = ((k + 0.5) / ropes) * TAU,
          tied = [Math.sin(angle) * (half + eaves + 0.02), wall * 0.8, Math.cos(angle) * (half + eaves + 0.02)];
        rope([onRoof(angle, 0.97, 0.03), onRoof(angle, 0.5, 0.03), onRoof(angle, 0, 0.03), tied], 0.035);
      }
      for (let k = 0; k < pegs; k++) {
        const angle = ((k + 0.5) / pegs) * TAU,
          out = half + 1.6;
        rope([onRoof(angle, 0.05, 0.03), [Math.sin(angle) * out, 0.24, Math.cos(angle) * out]], 0.022);
      }
    });
    within(into, 'wood', own, builder => {
      const [r, up] = roofAt(1),
        bar = (from, to, thick, color) => limb(builder, [from, to], { thick, tip: 1, sides: detail ? 4 : 6, chance }, color);
      // the crown: its ring, and two bent bars crossed over it
      const hoop = Array.from({ length: 13 }, (_, i) => ring(r + 0.03, up + 0.05)(i / 12));
      limb(builder, hoop, { thick: 0.12, tip: 1, sides: 5, chance }, door);
      for (const turn of [0, Math.PI / 2])
        limb(builder, [-1, 0, 1].map(s => [Math.sin(turn) * s * r, up + 0.06 + (1 - Math.abs(s)) * 0.12, Math.cos(turn) * s * r]), { thick: 0.06, tip: 1, sides: 4, chance }, door); // prettier-ignore
      const z = half + 0.05,
        jamb = 0.12;
      for (const side of [-1, 1]) builder.box((side * (doorWide + jamb)) / 2, 0, z - 0.06, jamb, doorHigh, 0.2, door);
      builder.box(0, doorHigh, z - 0.06, doorWide + jamb * 2.4, jamb, 0.22, door);
      builder.box(0, 0, z - 0.06, doorWide + jamb * 2, 0.1, 0.24, dyed(door, 0.8));
      // two leaves, each a panel in its frame
      for (const side of [-1, 1]) {
        builder.box((side * doorWide) / 4, 0.1, z - 0.06, doorWide / 2 - 0.02, doorHigh - 0.1, 0.06, dyed(door, 0.72));
        if (!detail) builder.box((side * doorWide) / 4, 0.24, z - 0.03, doorWide / 2 - 0.16, doorHigh - 0.4, 0.05, dyed(door, 0.95));
      }
      for (let k = 0; k < pegs; k++) {
        const angle = ((k + 0.5) / pegs) * TAU,
          [x, away] = [Math.sin(angle), Math.cos(angle)];
        bar([x * (half + 1.55), -0.2, away * (half + 1.55)], [x * (half + 1.68), 0.38, away * (half + 1.68)], 0.07, wood);
      }
    });
    return {
      door: standAt(own, [0, 0, half + 0.05], doorWide, doorHigh),
      crown: standAt(own, [0, wall + rise, 0], crown, crown),
      solids: [{ ...standAt(own, [0, 0, 0], wide, wide), round: true }],
    };
  },
);
