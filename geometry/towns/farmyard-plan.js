/**
 * A farmyard, as plain numbers: a farmhouse and a barn across one corner of a yard walled round in lengths of drystone, with a gap for
 * its track, and its cart, woodpile, haystacks and stone pile. A world draws the buildings in its own style, lays the walls with its
 * field walls and sets its own props down where the plan puts them.
 *
 * ```js
 * const { buildings } = planFarmyard(100, 50, 0.4); // where each stands, for a house kit to build
 * ```
 *
 * @level place
 * @need a farmhouse and its barn about a walled yard
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';

const WALL_SPAN = 4, // metres to a length of the yard's wall, at most
  // the yard's wall, round from the track's gap: its corners in the yard's own frame (u along, v across), metres
  EDGE = [
    [-12, 10.8],
    [-12, -10.9],
    [11.9, -10.9],
    [12, 10.9],
    [2.6, 11.5],
  ],
  // the farmhouse and the barn: [u, v, width, depth, height to the eaves, turn, barn]
  BUILDINGS = [
    [-5.8, -6.2, 8.1, 5.9, 3.15, -0.04, false],
    [7.3, -4, 8.6, 5.9, 4, -Math.PI * 0.5 + 0.065, true],
  ],
  // what stands about the yard: [u, v, turn, kind]
  PROPS = [
    [-7.3, 4.7, 0.15, 'cart'],
    [-7.3, -0.6, Math.PI, 'woodpile'],
    [5.5, 6.6, 0, 'haystacks'],
    [8, 1.4, 0, 'stonePile'],
  ];

/**
 * Plans a farmyard centred at (x, z) and turned `angle` radians (its frame's u axis is (cos, -sin) of it, v (sin, cos)).
 *
 * @param {number} x - The yard's middle, metres.
 * @param {number} z - The yard's middle, metres.
 * @param {number} angle - Its turn, radians.
 * @returns {{
 *   buildings: Array<{ x: number, z: number, yaw: number, w: number, d: number, h: number, barn: boolean }>,
 *   walls: Array<{ a: number[], b: number[], height: number }>,
 *   props: Array<{ x: number, z: number, yaw: number, kind: 'cart' | 'woodpile' | 'haystacks' | 'stonePile' }>,
 * }} Its farmhouse and barn (`h` to the eaves), the lengths of its wall in the order they are laid, and its props, each in
 *   the order a world raises them.
 */
export function planFarmyard(x, z, angle) {
  const c = Math.cos(angle),
    s = Math.sin(angle),
    coord = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  const buildings = BUILDINGS.map(([u, v, w, d, h, rot, barn]) => {
    const [px, pz] = coord(u, v);
    return { x: px, z: pz, yaw: angle + rot, w, d, h, barn };
  });
  const walls = [];
  for (let i = 1; i < EDGE.length; i++) {
    const a = EDGE[i - 1],
      b = EDGE[i],
      n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / WALL_SPAN);
    for (let j = 0; j < n; j++)
      walls.push({
        a: coord(lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)),
        b: coord(lerp(a[0], b[0], (j + 1) / n), lerp(a[1], b[1], (j + 1) / n)),
        height: 0.99,
      });
  }
  walls.push({ a: coord(-12, 10.8), b: coord(-2.7, 11.5), height: 0.98 });
  const props = PROPS.map(([u, v, yaw, kind]) => {
    const [px, pz] = coord(u, v);
    return { x: px, z: pz, yaw: angle + yaw, kind };
  });
  return { buildings, walls, props };
}
