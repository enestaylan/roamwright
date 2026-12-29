/**
 * A landing stage at the edge of a town, whole: a jetty of planks on piles out over the water, what has been unloaded on it and on the shore behind,
 * nets hung up to dry and rope in coils, with a way kept free for whoever carries. Tell it the goods, or let chance take them. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { landingStage } from 'roamwright/geometry/towns/landing-stage.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * const { hands } = landingStage(into, { long: 16, wide: 4, goods: ['casks', 'sacks', 'jars'], ashore: 3 }); // joints: a porter for each
 * landingStage(into, { aside: 14, long: 7, wide: 1.6, goods: ['nets'], racks: 2, ashore: 0 }); // a fisherman's
 * landingStage(into, { aside: 30, long: 22, wide: 6, goods: ['crates', 'crates', 'kegs'], ashore: 0, water: 2 }); // a lake steamer's pier
 * ```
 *
 * @level whole
 * @need a wooden landing stage with goods on it, a fishermen's jetty, a small harbour's pier in use
 * @cost some 47,000 triangles with its goods, racks and ropes; with `detail: 1` a third
 * @module
 */
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { assembleFitted } from '../builder/assemble.js';
import { groundUnder, placedPart } from '../builder/placed-part.js';
import { THINGS } from '../props/thing-kinds.js';
import { CARGO, cargoLot } from './cargo-lot.js';
import { uprightJoint } from './house-parts.js';
import { timberJetty } from './timber-jetty.js';

const WAY = 0.9, // metres of the deck kept free along its middle, for whoever carries
  EDGE = 0.3, // metres its goods keep from the piles
  LOT = 2.6, // metres along the deck to a lot, with the gap after it
  ASHORE = { from: 2.2, apart: 3.4, deep: 2 }, // metres behind the shore end, from one lot to the next, and the depth of one
  WORKER = 0.75; // metres from a lot to who works at it

/** The stage, the middle of its shore end on the planks, the water to +z. Joints: `end`; `hands`, where someone may stand at each lot, facing it; `solids`. */
export const landingStage = placedPart(
  'landingStage',
  {
    long: [12, 2, 200, 'm'],
    wide: [3, 0.8, 30, 'm'],
    water: [0.9, 0, 30, 'm'], // how far under its planks the water lies
    down: [4, 0.5, 100, 'm'], // how deep under its planks the piles go
    goods: [null], // names of `CARGO` that its lots are taken from, in turn; null, by chance
    laden: [0.6, 0, 1], // the share of its deck that has goods on it
    ashore: [2, 0, 40], // how many lots lie on the land behind it
    covered: [0, 0, 1], // the share of those that lie under sailcloth
    racks: [1, 0, 20], // nets hung up to dry, on the land beside it
    ropes: [2, 0, 40], // coils on the deck
    wood: [null],
    planks: [0x6c5236],
    walked: [true], // whether it carries a visitor
    solid: [true],
  },
  (into, own) => {
    const { long, wide, seed, detail, bone } = own,
      chance = mulberry32(seed * 23 + 5),
      under = groundUnder(into, own),
      bays = Math.max(1, Math.round(long / 5)),
      hands = [],
      solids = [],
      told = (x, up, z, turn = 0) => ({
        at: uprightJoint(own, [x, up, z], {}, turn).at,
        bone,
        detail,
        seed: seed + Math.round(x * 7 + z * 13),
      }),
      stand = (thing, x, up, z, turn) => assembleFitted(into, THINGS[thing].recipe, { ...THINGS[thing].usual, ...told(x, up, z, turn) }),
      names = own.goods ?? Object.keys(CARGO);
    let nth = 0;
    const jetty = timberJetty(into, {
      ...{ ...told(0, 0, 0), wide, bay: long / bays, bays, down: own.down, water: own.water, pile: Math.min(0.3, wide * 0.09), over: 0.7 },
      ...{ wood: own.wood, planks: own.planks, walked: own.walked, solid: own.solid },
    });
    solids.push(...jetty.solids);

    // on a broad deck two rows with the way between them, on a narrow one a single row to a side
    const sides = wide > 3.6 ? [-1, 1] : [1],
      broad = (wide - (sides.length === 2 ? WAY : Math.min(WAY, wide * 0.45))) / sides.length - EDGE;
    if (names.length && broad > 0.3)
      for (const side of sides)
        for (let z = LOT * 0.7; z < long - LOT * 0.6; z += LOT)
          if (chance() < own.laden) lot(side * (wide / 2 - EDGE - broad / 2), 0, z, broad, LOT * 0.66, -side);
    for (let i = 0; i < own.ropes; i++)
      stand(
        'ropeCoil',
        (chance() < 0.5 ? -1 : 1) * (wide / 2 - 0.45),
        0.02,
        long * (0.35 + (0.6 * (i + chance())) / own.ropes),
        chance() * 3,
      );
    for (let i = 0; i < own.ashore && names.length; i++) {
      const side = i % 2 ? 1 : -1,
        x = side * (WAY + 1.1 + Math.floor(i / 4) * ASHORE.apart),
        z = -ASHORE.from - (Math.floor(i / 2) % 2) * ASHORE.apart - chance() * 0.6;
      lot(x, under(x, z), z, 1.6 + chance() * 0.8, ASHORE.deep, -side, ((i + 0.5) * 0.618034) % 1 < own.covered);
    }
    for (let i = 0; i < own.racks; i++) {
      const x = (i % 2 ? -1 : 1) * (wide / 2 + 3.4 + Math.floor(i / 2) * 3.8),
        z = -ASHORE.from - 0.6;
      stand('netRack', x, under(x, z), z, (chance() - 0.5) * 0.5);
    }
    return { end: jetty.end, treads: jetty.treads, hands, solids };

    // One merchant's goods, and the place of who sees to them, on the side of the way
    function lot(x, up, z, broad_, deep, way, covered = false) {
      const of = own.goods ? names[nth++ % names.length] : pickR(chance, names),
        made = cargoLot(into, { ...told(x, up, z), of, wide: broad_, deep, high: 1 + Math.floor(chance() * 3), covered, solid: own.solid });
      solids.push(...made.solids);
      hands.push(uprightJoint(own, [x + way * (broad_ / 2 + WORKER), up, z], {}, (way * -Math.PI) / 2));
    }
  },
);
