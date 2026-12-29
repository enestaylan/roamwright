/**
 * What is about to be shown is drawn a few frames with no size, in every pass. A program that is built and linked is not all a card
 * needs: it also fits it to what it draws into, and does so as it first draws, which holds that frame up for some tenths of a second.
 *
 * ```js
 * const unseen = createUnseenDraws(scene);
 * const ready = unseen.draw(new THREE.InstancedMesh(geometry, material, 4)); // done after a few frames
 * unseen.step(); // each frame, before it is drawn
 * ```
 *
 * @level part
 * @need a thing that must not make the picture stutter the first time it is seen
 * @module
 */
import * as THREE from 'three';
import { LINKED } from './newcomers.js';
import { createShaderWarmup } from './shader-warmup.js';

const FRAMES = 3;

/**
 * Makes what draws meshes unseen.
 *
 * @param {THREE.Object3D} parent Where they are drawn: in the scene that is shown.
 * @returns {{ draw: (mesh: THREE.InstancedMesh, tinted?: boolean) => Promise<void>, step: () => boolean }} `draw` has a mesh drawn, which itself
 *   need not be in the scene, and says when that is done (`tinted`: its copies have a colour each, which is another program). `step` is called once a frame before the scene is drawn; true while any are drawn in it, for which
 *   shadows must be drawn anew too.
 */
export function createUnseenDraws(parent) {
  const waiting = new Set();

  function draw({ geometry, material, customDepthMaterial, customDistanceMaterial, castShadow, receiveShadow }, tinted = true) {
    const mesh = new THREE.InstancedMesh(geometry, material, 1);
    mesh.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0));
    if (tinted) mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    Object.assign(mesh, { customDepthMaterial, customDistanceMaterial, castShadow, receiveShadow, frustumCulled: false });
    mesh.name = 'unseen';
    mesh.userData[LINKED] = true; // it is drawn for the drawing's sake, now
    parent.add(mesh);
    return new Promise(done => waiting.add({ mesh, done, left: FRAMES }));
  }

  function step() {
    for (const one of waiting) {
      if (one.left-- > 0) continue;
      waiting.delete(one);
      parent.remove(one.mesh);
      one.mesh.dispose(); // (its own matrix and colour: the body and the materials are another's)
      one.done();
    }
    return waiting.size > 0;
  }

  return { draw, step };
}

/**
 * Has the card ready for what a picture is about to show for the first time: its programs are linked beside the page's own work, and then it is
 * drawn unseen.
 *
 * @param {object} o
 * @param {THREE.WebGLRenderer} o.renderer
 * @param {THREE.Scene} o.scene The scene it will be shown in, drawn into a target and not straight to the page.
 * @param {THREE.Camera} o.camera
 * @param {THREE.Object3D} o.parent Where in the scene it is drawn unseen.
 * @returns {{ compiled: (root: THREE.Object3D) => Promise<unknown>, draw: (mesh: THREE.InstancedMesh, tinted?: boolean) => Promise<void>, step: () => boolean }}
 *   `compiled` links the programs of all under a root; `draw` does that and has the mesh drawn; `step` as `createUnseenDraws`'s.
 */
export function createFirstDraws({ renderer, scene, camera, parent }) {
  const warmup = createShaderWarmup({ renderer, scene, camera }),
    into = new THREE.WebGLRenderTarget(1, 1), // for a target of its own the card builds its shaders otherwise than for the page
    unseen = createUnseenDraws(parent),
    compiled = root => Promise.all([warmup.compiledPaced(root, camera, scene, into), warmup.warmShadowPass(root)]);
  return {
    compiled,
    async draw(mesh, tinted) {
      await compiled(mesh);
      await unseen.draw(mesh, tinted);
    },
    step: unseen.step,
  };
}
