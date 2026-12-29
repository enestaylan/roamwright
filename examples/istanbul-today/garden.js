/**
 * The garden between the square and what still stands of the old town wall: the wall itself under its ivy, the fountain of marble against it, the low fence and what is
 * planted within. Where each stands is from the map; how high and how worn it is, an estimate.
 * @module
 */
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { PLANTINGS, plantBed } from 'roamwright/geometry/plants/planted-bed.js';
import { buildIronFence } from 'roamwright/geometry/towns/iron-fence.js';
import { buildFountain } from 'roamwright/geometry/towns/landmark-fountain.js';
import { buildOldWall } from 'roamwright/geometry/towns/landmark-old-wall.js';
import { lineDistance } from 'roamwright/geometry/ground/path-field.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { GARDEN, OLD_WALL } from '../galata-ground/map.js';
import { trees } from './square.js';

const FOUNTAIN = { x: 26.3, z: -14.85, yaw: -1.318 }, // its back within the wall, its face to the tower
  KERB = 0.26, // metres its kerb stands over the square
  outline = readMapLine(GARDEN),
  old = readMapLine(OLD_WALL),
  // from its southern end along the square to the wall
  edge = outline.slice(
    outline.findIndex(([x, z]) => x === 18.7 && z === 11.9),
    -1,
  );

/**
 * Builds its walls and its fence.
 * @param {(x: number, z: number) => number} heightAt The ground's height, metres.
 * @returns {{ walls: ReturnType<CityFaces['parts']>, solids: object[] }} For `cityMesh`, and what one cannot walk through, for `addHouses`.
 */
export function buildGarden(heightAt) {
  const faces = new CityFaces(),
    wall = buildOldWall(faces, {
      line: old,
      high: 4.6,
      broken: 0.45,
      ivy: 0.5,
      ivyRight: 0.35,
      heightAt,
      clear: [{ ...FOUNTAIN, radius: 3.6 }],
      seed: 5,
    }),
    { solid } = buildFountain(faces, { ...FOUNTAIN, y: heightAt(FOUNTAIN.x, FOUNTAIN.z) + 0.24 }),
    fence = buildIronFence(faces, { line: edge, heightAt: (x, z) => heightAt(x, z) + KERB - 0.1 });
  return { walls: faces.parts(), solids: [...wall.solids, solid, ...fence.solids] };
}

/** Whether one may walk there: neither in the garden nor through its wall. @param {number} x @param {number} z @returns {boolean} */
export const isOpen = (x, z) => !insidePolygon(outline, x, z) && lineDistance(old, x, z) > 1.4;

/** What grows in it. @param {(x: number, z: number) => number} heightAt @returns {ReturnType<typeof plantBed>} For `standRows` of `createPlantBeds`. */
export const planting = heightAt =>
  plantBed(outline, {
    layers: PLANTINGS.garden,
    heightAt: (x, z) => heightAt(x, z) + 0.12,
    keepOff: [...trees.map(({ x, z }) => ({ x, z, radius: 0.5 })), { x: 25, z: -14.5, radius: 2.7 }],
    seed: 3,
  });
