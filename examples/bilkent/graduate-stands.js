/**
 * The graduate's place beside the statue, and what he looks at from there while nobody is near: the stairs to the library, the ways that come in from either side,
 * and the fronts over them.
 * @module
 */
import { createGraduate } from './graduate.js';
import { spots } from './place.js';

/** Him in his place, in the words of `standPerson`. */
export const graduateStands = {
  name: 'graduate',
  make: bodies => createGraduate({}, { bodies }),
  at: spots['statue-man'],
  high: 1.95,
  heeds: {
    seed: 0.37,
    near: 4,
    smile: 0.6,
    sights: [
      { x: -28, y: 2.2, z: -8 },
      { x: -47, y: 1.6, z: 12 },
      { x: -14, y: 1.6, z: 15 },
      { x: -30, y: 9, z: -30 },
    ],
  },
};
