/**
 * Where a visitor will be in a moment, from where they are and how they go: what takes long to make ready is begun for there, and stands when they come.
 *
 * ```js
 * const foresight = createForesight();
 * // each frame:
 * const soon = foresight.follow(dt, camera.position); // the places they pass in the next seconds, the last the farthest
 * if (soon.some(([x, , z]) => Math.hypot(x - door.x, z - door.z) < 12)) openRoom(door);
 * ```
 *
 * @level part
 * @need what lies ahead of a visitor, made ready before they are there
 * @module
 */
const SECONDS = 2.5, // how far ahead it looks: a room and what stands in it take about as long
  PLACES = 5, // on the way there
  SETTLES = 0.25, // seconds over which a turn is taken up, so that a glance aside does not send it elsewhere
  SET_DOWN = 120, // metres a second above which nobody went: they were put there
  STANDS = 0.3; // metres a second below which one stands

/**
 * @param {object} [o]
 * @param {number} [o.seconds=2.5] How far ahead it looks.
 * @returns {{ soon: number[][], follow: (dt: number, at: { x: number, y: number, z: number }) => number[][] }} `soon`: the places ahead, the nearest first, written
 *   anew by each `follow`; none for one who stands or was set down just now.
 */
export function createForesight({ seconds = SECONDS } = {}) {
  const soon = [],
    places = Array.from({ length: PLACES }, () => [0, 0, 0]),
    last = [NaN, 0, 0],
    pace = [0, 0, 0];
  return {
    soon,
    follow(dt, { x, y, z }) {
      const now = [x, y, z],
        moved = Math.hypot(x - last[0], y - last[1], z - last[2]);
      soon.length = 0;
      if (dt > 0) {
        const isCarried = !(moved <= SET_DOWN * dt), // (nor known where they were)
          share = 1 - Math.exp(-dt / SETTLES);
        for (let i = 0; i < 3; i++) pace[i] = isCarried ? 0 : pace[i] + ((now[i] - last[i]) / dt - pace[i]) * share;
        for (let i = 0; i < 3; i++) last[i] = now[i];
      }
      if (Math.hypot(...pace) < STANDS) return soon;
      places.forEach((place, n) => {
        for (let i = 0; i < 3; i++) place[i] = now[i] + (pace[i] * seconds * (n + 1)) / PLACES;
        soon.push(place);
      });
      return soon;
    },
  };
}
