/**
 * The soft dark on a floor under furniture that no sun and no baked light is fine enough to show: a field under each thing, as broad as the thing, that fades out
 * round it, fainter the higher its underside is. One mesh for a whole room.
 *
 * ```js
 * import * as THREE from 'three';
 * import { footShadeMaterial, footShades } from 'roamwright/rendering/shadows/foot-shades.js';
 *
 * const room = new THREE.Group();
 * const shades = footShades([{ x: 2, y: 0.71, z: 3, hx: 0.6, hy: 0.03, hz: 0.4, floor: 0 }]); // the top of a table
 * if (shades) room.add(new THREE.Mesh(shades, footShadeMaterial()));
 * ```
 *
 * @level part
 * @need chairs and tables that stand on their floor and do not float over it
 * @module
 */
import * as THREE from 'three';

const DARK = 0.5, // how much of the floor's light a thing takes that stands on it with its whole foot
  FADES = 0.95, // metres of clear height under a thing at which half of that is left
  SOFT = [0.1, 0.42], // metres round a thing over which its shade goes out: one on the floor, and so much more for each metre of clear height
  MOST = 1.3, // metres: what hangs higher casts none
  LEAST = 0.03, // half breadths under this are left out: legs and rods
  LIFT = 0.021; // metres over the floor, over a mat too

/**
 * Lays the shades.
 *
 * @param {{ x: number, y: number, z: number, hx: number, hy: number, hz: number, ry?: number, floor: number }[]} boxes What stands or hangs there: its middle, its half
 *   sizes, its turn, and the height of the floor under it.
 * @param {object} [told]
 * @param {number} [told.dark=0.5] How much of the floor's light is taken under a thing without any gap, 0 to 1.
 * @returns {THREE.BufferGeometry | null} With four numbers to a colour, the last its strength; null where nothing casts any.
 */
export function footShades(boxes, { dark = DARK } = {}) {
  const position = [],
    colour = [],
    index = [];
  for (const { x, y, z, hx, hy, hz, ry = 0, floor } of boxes) {
    const clear = Math.max(0, y - hy - floor);
    if (clear > MOST || Math.min(hx, hz) < LEAST) continue;
    const strength = dark / (1 + clear / FADES),
      soft = SOFT[0] + SOFT[1] * clear,
      [cos, sin] = [Math.cos(ry), Math.sin(ry)],
      first = position.length / 3;
    // three fields by three: whole in the middle one, nothing at the rim
    for (const [row, w] of [-hz - soft, -hz + soft / 2, hz - soft / 2, hz + soft].entries())
      for (const [column, u] of [-hx - soft, -hx + soft / 2, hx - soft / 2, hx + soft].entries()) {
        const inner = row % 3 && column % 3,
          [across, along] = [inner ? held(u, hx) : u, inner ? held(w, hz) : w];
        position.push(x + across * cos + along * sin, floor + LIFT, z - across * sin + along * cos);
        colour.push(0, 0, 0, inner ? strength : 0);
        if (row < 3 && column < 3) {
          const at = first + row * 4 + column;
          // the cut of a corner field runs from its dark corner outwards
          if ((row === 0) === (column === 0)) index.push(at, at + 4, at + 5, at, at + 5, at + 1);
          else index.push(at, at + 4, at + 1, at + 1, at + 4, at + 5);
        }
      }
  }
  if (!index.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 4));
  geometry.setIndex(index);
  return geometry;
}

// Keeps a point of the middle field on its own side of a thing narrower than the fade.
const held = (value, half) => (Math.abs(value) > half ? Math.sign(value) * half * 0.5 : value);

/**
 * Makes what they are drawn with; one does for all rooms.
 *
 * @returns {THREE.MeshBasicMaterial} Its owner disposes of it.
 */
export const footShadeMaterial = () =>
  new THREE.MeshBasicMaterial({
    ...{ vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false },
    ...{ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 },
  });
