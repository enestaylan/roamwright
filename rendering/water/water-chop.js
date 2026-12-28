/**
 * Water chopped up by a wind: short, silty crests in ranks that run in at a shore, rise as they come and are spent at the waterline. Each is
 * a low ridge, steeper on the side it runs to, its crest torn into foam. All of them are one draw. The sheet they lie on is the world's own; let
 * the group sink under it, and the water is still.
 *
 * ```js
 * import { Scene } from 'three';
 * import { createWaterChop } from 'roamwright/rendering/water/water-chop.js';
 *
 * const scene = new Scene();
 * const chop = createWaterChop({ count: 200, near: 4, far: 60, half: 40, shore: x => 9 + (x * x) / 56, parent: scene });
 * chop.update(2.5); // each frame, the seconds
 * ```
 *
 * They run towards -z, to the line `shore` gives.
 *
 * @level part
 * @need a bay, a lake or a flood chopped up by a storm, until it calms
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, sstep } from '../../math/numbers/scalar.js';

/** The section of one from its lee to its back: how far along its run, how high, both as shares, and its colour (sRGB hex). */
export const CHOP_SECTION = Object.freeze([
  [-0.5, 0, 0x7f6d4e],
  [-0.2, 0.72, 0x8d7a58],
  [-0.06, 1, 0xd9d3c2],
  [0.06, 0.94, 0xb7ad93],
  [0.35, 0.36, 0x7b6a4c],
  [0.8, 0, 0x746448],
]);
const PIECES = 12, // along one crest
  LONG = 3; // metres of one, before its size

// One crest, a metre high.
function crestShape(section, chance) {
  const lines = Array.from({ length: PIECES + 1 }, (_, i) => {
      const share = i / PIECES,
        high = Math.sin(Math.PI * share) ** 0.8 * (0.75 + 0.4 * chance());
      return section.map(([z, y, tone]) => [
        (share - 0.5) * LONG,
        y * high,
        z + 0.24 * Math.sin(share * 5) + (chance() - 0.5) * 0.07,
        tone,
      ]);
    }),
    position = [],
    colour = [],
    paint = new THREE.Color();
  for (let i = 0; i < PIECES; i++)
    for (let j = 0; j + 1 < section.length; j++) {
      const [a, b, c, d] = [lines[i][j], lines[i + 1][j], lines[i][j + 1], lines[i + 1][j + 1]];
      for (const [x, y, z, tone] of [a, c, b, b, c, d]) {
        position.push(x, y, z);
        paint.setHex(tone);
        colour.push(paint.r, paint.g, paint.b);
      }
    }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  shape.computeVertexNormals();
  return shape;
}

/**
 * Makes it.
 *
 * @param {object} [options] Metres.
 * @param {number} [options.count=200] How many crests.
 * @param {number} [options.near=0] How far out from the waterline a crest is spent, and `far` how far out it rises.
 * @param {number} [options.far=60]
 * @param {number} [options.half=40] How far they reach to either side of the middle.
 * @param {(x: number) => number} [options.shore] Where the waterline is, along z; at 0 if not said.
 * @param {number} [options.size=1] Times as large as a crest 3 m long.
 * @param {number} [options.high=0.14] How high one is, times its size.
 * @param {[number, number]} [options.speed=[1.1, 1.6]] The slowest and the fastest, metres a second.
 * @param {readonly (readonly number[])[]} [options.section=CHOP_SECTION] The section of one, with its colours.
 * @param {number} [options.seed=1]
 * @param {THREE.Object3D} [options.parent] What it is added to.
 * @returns {{ mesh: THREE.InstancedMesh, update: (seconds: number) => void, dispose: () => void }}
 */
export function createWaterChop({
  count = 200,
  near = 0,
  far = 60,
  half = 40,
  shore = () => 0,
  size = 1,
  high = 0.14,
  speed = [1.1, 1.6],
  section = CHOP_SECTION,
  seed = 1,
  parent,
} = {}) {
  const chance = mulberry32(seed),
    material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    mesh = new THREE.InstancedMesh(crestShape(section, chance), material, count),
    crests = Array.from({ length: count }, () => {
      const x = (chance() * 2 - 1) * half;
      return {
        ...{ x, line: shore(x), out: chance(), turn: (chance() - 0.5) * 0.5 },
        size: size * (0.6 + chance() * 0.7),
        speed: speed[0] + chance() * (speed[1] - speed[0]),
        beat: chance() * TAU,
      };
    }),
    pose = new THREE.Object3D(),
    run = far - near;
  mesh.name = 'Chopped water';
  mesh.frustumCulled = false;
  function update(seconds) {
    for (let i = 0; i < count; i++) {
      const own = crests[i],
        gone = own.out - (seconds * own.speed) / run,
        share = gone - Math.floor(gone), // 1 far out, 0 at the end of its run
        rises = sstep(0, 0.12, share) * (1 - sstep(0.88, 1, share)) * (0.75 + 0.25 * Math.sin(seconds * 1.7 + own.beat));
      pose.position.set(own.x, -0.02, own.line + near + share * run);
      pose.rotation.y = own.turn;
      pose.scale.set(own.size, high * own.size * rises, own.size * 0.8);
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
      material.dispose();
      mesh.dispose();
    },
  };
}
