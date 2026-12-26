/**
 * Small tongues of pale fire that lick along an edge: the rim of a gate into somewhere else, a ring drawn on a floor, the lip of a pit. They sway and
 * stretch where they are, each in its own time, and are one draw. They cast no light by themselves.
 *
 * ```js
 * import { MeshBasicMaterial, Scene } from 'three';
 * import { createEdgeFlames } from 'roamwright/rendering/effects/edge-flames.js';
 *
 * const scene = new Scene();
 * const rim = createEdgeFlames({ line: [[1.5, 0, 0], [1.5, 3, 0], [-1.5, 3, 0], [-1.5, 0, 0]], material: new MeshBasicMaterial({ color: 0xdadada }), parent: scene });
 * rim.update(1.2); // each frame, the seconds
 * ```
 *
 * @level part
 * @need cold or pale flames along the rim of a gate, a ring or a pit
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';

// Where so many are, spread evenly along the line, `[x, y, z]` each.
function spread(line, count) {
  const far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(...line[i].map((value, k) => value - line[i - 1][k])));
  let piece = 1;
  return Array.from({ length: count }, (_, i) => {
    const at = (far.at(-1) * i) / count;
    while (far[piece] < at) piece++;
    const share = (at - far[piece - 1]) / (far[piece] - far[piece - 1]);
    return line[piece].map((value, k) => lerp(line[piece - 1][k], value, share));
  });
}

/**
 * Makes them.
 *
 * @param {object} options Metres.
 * @param {number[][]} options.line The edge they stand along, `[x, y, z]` points.
 * @param {THREE.Material} options.material What they are made of.
 * @param {number} [options.count=100]
 * @param {[number, number]} [options.wide=[0.05, 0.21]] How broad one is, at its thinnest and its fullest.
 * @param {[number, number]} [options.high=[0.13, 0.55]] And how high.
 * @param {number} [options.stray=0.07] How far off the line one may stand.
 * @param {number} [options.sways=0.055] How far it goes to either side.
 * @param {number} [options.leans=0.47] How far it leans over, radians.
 * @param {number} [options.quick=1] How fast it all goes.
 * @param {number} [options.seed=1]
 * @param {THREE.Object3D} [options.parent] What they are added to.
 * @returns {{ mesh: THREE.InstancedMesh, update: (seconds: number) => void, dispose: () => void }} `dispose` leaves the material to its owner.
 */
export function createEdgeFlames({
  line,
  material,
  count = 100,
  wide = [0.05, 0.21],
  high = [0.13, 0.55],
  stray = 0.07,
  sways = 0.055,
  leans = 0.47,
  quick = 1,
  seed = 1,
  parent,
}) {
  const chance = mulberry32(seed),
    flames = spread(line, count).map(([x, y, z]) => ({ x, y, z: z + (chance() * 2 - 1) * stray, ahead: chance() * TAU })),
    mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 1, 6).translate(0, 0.5, 0), material, count),
    pose = new THREE.Object3D(),
    between = ([least, most], wave) => lerp(least, most, (1 + wave) / 2);
  mesh.name = 'Flames along an edge';
  mesh.frustumCulled = false;
  function update(seconds) {
    const at = seconds * quick;
    for (let i = 0; i < count; i++) {
      const { x, y, z, ahead } = flames[i],
        wave = Math.sin(ahead + 8 * at),
        broad = between(wide, wave);
      pose.position.set(x + wave * sways, y, z);
      pose.rotation.z = leans * Math.cos(5 * at + ahead);
      pose.scale.set(broad, between(high, Math.sin(12 * at + ahead)), Math.min(broad, wide[1] * 0.67));
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  parent?.add(mesh);
  return {
    mesh,
    update,
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.dispose();
    },
  };
}
