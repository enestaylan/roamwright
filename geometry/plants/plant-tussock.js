/**
 * A tussock of bunch-grass as a shape to instance, near and far: stiff blades by the hundred out of a few crowns grown together,
 * last year's hanging in a skirt about them, seed stalks standing over it, and at its foot the soil it holds, dead leaves and
 * young grass. Drawn by `rendering/plants/plant-material.js`. Worker-safe.
 *
 * ```js
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { GRASSES, tussockGeometry } from 'roamwright/geometry/plants/plant-tussock.js';
 *
 * const [near, far] = [false, true].map(far => tussockGeometry(mulberry32(7), far, GRASSES.bunchGrass));
 * console.log(near.attributes.position.count > far.attributes.position.count);
 * ```
 *
 * @level part
 * @need a tuft of a plain's or a dry land's grass, near and far
 * @module
 */
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { mixed } from '../../math/numbers/vectors.js';
import { createPlantShape, linear } from './plant-parts.js';

/**
 * The plain's bunch-grass, the form `tussockGeometry` grows unless given another; metres. `blades`, how many, `tall` how high they
 * reach and `lean` how far out, as a share of that ([least, most]); `wide` a blade's half-width; `root` the radius they rise
 * from, among `crowns` of unlike size; `skirt` the dead blades hanging about the foot; `stalks` the seed stalks; `young` the short
 * green grass about it and `litter` the dead leaves and crumbs of `soil` lying there; `greens`, `dead` and `soil` colours (sRGB);
 * `dry` the share of its blades that are dead, and `tilt` how far it has settled over to one side, metres in one of height.
 */
export const PLAIN_GRASS = Object.freeze({
  blades: 150,
  tall: Object.freeze([0.4, 0.95]),
  lean: Object.freeze([0.08, 0.62]),
  wide: 0.0034,
  root: 0.15,
  crowns: 4,
  skirt: 60,
  stalks: 11,
  young: 44,
  litter: 30,
  soil: 0x57503f,
  dry: 0.3,
  tilt: 0,
  greens: Object.freeze([0x8d9150, 0x7c8547, 0xa39d5c, 0x9a8f56]),
  dead: Object.freeze([0xb09a68, 0x94815a, 0xc2ae7c]),
});
/** The grasses by name, each as what differs of {@link PLAIN_GRASS}: a form for `tussockGeometry` and `tussockAges`. */
export const GRASSES = Object.freeze({
  tussock: {}, // the green plain's
  // a dry land's bunch-grass: stiff and narrow, bleached straw-pale to its foot
  bunchGrass: {
    blades: 130,
    tall: [0.26, 0.62],
    lean: [0.06, 0.5],
    root: 0.09,
    skirt: 40,
    stalks: 7,
    greens: [0xa99b66, 0x9d9360, 0xb6a672, 0x8f8e5c],
    dead: [0xc4b083, 0xa8966c, 0xd2c194],
  },
  // a shore's: tall broad blades, grey-green, that stand up stiff out of the blown sand
  marram: {
    blades: 120,
    tall: [0.45, 1.05],
    lean: [0.1, 0.55],
    wide: 0.0052,
    root: 0.17,
    skirt: 46,
    stalks: 8,
    young: 26,
    soil: 0xb5a78a,
    greens: [0x7f8a5a, 0x8d9566, 0x737f55, 0x9a9b66],
    dead: [0xc0ae7e, 0xa99a70, 0xcdbd92],
  },
});
/** What a tussock is at each of its ages beside {@link PLAIN_GRASS}: counts, heights and leans as multiples of the form's own. */
const AGES = Object.freeze([
  Object.freeze({}), // in its prime
  Object.freeze({ blades: 0.5, tall: 0.62, root: 0.55, crowns: 0.5, skirt: 0.25, stalks: 0.3, dry: 0.12 }), // young, hardly a skirt
  Object.freeze({ blades: 0.8, tall: 0.86, lean: 1.5, root: 1.35, skirt: 1.5, stalks: 0.6, dry: 0.5, tilt: 0.24 }), // old, fallen open to a side
  Object.freeze({ blades: 1.05, tall: 1.12, lean: 0.72, skirt: 0.8, stalks: 1.9, dry: 0.26, tilt: 0.07 }), // tall, in seed
  Object.freeze({ blades: 0.42, tall: 0.6, lean: 1.25, skirt: 1.7, stalks: 0.4, dry: 1, tilt: 0.4, young: 1.4 }), // dead, going over
]);

