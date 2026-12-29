/**
 * What the lens rides on (a deck, a cart's bed), for temporal anti-aliasing (`taa.js`): the running picture is looked up where a
 * point stood on the screen a frame ago, and that is worked out from the lens's motion alone, as if everything stood still in the
 * world. A ship that carries the lens stands still on the screen instead, so her ropes and edges were blended with what lay
 * beside them, and broke up and crawled. Points within the carrier's box are carried back by her own motion too. So it is with a bird that
 * goes along before the lens: without it the ground behind it shows through its wings.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';

const MARGIN = 0.15; // metres round the carrier's own shape: a hand or a coat over the rail

const _box = new THREE.Box3(),
  _size = new THREE.Vector3(),
  _toFrame = new THREE.Matrix4(),
  _place = new THREE.Matrix4();

// The box of everything drawn under `object`, along the axes of `frame` (an object under it, or itself), in its units.
function boxAlong(object, frame, out) {
  out.makeEmpty();
  _toFrame.copy(frame.matrixWorld).invert();
  object.traverseVisible(part => {
    if (!part.geometry) return;
    const holder = part.isInstancedMesh ? part : part.geometry;
    if (!holder.boundingBox) holder.computeBoundingBox();
    if (holder.boundingBox.isEmpty()) return;
    out.union(_box.copy(holder.boundingBox).applyMatrix4(_place.multiplyMatrices(_toFrame, part.matrixWorld)));
  });
  return out;
}

const volume = (box, frame) => {
  box.getSize(_size);
  return _size.x * _size.y * _size.z * Math.abs(frame.matrixWorld.determinant());
};

/**
 * Follows the object that carries the lens and works out, a frame at a time, the matrices the final pass carries its points by.
 * @returns {{ carry: (object: THREE.Object3D | null, room?: THREE.Box3) => void, follow: (viewProj: THREE.Matrix4, lastViewProj: THREE.Matrix4) => boolean,
 *   uniforms: { uCarry: { value: THREE.Matrix4 }, uCarryBox: { value: THREE.Matrix4 }, uCarried: { value: number } } }}
 *   `carry` names the carrier (null: none), and the box it stays in along its own axes, where it moves its limbs; measured if not given; `follow`, called once a frame with the lens's matrices of this frame and the last, sets
 *   the uniforms and returns whether the carrier moved since the last frame.
 */
export function createCarriedHistory() {
  const uniforms = { uCarry: { value: new THREE.Matrix4() }, uCarryBox: { value: new THREE.Matrix4() }, uCarried: { value: 0 } };
  const unitBox = new THREE.Matrix4(), // the box's middle and half sizes, as a matrix from the unit cube into its frame
    box = new THREE.Box3(),
    tried = new THREE.Box3(),
    middle = new THREE.Vector3(),
    half = new THREE.Vector3(),
    now = new THREE.Matrix4(),
    last = new THREE.Matrix4(),
    fromScreen = new THREE.Matrix4();
  let carrier = null,
    given = null,
    frame = null,
    known = false;

  // The tightest box: along the carrier's own axes or those of a part turned within it (a hull set askew in its group).
  function measure() {
    carrier.updateWorldMatrix(true, true);
    frame = given && carrier;
    if (given) return fit(given);
    let least = Infinity;
    const turns = new Set([carrier]);
    carrier.traverseVisible(part => turns.size < 6 && part.geometry && turns.add(part));
    for (const turn of turns) {
      if (boxAlong(carrier, turn, tried).isEmpty()) continue;
      const size = volume(tried, turn);
      if (size >= least) continue;
      least = size;
      frame = turn;
      box.copy(tried);
    }
    if (!frame) return;
    fit(box.expandByScalar(MARGIN / (Math.cbrt(Math.abs(frame.matrixWorld.determinant())) || 1)));
  }
  function fit(room) {
    room.getCenter(middle);
    room.getSize(half).multiplyScalar(0.5);
    unitBox.makeScale(half.x, half.y, half.z).setPosition(middle);
  }

  function carry(object, room = null) {
    if (object === carrier) return;
    carrier = object;
    given = room;
    frame = null;
    known = false;
    uniforms.uCarried.value = 0;
  }

  function follow(viewProj, lastViewProj) {
    uniforms.uCarried.value = 0;
    if (!carrier) return false;
    if (!frame) measure(); // nothing drawn yet (still being built): asked again next frame
    if (!frame) return false;
    frame.updateWorldMatrix(true, false);
    now.copy(frame.matrixWorld);
    const moved = known && !now.equals(last);
    if (moved) {
      fromScreen.copy(viewProj).invert().premultiply(_place.copy(now).invert()); // the screen into the carrier's frame
      uniforms.uCarry.value.multiplyMatrices(last, fromScreen).premultiply(lastViewProj);
      uniforms.uCarryBox.value.copy(unitBox).invert().multiply(fromScreen);
      uniforms.uCarried.value = 1;
    }
    last.copy(now);
    known = true;
    return moved;
  }

  return { carry, follow, uniforms };
}

/**
 * The final pass's part: `lastClip(p)`, where a point of this frame's clip space stood in the last frame's (`taa.js` declares `uReproj`).
 *
 * @param {string} [walkers=''] `WALKERS_FS` (carried-walkers.js), for a pass that follows those who walk near the lens too.
 * @returns {string}
 */
export const carriedFs = (walkers = '') => `uniform mat4 uCarry, uCarryBox; uniform float uCarried; ${walkers}
  vec4 lastClip(vec4 p){
    if (uCarried > 0.5) { vec4 b = uCarryBox * p; if (all(lessThan(abs(b.xyz), vec3(abs(b.w))))) return uCarry * p; }
    ${walkers ? 'vec4 stood; if (walkedClip(p, stood)) return stood;\n    ' : ''}return uReproj * p; }`;
