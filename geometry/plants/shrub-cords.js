/**
 * The crown of a shrub whose shoots are clothed in leaves or spines too small to be told apart, as heather's and gorse's are
 * (`cords` in `geometry/plants/shrub-kinds.js`). For `geometry/plants/plant-shrub.js`. Worker-safe.
 *
 * @level part
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { cross, moved, unit } from '../../math/numbers/vectors.js';
import { eachPart, linear } from './plant-parts.js';

// How far down a dome (0 its top, 1 its foot) a point lies that has so great a share of the dome's face above it.
const evenly = share => (Math.acos(1 - share) * 2) / Math.PI;

/**
 * Grows such a crown. Over its shaded inside lies a coat of small rough sprays, greener below and in flower above, here more and there
 * less; out of it stand branches close together, each bearing its shoots by turns round it, which rise on the crown's top and sweep
 * outward at its foot. Far off the coat is coarser, and of the branches a few stand out, each in the colour of what it bears.
 * @param {object} spec - The kind.
 * @param {object} o - What the shrub is grown with.
 * @param {number} o.seed
 * @param {boolean} o.far
 * @param {boolean} o.distant
 * @param {object} o.shape - `createPlantShape`'s.
 * @param {() => number} o.rng - The shrub's own stream.
 * @param {number[][]} o.greens - Linear colours.
 * @param {number[]} o.wood - Of a branch, linear.
 * @param {(heading: number, down: number, share: number) => [number[], number[]]} o.onCore - A point of the crown and the way it faces.
 * @param {(at: number[], outward: number[], size: number, light: number, colour: number[], plume?: { way: number[], long: number }) => void} o.spray - Lays a spray of leaves.
 */
