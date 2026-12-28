/**
 * What a world's own building kit needs to build indoors, in a house that stands in the open: copies of its materials that read a room's baked
 * light (`createIndoorKit`), and a sheet of darkness that hides what sits behind it (`darkVeil`). A room that is a space of its own is
 * finished by `finishRoom` (rendering/rooms/room-space.js) instead.
 * @module
 * @level matter
 * @need the inside of a building of an open place, lit by its own lamps and windows
 */

import * as THREE from 'three';
import { createInteriorLightUniforms, patchInteriorMaterial } from '../light/interior-bake.js';

/**
 * Copies a kit's materials for use indoors, so that what is built of the same kit out of doors is never changed. The copies share one set of
 * uniforms, which the room's light runs (`createRoomLightRuntime`). Make it once for a page: each copy is a shader of its own.
 *
 * @example
 * const bounds = { x0: -4, x1: 4, y0: 0, y1: 3, z0: -6, z1: 6 }; // the room's, in the frame its walls are built in
 * const indoors = createIndoorKit({ stone: material, wood: material });
 * // its light by the hour: createRoomLightRuntime({ id: 'keep', bounds, uniforms: indoors.uniforms }), of room-light.js
 * // and once its walls and furniture are built into `kit`:
 * await bakeRoomMeshesAsync(indoors.entries(kit), worldGroup, { bounds, lamps: [{ x: 0, y: 2, z: 0 }] });
 *
 * @param {Record<string, THREE.Material>} materials The kit's, by the names of its builders.
 * @param {object} [options]
 * @param {string[]} [options.unlit=['glass', 'stain']] Those that stay as they are out of doors: what shines by itself, and marks on a floor.
 * @param {string[]} [options.shadowless=['glass', 'stain', 'trim']] Those that cast no shadow.
 * @param {string[]} [options.marks=['stain']] Those that lie on a surface as a mark: they take no shadow.
 * @param {{ value: number }} [options.outdoors] A uniform: how much of the open sky's own light is left in the room (`patchInteriorMaterial`); all of it if not given.
 * @param {{ value: number }} [options.through] Beside `outdoors`, a uniform: how much of the sun's own light its panes let through.
 * @param {(mesh: THREE.Mesh) => void} [options.onMark] Told each mesh of marks, to lay it on a layer of its own.
 * @returns {{ materials: Record<string, THREE.Material>, uniforms: object, entries: (builders: Record<string, object>) => object[] }}
 *   `entries` turns the kit's filled builders into what `bakeRoomMeshesAsync` takes, a mesh to a material.
 */
export function createIndoorKit(
  materials,
  { unlit = ['glass', 'stain'], shadowless = ['glass', 'stain', 'trim'], marks = ['stain'], onMark, outdoors, through } = {},
) {
  const uniforms = createInteriorLightUniforms(),
    names = Object.keys(materials),
    own = Object.fromEntries(
      names.map(name => [
        name,
        unlit.includes(name) ? materials[name] : patchInteriorMaterial(materials[name], uniforms, { clone: true, outdoors, through }),
      ]),
    );
  return {
    materials: own,
    uniforms,
    entries: builders =>
      names
        .filter(name => builders[name])
        .map(name => ({
          gb: builders[name],
          material: own[name],
          castShadow: !shadowless.includes(name),
          receiveShadow: !marks.includes(name),
          bake: !unlit.includes(name),
          onMesh: marks.includes(name) ? onMark : undefined,
        })),
  };
}

/**
 * A darkness that is more than night: a flat sheet that nothing is seen through from its front (+z), and nothing of from behind, and boxes of the
 * same darkness round what is to stay hidden from the sides. No light nor fog touches it.
 * @param {object} [options]
 * @param {number} [options.wide=4] Metres.
 * @param {number} [options.high=3] Metres, from the floor it stands on.
 * @param {number} [options.color=0x0b0d12] sRGB: a trace of colour keeps whoever stands before it readable.
 * @param {{ x?: number, y?: number, z?: number, wide?: number, high?: number, deep?: number }[]} [options.hoods=[]] The boxes: the middle of each
 *   one's foot from the sheet's own, and its size, metres.
 * @returns {THREE.Group} Its origin at the middle of the sheet's foot.
 */
export function darkVeil({ wide = 4, high = 3, color = 0x0b0d12, hoods = [] } = {}) {
  const dark = new THREE.Group(),
    material = new THREE.MeshBasicMaterial({ color, side: THREE.FrontSide, fog: false }),
    put = (geometry, x, y, z) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      dark.add(mesh);
    };
  put(new THREE.PlaneGeometry(wide, high), 0, high / 2, 0);
  for (const { x = 0, y = 0, z = 0, wide: w = 1, high: h = 1, deep = 1 } of hoods) put(new THREE.BoxGeometry(w, h, deep), x, y + h / 2, z);
  return dark;
}
