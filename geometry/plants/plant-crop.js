/**
 * What a sown field grows, a tuft to a cell: wheat and barley in ear, flax in flower and in seed, and the stubble the reapers leave.
 * Handed out by `geometry/plants/plant-tuft.js`, which grows the sward's own tufts. Worker-safe.
 * @module
 */
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { linear } from './plant-parts.js';

/**
 * How many parts a crop's tuft has in each ring, as `TUFT_DETAIL` (`geometry/plants/plant-tuft.js`): `stalks`, `leaves`, `ear` (points of its
 * outline), `awns` to an ear, `canopy` (broad blades under the ears that close a stand seen from far off or above); `straws`, `litter`,
 * and `weeds` come up in the stubble.
 */
export const CROP_DETAIL = Object.freeze({
  corn: Object.freeze([
    Object.freeze({ stalks: 24, leaves: 12, ear: 7, awns: 2, canopy: 0 }),
    Object.freeze({ stalks: 22, leaves: 7, ear: 5, awns: 0, canopy: 7 }),
    Object.freeze({ stalks: 26, leaves: 0, ear: 3, awns: 0, canopy: 14 }),
  ]),
  barley: Object.freeze([
    Object.freeze({ stalks: 22, leaves: 10, ear: 5, awns: 7, canopy: 0 }),
    Object.freeze({ stalks: 22, leaves: 6, ear: 4, awns: 3, canopy: 7 }),
    Object.freeze({ stalks: 24, leaves: 0, ear: 3, awns: 1, canopy: 14 }),
  ]),
  flax: Object.freeze([
    Object.freeze({ stalks: 26, leaves: 5, heads: 3, petals: 5, canopy: 0 }),
    Object.freeze({ stalks: 26, leaves: 3, heads: 2, petals: 3, canopy: 5 }),
    Object.freeze({ stalks: 22, leaves: 1, heads: 1, petals: 2, canopy: 12 }),
  ]),
  stubble: Object.freeze([
    Object.freeze({ straws: 34, litter: 16, weeds: 3 }),
    Object.freeze({ straws: 26, litter: 6, weeds: 2 }),
    Object.freeze({ straws: 18, litter: 0, weeds: 1 }),
  ]),
});

const STRAW = [linear(0xcdb67e), linear(0xb9a06a), linear(0xdac996)],
  // Half-widths in metres. A corn leaf is 10 to 15 mm across, a stalk 3 to 4 mm, a wheat ear 12 to 16 mm; barley's ear is as broad and
  // hangs, its awns up to twice as long as it; flax's stalk is under 3 mm and its flower 20 to 30 mm across (from memory of the ranges
  // T. A. Cope and A. Gray's Grasses of the British Isles and C. A. Stace's New Flora give, not from a copy at hand)
  CORN_LEAF = 0.0042,
  CORN_STALK = 0.0019,
  EARS = {
    corn: { long: 0.085, broad: 0.0058, awn: 0.05, colours: [linear(0xd6b873), linear(0xb08f52)], nod: [0.25, 1] },
    barley: { long: 0.078, broad: 0.0052, awn: 0.125, colours: [linear(0xd9c58c), linear(0xc2a868)], nod: [0.55, 1.35] },
  },
  FLAX = {
    stalk: 0.0011,
    stem: linear(0x7f9358),
    ripe: linear(0xa8995e),
    petal: linear(0x6a86c8),
    pale: linear(0x93a9dc),
    boll: linear(0xb39a5c),
  };

// A place within `spread` of a tuft's middle.
function foot(rng, spread) {
  const angle = rng() * TAU,
    reach = Math.sqrt(rng()) * spread;
  return [Math.cos(angle) * reach, 0, Math.sin(angle) * reach];
}

