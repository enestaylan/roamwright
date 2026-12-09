// The town-fittings example's walled-town outskirts far west along the coastal plain: a stone-walled garrison compound
// with barracks, headquarters tower, mud-brick stables, training field and supply yard; a caravan staging ground with a
// desert well, troughs, twin picket lines, wagons, stores and lean-tos; a town midden with ash heaps, sherds, bones and
// scavenging birds; and a traders' tent camp with market stalls along the approach road (createTownOutskirts).
import { createPlantList, createTownCemetery, createTownFields, createTownOutskirts, mulberry32 } from 'roamwright';
import { C, TRS } from 'roamwright/geometry/primitives.js';

/** Centre of the outskirts showcase west of the civic precinct. */
export const OUTSKIRTS = { u: -575, v: 54 };

/**
 * Builds the garrison compound, caravan ground, midden and traders' gate camp into the town kit `K`.
 * @param {object} o
 * @param {object} o.K - The town fortification kit (`fort.cityKit`).
 * @param {object} o.fort - City fortification builder (`createCityFortification`).
 * @param {number} o.seed - World seed.
 * @param {object} o.shapes - Shared unit shapes.
 * @param {Function} o.hash - Deterministic spatial hash.
 * @param {object} o.tints - Plant tint helpers (`createPlantTints`).
 * @param {object} o.houseKit - House kit (`createHouseKit`).
 * @param {object} o.props - Prop builders (`createProps`).
 * @param {Array} o.palms - Shared palm-tree position list.
 */
export function buildOutskirtsShowcase({ K, fort, seed, shapes, hash, tints, houseKit, props, palms }) {
  const rng = mulberry32(seed ^ 0x6b4e91);
  const { cemetery } = createTownCemetery({ shapes, color: C, transform: TRS });
  const fields = createTownFields({ shapes, color: C, transform: TRS, kitTilled: houseKit.kitTilled });

  const outskirts = createTownOutskirts({
    shapes,
    color: C,
    transform: TRS,
    houseKit,
    props,
    courtWall: fort.courtWall,
    cemetery,
    fields,
    palmGrove: (kitObj, r, spots) => {
      for (const [x, z] of spots) palms.push([x, -z, 0.9]);
    },
    placeHouse: () => {},
    createPlantList: () => createPlantList({ frame: houseKit.kitFrame, hash, colourDrift: tints.standColourDrift }),
    outskirtsData: {
      kinds: {
        caravan: { w: 40, d: 44 },
        midden: { w: 14, d: 14 },
      },
      at: {
        'harbour-town': [
          [
            ['caravan', 34, 8],
            ['midden', 24, -26],
          ],
        ],
      },
    },
  });

  // Stone-walled garrison compound on the flat coastal plain (sized so barracks, stables and headquarters tower sit inside the curtain).
  const compound = { u: OUTSKIRTS.u - 68, v: OUTSKIRTS.v + 4, w: 120, d: 84 };
  outskirts.garrisonCompound(K, rng, compound);

  // Caravan staging ground (well, troughs, picket lines, wagons, stores, lean-tos) and midden outside the east wall.
  const eastGate = { at: [compound.u + compound.w / 2, OUTSKIRTS.v], out: [1, 0] };
  K.left = [];
  K.flocks = [];
  const prevId = K.f.id;
  K.f.id = 'harbour-town';
  outskirts.gateGrounds(K, rng, eastGate, 0);
  K.f.id = prevId;

  // Traders' tent camp and market stalls extending further east along the approach road.
  outskirts.gateCamp(K, rng, { at: [OUTSKIRTS.u + 48, OUTSKIRTS.v - 6], out: [1, 0] });
}
