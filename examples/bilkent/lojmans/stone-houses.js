/**
 * The four houses of stone by the 1598 loop, from the one drawing they are of (`data/stone-houses.js`), as closed houses of the campus.
 * @module
 */
import { houseBody } from 'roamwright/geometry/premises/house-body.js';
import { outerWalls } from 'roamwright/geometry/premises/house-ground.js';
import { slopingSides } from 'roamwright/geometry/premises/pitched-roof.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { polygonArea } from 'roamwright/math/plane/polygon.js';
import { STONE_HOUSE, STONE_LOOKS, STONE_PLACES } from '../data/stone-houses.js';

const WAYS = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };

// The drawing tells places along its walls from the corner it begins each at; a house takes them from the left end, seen from outside, or as less than nought from the right.
const fromRight = looks =>
  Object.fromEntries(
    Object.entries(looks).map(([name, look]) => [
      name,
      Object.fromEntries(
        Object.entries(look).map(([part, told]) => [
          part,
          part === 'upper' ? fromRight({ told }).told : told?.at ? { ...told, at: told.at.map(at => -at) } : told,
        ]),
      ),
    ]),
  );

/**
 * @param {object} house One of `STAFF_HOUSES`.
 * @param {number} house.way Its number on the map. @param {string} house.name What it is called. @param {string} house.door Where its door is, `x,z`.
 * @param {number} house.y Its ground floor, metres. @param {number[]} house.storeys How high each is, from the lowest. @param {number} house.cellars How many of them lie under the ground floor.
 * @param {(x: number, z: number) => number} groundAt The bare land.
 * @returns {object | null} Its plan, as `closedSquares` takes it; null for a house that is not of stone.
 */
export function stoneHouse({ way, name, door, y, storeys, cellars }, groundAt) {
  const place = STONE_PLACES[way];
  if (!place) return null;
  const [[x0, z0]] = readMapLine(place.at),
    [ux, uz] = WAYS[place.street],
    [vx, vz] = ux ? [0, 1] : [1, 0], // away from the street
    putAll = line => readMapLine(line).map(([u, v]) => [x0 + ux * u + vx * v, z0 + uz * u + vz * v]),
    { walls, roof: told, struts } = STONE_HOUSE,
    points = walls.flatMap(wall => putAll(wall.split(' ')[0])),
    roof = { ...told, parts: told.parts.map(putAll), gables: putAll(told.gables), chimneys: putAll(told.chimneys) },
    top = y + storeys.slice(cellars).reduce((sum, high) => sum + high, 0) - roof.slope * roof.eave,
    eaves = roof.parts.flatMap(part => {
      const slopes = slopingSides(part, roof);
      return outerWalls(part).filter((_, i) => slopes[i]);
    }),
    plan = houseBody(
      {
        ...{ points, name, y, storeys, cellars, roof, look: 'made', isInSlope: true, doors: [readMapLine(door)[0]] },
        fronts: walls.map((wall, i) => ({ from: points[i], to: points[(i + 1) % points.length], look: wall.split(' ')[1] })),
      },
      { looks: polygonArea(points) < 0 ? fromRight(STONE_LOOKS) : STONE_LOOKS, groundAt },
    );
  return {
    ...plan,
    fittings: eaves.map(({ from: [x, z], ax, az, far }) => ({
      ...{ kind: 'eaveStruts', x, z, ax, az, pick: 0.5 },
      y: top - 0.16,
      long: far,
      ...struts,
    })),
  };
}
