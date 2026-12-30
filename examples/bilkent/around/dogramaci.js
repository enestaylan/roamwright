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
