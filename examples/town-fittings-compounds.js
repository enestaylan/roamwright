// The town-fittings example's larger buildings: the ruling compounds (a palace on its terrace above the town and a small fort
// behind the naval yard) and a temple precinct (a domed hall on a stepped dais facing a square, and a cluster of domes with
// slender spires on a rise beyond the walls), built from the same courtyard houses, walls, gateway, fountain and props as the
// rest of the town.
import * as THREE from 'three';
import { createCourtyardInn, createTownPalace, createTownTemple, mulberry32 } from 'roamwright';
import { C, TRS } from 'roamwright/geometry/primitives.js';
import { pickR } from 'roamwright/math/random.js';

/** The palace's walled court, on a terrace above the town. */
export const PALACE = { u: -40, v: 170, w: 96, d: 84, col: 0xc09a70, dome: 0x3a6a7a };
/** The fort behind the naval yard. */
export const FORT = { u: 64, v: 94, w: 52, d: 46, col: 0xc8b694, dome: 0x6a8a8a, tower: -1 };
/** The temple's dais, facing the square toward the harbour. */
export const TEMPLE = { u: 10, v: 104, square: 74 };
/** The cluster of domes on its rise beyond the back wall, and the rise's flat top. */
export const DOMES = { u: 100, v: 206, flat: 34, slope: 64, height: 9 };

/**
 * Builds the palace, the fort and the temple precinct into the town kit `K`.
 * @param {object} o - The example's kit, frame, ground, seed, scene group, palms and bound builders.
 * @returns {{ doorsBefore: number }} Where the compounds' doors begin in `K.doors`.
 */
export function buildCompounds({
  K,
  frame,
  groundAt,
  seed,
  shapes,
  hash,
  worldGroup,
  houseKit,
  townHouses,
  townWorks,
  props,
  fort,
  palette,
  palms,
}) {
  const placeInTown = (k, rng, u, v, ry, prop, y = k.Y(u, v)) => {
    const [x, z] = k.f.world(u, v);
    houseKit.kitAt(k.kit, x, y, z, k.f.yaw + ry, false, prop, rng);
  };
  const placeHouse = (k, rng, u, v, o) => {
    const [x, z] = k.f.world(u, v);
    houseKit.genHouse(k.kit, townHouses.standingHouse(rng, o, x, k.Y(u, v), z, o.rot ?? k.f.yaw));
  };
  const inn = createCourtyardInn({ shapes, color: C, transform: TRS, hash, archRing: houseKit.archRing, kitAt: houseKit.kitAt });
  const hallLines = [];
  const palaceKit = createTownPalace({
    placeHouse,
    courtWall: fort.courtWall,
    gateway: inn.gateway,
    noteGateway: inn.noteGateway,
    fountain: townWorks.fountain,
    setDown: placeInTown,
    props: { standard: props.propStandard, trough: props.propTrough, well: props.propWell },
    outlinePath: (id, points) => hallLines.push(points),
    palette,
    pick: pickR,
    color: C,
    districts: { fort: 'harbour' },
  });
  const withKeep = keep => Object.assign(Object.create(K), { p: { ...K.p, keep } });
  const palaceRng = mulberry32(seed * 17 + 9);
  const doorsBefore = K.doors.length;
  palaceKit.townPalace(withKeep(PALACE), palaceRng, palms);
  palaceKit.townFort(withKeep(FORT), palaceRng);
  palaceKit.hallOutline('palace', { plan: { keep: PALACE }, world: frame.world }, groundAt);
  // The palace's great hall ringed at its foot and eaves, as a world marks a building one can enter.
  const hallMat = new THREE.LineBasicMaterial({ color: 0xf0c060, transparent: true, opacity: 0.7 });
  for (const points of hallLines) {
    worldGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(...p))), hallMat));
  }

  // The precinct's dais and rise are far town parts in a world; here, with no far town, they are drawn into the masonry (the
  // frame stands at the origin unturned, so the kit's stone is laid in world metres).
  const drawn = Object.assign(Object.create(K), {
    town: { add: (type, x, y, z, sx, sy, sz, ry, col) => (K.stone.add(shapes[type], col, TRS(x, y, z, sx, sy, sz, ry)), [type, 0]) },
  });
  const temple = createTownTemple({ placeHouse, palette, pick: pickR, color: C });
  const templeRng = mulberry32(seed * 17 + 11);
  const hall = temple.steppedHall(drawn, templeRng, { u: TEMPLE.u, v: TEMPLE.v, steps: 3, stone: 0xdccfb2, domeCol: 0x2f6f80 });
  townWorks.fountain(K, templeRng, TEMPLE.u, TEMPLE.square);
  for (const s of [-1, 1]) palms.push([hall.front[0] + s * 14, hall.front[1] - 4, 1.1]);
  temple.domeCluster(drawn, templeRng, { u: DOMES.u, v: DOMES.v, r: 24, lift: 2.6, domes: 5, spires: 3, stone: 0xd4c4a4 });
  return { doorsBefore };
}
