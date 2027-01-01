/**
 * Where people come and go: the floor behind a door, whoever comes before its leaves, and the open end of a way, where one stands in full view with no door to be gone behind.
 *
 * ```js
 * const { onSill } = createAtDoors({ figures, heightAt });
 * onSill(figures[0], { told: { x: 4, z: 0, yaw: 0 } }); // behind the door they stand as high as before it
 * ```
 *
 * @level place
 * @module
 */
const SILL = 0.2, // metres before a wall up to which the floor behind it reaches,
  LEAF = 1.5, // and to either side of its middle: whoever brushes along the wall beside a door stands on what lies there
  ELBOWS = 1; // how near to a stranger who stands at an open end nobody stays there, metres

/**
 * @param {object} o
 * @param {object[]} o.figures Those of `createPlacePeople`.
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @returns {{ bodies: object[], onSill: (figure: object, place: ?object) => void, comesToDoor: (member: object, figure: object, pace: number) => void, isWatched: (party: object) => boolean, standsBy: (party: object, parties: object[]) => boolean }}
 *   `bodies` those before a door, for whatever opens it; `isWatched` whether a party stands at an open end in view, and `standsBy` whether somebody else already does where they have come to.
 */
export function createAtDoors({ figures, heightAt }) {
  const bodies = [],
    footing = (x, z) => heightAt(x, z);
  // Behind a door the floor goes on as high as it is before it, whatever the land under the house does; that of a bus is its own.
  function onSill(figure, place) {
    const { x, z, yaw, isOpen } = place?.told ?? {};
    figure.footing = footing;
    if (yaw === undefined || isOpen) return;
    const [dx, dz] = [figure.ax - x, figure.az - z],
      before = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    if (before > SILL || (before > 0 && Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) > LEAF)) return;
    figure.ground = heightAt(x + Math.sin(yaw) * 2 * SILL, z + Math.cos(yaw) * 2 * SILL);
    figure.footing = null;
  }
  function comesToDoor(member, { ax, ground, az, yaw }, pace) {
    const body = (member.body ??= { x: 0, y: 0, z: 0, vx: 0, vz: 0, radius: 0.28 });
    body.x = ax;
    body.y = ground;
    body.z = az;
    body.vx = Math.sin(yaw) * pace;
    body.vz = Math.cos(yaw) * pace;
    bodies.push(body);
  }
  const isWatched = ({ isIn, at, members }) => !!isIn && !!at && at.told.yaw === undefined && members.some(({ n }) => figures[n].out === 1);
  function standsBy(party, parties) {
    if (party.goal.told.yaw !== undefined) return false;
    const { ax, az } = figures[party.members[0].n],
      isNear = ({ n }) => figures[n].out === 1 && Math.hypot(figures[n].ax - ax, figures[n].az - az) < ELBOWS;
    return parties.some(other => other !== party && other.isIn && other.members.some(isNear));
  }
  return { bodies, onSill, comesToDoor, isWatched, standsBy };
}
