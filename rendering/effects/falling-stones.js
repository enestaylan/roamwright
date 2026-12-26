/**
 * Broken stone that keeps falling out of the sky: a world breaking up, a mountain's rain of rock, what a great wind has let go of. Each stone
 * comes from somewhere in a mouth above, turns as it falls at a pace of its own, and begins again at the top once it is down. Wide apart
 * and slow it seems to float, as things do that are very far off and very large.
 *
 * ```js
 * import { createFallingStones } from 'roamwright/rendering/effects/falling-stones.js';
 *
 * const fall = createFallingStones({ count: 120, mouth: [90, 30], spread: [180, 60], height: 190, least: 1, most: 6 });
 * fall.group.position.set(0, 0, -400); // its middle on the ground
 * fall.update(12.5); // each frame, with the clock's seconds
 * ```
 *
 * @level part
 * @need stones that rain out of the sky, slowly and without end
 * @module
 */

import * as THREE from 'three';
import { stoneShape } from '../../geometry/stones/stones.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';

const KINDS = 3, // stones that differ in shape; each is a draw call
  SHARE = 0.06; // of the way down over which a stone grows out of the mouth

/**
 * Lets stones fall.
 *
 * @param {object} [options]
 * @param {number} [options.count=100] How many are in the air at once.
 * @param {number[]} [options.mouth=[20,20]] Metres across and deep where they come from.
 * @param {number[]} [options.spread=[40,40]] Metres across and deep where they come down.
 * @param {number} [options.height=100] Metres they fall, to `y` 0 of the group; they go on `under` it.
 * @param {number} [options.under=5] Metres below it at which they are gone.
 * @param {number} [options.least=0.5] Metres across the smallest.
 * @param {number} [options.most=3] Metres across the largest; most are small.
 * @param {number} [options.speed=8] Metres a second they fall, some half as fast again, some slower.
 * @param {number} [options.tumble=0.5] Radians a second they turn, at most.
 * @param {number|string} [options.tint=0x9a9184] Their colour, each a little off it.
 * @param {'broken'|'block'|'slab'|'boulder'} [options.made='broken'] What made them.
 * @param {number} [options.seed=1] Which stones, and where.
 * @param {THREE.Material | null} [options.material=null] Its own if null; a world's takes the stones' vertex and instance colours.
 * @param {THREE.Object3D | null} [options.parent=null] Where to add them.
 * @returns {{ group: THREE.Group, update: (seconds: number) => void, dispose: () => void }}
 */
export function createFallingStones({
  count = 100,
  mouth = [20, 20],
  spread = [40, 40],
  height = 100,
  under = 5,
  least = 0.5,
  most = 3,
  speed = 8,
  tumble = 0.5,
  tint = 0x9a9184,
  made = 'broken',
  seed = 1,
  material = null,
  parent = null,
} = {}) {
  const random = mulberry32(seed),
    group = new THREE.Group(),
    stuff = material ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    base = new THREE.Color(tint),
    tone = new THREE.Color(),
    stones = [],
    meshes = [];
  group.name = 'Falling stones';
  for (let kind = 0; kind < KINDS; kind++) {
    const many = Math.floor((count + KINDS - 1 - kind) / KINDS);
    if (!many) continue;
    const mesh = new THREE.InstancedMesh(stoneShape(made, { seed: seed + kind * 31, family: 1 }), stuff, many);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; // they are never where its bounds were taken
    for (let i = 0; i < many; i++) {
      const across = random() - 0.5,
        deep = random() - 0.5,
        size = lerp(least, most, random() ** 2.2);
      stones.push({
        mesh,
        i,
        from: [across * mouth[0], deep * mouth[1]],
        to: [across * spread[0], deep * spread[1]],
        size: [size, size * lerp(0.6, 1, random()), size * lerp(0.6, 1, random())],
        start: random() * (height + under),
        speed: speed * lerp(0.6, 1.5, random()),
        axis: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
        angle: random() * TAU,
        turn: tumble * (2 * random() - 1),
      });
      mesh.setColorAt(i, tone.copy(base).multiplyScalar(lerp(0.75, 1.2, random())));
    }
    meshes.push(mesh);
    group.add(mesh);
  }
  const matrix = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    turned = new THREE.Quaternion(),
    size = new THREE.Vector3(),
    way = height + under;
  function update(seconds) {
    for (let k = 0; k < stones.length; k++) {
      const one = stones[k],
        down = (((one.start + seconds * one.speed) % way) + way) % way,
        share = down / way,
        grown = sstep(0, SHARE, share);
      at.set(lerp(one.from[0], one.to[0], share), height - down, lerp(one.from[1], one.to[1], share));
      turned.setFromAxisAngle(one.axis, one.angle + seconds * one.turn);
      size.set(one.size[0] * grown, one.size[1] * grown, one.size[2] * grown);
      one.mesh.setMatrixAt(one.i, matrix.compose(at, turned, size));
    }
    for (let k = 0; k < meshes.length; k++) meshes[k].instanceMatrix.needsUpdate = true;
  }
  update(0);
  if (parent) parent.add(group);
  return {
    group,
    update,
    dispose() {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      if (!material) stuff.dispose();
    },
  };
}
