/**
 * A door that a script opens and shuts, with nobody's hand on it: the leaf of a house that lets in whom it chooses, a gate a guard has open
 * in a film. It gathers way, slows before it is as far as it goes and comes to its frame softly, and a wide leaf goes more slowly than a
 * narrow one, as every door of the engine's (`door-swing.js`). It is told by a share, so a cue needs no angle. Pure: it says how far the leaf
 * stands open, and whoever drew it turns it.
 *
 * ```js
 * import { Group } from 'three';
 * import { createCalledDoor } from 'roamwright/motion/rooms/called-door.js';
 *
 * const hinge = new Group(); // the leaf hangs in it
 * const door = createCalledDoor({ width: 1.2 }, angle => (hinge.rotation.y = angle));
 * door.open(); // on a cue; `door.open(0.4)` leaves it ajar, `door.open(0)` lets it fall to
 * door.tick(0.016); // each frame, the seconds since the last
 * door.reset(); // shut at once, for a scene that starts again
 * ```
 *
 * @level part
 * @need a door, a gate or a shutter that opens and shuts on a cue
 * @module
 */
import { createDoorSwing } from './door-swing.js';

const NOBODY = [];

/**
 * @param {object} [leaf]
 * @param {number} [leaf.width=1] How wide the leaf is, metres.
 * @param {number} [leaf.most=1.45] How far it stands open when it is told to open whole, radians.
 * @param {'in' | 'out'} [leaf.opens='in'] Which way it goes: `in` by a positive angle about its hinge, `out` by a negative one.
 * @param {number} [leaf.pace] How fast a leaf a metre wide opens, radians a second (`DOOR_SWING.pace`).
 * @param {number} [leaf.falls] How fast such a leaf shuts, radians a second (`DOOR_SWING.falls`).
 * @param {(angle: number) => void} [turn] Told the leaf's angle whenever it has moved, radians, 0 shut.
 * @returns {{ readonly angle: number, open: (share?: number) => void, tick: (seconds: number) => boolean, reset: () => void }} `open` says how
 *   far it is to stand open from then on, 0 to 1; `tick` moves it and answers whether it moved; `reset` shuts it at once.
 */
export function createCalledDoor({ width = 1, most = 1.45, opens = 'in', pace, falls } = {}, turn = () => {}) {
  const side = opens === 'out' ? -1 : 1,
    swing = createDoorSwing(
      { x: 0, y: 0, z: 0, ux: 1, uz: 0, nx: 0, nz: 1, width, height: 2, swings: opens },
      { most, ...(pace && { pace, hurried: Math.max(pace, 4.5) }), ...(falls && { falls }) },
    );
  return {
    get angle() {
      return swing.angle;
    },
    open(share = 1) {
      swing.hold(share > 0 ? side * most * Math.min(1, share) : null);
    },
    tick(seconds) {
      const moved = swing.step(seconds, NOBODY);
      if (moved) turn(swing.angle);
      return moved;
    },
    reset() {
      swing.settle();
      turn(swing.angle);
    },
  };
}
