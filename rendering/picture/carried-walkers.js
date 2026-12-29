/**
 * Whoever walks near the lens, for temporal anti-aliasing (`taa.js`): each of their points is looked up in the last frame's picture where they were a step before, so that a hem, an arm or a shoulder is
 * as smooth on somebody who walks past as on somebody who stands. What a limb does beside that is smoothed within the frame, along the edge (`alongEdge`).
 *
 * @level part
 * @module
 */
import * as THREE from 'three';

const MOST = 20, // as many as each pixel is asked about
  ROUND = 0.62, // metres about their middle which are theirs: a stride and a swung arm
  FLOOR = 0.02, // metres over their ground, under which it is the ground
  FAR = 30, // metres before the lens, past which nobody is asked about
  LEAP = 0.6; // metres in a frame, past which somebody was not walking but set down

/**
 * @returns {{ carry: (groups: Iterable<{ list: object[] }>) => void, follow: (viewProj: THREE.Matrix4, lastViewProj: THREE.Matrix4) => boolean, uniforms: object }} `carry` is told, before each frame is drawn, who is where in it
 *   (`createNearWalkers`); `follow`, with the lens's matrices of this frame and the last, sets the uniforms and returns whether anybody moved.
 */
export function createCarriedWalkers() {
  const uniforms = {
      uWalkers: { value: 0 },
      uWalkAt: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) }, // where they stand, and how high they are
      uWalkBy: { value: Array.from({ length: MOST }, () => new THREE.Vector3()) }, // how far they came since the last frame
      uFromClip: { value: new THREE.Matrix4() },
      uLastClip: { value: new THREE.Matrix4() },
    },
    stood = new WeakMap(); // where each was in the frame before
  let frame = 0,
    isTold = false; // whether anybody said who walks since the last frame was drawn: a step is taken once, however many frames are drawn after it

  function carry(groups) {
    let count = 0;
    frame++;
    isTold = true;
    for (const { list } of groups)
      for (const { key, x, y, z, high } of list) {
        const was = stood.get(key);
        if (was?.frame === frame - 1 && count < MOST) {
          const by = uniforms.uWalkBy.value[count].set(x - was.x, y - was.y, z - was.z),
            far = by.length();
          if (far > 1e-4 && far < LEAP) uniforms.uWalkAt.value[count++].set(x, y, z, high);
        }
        if (was) Object.assign(was, { x, y, z, frame });
        else stood.set(key, { x, y, z, frame });
      }
    uniforms.uWalkers.value = count;
  }
  function follow(viewProj, lastViewProj) {
    if (!isTold) uniforms.uWalkers.value = 0;
    isTold = false;
    if (!uniforms.uWalkers.value) return false;
    uniforms.uFromClip.value.copy(viewProj).invert();
    uniforms.uLastClip.value.copy(lastViewProj);
    return true;
  }
  return { carry, follow, uniforms };
}

/** The final pass's part: `walkedClip(p, q)` puts a point of this frame's clip space into `q` where it stood in the last frame's, and is true, if it is somebody's who walks. */
export const WALKERS_FS = `uniform int uWalkers; uniform vec4 uWalkAt[${MOST}]; uniform vec3 uWalkBy[${MOST}]; uniform mat4 uFromClip, uLastClip; float walked = 0.0;
  bool walkedClip(vec4 p, out vec4 q){
    q = p;
    if (uWalkers == 0) return false;
    vec4 w = uFromClip * p; if (w.w < ${(1 / FAR).toFixed(3)}) return false;
    vec3 at = w.xyz / w.w;
    for (int i = 0; i < ${MOST}; i++) {
      if (i >= uWalkers) break;
      vec3 d = at - uWalkAt[i].xyz;
      if (dot(d.xz, d.xz) > ${(ROUND * ROUND).toFixed(4)} || d.y < ${FLOOR.toFixed(3)} || d.y > uWalkAt[i].w) continue;
      q = uLastClip * vec4(w.xyz - uWalkBy[i] * w.w, w.w); walked = 1.0; return true;
    }
    return false; }`;
