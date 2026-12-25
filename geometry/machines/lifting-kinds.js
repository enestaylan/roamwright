/**
 * What lifts: a quay's sheer-legs, a jib that swings its load round, today's crane of iron on its tower, a lift in its guides, the frame over a mine's shaft. Rows of
 * `MACHINES` (machine-kinds.js), in a module of their own for a page that has no others. Worker-safe.
 *
 * @level whole
 * @module
 */
import { hoists } from '../../motion/machines/machine-work.js';
import { lifts, ties, winds } from '../../motion/machines/part-moves.js';
import { block, burden, counterweight, drum, hook, rope, sheave, trestles } from './gear-parts.js';
import { cage, guides, jib, mast, sheerLegs } from './lifting-parts.js';
import { kibble, shaftFrame } from './mine-parts.js';

const IRON_WORK = 0xc79a2c; // the yellow that iron is painted, to be seen

// A load on its hook under a block, with the rope between them, as `fall` and `hook` of what holds them up say.
const hung = holder => ({
  block: { part: block, on: `${holder}.fall` },
  hook: { part: hook, on: `${holder}.hook` },
  burden: { part: burden, on: 'hook.load' },
  fall: { part: rope, on: 'hook.eye', joins: 'block.fall' },
});
const HOISTS = { drum: winds(-1), hook: 'lifts', fall: 'ties' };

/** By name, each hauling its load up, holding it and letting it down again as `hoists` says. @type {Object<string, import('./machine-kinds.js').MachineKind>} */
export const LIFTING = {
  crane: {
    title: 'Sheer-legs',
    also: ['crane', 'hoist', 'derrick'],
    recipe: {
      legs: { part: sheerLegs },
      winch: { part: trestles, on: 'legs.winch' },
      drum: { part: drum, on: 'winch.drum' },
      haul: { part: rope, on: 'winch.rope', joins: 'legs.head' },
      ...hung('legs'),
    },
    moves: HOISTS,
    works: hoists(),
  },
  jibCrane: {
    title: 'Jib crane',
    also: ['crane', 'hoist'],
    recipe: {
      mast: { part: mast, high: 4.6 },
      jib: { part: jib, on: 'mast.top', rise: 1.5 },
      drum: { part: drum, on: 'jib.drum', thick: 0.24, crank: true, reach: 0.42 },
      haul: { part: rope, on: 'jib.lead', joins: 'jib.tip' },
      ...hung('jib'),
    },
    moves: { jib: 'slews', ...HOISTS },
    works: hoists({ turn: 1.7 }),
  },
  towerCrane: {
    title: 'Tower crane',
    also: ['crane', 'building site'],
    recipe: {
      mast: { part: mast, high: 26, wide: 1.5, lattice: true, wood: IRON_WORK },
      jib: { part: jib, on: 'mast.top', long: 24, back: 8, low: 5, lattice: true, cab: true, wood: IRON_WORK },
      weight: { part: counterweight, on: 'jib.tail', of: 'stone', high: 1.6, deep: 1.2, hung: 0.1 },
      haul: { part: rope, on: 'jib.lead', joins: 'jib.tip' },
      ...hung('jib'),
      burden: { part: burden, on: 'hook.load', of: 'container', size: 2.4, sling: 1.8 },
    },
    moves: { jib: 'slews', hook: 'lifts', fall: 'ties' },
    works: hoists({ up: 14, down: 12, turn: 2.3, round: 14, to: 0.8 }),
  },
  lift: {
    title: 'Lift',
    also: ['elevator', 'cage'],
    recipe: {
      guides: { part: guides },
      wheel: { part: sheave, on: 'guides.head' },
      cage: { part: cage, on: 'guides.cage' },
      weight: { part: counterweight, on: 'guides.weight', of: 'iron', wide: 0.7, high: 1.4, deep: 0.22, hung: 0.2 },
      rope: { part: rope, on: 'cage.eye', joins: 'guides.ropes' },
      balance: { part: rope, on: 'weight.eye', joins: 'guides.behind' },
    },
    moves: { wheel: winds(), cage: 'lifts', weight: lifts(-1), rope: 'ties', balance: 'ties' },
    works: hoists({ up: 8, hold: 7, down: 8, rest: 9 }),
  },
  headFrame: {
    title: 'Head-frame',
    also: ['mine', 'pit', 'shaft'],
    recipe: {
      frame: { part: shaftFrame },
      wheel: { part: sheave, on: 'frame.axle' },
      kibble: { part: kibble, on: 'frame.kibble' },
      rope: { part: rope, on: 'kibble.eye', joins: 'frame.down', thick: 0.05 },
      winch: { part: trestles, on: 'frame.winch', wide: 1.8, high: 1 },
      drum: { part: drum, on: 'winch.drum', thick: 0.5, crank: true },
      haul: { part: rope, on: 'winch.rope', joins: 'frame.lead', thick: 0.05 },
    },
    moves: { wheel: winds(), drum: winds(), kibble: 'lifts', rope: ties() },
    works: hoists({ up: 12, down: 12, hold: 8, rest: 8 }),
  },
};