/**
 * A form of grass at each of its ages: in its prime, young, old and fallen open, tall in seed, and dead. Stood side by side they
 * are a stand, where copies of one would be a pattern.
 * @param {Partial<typeof PLAIN_GRASS>} [form]
 * @returns {Partial<typeof PLAIN_GRASS>[]} Forms for {@link tussockGeometry}.
 */
export function tussockAges(form = {}) {
  const own = { ...PLAIN_GRASS, ...form };
  return AGES.map(({ dry = own.dry, tilt = own.tilt, ...by }) => {
    const aged = { ...own, dry, tilt };
    for (const key in by) aged[key] = Array.isArray(own[key]) ? own[key].map(v => v * by[key]) : own[key] * by[key];
    for (const count of ['blades', 'crowns', 'skirt', 'stalks', 'young']) aged[count] = Math.max(1, Math.round(aged[count]));
    return aged;
  });
}
const FAR_SHARE = 0.42, // of the blades, a far tussock's, each as much broader
  FAR_LIGHT = 0.72, // of its light: far off its blades stand for the shade between them too
  STALK = 0.0009,
  PANICLE_ARMS = 6, // branches of a seed head
  PANICLE_FAR = 0.003; // half the breadth a whole one covers far off

/**
 * @param {() => number} rng - The stream it is grown from (`mulberry32`).
 * @param {boolean} far - The far version: two in five of the blades, broader, over the same outline.
 * @param {Partial<typeof PLAIN_GRASS>} [form] - Another grass's numbers.
 * @returns {import('three').BufferGeometry} In the layout of `geometry/plants/plant-parts.js`, its root at the origin.
 */
