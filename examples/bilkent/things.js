/**
 * What stands in the square and along the walks: the statue on its granite, benches, lamps, planters with their flagpoles.
 * @module
 */
import { SURFACE, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { POINTS } from './data/map.js';
import { STATUE } from './square.js';
import { buildStops } from './stops.js';

const IRON = C(0x24272a),
  GLOBE = [1, 0.93, 0.8],
  GRANITE = C(0x6b4f49),
  BRONZE = C(0x5b5a52),
  TRAVERTINE = C(0xcdbfa4),
  STEEL = C(0xd8dadb);

/** The plinth from its foot to the bronze slab the figure stands on, metres. */
export const PLINTH = { base: 1.5, spread: 0.65, die: 1.1, high: 0.85, neck: 0.1, slab: 0.15 };

const GLOBE_LAMPS = readMapLine('-50.4,14 -50.6,24 -50.8,34 -50.9,44 -9.4,14 -9.6,24 -9.9,34 -10.4,44 -35.6,57.6 -26,57.6 -50,63.6 -14,64.8 -37.8,70 -26.6,70 -38,92 -27.4,92'),
  // where the promenade's and the approaches' lamps stand
  WALK_LAMPS = readMapLine('-21.6,-34 -21,-52 -5.2,-34 -5.4,-52 7,-34 8,-52 -21.8,172 -8.2,172 -22.6,196 -8.6,196 -23,222 -9.6,222 -24,246 -10.8,246 -26,286 -16.6,286 -27.4,312 -18.6,312 34,-70 60,-70 86,-69'),
  BOWLS = readMapLine('-34.6,24.4 -26,24.2'),
  PLANTERS = [{ x: -45.3, z: 52.6 }, { x: -16.6, z: 53.4 }]; // prettier-ignore

/** The benches: where each stands and `looks`, radians, 0 to the south: to the pool or to the walk before it. */
export const BENCHES = readMapLine(POINTS.benches).map(([x, z]) => {
  const isByPool = Math.abs(x + 30) < 14 && z > 20 && z < 56;
  return { x, z, looks: isByPool ? Math.atan2(-30.5 - x, 38 - z) : Math.PI / 2 };
});
/** What stands on the paving that people walk round: `r` metres about each. */
export const ROUNDED = [
  ...[...GLOBE_LAMPS, ...WALK_LAMPS, ...BOWLS].map(([x, z]) => ({ x, z, r: 0.45 })),
  ...PLANTERS.map(({ x, z }) => ({ x, z, r: 2.1 })),
  { x: STATUE.x, z: STATUE.z, r: 1.3 },
];

const at = (x, y, z) => wallFrame([x, z], [x + 1, z], y).frame;

function globeLamp(faces, x, y, z) {
  faces.place(at(x, y, z));
  faces.use(SURFACE.metal, IRON, 0.3);
  faces.turned([0, 0, 0], [[0.13, 0], [0.13, 0.35], [0.04, 0.45], [0.032, 2.75], [0.1, 2.85], [0.1, 2.92]], { sides: 10 }); // prettier-ignore
  faces.use(SURFACE.lamp, GLOBE, 0);
  faces.turned(
    [0, 3.12, 0],
    Array.from({ length: 9 }, (_, i) => [0.24 * Math.sin((i / 8) * Math.PI), -0.24 * Math.cos((i / 8) * Math.PI)]),
    { sides: 14 },
  );
}
function bowlPost(faces, x, y, z) {
  faces.place(at(x, y, z));
  faces.use(SURFACE.metal, IRON, 0.35);
  faces.turned([0, 0, 0], [[0.2, 0], [0.2, 0.12], [0.07, 0.3], [0.055, 3], [0.16, 3.1], [0.34, 3.42], [0.36, 3.5], [0.3, 3.5], [0, 3.36]], { sides: 12 }); // prettier-ignore
}
// A box planter of travertine with two flagpoles in it, both bare.
function flagPlanter(faces, x, y, z) {
  faces.place(at(x, y, z));
  faces.use(SURFACE.stone, TRAVERTINE, 0.35);
  faces.slab([-1.7, 1.7], [0, 1.1], [-0.8, 0.8]);
  faces.slab([-1.7, 1.7], [0, 1.1], [-0.8, 0.8], 2);
  faces.use(SURFACE.metal, STEEL, 0.1);
  for (const u of [-0.8, 0.8]) faces.drum([u, 1.05, 0], 8.4, [0.06, 0.035], 8);
}
function plinth(faces) {
  const { base, spread, die, high, neck, slab } = PLINTH,
    { x, y, z } = STATUE,
    box = (half, from, to) => {
      faces.slab([-half, half], [from, to], [-half, half]);
      faces.slab([-half, half], [from, to], [-half, half], 2);
    };
  faces.place(at(x, y, z));
  faces.use(SURFACE.granite, GRANITE, 0.12);
  // the base spreads in a hollow curve
  for (let i = 0; i < 6; i++)
    box(base / 2 - ((base - die) / 2) * Math.sqrt(1 - (1 - i / 5) ** 2), (spread / 6) * i, (spread / 6) * (i + 1));
  box(die / 2 - 0.04, spread, spread + neck);
  box(die / 2, spread + neck, spread + neck + high);
  faces.use(SURFACE.metal, BRONZE, 0.3);
  box(0.475, spread + neck + high, spread + neck + high + slab);
}

/** How high the bronze slab's top lies. */
export const STANDS = STATUE.y + PLINTH.spread + PLINTH.neck + PLINTH.high + PLINTH.slab;

/**
 * Builds all of them.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces
 * @param {(x: number, z: number) => number} groundAt
 * @returns {{ lamps: object[], solids: object[] }} `lamps` as `lightStreets` takes them, `solids` as `addHouses` does.
 */
export function buildThings(faces, groundAt) {
  plinth(faces);
  const y = (x, z) => groundAt(x, z),
    lamps = [];
  for (const [x, z] of [...GLOBE_LAMPS, ...WALK_LAMPS]) {
    globeLamp(faces, x, y(x, z), z);
    lamps.push({ kind: 'lantern', x, y: y(x, z), z, ax: 1, az: 0 });
  }
  for (const [x, z] of BOWLS) bowlPost(faces, x, y(x, z), z);
  for (const { x, z } of PLANTERS) flagPlanter(faces, x, y(x, z), z);
  for (const { x, z, looks } of BENCHES)
    buildFitting(faces, { kind: 'bench', x, y: y(x, z), z, ax: -Math.cos(looks), az: Math.sin(looks), pick: 0.4 });
  const block = (x, z, wide, deep, up) => ({ points: [[x - wide, z - deep], [x - wide, z + deep], [x + wide, z + deep], [x + wide, z - deep]], y0: y(x, z) - 1, y1: y(x, z) + up }); // prettier-ignore
  return {
    lamps,
    solids: [...buildStops(faces, y), block(STATUE.x, STATUE.z, 0.6, 0.6, 5), ...PLANTERS.map(({ x, z }) => block(x, z, 1.7, 0.8, 1.1))],
  };
}
