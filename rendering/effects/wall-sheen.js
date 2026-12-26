/**
 * A sheen of light that stands over a line on the ground, as a power does over the walls it guards: brightest at its foot and fading to nothing at its
 * head, over every side of a court or along one wall. It adds light and hides nothing. One draw.
 *
 * ```js
 * import { createWallSheen } from 'roamwright/rendering/effects/wall-sheen.js';
 *
 * const sheen = createWallSheen([[-30, 20], [30, 20], [30, -20], [-30, -20]], { closed: true, rise: 19, color: [0.78, 0.66, 0.92] });
 * scene.add(sheen);
 * sheen.material.opacity = 0.4 + 0.1 * Math.sin(seconds); // it breathes
 * ```
 *
 * @level part
 * @need a wall, a gate or a court sheathed in the light of a power
 * @module
 */
import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial } from 'three';

/** How it looks: metres it rises and goes into the ground, metres between two readings of the ground; the colour is linear RGB. */
export const WALL_SHEEN = Object.freeze({
  rise: 19,
  sunk: 0.4,
  step: 4,
  color: Object.freeze([0.78, 0.66, 0.92]),
  opacity: 0.55,
  renderOrder: 6,
});

/**
 * @param {number[][]} line `[x, z]` metres, two points or more.
 * @param {Partial<typeof WALL_SHEEN> & { closed?: boolean, groundAt?: (x: number, z: number) => number }} [options] `closed` runs from the last point
 *   back to the first; `groundAt` gives the ground's height, level at 0 unless told.
 * @returns {Mesh} Its foot on the ground; the opacity of its material may be set at each frame.
 */
export function createWallSheen(line, options = {}) {
  const { rise, sunk, step, color, opacity, renderOrder, closed = false, groundAt = () => 0 } = { ...WALL_SHEEN, ...options },
    corners = closed ? [...line, line[0]] : line,
    position = [],
    colors = [],
    index = [];
  corners.slice(1).forEach(([toX, toZ], side) => {
    const [fromX, fromZ] = corners[side],
      pieces = Math.max(1, Math.round(Math.hypot(toX - fromX, toZ - fromZ) / step));
    for (let i = 0; i <= pieces; i++) {
      const x = fromX + ((toX - fromX) * i) / pieces,
        z = fromZ + ((toZ - fromZ) * i) / pieces,
        y = groundAt(x, z) - sunk,
        at = position.length / 3;
      position.push(x, y, z, x, y + rise, z);
      colors.push(...color, 0, 0, 0);
      if (i) index.push(at - 2, at, at - 1, at - 1, at, at + 1);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  const material = new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
    }),
    mesh = new Mesh(geometry, material);
  mesh.renderOrder = renderOrder;
  return mesh;
}
