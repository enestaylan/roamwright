/**
 * The two tents of people who live by herds on open grass: hides laced round a cone of long poles that cross at its crown, and felt lashed over a
 * round wall of lattice, with a low cone of a roof and a painted door.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { feltTent, poleTent } from 'roamwright/geometry/props/plains-tents.js';
 *
 * const into = new GeometryBuilder();
 * poleTent(into, { wide: 5.4, high: 6.4, hide: 0xbfa57a });
 * feltTent(into, { wide: 6.2, wall: 1.6, rise: 1.3, door: 0x8a3a24 });
 * ```
 *
 * @level part
 * @need a tipi, a yurt or a ger: the tent of a people of the plains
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

/** Joints: `door`, the middle of its opening, towards +z; `crown`, where its smoke comes out; `solids`. */
export const poleTent = definePart(
  'poleTent',
  {
    wide: [5.4, 1, 30, 'm'],
    high: [6.4, 1, 30, 'm'], // to its crown, where the poles cross
    over: [1.1, 0, 10, 'm'], // how far they stand out over that
    poles: [12, 4, 60],
    pole: [0.08, 0.01, 0.6, 'm'],
    crown: [0.4, 0.05, 5, 'm'], // how broad the smoke hole is
    sag: [0.07, 0, 1, 'm'], // how far the hide lies in between two poles
    doorWide: [1.1, 0, 10, 'm'], // 0 for none
    doorHigh: [2, 0.3, 15, 'm'],
    smoked: [0.24, 0, 1], // the share of its height that smoke has blackened, from the crown down
    hide: [0xbfa57a],
    inside: [0x4a3c2c],
    flap: [0x6b5a40],
    wood: [0x6a5238],
    vary: [0.07, 0, 1],
  },
  (into, own) => {
    const { wide, high, over, poles, pole, crown, sag, doorWide, doorHigh, smoked, vary, detail } = own,
      chance = mulberry32(own.seed),
      [hide, inside, flap, wood] = tones(own, ['hide', 'inside', 'flap', 'wood']),
      round = (angle, up, out = 0) => {
        const r = lerp(wide, crown, up / high) / 2 + out;
        return [Math.sin(angle) * r, up, Math.cos(angle) * r];
      },
      panels = Array.from({ length: poles }, () => 1 + (chance() - 0.5) * 2 * vary),
      doorAt = up => (doorWide / 2 / (lerp(wide, crown, up / high) / 2)) * (1 - (up / doorHigh) ** 2 * 0.72), // half its opening there, radians: narrower to its head
      rows = detail ? 6 : 12,
      each = detail ? 1 : 3;
    within(into, 'wood', own, builder => {
      for (let i = 0; i < poles; i++) {
        const angle = ((i + 0.5) / poles) * TAU,
          foot = round(angle, -0.1, -pole * 1.1),
          head = round(angle, high, -pole * 1.1),
          long = over * (0.75 + 0.5 * chance()),
          past = foot.map((value, k) => head[k] + ((head[k] - value) * long) / high);
        limb(builder, [foot, head, past], { thick: pole, tip: 0.6, sides: detail ? 4 : 6, chance }, dyed(wood, 0.85 + 0.3 * chance()));
      }
      // the pins that lace its seam over the door
      if (doorWide)
        for (let up = doorHigh + 0.25; up < high * 0.72; up += 0.32) {
          const [, y, z] = round(0, up, 0.03);
          limb(builder, [[-0.16, y, z], [0.16, y, z + 0.01]], { thick: 0.022, sides: 4, chance }, wood); // prettier-ignore
        }
    });
    within(into, 'cloth', own, builder => {
      const between = (from, to, low, top, columns) =>
        sampleSurface(
          builder,
          columns,
          rows,
          (u, v) => {
            const up = lerp(low, top, v),
              [a, b] = [from(up), to(up)],
              angle = lerp(a, b, u),
              hollow = Math.abs(Math.sin(((angle * poles) / TAU + 0.5) * Math.PI));
            return round(angle, up, -sag * hollow * (1 - up / high) + 0.05 * (1 - sstep(0, 0.3, up)));
          },
          (u, v) => {
            const up = lerp(low, top, v),
              angle = lerp(from(up), to(up), u),
              panel = panels[Math.floor(((((angle * poles) / TAU + 0.5) % poles) + poles) % poles)] ?? 1;
            return dyed(hide, panel * lerp(1, 0.42, sstep(1 - smoked, 1, up / high)) * (0.86 + 0.14 * sstep(0, 0.5, up)));
          },
          { flip: true, back: inside },
        );
      if (!doorWide) return between(() => 0, () => TAU, 0, high, poles * each); // prettier-ignore
      between(doorAt, up => TAU - doorAt(up), 0, doorHigh, poles * each);
      between(() => 0, () => TAU, doorHigh, high, poles * each); // prettier-ignore
      // its flap, laid back beside the opening
      sampleSurface(
        builder,
        2,
        3,
        (u, v) => {
          const up = v * doorHigh * 0.98;
          return round(-doorAt(up) - (u * doorWide * 0.55) / (wide / 2), up, 0.05 + 0.05 * Math.sin(u * Math.PI));
        },
        flap,
        { back: inside },
      );
    });
    return {
      door: standAt(own, [0, 0, wide / 2], doorWide, doorHigh),
      crown: standAt(own, [0, high, 0], crown, crown),
      solids: [{ ...standAt(own, [0, 0, 0], wide, wide), round: true }],
    };
  },
);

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
