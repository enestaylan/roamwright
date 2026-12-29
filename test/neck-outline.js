/**
 * The outline of somebody's neck as it is drawn: their near skin, posed, cut level at every height, beside the breadth of their own head. For the tests that hold
 * necks to what real ones measure.
 */
import * as THREE from 'three';
import { HEAD } from '../geometry/bodies/figure-bones.js';
import { createFigureAssembler } from '../index.js';
import { buildBody, material, people } from './figure-stage.js';

const STEP = 0.005, // metres between the heights a neck is looked at,
  LOBE = 1.645, // from the lobes of the ears of the sculpted head
  FOOT = 1.5, // down to where the shoulders have it
  ARMS = 0.45, // and how far out from the middle anything of it is
  { assembleFigure } = createFigureAssembler({ material, head: () => ({ flesh: material, hair: material }) }),
  _p = new THREE.Vector3();
export const stand = people(assembleFigure);

/**
 * @param {object} look Somebody's, near.
 * @param {number[]} [turned] The head turned, nodded and tilted, radians.
 * @param {typeof buildBody} [build] What builds them; a world with kinds of its own brings its own.
 * @returns {{ at: number[][], index: ArrayLike<number>, modelled: Float32Array }} Every point of their skin in the figure's own size, the triangles, and where the points are at rest.
 */
export function skinOf(look, turned = [0, 0, 0], build = buildBody) {
  const { group } = stand(look),
    { flesh } = build(look, 7, 0).head;
  let skin = null;
  group.scale.setScalar(1);
  group.traverse(part => part.isSkinnedMesh && (skin ??= part));
  const position = new THREE.BufferAttribute(flesh.position, 3);
  skin.geometry = new THREE.BufferGeometry()
    .setAttribute('position', position)
    .setAttribute('skinIndex', new THREE.BufferAttribute(flesh.skinIndex, 4))
    .setAttribute('skinWeight', new THREE.BufferAttribute(flesh.skinWeight, 4, true));
  skin.skeleton.bones[HEAD].rotation.set(turned[1], turned[0], turned[2], 'YXZ');
  group.updateMatrixWorld(true);
  skin.skeleton.update();
  const at = [];
  for (let i = 0; i < position.count; i++) {
    _p.fromBufferAttribute(position, i);
    at.push(skin.applyBoneTransform(i, _p).applyMatrix4(skin.matrixWorld).toArray());
  }
  return { at, index: flesh.index, modelled: flesh.position };
}

/**
 * The breadth and the depth of a neck at every height, and of the head on it.
 *
 * @param {ReturnType<typeof skinOf>} skin
 * @returns {{ head: number, deep: number, rows: { y: number, broad: number, back: number, fore: number }[] }} `head` over the ears and `deep` from the brow to the back of the head; the rows from the ears down.
 */
export function outline({ at, index, modelled }) {
  let [head, front, behind] = [0, -9, 9];
  const heights = Math.round((LOBE - FOOT) / STEP) + 1,
    cuts = Array.from({ length: heights }, (_, i) => ({ y: FOOT + i * STEP, left: 9, right: -9, back: 9, fore: -9 }));
  for (let i = 0; i < at.length; i++) {
    if (modelled[i * 3 + 1] < LOBE) continue;
    head = Math.max(head, 2 * Math.abs(at[i][0]));
    if (modelled[i * 3 + 1] < 1.7) continue;
    front = Math.max(front, at[i][2]);
    behind = Math.min(behind, at[i][2]);
  }
  for (let i = 0; i < index.length; i += 3)
    for (let e = 0; e < 3; e++) {
      const [a, b] = [at[index[i + e]], at[index[i + ((e + 1) % 3)]]],
        [low, high] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
      for (let k = Math.max(0, Math.ceil((low - FOOT) / STEP)); k < heights && FOOT + k * STEP < high; k++) {
        const row = cuts[k],
          t = (row.y - a[1]) / (b[1] - a[1]),
          [x, z] = [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t];
        if (Math.abs(x) > ARMS) continue;
        // from behind the jaw is not the neck's: its breadth is that of what lies behind the ears
        if (z < 0) {
          row.left = Math.min(row.left, x);
          row.right = Math.max(row.right, x);
        }
        if (Math.abs(x) < 0.012) {
          row.back = Math.min(row.back, z);
          row.fore = Math.max(row.fore, z);
        }
      }
    }
  return {
    head,
    deep: front - behind,
    rows: cuts.reverse().map(({ y, left, right, back, fore }) => ({ y, broad: right - left, back, fore })),
  };
}
