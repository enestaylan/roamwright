/**
 * What a first picture will be drawn with, made by the card while the page still builds what is drawn. A card links a program in some tenths of a
 * second and then, as it first draws with it, fits it to what it draws into, which for a large shader takes as long again. Both go on beside the
 * page's own work. So a material that is known before its things are is best sent ahead on a stand-in: one triangle with the same kinds of corners.
 *
 * ```js
 * const slab = material => new THREE.Mesh(new THREE.PlaneGeometry(), material);
 * const wall = new THREE.MeshStandardMaterial();
 * const glass = new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.7 });
 * const lacquer = new THREE.MeshPhysicalMaterial({ clearcoat: 1 });
 * // A plain wall, a shop window in the same target as its street, or a vehicle that might already be in view.
 * await drawAhead({ renderer, scene, camera, things: [slab(wall)] });
 * await drawAhead({ renderer, scene, camera, things: [slab(glass)], into: renderer.getRenderTarget() });
 * const before = renderer.info.render.frame;
 * await drawAhead({ renderer, scene, camera, things: [slab(lacquer)], isLate: () => renderer.info.render.frame !== before });
 * ```
 *
 * @level part
 * @need the first picture comes sooner, for the card makes its largest shaders while the page is still building
 * @module
 */
import * as THREE from 'three';
import { createFirstUse } from '../../runtime/loading/first-use.js';
import { createShaderWarmup } from './shader-warmup.js';
import { createPipelineWarmup } from './warm-pipelines.js';

/**
 * Has the card link what some things are drawn with, and draw each of them into one pixel that nobody sees.
 *
 * @param {object} o
 * @param {THREE.WebGLRenderer} o.renderer The renderer.
 * @param {THREE.Scene} o.scene What the picture is of. Its lights and its fog must be there already, for a program is made for those.
 * @param {THREE.Camera} o.camera The viewer's.
 * @param {THREE.Object3D[]} o.things One mesh for each material, and for each way its shadow falls (`castShadow`, `receiveShadow`): the least of its
 *   kind, never seen itself. Their geometry is let go afterwards, their materials are yours.
 * @param {THREE.WebGLRenderTarget | null} [o.into=null] What the picture is drawn into; null for the page itself.
 * @param {() => boolean} [o.isLate] True once the picture has been drawn: then the things are not drawn any more, for it has done so.
 * @returns {Promise<number>} How many draws the card was given, once it has done them; 0 where it was too late.
 */
export async function drawAhead({ renderer, scene, camera, things, into = null, isLate = () => false }) {
  const unseen = new THREE.Group(),
    { useProgram } = createFirstUse({ renderer }),
    warmup = createShaderWarmup({ renderer, scene, camera, useProgram }),
    pipelines = createPipelineWarmup({ renderer, scene, camera, useProgram, target: () => into });
  unseen.name = 'drawn ahead';
  unseen.visible = false;
  unseen.add(...things);
  scene.add(unseen);
  try {
    // all at once, for the page is about to be busy
    await Promise.all([
      warmup.compiledPaced(unseen, camera, scene, into, { budgetMs: Infinity }),
      warmup.warmShadowPass(unseen, { waitForPoint: false }),
    ]);
    return isLate() ? 0 : await pipelines.drawNow([unseen]);
  } finally {
    scene.remove(unseen);
    for (const { geometry } of things) geometry.dispose();
    warmup.dispose();
    pipelines.dispose();
  }
}
