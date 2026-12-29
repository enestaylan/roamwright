/**
 * The graduate's place beside the statue, and what he looks at from there while nobody is near: where people come across the square to him, and the fronts of
 * the faculties beyond it; so too at the doors where he is met besides. All of it lies before him, since nobody looks round behind them.
 * @module
 */
import { createGraduate } from './graduate.js';
import { spots } from './place.js';
import { BOWL_LIGHTS } from './things.js';

// what one sees from beside the statue: whoever comes in over the square, the way down to the library, the fronts at its sides
const BY_STATUE = [
  { x: -26.5, y: 1.7, z: 14 },
  { x: -34, y: 1.6, z: 6 },
  { x: -12, y: 5, z: -8 },
  { x: -19, y: 1.6, z: 17 },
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
  at: [
    { ...spots['statue-man'], heeds: { sights: BY_STATUE } },
    { ...spots['man-economics'], heeds: { sights: ahead(spots['man-economics']) } },
    { ...spots['man-rectorate'], heeds: { sights: ahead(spots['man-rectorate']) } },
  ],
  high: 2,
  lamps: { beside: [{ ...BOWL_LIGHTS[1], light: 16 }] }, // the bowl on its post at his left
  heeds: {
    seed: 0.37,
    near: 4,
    smile: 0.85,
  },
};
