/**
 * The ways out of a room or any other place entered from outside. A visitor leaves when they ask to, never by walking: one who
 * asks at a doorway goes out by that door, to where it leads, and one who asks anywhere else goes back the way they came. Pure:
 * no meshes and no page; it is told who the visitor is and says by which door they go.
 *
 * ```js
 * const { leave, roomExits } = createRoomExits({ visitor: player, eye: () => 1.6, space: () => 'cellar', playing: () => false, back() {} });
 * leave(); // the key or the button that leaves a place
 * ```
 *
 * @level place
 * @need a visitor who asks at a doorway to go out by it
 * @module
 */

/** Metres from a doorway's middle, along the ground and up, within which a visitor stands at it. */
export const AT_DOORWAY = 2.2;

/**
 * Keeps which doorway the visitor stands at.
 *
 * @param {object} world
 * @param {{ x: number, y: number, z: number }} world.visitor The visitor, `y` at their eyes, metres; read afresh each time.
 * @param {() => number} world.eye How high their eyes are over the ground, metres.
 * @param {() => unknown} world.space The place they are in: a door is forgotten once they are in another.
 * @param {() => boolean} world.playing Whether they may leave by themselves now, rather than being led through a scene.
 * @param {() => void} world.back Takes them back the way they came.
 * @param {number} [reach={@link AT_DOORWAY}] How near a doorway counts as standing at it, metres.
 * @returns {{ leave: () => void, roomExits: Function }}
 *
 * `leave()`: what the key or button that leaves a place calls.
 *
 * `roomExits(origin, doors, go)`: one room's ways out. `doors` are `{ x, z, y }` in the frame of `origin` (`y` the door's floor,
 * 0 if left out) with whatever else `go(door)` needs to take the visitor out by one. It gives `arrive()`, for when the visitor
 * comes in, `tick()`, every frame they are inside, and `leave(door)`, for a room that sends them out by itself. They go once: no
 * door is offered again before the next `arrive`.
 */
export function createRoomExits({ visitor, eye, space, playing, back }, reach = AT_DOORWAY) {
  let stoodAt = null; // { place, go }: the doorway the visitor stands at, and where that is

  function doorwayAt(doors) {
    let nearest = null,
      least = reach;
    for (const door of doors) {
      if (Math.abs(visitor.y - eye() - door.y) > reach) continue;
      const away = Math.hypot(visitor.x - door.x, visitor.z - door.z);
      if (away < least) {
        least = away;
        nearest = door;
      }
    }
    return nearest;
  }

  function leave() {
    const door = stoodAt;
    stoodAt = null;
    if (door?.place === space() && playing()) door.go();
    else back();
  }

  function roomExits(origin, doors, go) {
    const placed = doors.map(door => ({ ...door, x: origin.x + door.x, y: door.y ?? 0, z: origin.z + door.z }));
    let gone = false;
    const leaveBy = door => {
      if (gone || !playing()) return;
      gone = true;
      go(door);
    };
    return {
      arrive() {
        gone = false;
      },
      tick() {
        if (gone || !playing()) return;
        const door = doorwayAt(placed);
        stoodAt = door && { place: space(), go: () => leaveBy(door) };
      },
      leave: leaveBy,
    };
  }

  return { leave, roomExits };
}
