/**
 * A sheet of cloth torn loose and carried by the wind: a tent off its pegs, a sail out of its bolt-ropes, a shawl. It bellies out and ripples,
 * trailing what is left of its cords.
 *
 * ```js
 * import { createLooseCloth } from 'roamwright/rendering/props/loose-cloth.js';
 *
 * const { group, update } = createLooseCloth({ wide: 3.4, high: 2.6, color: 0xa8926c });
 * scene.add(group);
 * update(1 / 60);
 * ```
 *
 * @level part
 * @need a sheet of cloth the wind has torn loose
 * @module
 */
import * as THREE from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { C, stick } from '../../geometry/builder/primitives.js';

/**
 * Makes it, about its middle and facing z.
 *
 * @param {object} cloth
 * @param {number} cloth.wide - Metres along x.
 * @param {number} cloth.high - Metres along y.
 * @param {number} [cloth.color=0xa8926c] - Packed sRGB.
 * @param {number} [cloth.belly=0.7] - How far it bellies out before the wind, metres.
 * @param {number} [cloth.flutter=0.2] - How high its ripples run, metres.
 * @param {{ color: number, material: THREE.Material } | null} [cloth.cords=null] - The cords trailing from its corners, if any are left on it.
 * @returns {{ group: THREE.Group, update: (dt: number) => void }} Its group, and what moves it: called each frame with the seconds since the last.
 */
export function createLooseCloth({ wide, high, color = 0xa8926c, belly = 0.7, flutter = 0.2, cords = null }) {
  const group = new THREE.Group(),
    sheet = new THREE.PlaneGeometry(wide, high, 14, 10),
    { position } = sheet.attributes,
    flat = position.array.slice(),
    [acrossX, acrossY] = [2.72 / wide, 2.6 / high]; // the belly runs out to nothing at the edges
  group.add(new THREE.Mesh(sheet, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })));
  if (cords) {
    const lines = new GeometryBuilder(),
      [right, top] = [wide / 2, high / 2];
    for (const x of [-right, right]) for (const y of [top, -top]) stick(lines, [x, y, 0], [x * 1.35, y * 1.5, 0.3], 0.02, C(cords.color));
    lines.mesh(cords.material, group, false);
  }
  let t = 0;
  function update(dt) {
    t += dt;
    for (let i = 0; i < position.count; i++) {
      const x = flat[i * 3],
        y = flat[i * 3 + 1];
      position.setZ(
        i,
        belly * Math.cos(x * acrossX) * Math.cos(y * acrossY) +
          flutter * Math.sin(x * 2.6 + t * 9) +
          flutter * 0.6 * Math.sin(y * 3.4 - t * 11),
      );
    }
    position.needsUpdate = true;
    sheet.computeVertexNormals();
  }
  update(0);
  return { group, update };
}