// Standing corn of either sort: stalks that carry a hanging ear, the leaves dying on them.
function corn(shape, { stalks, leaves, ear, awns, canopy }, rng, { spread, tallest }, kind) {
  const { long, broad, awn, colours: grains, nod: nods } = EARS[kind];
  for (let i = 0; i < stalks; i++) {
    const at = foot(rng, spread),
      heading = rng() * TAU,
      high = tallest * lerp(0.8, 1.0, rng()),
      nod = lerp(nods[0], nods[1], rng()), // ripe ears hang, each by its own weight
      out = lerp(0.02, 0.09, rng()),
      way = [Math.sin(heading), Math.cos(heading)],
      part = shape.newPart(),
      neck = [at[0] + way[0] * out, high - long * (1 - nod * 0.55), at[2] + way[1] * out],
      straw = STRAW[i % 3];
    shape.stalk(
      ear > 3 ? [at, [at[0] + way[0] * out * 0.35, neck[1] * 0.55, at[2] + way[1] * out * 0.35], neck] : [at, neck],
      ear > 3 ? [CORN_STALK * 1.2, CORN_STALK, CORN_STALK * 0.7] : [CORN_STALK * 1.6, CORN_STALK],
      { colour: straw.map(v => v * 0.92), tint: 0.55, part, light: [0.05, 0.85] },
    );
    // the ear: its grains stand out by turns to either side, so its outline is notched, and it
    // begins no broader than its straw: seen from above a broad foot is a square
    const points = [],
      widths = [],
      colours = [],
      grain = grains[i % 2],
      wide = ear > 3 ? 1 : 1.7;
    for (let k = 0; k < ear; k++) {
      const t = k / (ear - 1),
        bend = nod * 1.9 * t;
      points.push([
        neck[0] + way[0] * long * t * Math.sin(bend) * 0.8,
        neck[1] + long * (t - nod * t * t * 0.85),
        neck[2] + way[1] * long * t * Math.sin(bend) * 0.8,
      ]);
      widths.push(k === ear - 1 ? 0 : broad * wide * (k === 0 ? (ear > 3 ? 0.16 : 0.5) : k % 2 ? 1 : 0.84) * (1.05 - 0.35 * t));
      colours.push(k % 2 ? grain : grain.map(v => v * 0.84));
    }
    shape.stalk(points, widths, { colours, tint: 0.45, part, light: 0.95 });
    // its beard: stiff hairs that go on the way the ear points, spread a little
    const last = points[ear - 1],
      from = points[Math.max(0, ear - 3)],
      ahead = [last[0] - from[0], last[1] - from[1], last[2] - from[2]],
      size = Math.hypot(...ahead) || 1;
    for (let k = 0; k < awns; k++) {
      const root = points[Math.min(ear - 1, (1 + (k * (ear - 1)) / awns) | 0)],
        side = (k / Math.max(1, awns - 1) - 0.5) * 0.5,
        reach = awn * lerp(0.75, 1.1, rng());
      shape.stalk(
        [
          root,
          [
            root[0] + (ahead[0] / size + way[1] * side) * reach,
            root[1] + (ahead[1] / size + 0.12) * reach,
            root[2] + (ahead[2] / size - way[0] * side) * reach,
          ],
        ],
        [0.0006 * wide * (awns === 1 ? 4 : 1), 0],
        { colour: grains[0], tint: 0.4, part, light: 0.97 },
      );
    }
  }
  for (let i = 0; i < canopy; i++) {
    const at = foot(rng, spread);
    shape.blade({
      at: [at[0], tallest * lerp(0.5, 0.74, rng()), at[2]],
      heading: rng() * TAU,
      high: lerp(0.04, 0.14, rng()),
      out: lerp(0.2, 0.36, rng()),
      width: ear > 3 ? 0.022 : 0.055,
      bends: ear > 3 ? 2 : 1,
      colour: grains[i % 2].map(v => v * 0.8),
      tint: 0.5,
      light: [0.4, 0.66],
    });
  }
  for (let i = 0; i < leaves; i++) {
    const at = foot(rng, spread);
    shape.blade({
      at: [at[0], tallest * lerp(0.12, 0.6, rng()), at[2]],
      heading: rng() * TAU,
      high: lerp(0.05, 0.14, rng()),
      out: lerp(0.1, 0.22, rng()),
      droop: lerp(0.5, 1.6, rng()),
      width: CORN_LEAF * lerp(0.6, 1, rng()),
      bends: 3,
      colour: STRAW[(rng() * 3) | 0].map(v => v * 0.8),
      tint: 0.6,
      light: [0.3, 0.6],
    });
  }
}