export function growCords(spec, { seed, far, distant, shape, rng, greens, wood, onCore, spray }) {
  const {
      coat,
      coatBloom = 0,
      branches,
      along,
      long,
      shoot,
      width,
      spread,
      rise,
      bend = 0.22,
      level = 0,
      inFlower = 0,
      plumes = 0,
      tuft = [0.1, 0.19],
    } = spec.cords,
    [wide, tall] = spec.crown;
  const bloom = linear(spec.bloom?.colour ?? 0),
    patches = mulberry32(seed + 3),
    drifts = [patches() * TAU, patches() * TAU],
    // how much of the crown is in flower about a heading and a height: more above, and not alike all round
    flowersAt = (heading, high) =>
      clamp(
        inFlower * lerp(0.25, 1.35, high) * (1 + 0.45 * Math.sin(heading * 2 + drifts[0]) + 0.3 * Math.sin(heading * 5 + drifts[1])),
        0,
        0.95,
      );
  eachPart(rng, coat, coat * (distant ? 0.3 : far ? 0.75 : 1), (k, own) => {
    const heading = k * 2.4 + own() * 0.6,
      // where no branch stands out, the coat fills their room
      [at, outward] = onCore(heading, evenly((k + own()) / coat) * 0.97, lerp(0.84, 1.12, own()) * (distant ? 1.18 : 1)),
      high = clamp(at[1] / tall, 0, 1),
      green = greens[(own() * greens.length) | 0].map(v => v * lerp(0.8, 1.15, own())),
      share = coatBloom * clamp(0.5 + (flowersAt(heading, high) - own()) * 2.2, 0.06, 1); // a spray is in flower or it is not, but for a few
    spray(
      at,
      unit([outward[0] + (own() - 0.5) * 0.5, outward[1] + 0.15 + (own() - 0.5) * 0.5, outward[2] + (own() - 0.5) * 0.5]),
      wide * lerp(...tuft, own()) * (distant ? 1.7 : far ? 1.2 : 1),
      clamp(0.1 + 0.62 * high + 0.16 * own(), 0.05, 0.9),
      green.map((v, i) => lerp(v, bloom[i] * 0.85, share)),
      plumes && { way: unit([outward[0], 0.1 + 0.5 * high * own(), outward[2]]), long: plumes * lerp(0.8, 1.25, own()) },
    );
  });
  eachPart(rng, branches, distant ? 0 : branches * (far ? 0.42 : 1), (k, own) => {
    const heading = k * 2.4 + own() * 0.6,
      [at, outward] = onCore(heading, evenly((k + own()) / branches) * 0.98, lerp(0.75, 1.05, own())),
      high = clamp(at[1] / tall, 0, 1),
      axis = unit([
        lerp(outward[0], Math.sin(heading), level) + (own() - 0.5) * 0.8,
        outward[1] * (1 - level) + rise * high ** 0.7 - 0.12 * (1 - high) + (own() - 0.5) * 0.35,
        lerp(outward[2], Math.cos(heading), level) + (own() - 0.5) * 0.8,
      ]),
      side = unit([axis[2] + 1e-3, 0, -axis[0]]),
      over = cross(axis, side),
      reach = long * lerp(0.5, 1.4, own() ** 1.2),
      // it bends up toward the light as it goes, or arches over by its own weight
      point = t => {
        const p = moved(at, axis, reach * t);
        p[1] = Math.max(0.012, p[1] + reach * bend * t * t);
        return p;
      },
      flowering = own() < flowersAt(heading, high),
      from = lerp(0.1, 0.5, own()), // how far up the flowers begin
      green = greens[(own() * greens.length) | 0].map(v => v * lerp(0.8, 1.2, own())),
      flower = bloom.map(v => v * lerp(0.7, 1.18, own())),
      light = clamp(0.2 + 0.6 * high + 0.1 * own(), 0.08, 0.86),
      part = shape.newPart();
    if (far) {
      shape.stalk([at, point(0.55), point(1)], [width * 0.8, width * 2, 0], {
        colours: flowering ? [green, flower, flower] : [green, green, green],
        tint: flowering ? 0 : spec.tint,
        part,
        light: [light * 0.7, light + 0.1],
      });
      return;
    }
    shape.stalk([at, point(0.5), point(1)], [width * 0.55, width * 0.5, width * 0.2], {
      colour: wood,
      tint: 0,
      part,
      light: [light * 0.35, light],
    });
    for (let j = 0; j < along; j++) {
      const t = lerp(0.08, 1, (j + own() * 0.7) / along),
        turn = j * 2.4 + own() * 0.7,
        foot = point(t),
        way = unit(axis.map((v, i) => v + (side[i] * Math.cos(turn) + over[i] * Math.sin(turn)) * spread * lerp(1.1, 0.45, t))),
        size = shoot * lerp(1.15, 0.65, t) * lerp(0.6, 1.3, own()),
        half = width * lerp(0.75, 1.2, own()),
        lit = clamp(light + 0.22 * t, 0.08, 0.95),
        blooms = flowering && t > from,
        asSpike = blooms && !spec.bloom.petals, // small flowers clothe the shoot; larger ones sit at its foot
        mid = moved(foot, way, size * (asSpike ? 0.3 : 0.5)),
        tip = moved(foot, unit([way[0], way[1] + 0.25, way[2]]), size);
      shape.stalk([foot, mid, tip], asSpike ? [half * 0.7, half, half * 0.35] : [half * 0.8, half * 0.7, 0], {
        colours: asSpike ? [green, flower, flower.map(v => v * 1.1)] : [green, green, green.map(v => Math.min(1, v * 1.25))],
        tint: asSpike ? 0 : spec.tint,
        part,
        light: [lit * 0.55, lit],
      });
      if (!blooms || asSpike) continue;
      for (const lean of [-0.5, 0.6])
        shape.leaf({
          at: foot,
          way: unit([way[0] + side[0] * lean, way[1] + 0.35, way[2] + side[2] * lean]),
          up: outward,
          length: spec.bloom.length * lerp(0.8, 1.25, own()),
          width: spec.bloom.width,
          colour: flower,
          tint: 0,
          part,
          light: Math.min(0.97, lit + 0.1),
        });
    }
  });
}
