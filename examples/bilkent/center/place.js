/**
 * Where Bilkent Center stands on the map of the campus, and what is told of it: the one row the map, the search, the ground and the house read.
 * @module
 */
const AT = [689.5, -1723.1],
  TURN = 0.0159,
  FLOOR = -99.5; // of the storey one comes in on, by the land before its gable

const [COS, SIN] = [Math.cos(TURN), Math.sin(TURN)];

/** Where it stands, and a place of its own frame on the map. */
export const groundOf = { at: AT, turn: TURN, FLOOR, onMap: (x, z) => [AT[0] + x * COS + z * SIN, AT[1] - x * SIN + z * COS] };

/** The row of it on the map and in the search. */
export const place = {
  ...{ name: 'Bilkent Center', x: 813, z: -1655, h: 14, reach: 95, kind: 'landmark' },
  desc: 'The shopping centre north of the university: a gable of coloured glass, a glazed street of shops beside the great market, a food court, and a street of restaurants along the water.',
};
