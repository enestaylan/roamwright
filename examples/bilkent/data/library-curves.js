/**
 * The curves of Library A in plan, from the university's cutaways: the half ring of stone round the stair, the V of walls
 * that leads from its ends to the drum, and the half-round gallery in the cellar. Metres in the library's own frame.
 * @module
 */
import { placesOnArc } from 'roamwright/geometry/rooms/furniture-groups.js';
import { DRUM_CENTRE } from './library.js';

const AXIS = DRUM_CENTRE[1],
  ROUNDER = 2.15, // the power of the oval: 2 is an ellipse, and a little more keeps it clear of the stair's corner
  FAR = -60,
  HALF_WALL = 0.09,
  CORNER = Math.sqrt(32.6 ** 2 - 13.5 ** 2); // metres off the axis at which the drum's windows meet the wings

// Half an oval, its flat side on x = `at[0]`, from its northern to its southern end.
const halfOval = ([x, z], deep, half, pieces) =>
  Array.from({ length: pieces + 1 }, (_, i) => {
    const angle = -Math.PI / 2 + (Math.PI * i) / pieces,
      bent = value => Math.sign(value) * Math.abs(value) ** (2 / ROUNDER);
    return [x - deep * bent(Math.cos(angle)), z + half * bent(Math.sin(angle))];
  });

/** The stone wall round the landing, north to south. The middle chord holds the door of the hall. */
export const LANDING = halfOval([-14.2, AXIS], 6.3, 11.5, 15);
/** All that lies between the landing and the drum's windows, for an inset. */
export const DRUM = [[FAR, AXIS - CORNER], [-20.5, AXIS - CORNER], ...LANDING, [-20.5, AXIS + CORNER], [FAR, AXIS + CORNER]]; // prettier-ignore
/** The art gallery. It is narrower than in truth, for the lift opens beside it. The middle chord holds its door. */
export const GALLERY = halfOval([-4, 4.1], 10, 6.7, 11);

/**
 * A place on the landing's wall that faces the stair.
 * @param {number} chord Counted from the north, 0 to 14; 7 holds the door.
 * @returns {number[]} `[x, z, yaw]`
 */
export const onLanding = chord => {
  const [[x, z], [u, v]] = [LANDING[chord], LANDING[chord + 1]];
  const yaw = Math.atan2(v - z, x - u);
  return [(x + u) / 2 + Math.sin(yaw) * HALF_WALL, (z + v) / 2 + Math.cos(yaw) * HALF_WALL, yaw];
};

/**
 * Places round the drum's middle, the same on either side of the axis.
 * @param {number} radius Metres from it.
 * @param {object} row
 * @param {number} row.from Radians off the axis.
 * @param {number} row.to Radians off the axis.
 * @param {number} row.many How many on each side.
 * @param {number} [row.turn=0] Radians, as `placesOnArc` takes them.
 * @param {number[]} [row.sides=[1, -1]] 1 to the north, -1 to the south.
 * @returns {number[][]} `[x, z, yaw]`
 */
export const round = (radius, { from, to, many, turn = 0, sides = [1, -1] }) =>
  sides.flatMap(side => placesOnArc({ at: DRUM_CENTRE, radius, from: Math.PI + side * from, to: Math.PI + side * to, many }, turn));

/**
 * A line from the drum's middle outwards, for a cut.
 * @param {number} off Radians from the axis, to the north.
 * @returns {number[][]} Its two ends, the inner first.
 */
export const spoke = off => [DRUM_CENTRE, [DRUM_CENTRE[0] - 50 * Math.cos(off), AXIS - 50 * Math.sin(off)]];

/**
 * What is left of some places when those too near to a column are taken away.
 * @param {number[][]} places `[x, z, yaw]`
 * @param {number[][]} columns `[x, z]`
 * @param {number} reach Metres between the two middles that must be free.
 * @returns {number[][]}
 */
export const clearOf = (places, columns, reach) => places.filter(([x, z]) => columns.every(([u, v]) => Math.hypot(x - u, z - v) > reach));

/** The columns stand over one another on every floor of the drum. */
export const COLUMNS = [
  ...[-27, -34.4].flatMap(x => [-5.4, 5.9].map(d => [x, AXIS + d])),
  ...[-1, 1].flatMap(side => [[-27, 12], [-27, 18], [-32.8, 12]].map(([x, d]) => [x, AXIS + side * d])), // prettier-ignore
];
