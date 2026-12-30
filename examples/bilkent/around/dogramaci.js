/**
 * İhsan Doğramacı Bulvarı. The railings of the northern offices end at the drives above the first crossing.
 * Dimensions of the ironwork, the depth of the pines and the ends of the spruce row are estimates.
 * @module
 */
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';
import { roadsideFences } from 'roamwright/geometry/towns/roadside-fences.js';
import { LAID } from '../data/furniture.js';
import { ROUND_ROADS } from '../outskirts.js';

const bend = read('1188,-1274 1205,-1253 1212,-1237 1222,-1208 1203,-1195 1176,-1240 1176,-1259'),
  office = read('1232,-1163 1235,-1117 1220,-1118 1217,-1146 1222,-1159'),
  end = read('1227,-915 1226,-887 1206,-889 1210,-908'),
  pines = { blackPine: 8, locust: 1 },
  litter = { underwood: 4, broom: 1, bunchGrass: 4 };

/** Behind the fence. Leave the low buildings and the roof of the shelter in sight. */
export const OFFICE_WOOD = {
  rect: { x0: 1160, x1: 1250, z0: -1290, z1: -875 },
  seed: 330,
  trees: [
    { points: bend, kinds: pines, apart: 4, size: [0.79, 1.08] },
    { points: office, kinds: { blueSpruce: 5, blackPine: 1 }, apart: 3.65, size: [0.65, 0.96] },
    { points: end, kinds: { locust: 3, blackPine: 4 }, apart: 4.8, size: [0.65, 0.9] },
  ],
  shrubs: [bend, office, end].map(points => ({ points, kinds: litter, apart: 2.75, size: [0.68, 1.2], kept: 0.42 })),
};

const railing = {
  high: 1.38,
  post: 2.65,
  bar: 0.165,
  heads: 'ringedPoints',
  colour: 0x545965,
  wear: 0.34,
  wall: { high: 0.69, thick: 0.34, stuff: ['stone', 0xc7bba6, 0.46] },
};

/**
 * @param {object} land The finished roadside, including the drives crossing the footway.
 * @param {(x: number, z: number) => number} land.heightAt Finished grade in metres.
 * @param {(x: number, z: number) => string} land.surfaceAt Surface underfoot, for the openings.
 * @returns {ReturnType<typeof roadsideFences>} Both views of the ironwork and its footprint.
 */
export function officeRailings({ heightAt, surfaceAt }) {
  const street = ROUND_ROADS.find(road => road.leg === 'south');
  return roadsideFences({
    streets: [{ ...street, way: street.leg }],
    rows: [{ way: street.leg, side: 'r', form: 'railing', where: (x, z) => z > -1280 && z < -880 }],
    forms: { railing },
    walk: 1.75,
    back: 0.34,
    step: 1,
    piece: 38,
    far: { bar: 0.56, post: 5.3, heads: 'plain' },
    heightAt,
    isOpen: (x, z) => !LAID.includes(surfaceAt(x, z)),
  });
}

// The break in the ivy comes at the security cabin. The spruces between the hall and hotel stand in the open.
// At the bend the wire passes on the street side of an older pine. The ends of the runs are estimates.
const ivy = read('1232.4,-846 1236.2,-819 1242.69,-785 1247.8,-761 1264.4,-688'),
  scrub = read('1287.3,-587 1320.1,-429 1356.65,-279.5 1386.7,-152.6 1390.63,-129 1392.8,-108.6 1394.2,-86.5 1394.5,-76'),
  conifers = read('1232,-833 1239,-790 1261,-690 1244,-687 1222,-784 1216,-819'),
  hall = read('1265,-662 1277,-611 1267,-610 1257,-655'),
  acacias = read('1284,-582 1316,-429 1338,-340 1326,-337 1301,-421 1270,-574'),
  bank = read('1340,-336 1383,-151 1389,-87 1378,-86 1372,-150 1328,-333');

/** Green chain link under the ivy, showing through the thorn and dry grass farther south. */
export const WALK_WIRE = [ivy, scrub].map(line => ({ line, high: 1.8, post: 2.8, colour: 0x495948, wear: 0.42 }));

const clipped = { kinds: ['wildHedge'], every: 2.85, side: 1, back: 0.42, loose: 0.035, needs: 1.1, isHedge: true, size: [1.19, 1.38] },
  fringe = { kinds: ['ivyBank', 'ivyBank', 'thicket'], every: 1.8, side: 1, back: 0.22, loose: 0.13, needs: 0.6, size: [0.63, 0.95] };

/** The thick green screen gives way to a looser belt of locusts and oleaster on the climb. */
export const WALK_WOOD = {
  rect: { x0: 1210, x1: 1400, z0: -855, z1: -65 },
  seed: 331,
  ways: [
    { line: ivy, width: 0, plants: [clipped, fringe] },
    {
      line: scrub,
      width: 0,
      plants: [
        { ...clipped, every: 3.3, back: 0.86, chance: 0.79, size: [1.12, 1.61] },
        { ...fringe, kinds: ['bramble', 'thicket', 'oleaster', 'underwood'], every: 2.05, back: 0.62, run: 12, size: [0.72, 1.21] },
        {
          kinds: ['bunchGrass', 'bunchGrass', 'broom'],
          every: 1.55,
          side: 1,
          back: 0.08,
          loose: 0.12,
          needs: 0.29,
          chance: 0.73,
          size: [0.7, 1.28],
        },
      ],
    },
  ],
  trees: [
    { points: conifers, kinds: { blackPine: 6, locust: 3 }, apart: 3.85, size: [0.81, 1.14] },
    { points: hall, kinds: { blueSpruce: 5, cedar: 1 }, apart: 4.2, size: [0.65, 0.85] },
    { points: acacias, kinds: { locust: 8, ash: 2 }, apart: 4.35, size: [0.66, 1] },
    { points: bank, kinds: { locust: 6, ash: 2, blackPine: 1 }, apart: 4.6, size: [0.56, 0.86], kept: 0.76 },
  ],
  shrubs: [
    { points: conifers, kinds: litter, apart: 2.9, size: [0.61, 1.15], kept: 0.47 },
    ...[acacias, bank].map(points => ({
      points,
      kinds: { underwood: 4, oleaster: 3, thicket: 2, bunchGrass: 3 },
      apart: 2.95,
      size: [0.7, 1.24],
      kept: 0.62,
    })),
  ],
};
