/**
 * The machines of a world: `createMachines` (machines.js), fetched only by a world that has some.
 *
 * ```js
 * const machines = await standWorldMachines({ parent: worldGroup, groundAt, list: [{ kind: 'crane', x: 12, z: -3 }] });
 * machines.update(seconds, { hour: 9 }); // each frame
 * ```
 *
 * @level world
 * @module
 */

/**
 * @param {object} options
 * @param {import('three').Object3D} options.parent What they join.
 * @param {object[]} [options.list=[]] Rows of `MACHINE_FIELDS` (machine-fields.js).
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @param {{ kitNew: Function, kitInstanced: Function }} [options.meshes] A house kit's builders and instanced meshes, for the world's own materials.
 * @returns {Promise<import('../machines/machines.js').Machines>}
 */
export async function standWorldMachines({ list = [], ...more }) {
  const { createMachines } = await import('../machines/machines.js');
  return createMachines({ machines: list, ...more });
}
