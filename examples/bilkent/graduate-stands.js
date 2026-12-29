/**
 * The graduate's place beside the statue, and what he looks at from there while nobody is near: where people come across the square to him, and the fronts of
 * the faculties beyond it. All of it lies before him, since nobody looks round behind them.
 * @module
 */
import { createGraduate } from './graduate.js';
import { spots } from './place.js';
import { BOWL_LIGHTS } from './things.js';

/** Him in his place, in the words of `standPerson`. */
export const graduateStands = {
  name: 'graduate',
  make: bodies => createGraduate({}, { bodies }),
  at: spots['statue-man'],
  high: 1.95,
  lamps: { beside: [{ ...BOWL_LIGHTS[1], light: 16 }] }, // the bowl on its post at his left
  heeds: {
    seed: 0.37,
    near: 4,
    smile: 0.85,
    sights: [
      { x: -13, y: 1.6, z: 28 },
      { x: -22, y: 1.6, z: 48 },
      { x: 8, y: 8, z: 90 },
      { x: 58, y: 9, z: 58 },
    ],
  },
};
