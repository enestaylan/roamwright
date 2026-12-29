/**
 * The recipes of doors of today as things by themselves: a room's door in its case, with a small pane and a grille or with panels, a pair of glazed doors, and a
 * glass front with doors in it. What moves the leaves of a door that opens takes the parts (`hung-doors.js`) and hangs them itself.
 *
 * @level whole
 * @module
 */
import { glazedFront } from './glazed-front.js';
import { doorCase, hungLeaf } from './hung-doors.js';

const leaf = { part: hungLeaf, on: 'case.leaves', wide: null, high: null };

/**
 * The recipes of doors of today as things by themselves, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const DOORS = {
  roomDoor: {
    takesRoom: ({ wide = 1, high = 2.15, deep = 0.2, trim = 0.06 }) => ({ wide: wide + trim * 2, deep: deep + 0.06, high }),
    title: 'Door of a room',
    recipe: { case: { part: doorCase }, leaf: { ...leaf, peep: [0.16, 0.6, 1.5], closer: true } },
  },
  panelledDoor: {
    takesRoom: ({ wide = 1, high = 2.15, deep = 0.2, trim = 0.1 }) => ({ wide: wide + trim * 2, deep: deep + 0.06, high }),
    title: 'Panelled door',
    recipe: { case: { part: doorCase, trim: 0.1 }, leaf: { ...leaf, panes: [2, 3], fill: 'panel', handle: 'knob' } },
  },
  glazedDoors: {
    takesRoom: ({ wide = 1.9, high = 2.4, deep = 0.2, trim = 0 }) => ({ wide: wide + trim * 2, deep: deep + 0.06, high }),
    title: 'Pair of glazed doors',
    usual: { of: 'iron', color: 0x232528 },
    recipe: {
      case: { part: doorCase, wide: 1.9, high: 2.4, leaves: 2, trim: 0 },
      leaf: { ...leaf, panes: [1, 1], handle: 'pull', closer: true },
    },
  },
  glazedEntrance: {
    takesRoom: ({ wide = 5, high = 3.4, deep = 0.09 }) => ({ wide, deep: deep + 0.17, high }),
    title: 'Glass front with doors',
    usual: { color: 0x232528 },
    recipe: {
      front: { part: glazedFront, wide: 5, high: 3.4, across: 6, up: [2.3, 1.1], doors: [{ column: 2, columns: 2, high: 2.3, leaves: 2 }] },
      leaf: { ...leaf, on: 'front.leaves', of: 'iron', panes: [1, 1], stile: 0.07, handle: 'pull', closer: true },
    },
  },
};