export function tussockGeometry(rng, far, form = {}) {
  const {
      blades,
      tall,
      lean,
      wide,
      root,
      crowns,
      skirt,
      stalks,
      young,
      litter,
      soil,
      greens,
      dead,
      dry: dryShare,
      tilt,
    } = { ...PLAIN_GRASS, ...form },
    shape = createPlantShape({ sway: 0.7 }),
    share = far ? FAR_SHARE : 1,
    bright = far ? FAR_LIGHT : 1,
    live = greens.map(linear),
    straw = dead.map(linear);
  // the crowns grown together into it, each of its own size and vigour, so that no tussock is round
  const crown = Array.from({ length: Math.max(1, crowns) }, (_, k) => {
    const heading = k * 2.2 + rng() * 1.4,
      out = k ? root * lerp(0.45, 1.05, rng()) : 0;
    return {
      x: Math.sin(heading) * out,
      z: Math.cos(heading) * out,
      heading,
      size: k ? lerp(0.5, 0.95, rng()) : 1,
      wide: root * lerp(0.4, 0.75, rng()),
    };
  });
  // each blade leans the way it stands from its crown's middle, the outer ones the farthest, and a crown leans from the others
  const rooted = k => {
    const one = crown[k % 5 < 2 ? 0 : k % crown.length],
      heading = k * 2.399 + rng() * 0.5,
      out = Math.sqrt(rng()),
      x = one.x + Math.sin(heading) * out * one.wide,
      z = one.z + Math.cos(heading) * out * one.wide;
    return {
      heading: Math.atan2(Math.sin(heading) * out * 1.4 + (one.x / root) * 0.7, Math.cos(heading) * out * 1.4 + (one.z / root) * 0.7),
      out,
      size: one.size,
      at: [x, -0.02, z],
    };
  };
  for (let k = 0, n = Math.round(skirt * share); k < n; k++) {
    const { heading, at, size } = rooted(k),
      long = lerp(0.35, 0.8, rng()) * tall[1] * size;
    shape.blade({
      at,
      heading: heading + (rng() - 0.5),
      high: long * 0.34,
      out: long * lerp(0.5, 0.8, rng()),
      droop: far ? 0 : lerp(0.6, 1.2, rng()),
      width: (wide / share ** 0.7) * lerp(0.7, 1.2, rng()),
      bends: far ? 1 : 3,
      colour: straw[k % straw.length].map(v => v * 0.8),
      tint: 0.5,
      light: [0.05, 0.5],
    });
  }
  for (let k = 0, n = Math.round(blades * share); k < n; k++) {
    const { heading, out, at, size } = rooted(k),
      high = lerp(tall[0], tall[1], rng() ** 0.8) * (1 - 0.25 * out) * size,
      drooping = !far && rng() < 0.3,
      dry = rng() < dryShare,
      hue = (dry ? straw : live)[k % (dry ? straw : live).length];
    shape.blade({
      at,
      heading: heading + (rng() - 0.5) * 0.9,
      high,
      out: high * lerp(lean[0], lean[1], out * lerp(0.6, 1, rng())),
      droop: drooping ? lerp(0.08, 0.3, rng()) : 0,
      width: (wide / share ** 0.95) * lerp(0.7, 1.3, rng()),
      bends: far ? 1 : drooping ? 3 : 2,
      colour: hue,
      tipColour: straw[k % straw.length],
      tint: 0.7,
      light: [0.02, (0.55 + 0.42 * (high / tall[1])) * bright],
    });
  }
  for (let k = 0, n = Math.round(stalks * (far ? 0.35 : 1)); k < n; k++) {
    const { heading, at, size } = rooted(k),
      high = tall[1] * lerp(1.05, 1.45, rng()) * lerp(size, 1, 0.5),
      out = high * lerp(0.05, 0.3, rng()),
      point = t => [at[0] + Math.sin(heading) * out * t * t, high * t, at[2] + Math.cos(heading) * out * t * t],
      part = shape.newPart();
    shape.stalk([point(0), point(0.5), point(far ? 0.8 : 1)], [STALK * 1.3, STALK, STALK * 0.5], {
      colour: straw[0],
      tint: 0.4,
      part,
      light: [0.1, 0.9 * bright],
    });
    if (far) {
      shape.stalk([point(0.79), point(0.88), point(1.02)], [0.0008, PANICLE_FAR, 0], {
        colour: straw[k % straw.length],
        tint: 0.3,
        part,
        light: 0.8 * bright,
      });
      continue;
    }
    // an open, nodding panicle: fine branches by turns to either side, each ending in its spikelets
    for (let j = 0; j < PANICLE_ARMS; j++) {
      const from = point(0.76 + (0.24 * j) / PANICLE_ARMS),
        side = heading + (j % 2 ? 1.3 : -1.3) + (rng() - 0.5) * 1.6,
        reach = tall[1] * 0.075 * (1 - (0.6 * j) / PANICLE_ARMS) * lerp(0.7, 1.3, rng()),
        end = [from[0] + Math.sin(side) * reach * 0.5, from[1] + reach, from[2] + Math.cos(side) * reach * 0.5];
      shape.stalk([from, mixed(from, end, 0.6), end], [0.0004, 0.0016, 0], {
        colour: straw[(j + k) % straw.length],
        tint: 0.3,
        part,
        light: 0.84,
      });
    }
  }
  foot();
  const made = shape.geometry(tall[1]);
  if (tilt) {
    // it has settled over from its root, and what lies on the ground about it stays there
    const { array } = made.attributes.position;
    for (let i = 0; i < array.length; i += 3) {
      const high = Math.max(array[i + 1] - 0.03, 0);
      array[i] += tilt * high;
      array[i + 1] -= tilt * tilt * high * 0.5;
    }
  }
  return made;

  // What lies and grows about it, thinning outward: crumbs of the soil it holds, dead leaves, and young grass.
  function foot() {
    const about = (least, most) => {
        const heading = rng() * TAU,
          out = lerp(least, most, rng() ** 1.5);
        return [Math.sin(heading) * out, 0, Math.cos(heading) * out];
      },
      earth = linear(soil);
    for (let k = 0, n = Math.round(litter * (far ? 0.5 : 1)); k < n; k++) {
      const crumb = k % 3 === 0,
        long = (crumb ? lerp(0.015, 0.045, rng()) : lerp(0.06, 0.2, rng())) * (far ? 1.4 : 1),
        at = about(root * 0.4, root * 2.4);
      at[1] = 0.006 + rng() * 0.008;
      shape.leaf({
        at,
        way: [Math.sin(k * 2.4), lerp(-0.03, 0.06, rng()), Math.cos(k * 2.4)],
        length: long,
        width: crumb ? long * 0.42 : wide * lerp(0.7, 1.2, rng()),
        colour: (crumb ? earth : straw[k % straw.length]).map(v => v * lerp(0.7, 1.05, rng())),
        tint: 0.5,
        light: 0.36,
        slack: 0,
      });
    }
    for (let k = 0, n = Math.round(young * (far ? 0.4 : 1)); k < n; k++) {
      const at = about(root * 0.8, root * 3.2),
        high = lerp(0.05, 0.17, rng());
      at[1] = -0.01;
      shape.blade({
        at,
        heading: rng() * TAU,
        high,
        out: high * lerp(0.2, 0.8, rng()),
        droop: 0,
        width: (wide / (far ? 0.6 : 1)) * lerp(0.7, 1.1, rng()),
        bends: far ? 1 : 2,
        colour: (rng() < 0.35 ? straw : live)[k % 3],
        tipColour: straw[k % straw.length],
        tint: 0.7,
        light: [0.3, 0.75],
      });
    }
  }
}
