/**
 * All that a world's first picture is drawn with, linked before it is drawn: what stands in the scene, its shadows, the passes over the picture, the
 * mask its shafts of light are cast from and the names over it. `createWorld` asks for it twice: as soon as all is built, while textures and trees
 * are still on their way from the workers, and again when they are there; what is linked by then costs nothing the second time.
 *
 * ```js
 * const options = { renderer, scene, camera, make: createShaderWarmup };
 * const plain = createWorldWarmup(options);
 * await plain.all(); // a landscape drawn straight to the screen
 * plain.dispose();
 * const lit = createWorldWarmup({ ...options, picture }); // a street with shafts of light and names over the shops
 * await lit.all();
 * const shop = new THREE.Mesh(geometry, material); // a single object added to the scene later
 * scene.add(shop);
 * await lit.link(shop);
 * lit.dispose();
 * ```
 *
 * @level part
 * @need no shader is made in the middle of a world's first picture
 * @module
 */
import { createLevelPrograms } from '../loading/level-programs.js';
import { createFirstUse } from '../../runtime/loading/first-use.js';

/**
 * @param {object} o
 * @param {import('three').WebGLRenderer} o.renderer The renderer.
 * @param {import('three').Scene} o.scene The world.
 * @param {import('three').Camera} o.camera The viewer's.
 * @param {ReturnType<typeof import('./world-picture.js').createWorldPicture> | null} [o.picture] The picture and its passes, where the world has one.
 * @param {typeof import('../loading/shader-warmup.js').createShaderWarmup} o.make Makes what compiles.
 * @returns {{ link: (those: import('three').Object3D) => Promise<unknown>, all: () => Promise<unknown>,
 *   levels: (sun: import('three').DirectionalLight) => ReturnType<typeof createLevelPrograms>, dispose: () => void }} `link` has the programs of some
 *   things linked, with their shadows; `all` those of everything there is. Both promise when the card has done so.
 *   `levels` makes a function that prepares a new quality level with the same compiler.
 */
export function createWorldWarmup({ renderer, scene, camera, picture = null, make }) {
  // a program's first use asks the card for all its uniforms: as each has linked, not all in the first frame
  const { useProgram } = createFirstUse({ renderer }),
    warmup = make({ renderer, scene, camera, useProgram, ...(picture && { postMaterials: picture.materials }) });
  const link = those =>
      Promise.all([
        warmup.compiledPaced(those, camera, scene, picture?.post.on ? picture.post.sceneRT : null),
        warmup.warmShadowPass(those),
      ]),
    linkScene = (root, into) => root?.children.length && warmup.compiledPaced(root, camera, root, into);
  return {
    link,
    all: () =>
      Promise.all([
        link(scene),
        picture && warmup.warmPostPasses(),
        picture?.post.on && linkScene(picture.post.maskScene, picture.post.maskRT),
        // the names over the picture are drawn last, straight to the page
        linkScene(picture?.pipeline?.overlay, null),
      ]),
    levels: sun => createLevelPrograms({ warmup, scene, camera, sun }),
    dispose: () => warmup.dispose(),
  };
}
