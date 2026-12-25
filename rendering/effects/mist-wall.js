/**
 * Walls of mist round whoever stands within them: a whiteout, a fog called up at sea, the edge of what a dream shows. Each is a ring of torn vapour, the
 * nearest the thinnest, so that what comes through them fades in; they thin towards the foot or towards the head, and leave no hard line on water or
 * against the sky.
 *
 * ```js
 * import { createMistWalls } from 'roamwright/rendering/effects/mist-wall.js';
 *
 * scene.add(createMistWalls({ high: 18, head: 6, rings: [{ radius: 32, opacity: 0.96 }, { radius: 15, opacity: 0.42 }] }));
 * ```
 *
 * @level part
 * @need fog or blown snow that closes round a place
 * @module
 */
import { BackSide, BufferAttribute, CylinderGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { clamp } from '../../math/numbers/scalar.js';

const SIDES = 32,
  STEPS = 8; // up a wall: enough for it to thin smoothly

/**
 * Makes them.
 * @param {object} o
 * @param {{ radius: number, opacity: number, x?: number, z?: number }[]} o.rings From the farthest to the nearest: metres, how much of what is behind it
 *   is hidden (0 to 1), and where its middle is.
 * @param {number} o.high How tall they are, metres.
 * @param {number} [o.up=0] The height of their foot.
 * @param {number} [o.foot=0] Over how many metres they come in from the foot; 0, they are whole there.
 * @param {number} [o.head=0] And over how many they go towards the head.
 * @param {number} [o.color=0xc8d0d4] sRGB.
 * @param {import('three').Texture} [o.noise] A tiling noise: what tears them.
 * @param {number} [o.order=7] The place of the farthest among what is drawn see-through; the others follow it.
 * @returns {Group} Seen from within only. It writes no depth.
 */
export function createMistWalls({ rings, high, up = 0, foot = 0, head = 0, color = 0xc8d0d4, noise = null, order = 7 }) {
  const walls = new Group();
  walls.name = 'mistWalls';
  rings.forEach(({ radius, opacity, x = 0, z = 0 }, i) => {
    const shape = new CylinderGeometry(radius, radius, high, SIDES, STEPS, true).translate(0, high / 2, 0),
      at = shape.getAttribute('position'),
      colors = new Float32Array(at.count * 4).fill(1);
    for (let k = 0; k < at.count; k++) {
      const y = at.getY(k);
      colors[k * 4 + 3] = clamp(foot ? y / foot : 1, 0, 1) * clamp(head ? (high - y) / head : 1, 0, 1);
    }
    shape.setAttribute('color', new BufferAttribute(colors, 4));
    const look = { color, opacity, alphaMap: noise, vertexColors: true, transparent: true, depthWrite: false, side: BackSide },
      wall = new Mesh(shape, new MeshBasicMaterial(look));
    wall.position.set(x, up, z);
    wall.rotation.y = radius; // no two show the same tear one behind another
    wall.renderOrder = order + i;
    walls.add(wall);
  });
  return walls;
}
