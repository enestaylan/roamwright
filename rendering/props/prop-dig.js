/**
 * A street dug up for repair: a dark hollow ringed by a lip of thrown earth, spoil heaps, the lifted cobbles stacked by the hole,
 * crates, a plank, a shovel, a pick and a barrow. Its centre is the hole; it is built round the origin, as meshes.
 *
 * ```js
 * const shapes = createUnitShapes(),
 *   { vnoise } = createNoise(5),
 *   houses = createHouseKit({ shapes }),
 *   meshes = createHouseKitMeshes({ materials: createHouseKitMaterials() }),
 *   { propCrates } = createProps({ houseKit: houses, shapes, vnoise, hash: createHash(5) });
 * const { propDig } = createPropDig({
 *   shapes,
 *   vnoise,
 *   materials: { rock: material, stone: material, wood: material },
 *   kitNew: houses.kitNew,
 *   kitAt: houses.kitAt,
 *   kitStatic: meshes.kitStatic,
 *   propCrates,
 * });
 * scene.add(propDig(mulberry32(5)));
 * ```
 *
 * @level place
 * @need a street dug up for repair
 * @module
 */

import * as THREE from 'three';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { GB } from '../../geometry/builder/builder.js';
import { C, TRS } from '../../geometry/builder/primitives.js';
import { wheel } from '../../geometry/vehicles/cart-wheel.js';

/**
 * The dig, bound to a world's shapes, noise, materials, house kit and the props it borrows.
 * @param {object} options
 * @param {object} options.shapes - The unit shapes (`createUnitShapes`).
 * @param {Function} options.vnoise - Seeded value noise (`createNoise`), which wobbles the hole's edge.
 * @param {{rock: object, stone: object, wood: object}} options.materials - The earth's, the cobbles' and the woodwork's materials.
 * @param {Function} options.kitNew - The house kit's new builders (`createHouseKit`).
 * @param {Function} options.kitAt - The house kit's build at a place.
 * @param {Function} options.kitStatic - The kit meshes' static meshes (`createHouseKitMeshes`).
 * @param {Function} options.propCrates - The trade props' crates (`createTradeProps`).
 * @returns {{propDig: Function}} `propDig(R)`: the dig as a THREE.Group of its earth, stone and woodwork.
 */
