/**
 * The two long houses of the staff that stand where the map still has eight older ones, from their data: how the land was made round each, and their plans. Nobody goes into them.
 * @module
 */
import { houseBody } from 'roamwright/geometry/premises/house-body.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { EAST_BLOCK, EAST_BLOCK_LOOKS } from '../data/east-block.js';
import { LONG_BLOCK, LONG_BLOCK_LOOKS } from '../data/long-block.js';
import { STAFF_ROWS } from '../data/staff-houses.js';
import { bareLand } from '../levels.js';

const STEP = 0.17, // of the sill before a door
  BANKED = 2.1; // metres over the floor of the elder one, where the land stands against its ends and its garden front

/** The land as it was made beside the walls of each, metres, by the name its rows of `STAFF_ROWS` give as `block`. */
export const LAND_AT = {
  // before its doors it was dug down to the car park
  long: (x, z) => (z < -647.5 ? LONG_BLOCK.y - STEP : Math.min(bareLand(x, z), LONG_BLOCK.y + BANKED)),
  // before the western door it is as high as the street, along the eastern half it was dug down to the floor there
  east: (x, z) => (z < -580.5 ? bareLand(x, z) : x < 157 ? EAST_BLOCK.y + 3 - STEP : Math.min(bareLand(x, z), EAST_BLOCK.y - STEP)),
};

const doorsOf = (name, y) =>
  STAFF_ROWS.filter(({ block }) => block === name).map(({ door, floor }) => [...readMapLine(door)[0], Math.round((floor - y) / 3)]);

const plan = (name, { walls, roof, ...told }, looks) => {
  const points = readMapLine(walls.map(({ from }) => from).join(' '));
  return houseBody(
    {
      ...{ ...told, points, doors: doorsOf(name, told.y) },
      fronts: walls.map((wall, i) => ({ ...wall, from: points[i], to: points[(i + 1) % points.length] })),
      roof: { ...roof, parts: roof.parts.map(readMapLine), chimneys: readMapLine(roof.chimneys) },
    },
    { looks, groundAt: LAND_AT[name] },
  );
};

/** @returns {object[]} Their plans, as `closedSquares` takes them. */
export const longBlocks = () => [plan('long', LONG_BLOCK, LONG_BLOCK_LOOKS), plan('east', EAST_BLOCK, EAST_BLOCK_LOOKS)];
