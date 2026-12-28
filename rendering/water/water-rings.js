/**
 * Rings that spread on water from where something went in, came out or stirs: a hand, a stone, an oar's blade, the first drops of rain. Each grows
 * and fades by itself; the oldest gives way to the next.
 *
 * ```js
 * import { Object3D } from 'three';
 * import { createWaterRings } from 'roamwright/rendering/water/water-rings.js';
 *
 * const pond = new Object3D(), rings = createWaterRings({ parent: pond, seconds: 2.6, reach: 0.8 });
 * rings.spread(0.4, 0.2, -1); // now, there, at the height of the water
 * rings.update(1 / 60); // every frame
 * ```
 *
 * @level part
 * @need rings on a pool or a pond where a hand, a stone or a foot touches it, at a moment of a film's own
 * @module
 */
import * as THREE from 'three';
import { createRippleRingMaterial } from '../effects/effects-water-rises.js';

const OVER = 0.006, // metres over the water, so that the two do not fight
  LONG_AGO = -1e4;

/**
 * Makes the rings.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.parent What they are added to; they are placed in its frame.
 * @param {number} [options.count=4] How many can spread at once.
 * @param {number} [options.seconds=2.6] How long one lasts.
 * @param {number} [options.reach=0.6] Metres its radius grows in that time.
 * @param {number} [options.inner=0.8] The inner edge of a ring, a share of its radius: nearer 1, a finer one.
 * @param {number} [options.faint=0.4] How plainly it shows as it begins, 0 to 1.
 * @param {number} [options.color=0xe8eef2] Its crest.
 * @returns {{ mesh: THREE.InstancedMesh, spread: (x: number, y: number, z: number) => void, update: (dt: number) => void, clear: () => void }}
 *   `spread` begins one, metres in the parent's frame; `clear` stills the water at once.
 */
export function createWaterRings({ parent, count = 4, seconds = 2.6, reach = 0.6, inner = 0.8, faint = 0.4, color = 0xe8eef2 }) {
  const time = { value: 0 },
    geometry = new THREE.RingGeometry(inner, 1, 48, 1).rotateX(-Math.PI / 2),
    begun = new THREE.InstancedBufferAttribute(new Float32Array(count).fill(LONG_AGO), 1).setUsage(THREE.DynamicDrawUsage),
    grow = reach / seconds,
    material = createRippleRingMaterial({ time, color, inner, life: seconds, grow, key: `water-rings ${seconds} ${grow} ${inner}` }),
    mesh = new THREE.InstancedMesh(geometry, material, count),
    place = new THREE.Matrix4();
  let next = 0,
    last = LONG_AGO;
  geometry.setAttribute('aRise', begun);
  material.opacity = faint;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.visible = false;
  mesh.name = 'rings on the water';
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, place);
  parent.add(mesh);
  return {
    mesh,
    spread(x, y, z) {
      mesh.setMatrixAt(next, place.makeTranslation(x, y + OVER, z));
      mesh.instanceMatrix.needsUpdate = true;
      begun.array[next] = last = time.value;
      begun.needsUpdate = true;
      next = (next + 1) % count;
      mesh.visible = true;
    },
    update(dt) {
      time.value += dt;
      if (mesh.visible && time.value - last > seconds) mesh.visible = false;
    },
    clear() {
      begun.array.fill(LONG_AGO);
      begun.needsUpdate = true;
      mesh.visible = false;
    },
  };
}