export function createPropDig({ shapes: shapes, vnoise, materials: MAT, kitNew, kitAt, kitStatic, propCrates }) {
  const SEGMENTS = 44;

  // One band of the dig between two radii, wobbled round its edge so the hole is not a circle and roughened in height.
  function earthBand(inner, outer, y0, y1, rows, seed) {
    const pos = [],
      idx = [];
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      for (let i = 0; i <= SEGMENTS; i++) {
        const a = (i / SEGMENTS) * TAU,
          wobble = 1 + 0.32 * (vnoise(Math.cos(a) * 1.6 + 7, Math.sin(a) * 1.6 + 3, 31) - 0.5),
          r = lerp(inner, outer, t) * wobble,
          lump = j && j < rows ? 0.07 * (vnoise(Math.cos(a) * r * 2.4, Math.sin(a) * r * 2.4, seed) - 0.5) : 0;
        pos.push(Math.cos(a) * r, lerp(y0, y1, t * t * (3 - 2 * t)) + lump, Math.sin(a) * r);
      }
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < SEGMENTS; i++) {
        const a = j * (SEGMENTS + 1) + i,
          b = a + SEGMENTS + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setIndex(idx);
    geometry.computeVertexNormals();
    return geometry;
  }

  // Builds the dig as a group: earth, stone and woodwork, each one mesh.
  function propDig(random) {
    const group = new THREE.Group(),
      earth = new GB(),
      stone = new GB(),
      wood = new GB(),
      id = TRS(0, 0, 0);
    // the hole: a near-black floor, a dark wall, then the lip of thrown earth falling away to the paving
    earth.add(earthBand(0, 1.1, 0.02, 0.03, 3, 41), C(0x15100c), id);
    earth.add(earthBand(1.1, 1.38, 0.03, 0.24, 2, 42), C(0x2a1f16), id);
    earth.add(earthBand(1.38, 2.35, 0.24, 0.01, 4, 43), C(0x5b4634), id);
    // spoil heaps and loose clods
    for (const [x, z, sx, sy, sz, ry] of [
      [2.9, 1.5, 2.4, 1.6, 2.0, 0.4],
      [-2.7, -1.8, 2.0, 1.25, 1.7, 1.9],
      [3.4, 0.1, 1.2, 0.8, 1.0, 1.1],
    ])
      earth.add(shapes.rock, C(0x5e4936, 0.08, random), TRS(x, -0.18 * sy, z, sx, sy, sz, ry));
    for (let i = 0; i < 14; i++) {
      const a = random() * TAU,
        r = 2.3 + random() * 1.4,
        s = 0.12 + random() * 0.18;
      earth.add(shapes.rock, C(0x564231, 0.12, random), TRS(Math.cos(a) * r, -0.02, Math.sin(a) * r, s, s * 0.7, s, random() * TAU));
    }
    // the broken edge of the paving round the lip, and the lifted cobbles stacked in courses beside the hole
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + random() * 0.2,
        radius = 2.3 + random() * 0.25;
      stone.box(
        Math.cos(a) * radius,
        -0.04,
        Math.sin(a) * radius,
        0.26,
        0.13,
        0.2,
        C(0x77726a, 0.12, random),
        -a + random() * 0.6,
        (random() - 0.5) * 0.4,
        (random() - 0.5) * 0.4,
      );
    }
    for (let layer = 0; layer < 3; layer++)
      for (let row = 0; row < 3 - layer; row++)
        for (let k = 0; k < 6 - layer; k++)
          stone.box(
            -3.5 + k * 0.3 + layer * 0.15 + (random() - 0.5) * 0.04,
            layer * 0.13,
            1.4 + row * 0.24 + layer * 0.12,
            0.27,
            0.12,
            0.21,
            C(0x7b766d, 0.12, random),
            (random() - 0.5) * 0.12,
          );
    for (let i = 0; i < 7; i++)
      stone.box(-2.6 + random() * 1.2, 0, 2.3 + random() * 0.7, 0.27, 0.12, 0.21, C(0x77726a, 0.12, random), random() * TAU);
    // a plank across one side of the hole, the shovel in the big heap, the pick on the ground
    const timber = C(0x6e5a42, 0.1, random),
      iron = C(0x3b3a38);
    wood.box(-0.4, 0.2, -0.9, 3.0, 0.06, 0.3, timber, 0.35);
    wood.add(shapes.cyl, timber, TRS(2.4, 0.4, 1.2, 0.045, 1.25, 0.045, 0, 0.35, -0.3));
    wood.box(2.27, 0.18, 1.12, 0.24, 0.32, 0.03, iron, 0.4, 0.35, -0.3);
    wood.add(shapes.cyl, timber, TRS(-1.1, 0.04, -3.0, 0.045, 0.95, 0.045, 0.8, Math.PI / 2, 0));
    wood.box(-0.75, 0.02, -2.6, 0.06, 0.06, 0.62, iron, 0.8);
    // the barrow, tipped forward on its wheel by the spoil
    const tray = C(0x5d4a37, 0.1, random);
    wood.box(4.2, 0.42, -1.8, 0.62, 0.05, 0.85, tray, 0.5, 0.12);
    for (const side of [-1, 1]) {
      wood.box(4.2 + side * 0.3 * Math.cos(0.5), 0.5, -1.8 - side * 0.3 * Math.sin(0.5), 0.04, 0.22, 0.85, tray, 0.5, 0.12);
      wood.add(
        shapes.cyl,
        timber,
        TRS(4.2 + side * 0.24 * Math.cos(0.5) - 0.45, 0.42, -1.8 - side * 0.24 * Math.sin(0.5) - 0.8, 0.04, 1.6, 0.04, 0.5, 1.48),
      );
    }
    const goods = kitNew();
    kitAt(goods, 1.6, 0, -3.1, 0.3, false, B => propCrates(B, random, 3), random);
    kitAt(goods, 4.25, 0, -1.15, 0.5 + Math.PI / 2, false, B => wheel(B, { high: 0.48, thick: 0.05, spokes: 6, dish: 0 }), random);
    earth.mesh(MAT.rock, group, true);
    stone.mesh(MAT.stone, group, true);
    wood.mesh(MAT.wood, group, true);
    kitStatic(goods, group);
    for (const m of group.children) m.matrixAutoUpdate = true;
    return group;
  }
  return { propDig };
}
