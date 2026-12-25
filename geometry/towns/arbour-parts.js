/**
 * A walk under leaves: two rows of posts with beams along them and laths across, a climber grown up the posts and over the top, hanging where it has
 * passed the edge, with its fruit under the laths. The plants go into the site's `plant`, a list the world grows with its others; without one the
 * timber stands bare. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { createPlantList } from 'roamwright/geometry/plants/plant-garden.js';
 * import { pergola } from 'roamwright/geometry/towns/arbour-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const plant = createPlantList({ frame: houses.kitFrame });
 * const into = houses.site({ ...houses.kitNew(), plant }, { seed: 2 });
 * pergola(into, { long: 7, wide: 2.8, high: 2.6 }); // with a vine and its grapes
 * pergola(into, { aside: 8, long: 4, fruit: null, overgrown: 0.4 });
 * ```
 *
 * @level part
 * @need a pergola, an arbour, a covered walk or a vine on a trellis in a garden or before a house
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { groundUnder, placedPart } from '../builder/placed-part.js';
import { AS_GROWN } from '../plants/plant-ways.js';
import { TRS } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded } from './stonework-parts.js';

/** A pergola along z, its middle over the joint. Its joints: `solids`, its posts, and `eaves`, under the laths at its middle. */
export const pergola = placedPart(
  'pergola',
  {
    long: [7, 0.6, 400, 'm'],
    wide: [2.8, 0.4, 40, 'm'], // from one row of posts to the other
    high: [2.6, 0.5, 20, 'm'], // to the top of its posts
    apart: [2.3, 0.3, 20, 'm'], // from one post to the next, about
    thick: [0.2, 0.02, 4, 'm'], // a post
    laths: [0.6, 0.05, 20, 'm'], // from one of the thin laths to the next, about; between them lie the beams over the posts
    out: [0.3, 0, 4, 'm'], // how far beams and laths run on past the posts
    overgrown: [1, 0, 4], // how thick the climber lies on it, 0 for none
    climbs: ['bindweed'], // what climbs the posts, by its name in the world's list
    covers: ['bush'], // what lies on the laths
    hangs: ['trailer'], // and what hangs over their ends
    leaf: [0x54743a],
    fruit: [0x4a2a4a], // null, none
    wood: [null],
    vary: [0.12, 0, 1],
    stuff: ['wood'],
    fruitStuff: ['cloth'],
    solid: [true],
  },
  (into, own) => {
    const { long, wide, high, thick, out, overgrown, vary } = own,
      chance = mulberry32(own.seed),
      between = (from, to) => from + (to - from) * chance(),
      ground = groundUnder(into, own),
      wood = woodOf(into, own.wood),
      builder = into[own.stuff],
      plant = into.plant ?? (() => {}),
      count = Math.max(2, Math.round(long / own.apart) + 1),
      posts = Array.from({ length: count }, (_, i) => (i / (count - 1) - 0.5) * long).flatMap(z =>
        [-1, 1].map(side => [(side * wide) / 2, z]),
      ),
      grow = (name, leaf, x, y, z, broad, tall, turn) => name && plant(name, leaf, TRS(x, y, z, broad, tall, broad, turn));
    inFrame(into, own, () => {
      for (const [x, z] of posts)
        builder.box(x, ground(x, z) - 0.2, z, thick, high - ground(x, z) + 0.2, thick, shaded(wood, vary, chance));
      for (const side of [-1, 1]) builder.box((side * wide) / 2, high, 0, thick * 0.8, 0.18, long + out * 2, shaded(wood, vary, chance));
      const laths = Math.max(1, Math.round(long / own.laths));
      for (let i = 0; i <= laths; i++)
        builder.box(0, high + 0.18, (i / laths - 0.5) * long, wide + out * 2, 0.09, 0.07, shaded(wood, vary, chance), between(-0.02, 0.02));
      if (!overgrown) return;
      const leaf = paint(into, own.leaf),
        top = high + 0.2;
      for (const [x, z] of posts) grow(own.climbs, AS_GROWN, x, ground(x, z), z, 1.25, high / 2, chance() * 6);
      for (let i = 0; i < long * wide * 0.9 * overgrown; i++) {
        const [x, z] = [between(-0.54, 0.54) * wide, between(-0.5, 0.5) * long];
        grow(own.covers, shaded(leaf, 0.3, chance), x, top + between(-0.1, 0.15), z, between(0.9, 1.3), between(0.3, 0.5), chance() * 6);
        if (Math.abs(x) > wide * 0.42) grow(own.hangs, AS_GROWN, x, top + 0.1, z, 0.9, 0.7, x > 0 ? Math.PI / 2 : -Math.PI / 2);
        if (own.fruit !== null && chance() < 0.35)
          into[own.fruitStuff].add(
            into.shapes.sph,
            shaded(paint(into, own.fruit), 0.3, chance),
            TRS(x * 0.9, high + 0.02, z, 0.13, 0.24, 0.13),
          );
      }
    });
    return {
      eaves: uprightJoint(own, [0, high, 0], { wide, deep: long }),
      solids: own.solid ? posts.map(([x, z]) => uprightJoint(own, [x, 0, z], { wide: thick * 2, deep: thick * 2, round: true })) : [],
    };
  },
);
