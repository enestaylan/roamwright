/**
 * Fits the places where people come to rest to the ground as it lies there: whoever sits on a lawn leans with its slope, whoever sits on a step, a wall or a bench has
 * their feet on what is before it, and a place that would hold somebody up in the air, half over an edge or inside a wall is left out.
 *
 * ```js
 * const heightAt = (x, z) => (z > 0 ? 0 : 0.45); // a wall to sit on, whose edge runs along x
 * const stays = rowAlong({ line: [[0, 0], [9, 0]], y: 0.45, back: 0.3, rest: 'ground' });
 * const [{ spots }] = spotsOnGround(stays, { heightAt }); // `perch` 0.45: their feet are on the ground before it
 * ```
 *
 * @level part
 * @need people who sit on uneven ground, on steps and at edges, and never on air
 * @module
 */
import { STANDING } from './seat-measures.js';

const SEAT = 0.45, // metres that the hips of whoever sits are over their spot,
  HIPS = { sit: 0.17 }, // and how far before it; of all who rest on the ground
  ON_GROUND = 0.27,
  WIDE = 0.14, // metres from the middle of the hips to each side of them
  FEET = 0.09, // and from one sole to the middle between them
  SOLE = [0.38, 0.5, 0.62], // metres before the hips: the heel, the middle and the ball of the feet
  LYING = [-0.85, 0.95], // of whoever lies: from the hips to the head, and to the feet
  HOLDS = 0.03, // metres by which what bears somebody may be off
  STEPS = 0.06, // metres by which the ground under one who stands may be out of level where it is no slope
  REACH = [-0.12, 0.62], // how much higher and lower than their seat their feet may be
  STEEP = 0.3; // metres a metre, from which on nobody lies, sits down or stops to talk

/**
 * How the ground lies about a place, as the plane through its middle.
 *
 * @param {(x: number, z: number) => number} heightAt The ground's height, metres.
 * @param {{ x: number, z: number, yaw: number }} spot
 * @param {number[]} reach `from` how far behind it `to` how far before it, metres. @param {number} wide And to each side.
 * @returns {{ y: number, ahead: number, aside: number, off: number }} The plane's height at the spot, how much it rises a metre ahead of them and to their left (+x for yaw 0), and by how much the ground is off
 *   it at the most.
 */
export function planeUnder(heightAt, { x, z, yaw }, [from, to], wide) {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
    middle = (from + to) / 2,
    at = [-1, 0, 1].flatMap(u => [-1, 0, 1].map(v => [u * wide, middle + (v * (to - from)) / 2])),
    heights = at.map(([u, v]) => heightAt(x + cos * u + sin * v, z - sin * u + cos * v)),
    slope = axis => {
      const mean = axis ? middle : 0;
      return (
        at.reduce((sum, point, i) => sum + (point[axis] - mean) * heights[i], 0) /
        at.reduce((sum, point) => sum + (point[axis] - mean) ** 2, 0)
      );
    },
    [aside, ahead] = [slope(0), slope(1)],
    y = heights.reduce((sum, height) => sum + height, 0) / at.length - ahead * middle;
  return { y, ahead, aside, off: Math.max(...at.map(([u, v], i) => Math.abs(heights[i] - y - aside * u - ahead * v))) };
}

const isSeat = rest => rest === 'sit' || rest === 'lean';

/**
 * One place, fitted.
 *
 * @param {object} spot As a `Stay` has them (place-spots.js). @param {string} rest How one rests there.
 * @param {{ heightAt: (x: number, z: number) => number, isFree?: (x: number, z: number) => boolean }} o
 * @returns {?object} With `y`, `perch` or `tilt` as the ground has it there; null where nothing would hold them.
 */
export function spotOnGround(spot, rest, { heightAt, isFree = () => true }) {
  const { x, z, yaw } = spot,
    [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
    at = (u, v) => [x + cos * u + sin * v, z - sin * u + cos * v],
    hips = HIPS[rest] ?? ON_GROUND,
    clear = points => points.every(([u, v]) => isFree(...at(u, v)));
  if (STANDING.has(rest) || rest === 'lean' || rest === 'bend') {
    if (spot.y !== undefined) return spot;
    if (!clear([[0, 0], [0.2, 0], [-0.2, 0]])) return null; // prettier-ignore
    const { off, ahead, aside } = planeUnder(heightAt, spot, [-0.15, 0.15], 0.15);
    return off < STEPS && Math.hypot(ahead, aside) < STEEP ? spot : null;
  }
  if (spot.table || spot.footAhead) return spot;
  const isLying = rest === 'lie' || rest === 'prone';
  if (!isSeat(rest) && spot.y === undefined) {
    // on the ground itself: they lie as it does
    const reach = isLying ? LYING.map(v => hips + v) : [hips - 0.1, hips + SOLE[2]],
      { y, ahead, aside, off } = planeUnder(heightAt, spot, reach, WIDE);
    if (off > HOLDS || Math.hypot(ahead, aside) > STEEP || !clear([[0, reach[0]], [0, hips], [0, reach[1]]])) return null; // prettier-ignore
    return { ...spot, y, tilt: { pitch: -Math.atan(ahead), roll: Math.atan(aside) } };
  }
  // on a seat, a wall or a step: the edge bears them, and their feet stand on what lies before it
  const y = spot.y ?? heightAt(x, z),
    [left, right] = [FEET, -FEET].map(u => Math.max(...SOLE.map(v => heightAt(...at(u, hips + v))))), // (a foot stands on the highest of what is under it)
    perch = y - (left + right) / 2,
    isOnWall = Math.abs(heightAt(...at(0, hips)) - y - (rest === 'sit' ? SEAT : 0)) < HOLDS;
  if (!clear([[0, hips + SOLE[1]]]) || !(isOnWall || clear([[0, hips]])) || Math.abs(left - right) > 2 * HOLDS) return null; // prettier-ignore
  if (rest === 'ground' || rest === 'cross') {
    const under = [-WIDE, 0, WIDE].map(u => heightAt(...at(u, hips - 0.05)));
    if (under.some(height => Math.abs(height - y) > HOLDS)) return null;
  } else {
    // a seat is no ground, but a wall one sits on is
    const under = [-WIDE, WIDE].map(u => heightAt(...at(u, hips)) - y - SEAT);
    if (under.some(over => over > HOLDS) || under.some(over => Math.abs(over) < 0.12 && Math.abs(over) > HOLDS)) return null;
    if (spot.perch === undefined && (perch < REACH[0] || perch > REACH[1])) return spot; // (a floor of its own, as in a hall that rises)
  }
  return perch < REACH[0] || perch > REACH[1] ? null : { ...spot, y, perch };
}

/**
 * Fits all places of some groups to the ground.
 *
 * @param {import('./place-spots.js').Stay[]} stays The groups.
 * @param {{ heightAt: (x: number, z: number) => number, isFree?: (x: number, z: number) => boolean }} o `heightAt` is the height of the ground, on a step or a wall that of its top;
 *   `isFree` whether somebody can be at a place.
 * @returns {import('./place-spots.js').Stay[]} Without the places that nothing holds, and without the groups that have none left, or nobody to talk to.
 */
export function spotsOnGround(stays, o) {
  return stays.flatMap(stay => {
    const spots = stay.spots.map(spot => spotOnGround(spot, stay.rest ?? 'sit', o)).filter(spot => spot);
    return spots.length > (stay.rest === 'talk' ? 1 : 0) ? [{ ...stay, spots }] : [];
  });
}