/** How each crop grows into a shape: `(shape, its detail, rng, { spread, tallest })`. */
export const CROP_GROWERS = Object.freeze({
  corn: (shape, detail, rng, size) => corn(shape, detail, rng, size, 'corn'),
  barley: (shape, detail, rng, size) => corn(shape, detail, rng, size, 'barley'),
  // Wands with small leaves close up them, forking only at the top: a flower that lasts a morning on some, on others the round boll.
  flax(shape, { stalks, leaves, heads, petals, canopy }, rng, { spread, tallest }) {
    for (let i = 0; i < stalks; i++) {
      const at = foot(rng, spread),
        heading = rng() * TAU,
        way = [Math.sin(heading), Math.cos(heading)],
        high = tallest * lerp(0.74, 1, rng()),
        out = lerp(0.01, 0.08, rng()),
        ripe = rng(),
        stem = [0, 1, 2].map(k => lerp(FLAX.stem[k], FLAX.ripe[k], ripe * 0.7)),
        part = shape.newPart(),
        point = t => [at[0] + way[0] * out * t * t, high * t, at[2] + way[1] * out * t * t],
        fork = point(0.84);
      shape.stalk(
        petals > 2 ? [point(0), point(0.5), fork] : [point(0), fork],
        petals > 2 ? [1.2, 1, 0.8].map(v => v * FLAX.stalk) : [FLAX.stalk * 1.4, FLAX.stalk],
        {
          colour: stem,
          tint: 0.4,
          part,
          light: [0.06, 0.8],
        },
      );
      for (let k = 0; k < leaves; k++) {
        const t = lerp(0.16, 0.8, (k + rng()) / leaves),
          from = point(t),
          a = k * 2.4 + heading,
          size = 0.032 * [2.6, 1.7, 1][Math.min(2, petals - 2)];
        shape.leaf({
          at: from,
          way: [Math.sin(a) * 0.6, 0.8, Math.cos(a) * 0.6],
          up: [-Math.sin(a), 0.6, -Math.cos(a)],
          length: size,
          width: size * 0.1,
          colour: stem.map(v => v * 1.05),
          tint: 0.45,
          part,
          light: 0.2 + 0.6 * t,
        });
      }
      for (let k = 0; k < heads; k++) {
        const a = heading + (k * TAU) / heads,
          reach = lerp(0.02, 0.055, rng()),
          tip = [fork[0] + Math.sin(a) * reach, high * lerp(0.93, 1, rng()), fork[2] + Math.cos(a) * reach];
        if (petals > 2) shape.stalk([fork, tip], [FLAX.stalk * 0.7, FLAX.stalk * 0.5], { colour: stem, tint: 0.4, part, light: 0.9 });
        if (rng() < 0.42) {
          const length = petals > 4 ? 0.0135 : petals > 2 ? 0.019 : 0.026;
          shape.floret({
            at: tip,
            up: [Math.sin(a) * 0.3, 0.9, Math.cos(a) * 0.3],
            petals,
            length,
            width: length * 0.52,
            cup: 0.5,
            colour: FLAX.pale,
            tipColour: FLAX.petal,
            turn: a,
            light: 0.95,
          });
        } else {
          const r = petals > 2 ? 0.0036 : 0.006;
          shape.stalk([[tip[0], tip[1] - r, tip[2]], tip, [tip[0], tip[1] + r * 1.4, tip[2]]], [r * 0.4, r, 0], {
            colour: FLAX.boll,
            tint: 0.2,
            part,
            light: 0.93,
          });
        }
      }
    }
    for (let i = 0; i < canopy; i++) {
      const at = foot(rng, spread);
      shape.blade({
        at: [at[0], tallest * lerp(0.4, 0.7, rng()), at[2]],
        heading: rng() * TAU,
        high: lerp(0.04, 0.14, rng()),
        out: lerp(0.16, 0.32, rng()),
        width: petals > 2 ? 0.018 : 0.05,
        bends: 1,
        colour: FLAX.stem.map(v => v * 0.8),
        tint: 0.5,
        light: [0.36, 0.62],
      });
    }
  },
  // Cut straws leaning as the sickle left them, what fell, and the first green of the weeds that had stood in the corn's shade.
  stubble(shape, { straws, litter, weeds }, rng, { spread, tallest }) {
    for (let i = 0; i < straws; i++) {
      const at = foot(rng, spread),
        heading = rng() * TAU,
        lean = lerp(0, 0.12, rng() ** 2),
        high = tallest * lerp(0.6, 1, rng());
      shape.stalk([at, [at[0] + Math.sin(heading) * lean, high, at[2] + Math.cos(heading) * lean]], [CORN_STALK * 1.2, CORN_STALK], {
        colour: STRAW[i % 3],
        tint: 0.4,
        light: [0.15, 0.9],
      });
    }
    for (let i = 0; i < litter; i++)
      shape.blade({
        at: foot(rng, spread),
        heading: rng() * TAU,
        high: lerp(0.02, 0.12, rng()),
        out: lerp(0.1, 0.36, rng()),
        width: lerp(0.0012, 0.0045, rng()),
        bends: 2,
        colour: STRAW[(rng() * 3) | 0].map(v => v * 0.85),
        tint: 0.3,
        light: [0.4, 0.55],
      });
    for (let i = 0; i < weeds; i++) {
      const at = foot(rng, spread),
        part = shape.newPart(),
        green = linear([0x64793c, 0x718545, 0x586b38][i % 3]);
      for (let k = 0; k < 5; k++)
        shape.blade({
          at,
          heading: (k / 5) * TAU + rng(),
          high: tallest * lerp(0.1, 0.4, rng()),
          out: lerp(0.05, 0.13, rng()),
          width: 0.008 * (litter ? 1 : 2.2),
          bends: litter ? 2 : 1,
          colour: green,
          tint: 0.12,
          part,
          light: [0.3, 0.75],
        });
    }
  },
});
