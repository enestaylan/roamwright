/** The map: the houses as they stand, the lanes, the two walls with their gates, and whose numbers these are. */
import { createWorldMap } from 'roamwright/rendering/maps/world-map.js';
import { CREDITS } from '../galata-ground/map.js';
import { TOWER } from '../galata-ground/tower.js';
import { landAt } from './ground.js';
import { GATES, HALLS, LANES, SEA_WALL, TRACKS, WALL } from './place.js';
import { PLOTS } from './plots.js';

const INK = { house: '#b0684c', hall: '#6f7f8c', wall: '#4a4038', gate: '#d8a23a' },
  SIDE = 1500, // metres
  WALL_DRAWN = 5; // metres, a little broader than it is, so that it is seen

// Four corners round a middle, `u` across and `v` along, turned as a house is.
function corners({ x, z, wide, deep, turn = 0 }) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [(a * wide) / 2, (b * deep) / 2]).map(([u, v]) => [x + u * c + v * s, z - u * s + v * c]); // prettier-ignore
}
const alongLine = (line, colour) =>
  line.slice(1).map(([x1, z1], i) => {
    const [x0, z0] = line[i],
      long = Math.hypot(x1 - x0, z1 - z0);
    return {
      outline: corners({
        x: (x0 + x1) / 2,
        z: (z0 + z1) / 2,
        wide: long + WALL_DRAWN,
        deep: WALL_DRAWN,
        turn: -Math.atan2(z1 - z0, x1 - x0),
      }),
      colour,
    };
  });
const round = Array.from({ length: 20 }, (_, i) => [
  TOWER.x + 9 * Math.cos((i * Math.PI) / 10),
  TOWER.z + 9 * Math.sin((i * Math.PI) / 10),
]);

/**
 * The world's map, for `createWorld`.
 *
 * @param {object} given What the page gives it.
 * @returns {object} What `createWorldMap` returns.
 */
export const drawMap = given =>
  createWorldMap({
    ...given,
    land: {
      ...given.land,
      ...{ x0: -SIDE / 2, z0: -SIDE / 2, size: SIDE, ground: landAt }, // to the old city's shore
      middle: TOWER,
      reach: 130,
      streets: [...LANES, ...TRACKS].map(({ line, width = 3, name }) => ({ line, width, name })),
      houses: [
        ...PLOTS.map(plot => ({ outline: corners(plot), colour: INK.house })),
        ...HALLS.map(({ at: [x, z, turn], wide, deep = wide }) => ({ outline: corners({ x, z, turn, wide, deep }), colour: INK.hall })),
        ...alongLine(WALL.line, INK.wall),
        ...alongLine(SEA_WALL.line, INK.wall),
        ...[...GATES.map(({ at }) => at), ...SEA_WALL.gates].map(([x, z]) => ({
          outline: corners({ x, z, wide: 7, deep: 7 }),
          colour: INK.gate,
        })),
        { outline: round, colour: INK.wall },
      ],
    },
    colours: { low: [188, 186, 150], high: [172, 172, 130], road: '#efe8d4', street: '#efe8d4' },
    credits: CREDITS,
  });
