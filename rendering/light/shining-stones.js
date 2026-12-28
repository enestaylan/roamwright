/**
 * Stones that shine of themselves, let into a wall: plates a hand deep, brightest at their middle, with veins of light through them. All of a place are one
 * draw. What they light is the world's own: a lamp of its room before each.
 *
 * ```js
 * import { shiningStones } from 'roamwright/rendering/light/shining-stones.js';
 *
 * scene.add(shiningStones([{ x: 0, y: 1, z: -4, wide: 0.5, high: 1.5 }], { light: [0.17, 0.27, 0.29] }));
 * ```
 *
 * @level part
 * @need glowing stones, crystals or panels in the walls of a vault, a mine or a buried keep
 * @module
 */
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial } from 'three';

const COLUMNS = 3,
  ROWS = 8,
  CORNERS = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]; // prettier-ignore

/**
 * Makes them.
 *
 * @param {{ x: number, y: number, z: number, yaw?: number, wide?: number, high?: number, out?: number }[]} stones The foot of each one's middle, metres; the way it faces,
 *   radians from +z towards +x; its breadth (0.5) and height (1.5); and how far it stands out of its wall (0.05).
 * @param {object} [options]
 * @param {number[]} [options.light=[0.25, 0.25, 0.25]] Their linear colour at the brightest.
 * @param {{ x: number, z: number }} [options.origin] What x and z are counted from.
 * @returns {Mesh}
 */
export function shiningStones(stones, { light = [0.25, 0.25, 0.25], origin = { x: 0, z: 0 } } = {}) {
  const position = [],
    color = [],
    rim = (share, steep, least) => Math.min(1, steep * Math.min(share, 1 - share) + least);
  for (const { x, y, z, yaw = 0, wide = 0.5, high = 1.5, out = 0.05 } of stones) {
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    for (let j = 0; j < ROWS; j++)
      for (let i = 0; i < COLUMNS; i++)
        for (const [a, b] of CORNERS) {
          const [u, v] = [(i + a) / COLUMNS, (j + b) / ROWS],
            aside = (u - 0.5) * wide,
            vein = 0.75 + 0.35 * Math.sin((j + b) * 2.3 + x * 5 + (i + a) * 1.9 + z),
            bright = rim(u, 3, 0.32) * rim(v, 3.2, 0.25) * vein;
          position.push(origin.x + x + aside * cos + sin * out, y + v * high, origin.z + z - aside * sin + cos * out);
          color.push(...light.map(value => value * bright));
        }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(position, 3));
  shape.setAttribute('color', new Float32BufferAttribute(color, 3));
  const mesh = new Mesh(shape, new MeshBasicMaterial({ vertexColors: true }));
  mesh.name = 'Stones that shine';
  return mesh;
}
