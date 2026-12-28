/**
 * Drops that gather, one by one, at places that may move, a hand's fingertips, a blade's point, an eaves' edge, swell there, let go and fall to
 * what is under them, then gather again.
 *
 * ```js
 * import { Object3D } from 'three';
 * import { createFallingDrops } from 'roamwright/rendering/effects/falling-drops.js';
 *
 * const room = new Object3D(),
 *   drops = createFallingDrops({ parent: room, waits: [0.2, 0.75, 0.45], color: 0x84150f });
 * drops.start();
 * drops.update(1 / 60, (which, out) => out.set(0.02 * which, 1.1, 0), 0.8); // every frame: where each gathers, and the height it falls to
 * ```
 *
 * @level part
 * @need blood, water or oil that drips from a hand, a blade or a roof's edge
 * @module
 */
import * as THREE from 'three';
import { GRAVITY } from '../../motion/physics/free-fall.js';

const SMALL = 0.3; // how large one is as it begins to gather, a share of itself
const shape = new THREE.SphereGeometry(0.5, 10, 8);

/**
 * Makes the drops.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.parent What they are added to; they fall in its frame.
 * @param {number[]} [options.waits=[0.2, 0.75, 0.45, 0.3]] One drop each: seconds it waits before it gathers, the first time and every time.
 * @param {number} [options.swells=0.45] Seconds one gathers before it lets go.
 * @param {number} [options.wide=0.016] Metres across; half as long again.
 * @param {number} [options.stretch=1.4] How much longer it is drawn for each metre a second it falls.
 * @param {number} [options.color=0x9fb4bc]
 * @param {THREE.Material} [options.material] In place of a smooth wet one of that colour.
 * @returns {{ mesh: THREE.InstancedMesh, start: () => void, stop: () => void,
 *   update: (dt: number, gathers: (which: number, out: THREE.Vector3) => THREE.Vector3, floor: number) => void }}
 *   `update` is told where each drop gathers now, in the parent's frame, and the height it falls to.
 */
export function createFallingDrops({
  parent,
  waits = [0.2, 0.75, 0.45, 0.3],
  swells = 0.45,
  wide = 0.016,
  stretch = 1.4,
  color = 0x9fb4bc,
  material = new THREE.MeshStandardMaterial({ color, roughness: 0.25 }),
}) {
  const mesh = new THREE.InstancedMesh(shape, material, waits.length),
    drops = waits.map(wait => ({ wait, age: -wait, speed: 0, at: new THREE.Vector3() })),
    place = new THREE.Matrix4();
  let running = false;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.name = 'falling drops';
  parent.add(mesh);
  const stop = () => {
    running = mesh.visible = false;
  };
  return {
    mesh,
    start() {
      for (const drop of drops) Object.assign(drop, { age: -drop.wait, speed: 0 });
      running = true;
    },
    stop,
    update(dt, gathers, floor) {
      if (!running) return;
      let seen = 0;
      for (let which = 0; which < drops.length; which++) {
        const drop = drops[which];
        let size = 0,
          long = 1;
        drop.age += dt;
        if (drop.age >= swells) {
          drop.speed += GRAVITY * dt;
          drop.at.y -= drop.speed * dt;
          size = 1;
          long = 1 + stretch * drop.speed;
          if (drop.at.y < floor) {
            size = 0;
            drop.age = -drop.wait;
            drop.speed = 0;
          }
        } else if (drop.age >= 0) {
          gathers(which, drop.at);
          size = SMALL + ((1 - SMALL) * drop.age) / swells;
        }
        if (size) seen++;
        const across = wide * size;
        mesh.setMatrixAt(which, place.makeScale(across, across * 1.6 * long, across).setPosition(drop.at));
      }
      mesh.visible = seen > 0;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
