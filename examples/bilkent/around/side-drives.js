/**
 * Where the side drives come out on İhsan Doğramacı Bulvarı: their asphalt, the kerbs before what stays a strip on the land, and the gates, posts and fences at their mouths.
 * @module
 */
import { besideLine, stretchesAlike } from 'roamwright/geometry/ground/kerb-side.js';
import { mouthFinishes, mouthKerbs } from 'roamwright/geometry/ground/road-mouths.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { roomAround, standWithSolids } from 'roamwright/geometry/towns/drive-things.js';
import {
  DRIVE_STUFF,
  DRIVE_THINGS,
  GARDEN_WALK,
  GARDEN_WIRE,
  LAID_WITH,
  STRIP_STUFF,
  WALK_STUFF,
  stuffByGate,
} from '../data/side-drives.js';
import { FAR_ROADS, ROUND_ROADS } from '../outskirts.js';

const drives = ROUND_ROADS.filter(({ isDrive, isOfMosque }) => isDrive && !isOfMosque), // (the mosque's: mosque/way.js)
  legs = ROUND_ROADS.filter(({ leg }) => leg === 'south' || leg === 'north');

/**
 * @param {object} asphalt The boulevard's, with its height and its group.
 * @returns {object[]} Areas over the road sheet, which trims them at its kerbs: the drives and their mouths, then the openings between the boulevard's carriageways, to the noses of their islands.
 */
export const sideDriveAreas = asphalt => [
  ...mouthFinishes(drives, legs, {
    between: { ...asphalt, ...DRIVE_STUFF.worn },
    stuffOf: ({ way, name }) => ({ ...asphalt, ...DRIVE_STUFF[LAID_WITH.get(way) ?? (name ? 'fresh' : 'worn')] }),
  }),
  ...legs.flatMap(({ line, width }) =>
    stretchesAlike(besideLine(line, -width / 2 - 3), (_, z) => stuffByGate(z) ?? asphalt).map(({ line, kind }) => ({
      ...asphalt,
      ...kind,
      line,
      width: 6.4,
    })),
  ),
];

/**
 * @param {(x: number, z: number) => boolean} isOnRoad As `roadSheet` gives it.
 * @param {number} rise How the asphalt lies to the land, metres.
 * @returns {object[]} The kerbs lowered before every strip that ends on a laid road, in the strip's own asphalt, and the walk by the garden's wall.
 */
export const stripMouths = (isOnRoad, rise) => [
  { ...WALK_STUFF, line: readMapLine(GARDEN_WALK) },
  ...mouthKerbs(FAR_ROADS, isOnRoad, { rise, run: 2, paving: STRIP_STUFF }),
];

/** The garden's mesh as `buildMeshFence` takes it. */
export const DRIVE_WIRE = { ...GARDEN_WIRE, line: readMapLine(GARDEN_WIRE.line) };

/** @returns {{ points: number[][], y0: number, y1: number }[]} What one cannot walk through there. @param {(row: object) => object} plant Stands one fitting on the ground and gives it back with its height. */
export const buildSideDrives = plant => standWithSolids(DRIVE_THINGS, plant);

/** Where no tree may stand at the gates. Corners `[x, z]`. */
export const GATE_ROOM = roomAround(DRIVE_THINGS);
