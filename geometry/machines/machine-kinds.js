/**
 * The engine's machines, each a recipe of the parts in this folder with how those move and what they do by themselves, and the one call that builds one where it stands: one
 * of these, or a world's own. What draws them working is `createMachines` (rendering/machines/machines.js), and `createMovingWhole` (rendering/vehicles/moving-whole.js) for one alone.
 *
 * ```js
 * const yard = new GeometryBuilder();
 * buildMachine(yard, 'crane', { legs: { high: 5 }, burden: { of: 'crate' } });
 * buildMachine(yard, 'drawbridge', { wood: 0x6f4a35 }, { state: { open: 0.4 } }); // half drawn up
 * ```
 *
 * @level whole
 * @need a crane, a gate, a drawbridge, a lift or an engine of war, of the engine or of my own parts
 * @module
 */
import { kindOf } from '../../runtime/kinds/kinds.js';
import { assembleAs } from '../builder/posed-build.js';
import { GATES } from './gate-kinds.js';
import { LIFTING } from './lifting-kinds.js';
import { MINING } from './mine-kinds.js';
import { SIEGE } from './siege-kinds.js';

/**
 * A kind of machine: a row of the table, and what `defineKind('machine', name, row)` takes.
 *
 * @typedef {object} MachineKind
 * @property {string} title What it is called in a list.
 * @property {string[]} [also] Other words it is found by.
 * @property {Object<string, object>} recipe Its parts, as `assemble` takes them (geometry/builder/assemble.js).
 * @property {Object<string, string | object | Function>} [moves] How its moving parts move, by name (motion/machines/part-moves.js).
 * @property {object} [stands] What it does while it only stands there, as a `state`: a bridge that is down, an engine that is wound. As it is built unless told.
 * @property {string[]} [bars] Those of its parts that bar the way to who walks there while it is shut (`open` less than a half).
 * @property {Function | Function[]} [works] What it does by itself (motion/machines/machine-work.js).
 */

/** The engine's machines by name. @type {Object<string, MachineKind>} */
export const MACHINES = { ...LIFTING, ...GATES, ...SIEGE, ...MINING };

/**
 * A kind by its name, the engine's or a world's own.
 *
 * @param {string | MachineKind} machine Its name, or its row.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list of kinds, where a page has more than one world.
 * @returns {MachineKind} Its row.
 */
export const machineKind = (machine, list) =>
  typeof machine === 'string' ? kindOf('machine', machine, { builtIn: MACHINES, list }) : machine;

/**
 * Builds a machine that stands still, on y = 0, its front to +z.
 *
 * @param {object} into A kit of builders or one builder.
 * @param {string | MachineKind} machine The name of one of `MACHINES` or of a world's own (`defineKind('machine', ...)`), or a row like theirs.
 * @param {object} [options] As `assemble` takes them: other measures and colours, one part changed by its name, or left out.
 * @param {object} [how]
 * @param {object} [how.state] How it stands: `{ open: 1 }`, `{ haul: 3 }` (`MachineState`, motion/machines/machine-work.js); what its kind says it does unless told.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [how.list] The world's own list of kinds, where a page has more than one world.
 * @returns {Object<string, Object<string, import('../builder/assemble.js').Joint>>} The joints of each part, where they then are.
 */
export function buildMachine(into, machine, options, { state, list } = {}) {
  const { recipe, moves, stands } = machineKind(machine, list);
  return assembleAs(into, recipe, moves, options, state || stands ? { ...stands, ...state } : null);
}
