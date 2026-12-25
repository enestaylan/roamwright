/**
 * What the row of a machine holds, wherever one is told: to `createMachines` (machines.js) and to `createWorld`.
 *
 * ```js
 * checkWholeRows('mine', 'machines', [{ kind: 'headFrame', x: 4, z: 9 }], MACHINE_FIELDS);
 * ```
 *
 * @level place
 * @module
 */

/** The fields of a machine's row; one that ends in `?` may be left out. */
export const MACHINE_FIELDS = Object.freeze({
  kind: 'text', // one of `MACHINES` (geometry/machines/machine-kinds.js) or of the world's own
  x: 'number', // where it stands, metres
  z: 'number', // north is -z
  'y?': 'number', // the ground's height unless given
  'yaw?': 'number', // radians from +z to where its front looks; 0 unless given
  'seed?': 'number', // where in its round it begins; by its place unless given
  'name?': 'text', // its own; its kind's title unless given
  'options?': 'object', // other measures and colours, parts changed or left out, as `assemble` takes them
  'works?': 'works', // what it does instead of what its kind does: a function, a list of them, or null for nothing
  'state?': 'object', // how it stands where it does nothing: `{ open: 1 }`
});
