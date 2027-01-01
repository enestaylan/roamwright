/**
 * İhsan Doğramacı Bulvarı. The railings of the northern offices end at the drives above the first crossing.
 * Dimensions of the ironwork, the depth of the pines and the ends of the spruce row are estimates.
 * @module
 */
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';
import { roadsideFences } from 'roamwright/geometry/towns/roadside-fences.js';
import { isSoil } from '../ground.js';
import { ROUND_ROADS } from '../outskirts.js';

const bend = read('1188,-1274 1205,-1253 1212,-1237 1222,-1208 1203,-1195 1176,-1240 1176,-1259'),
  office = read('1232,-1163 1235,-1117 1220,-1118 1217,-1146 1222,-1159'),
  // on both edges of the lawn between the fence and the examination centre's car park, and before its house (satellite picture of 2026, road/14)
  belts = ['1212,-1237 1222,-1208 1226,-1190 1225,-1176 1212,-1177 1209,-1210', '1193,-1222 1205,-1222 1206,-1153 1194,-1153'].map(read),
  yard = read('1181,-1147 1219,-1146 1219,-1131 1181,-1129'),
  corner = read('1203,-840 1212,-854 1224.5,-862 1229,-848 1222,-828 1206,-797 1197,-793 1202,-825'), // south of the centre's drive (road/17)
  end = read('1227,-915 1226,-887 1206,-889 1210,-908'),
  pines = { blackPine: 8, locust: 1 },
  litter = { underwood: 4, broom: 1, bunchGrass: 4 };

// East of the examination centre the willows screen the gully. The pine rows beyond it stop at the dirt track (road/16, 21, 53, 62 and estates/18).
const gully = read(
    '1287,-1080 1298,-1062 1281,-1025 1292,-1000 1302,-966 1296,-931 1280,-895 1267,-856 1253,-864 1252,-910 1264,-935 1251,-967 1254,-990 1273,-1026',
  ),
  // Low growth in the narrow fold below the tennis courts (estates/14). The higher bank either side stays bare.
  hollow = read('1256,-1348 1264,-1353 1277,-1337 1272,-1318 1285,-1293 1290,-1261 1303,-1239 1298,-1220 1291,-1245 1276,-1284 1267,-1314'),
  bankRows = read('1304,-964 1321,-952 1305,-919 1293,-902 1286,-907'),
  willows = read('1252,-1000 1261,-1005 1263,-967 1259,-959 1250,-966');

/** The offices behind the fence and the opposite bank. Leave the low buildings and the roof of the shelter in sight. */
export const OFFICE_WOOD = {
  rect: { x0: 1160, x1: 1325, z0: -1355, z1: -790 },
  seed: 330,
  trees: [
    { points: bend, kinds: pines, apart: 4, size: [0.79, 1.08] },
    ...belts.map(points => ({ points, kinds: pines, apart: 4.4, size: [0.82, 1.1] })),
    { points: yard, kinds: { blackPine: 4, locust: 3, lime: 2 }, apart: 4.8, size: [0.6, 0.95] },
    { points: corner, kinds: { blackPine: 5, locust: 3, ash: 1 }, apart: 4.4, size: [0.75, 1.1] },
    { points: office, kinds: { blueSpruce: 5, blackPine: 1 }, apart: 3.65, size: [0.65, 0.96] },
    { points: end, kinds: { locust: 3, blackPine: 4 }, apart: 4.8, size: [0.65, 0.9] },
    { points: hollow, kinds: { locust: 4, ash: 1 }, apart: 5.4, size: [0.24, 0.51], kept: 0.62 },
    { points: willows, kinds: { willow: 4, whitePoplar: 1 }, apart: 5.8, size: [0.72, 1.09] },
    { points: gully, kinds: { willow: 2, whitePoplar: 1, locust: 5, ash: 4 }, apart: 4.7, size: [0.46, 1.02], kept: 0.88 },
    { points: bankRows, kinds: { blackPine: 1 }, rows: 1.94, apart: 4.1, size: [0.24, 0.58], kept: 0.72 },
  ],
  shrubs: [
    ...[bend, office, end, corner].map(points => ({ points, kinds: litter, apart: 2.75, size: [0.68, 1.2], kept: 0.42 })),
    { points: hollow, kinds: { underwood: 4, oleaster: 2, bunchGrass: 1 }, apart: 3.1, size: [0.48, 1.1], kept: 0.7 },
  ],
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

const street = ROUND_ROADS.find(road => road.leg === 'south'),
  frontage = {
    streets: [{ ...street, way: street.leg }],
    rows: [{ way: street.leg, side: 'r', form: 'railing', where: (x, z) => z > -1280 && z < -880 }],
    forms: { railing },
    walk: 1.75,
    back: 0.34,
    step: 1,
    piece: 38,
    far: { bar: 0.56, post: 5.3, heads: 'plain' },
  };

/** The fence follows the finished grade and leaves the paved drives open.
 * @param {object} land The laid boulevard with heightAt and surfaceAt.
 * @returns {ReturnType<typeof roadsideFences>} Both views of the ironwork and its footprint.
 */
export const officeRailings = ({ heightAt, surfaceAt }) =>
  roadsideFences({ ...frontage, heightAt, isOpen: (x, z) => isSoil(surfaceAt(x, z)) });

// The ivy turns in behind the security cabin and goes on along the drive (road/35). The spruces between the hall and hotel stand in the open.
// At the bend the wire passes on the street side of an older pine. The ends of the runs are estimates.
const ivy = read('1232.4,-846 1236.2,-819 1242.69,-785 1247.8,-761 1262,-697.6 1257.4,-692 1251.8,-690.5'),
  scrub = read('1291.7,-566 1320.1,-429 1356.65,-279.5 1386.7,-152.6 1390.63,-129 1392.8,-108.6 1394.2,-86.5 1394.5,-76'),
  conifers = read('1232,-833 1239,-790 1261,-690 1244,-687 1222,-784 1216,-819'),
  hall = read('1265,-662 1277,-611 1267,-610 1257,-655'),
  acacias = read('1284,-582 1316,-429 1338,-340 1326,-337 1301,-421 1270,-574'),
  bank = read('1340,-336 1383,-151 1389,-87 1378,-86 1372,-150 1328,-333');

/** Green chain link under the ivy, showing through the thorn and dry grass farther south. */
export const WALK_WIRE = [ivy, scrub].map(line => ({ line, high: 1.8, post: 2.8, colour: 0x495948, wear: 0.42 }));

const clipped = { kinds: ['ivyScreen'], every: 2.85, side: 1, back: 0.32, loose: 0.035, needs: 1.1, isHedge: true, size: [1.55, 1.71] },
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
        { ...clipped, every: 3.14, back: 0.63, chance: 0.965, size: [1.24, 1.86] },
        { ...fringe, kinds: ['ivyBank', 'thicket', 'oleaster', 'underwood'], every: 2.05, back: 0.49, run: 8, size: [0.76, 1.24] },
        {
          kinds: ['bunchGrass', 'ivy', 'bunchGrass'],
          every: 1.55,
          side: 1,
          back: 0.08,
          loose: 0.12,
          needs: 0.29,
          chance: 0.73,
          size: [0.54, 0.95],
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
