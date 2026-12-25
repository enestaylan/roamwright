/**
 * The small world's own machine: a quay's crane whose drum turns with a wheel that men walk in, from the engine's sheer-legs, windlass and
 * tread-wheel. It lifts a crate off the ship and lets it down again, by itself.
 * @module
 */
import { treadwheel } from 'roamwright/geometry/machines/gear-parts.js';
import { MACHINES } from 'roamwright/geometry/machines/machine-kinds.js';
import { hoists } from 'roamwright/motion/machines/machine-work.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const { recipe, moves } = MACHINES.crane;

defineKind('machine', 'treadCrane', {
  title: 'Quay crane',
  also: ['crane', 'tread-wheel'],
  recipe: {
    ...recipe,
    legs: { ...recipe.legs, high: 8.5, lean: 3.4, low: 2.2 },
    winch: { ...recipe.winch, wide: 2, high: 1.8 },
    drum: { part: treadwheel, on: 'winch.drum', high: 3.2 },
    burden: { ...recipe.burden, of: 'crate' },
  },
  moves,
  works: hoists({ up: 16, hold: 4, down: 14, rest: 6 }), // seconds
});
