// The town-fittings example's civic works and outlying farmsteads west of the walls: a carved spiral victory column, a
// walled arid-land cemetery with house tombs, kerbed graves, headstones and wind-scoured bones, walled irrigated field
// plots with row crops and palms, a stone-kerbed threshing floor with straw heaps and a sled, and a thorn-branch livestock
// pen (createTownCivic, createTownCemetery, createTownFields).
import { createPlantList, createTownCemetery, createTownCivic, createTownFields, mulberry32 } from 'roamwright';
import { C, TRS } from 'roamwright/geometry/primitives.js';

/** Centre of the outlying civic and farmstead precinct west of the harbour strand. */
export const CIVIC = { u: -365, v: 58 };

/**
 * Builds the spiral column, walled cemetery, irrigated field plots, threshing floor and thorn pen into the town kit `K`.
 * @param {object} o
 * @param {object} o.K - The town fortification kit (`fort.cityKit`).
 * @param {object} o.frame - The town coordinate frame (`townFrame`).
 * @param {object} o.sp - The town space `{ ground }`.
 * @param {number} o.seed - World seed.
 * @param {object} o.shapes - Shared unit shapes.
 * @param {Function} o.hash - Deterministic spatial hash.
 * @param {object} o.tints - Plant tint helpers (`createPlantTints`).
 * @param {object} o.houseKit - House kit (`createHouseKit`).
 * @param {object} o.props - Prop builders (`createProps`).
 * @param {Array} o.palms - Shared palm-tree position list to append plot palms to.
 */
export function buildCivicOutskirts({ K, frame, sp, seed, shapes, hash, tints, houseKit, props, palms }) {
  const rng = mulberry32(seed ^ 0x51a7c3);
  const setDown = (kitObj, r, u, v, ry, prop, y = kitObj.Y(u, v)) => {
    const [x, z] = kitObj.f.world(u, v);
    houseKit.kitAt(kitObj.kit, x, y, z, kitObj.f.yaw + ry, false, prop, r);
  };

  const { cemetery } = createTownCemetery({ shapes, color: C, transform: TRS });
  const { spiralColumn } = createTownCivic({
    shapes,
    color: C,
    transform: TRS,
    genHouse: houseKit.genHouse,
    kitWear: houseKit.kitWear,
    courtWall: () => {},
    flight: () => {},
    palaceHouse: () => {},
    setDown,
    cemetery,
    props,
  });
  const { fieldPlot, threshingFloor, thornPen } = createTownFields({
    shapes,
    color: C,
    transform: TRS,
    kitTilled: houseKit.kitTilled,
  });

  // Carved spiral column on its stepped plinth with benches around it.
  const prevColumn = K.p.column;
  K.p.column = { u: CIVIC.u + 10, v: CIVIC.v + 12, h: 24 };
  spiralColumn(K, rng);
  K.p.column = prevColumn;

  // Walled cemetery with house tombs, stone-kerbed graves, headstones and wind-scoured skeletons.
  cemetery(K, rng, { u: CIVIC.u - 18, v: CIVIC.v + 10, w: 28, d: 22, opened: 0.65 });

  // Two irrigated mud-walled field plots with watered beds, row crops and palms along the walls.
  const crops = createPlantList({ frame: houseKit.kitFrame, hash, colourDrift: tints.standColourDrift });
  for (const [du, dv, w, d] of [
    [-19, -15, 18, 14],
    [2, -15, 18, 14],
  ]) {
    const u = CIVIC.u + du;
    const v = CIVIC.v + dv;
    const [x, z] = frame.world(u, v);
    let plotPalms = [];
    houseKit.kitAt(
      K.kit,
      x,
      K.Y(u, v),
      z,
      frame.yaw,
      false,
      (kit, r) => {
        plotPalms = fieldPlot(kit, r, w, d, crops);
      },
      rng,
    );
    for (const [lx, lz] of plotPalms) palms.push([u + lx, v - lz, 0.9]);
  }
  K.orders.push(...crops.orders());

  // Stone-kerbed threshing floor with straw heaps and wooden threshing sled.
  {
    const u = CIVIC.u + 23;
    const v = CIVIC.v - 11;
    const [x, z] = frame.world(u, v);
    houseKit.kitAt(K.kit, x, K.Y(u, v), z, frame.yaw, false, (kit, r) => threshingFloor(kit, r, 6.5), rng);
  }

  // Tangled thorn-branch livestock pen beyond the threshing floor.
  {
    const [px, pz] = frame.world(CIVIC.u + 29, CIVIC.v + 11);
    thornPen(K.wood, rng, sp, px, pz, false);
  }
}
