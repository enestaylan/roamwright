/**
 * The graduate's place beside the statue, and what he looks at from there while nobody is near: where people come across the square to him, and the fronts of
 * the faculties beyond it; so too at the doors where he is met besides. At each he stands with some students (graduate-company.js). All of it lies before him, since nobody looks round behind them.
 * @module
 */
import { createGraduate } from './graduate.js';
import { COMPANY, HIMSELF } from './graduate-company.js';
import { spots } from './place.js';
import { BOWL_LIGHTS } from './things.js';

// what one sees from beside the statue: whoever comes in over the square, the way down to the library, the fronts at its sides
const BY_STATUE = [
  { x: -26.5, y: 1.7, z: 14 },
  { x: -38, y: 1.6, z: 8 },
  { x: -14, y: 5, z: -8 },
  { x: -21, y: 1.6, z: 15 },
];
/** Whoever comes along before a door, from the left and from the right. */
const ahead = ({ x, z, yaw }) =>
  [-0.7, -0.15, 0.35, 0.8].map((turn, i) => ({
    x: x + Math.sin(yaw + turn) * (7 + i * 4),
    y: 1.6 + i,
    z: z + Math.cos(yaw + turn) * (7 + i * 4),
  }));

/** Him in his places, in the words of `standPerson`. */
export const graduateStands = {
  name: 'graduate',
  make: bodies => createGraduate({}, { bodies }),
  as: HIMSELF,
  at: Object.keys(COMPANY).map(name => ({
    ...spots[name],
    ...COMPANY[name],
    heeds: { sights: name === 'statue-man' ? BY_STATUE : ahead(spots[name]) },
  })),
  high: 2,
  // the bowls on their posts, at the pool's edge behind him and beyond the statue
  lamps: {
    beside: [
      { ...BOWL_LIGHTS[1], light: 18 },
      { ...BOWL_LIGHTS[0], light: 20, reach: 14 },
    ],
  },
  heeds: {
    seed: 0.37,
    near: 4,
    smile: 0.85,
  },
};
