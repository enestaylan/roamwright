/**
 * Where the side drives come out on İhsan Doğramacı Bulvarı: their asphalt, the kerbs before what stays a strip on the land, and the gates, posts and fences at their mouths.
 * @module
 */
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { besideLine } from 'roamwright/geometry/ground/kerb-side.js';
import { mouthKerbs } from 'roamwright/geometry/ground/road-mouths.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { layFreeWall } from 'roamwright/geometry/premises/free-wall.js';
import { boomSolids } from 'roamwright/geometry/towns/parking-boom.js';
import { nearestOnLine } from 'roamwright/math/plane/along-line.js';
import { rectangleCorners } from 'roamwright/math/plane/rectangles.js';
import { DRIVE_THINGS, GARDEN_WALK, GARDEN_WIRE, GATEPOSTS } from '../data/side-drives.js';
import { FAR_ROADS, ROUND_ROADS } from '../outskirts.js';

const drives = ROUND_ROADS.filter(({ isDrive }) => isDrive),
  legs = ROUND_ROADS.filter(({ leg }) => leg === 'south' || leg === 'north'),
  atBoulevard = ([x, z]) => legs.some(({ line }) => nearestOnLine(line, x, z).away < 1),
  WIDE = 45, // metres along the boulevard to either side of a drive's end: the narrowest mouth runs out within them
  HOTEL = new Set([227268457, 227268495, 227268534, 'hotel']), // laid with grey pavers up to the boulevard's asphalt (road/23)
  PAVERS = { surface: 'setts', seed: 6, colour: 0xc7b8ac, wear: 0.62 },
  WORN = { colour: 0x8a867f, wear: 0.66 }, // older than the boulevard's and patched, of the same grey (road/21, 35)
  BLEACHED = { colour: 0xc3bbae, wear: 0.7 }, // the forecourt by the cabin, far paler than the carriageway beside it (road/35)
  FRESH = { colour: 0x6d6c6b, wear: 0.4 }; // 1600. Cadde was laid anew

/**
 * @param {object} asphalt The boulevard's, with its height and its group.
 * @returns {object[]} Areas over the road sheet, which trims them at its kerbs: each drive in its own stuff out to the corners of its mouth, under the boulevard's, whose edge runs straight past.
 */
export const sideDriveAreas = asphalt => [
  // the sheet between the boulevard and the noses of its verges
  ...drives.flatMap(({ line }) =>
    [line[0], line.at(-1)].flatMap(([x, z]) =>
      legs
        .filter(leg => nearestOnLine(leg.line, x, z).away < 1)
        .map(leg => ({
          ...asphalt,
          ...WORN,
          line: leg.line.filter(point => Math.hypot(point[0] - x, point[1] - z) < WIDE),
          width: leg.width + 24,
        }))
        .filter(row => row.line.length > 1),
    ),
  ),
  ...drives.flatMap(({ way, name, line, width }) => {
    const stuff = { ...asphalt, ...(HOTEL.has(way) ? PAVERS : way === 'cabin' ? BLEACHED : name ? FRESH : WORN) };
    return [
      { ...stuff, line, width: width + 1 },
      ...[line[0], line.at(-1)].filter(atBoulevard).map(([x, z]) => ({ ...stuff, points: roundOutline(x, z, width / 2 + 9) })),
    ];
  }),
  // and the openings between its two carriageways, to the noses of their islands
  ...legs.map(({ line, width }) => ({ ...asphalt, line: besideLine(line, -width / 2 - 3), width: 6.4 })),
];

/**
 * @param {(x: number, z: number) => boolean} isOnRoad As `roadSheet` gives it.
 * @param {number} rise How the asphalt lies to the land, metres.
 * @returns {object[]} The kerbs lowered before every strip that ends on a laid road, in the strip's own asphalt, and the walk by the garden's wall.
 */
export const stripMouths = (isOnRoad, rise) => [
  { surface: 'asphalt', colour: 0x77746e, wear: 0.8, group: 'paving', line: readMapLine(GARDEN_WALK), width: 3.1 },
  ...mouthKerbs(FAR_ROADS, isOnRoad, { rise, run: 2, paving: { surface: 'asphalt', colour: 0xb0ada6, wear: 0.85, group: 'paving' } }),
];

/** The garden's mesh as `buildMeshFence` takes it. */
export const DRIVE_WIRE = { ...GARDEN_WIRE, line: readMapLine(GARDEN_WIRE.line) };

/**
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces What they are added to.
 * @param {(x: number, z: number) => number} groundAt How high the land lies, metres.
 * @param {(row: object) => object} plant Stands one fitting on that ground and gives it back with its height.
 * @returns {{ points: number[][], y0: number, y1: number }[]} What one cannot walk through.
 */
export function buildSideDrives(faces, groundAt, plant) {
  const posts = GATEPOSTS.map(([x, z]) =>
    layFreeWall({
      ...{ line: [[x - 0.24, z], [x + 0.24, z]], y: groundAt(x, z), high: 1.25, thick: 0.48, surface: 'stone', colour: 0xc9c0ae, wear: 0.5 },
      cap: { high: 0.09, out: 0.05, colour: 0xb9b2a4 },
    }),
  ); // prettier-ignore
  for (const { build } of posts) build(faces);
  return [
    ...posts.flatMap(({ solids }) => solids),
    ...DRIVE_THINGS.flatMap(({ solid, ...row }) => {
      const stood = plant(row);
      if (row.kind === 'boom') return boomSolids(stood);
      if (!solid) return [];
      const [wide, deep, high] = solid;
      return [
        { points: rectangleCorners(row.x, row.z, wide * 2, deep * 2, Math.atan2(-row.az, row.ax)), y0: stood.y - 0.5, y1: stood.y + high },
      ];
    }),
  ];
}

/** Where no tree may stand: what is at the gates has room, and who drives in sees it. Corners `[x, z]`. */
export const GATE_ROOM = DRIVE_THINGS.flatMap(({ kind, x, z, solid, ax, az, long = 0 }) => {
  if (!solid && kind !== 'boom') return [];
  return [roundOutline(x + (ax * long) / 2, z + (az * long) / 2, long / 2 + (kind === 'roadSign' ? 1.5 : 4))];
});
