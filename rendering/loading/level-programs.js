/**
 * The programs of a scene for a level of quality it is not drawn at yet, linked while the picture goes on at the level it has.
 *
 * Every program of a scene follows from two things that a level decides: whether the picture goes through passes or straight to the page (its
 * colours and its tone are then the material's own work), and whether the sun throws shadows. A level that changes either asks for a second
 * program of every material, and drawn at once the first frame waits for them all: a town's stood still for a second on a free computer and
 * for twelve on a busy one, just where the level went down because frames were late.
 *
 * ```js
 * const warmup = createShaderWarmup({ renderer, scene, camera });
 * const linkLevel = createLevelPrograms({ warmup, scene, camera, sun });
 * await linkLevel({ post: false, shadow: 0 }); // straight to the canvas
 * await linkLevel({ post: true, shadow: 0 }); // post-processing without shadows
 * await linkLevel({ post: true, shadow: 1024 }); // a shadowed scene
 * warmup.dispose(); // when the scene is done
 * ```
 *
 * @level part
 * @need shader programs for a new quality level
 * @module
 */
import * as THREE from 'three';

/** What of a level's figures its programs follow from. @param {{ post?: boolean, shadow?: number }} level @returns {string} The same for two levels drawn by the same programs. */
export const programsOf = ({ post, shadow }) => `${post ? 'passes' : 'page'}:${shadow > 0 ? 'shadows' : 'none'}`;

/**
 * @param {object} o
 * @param {object} o.warmup What `createShaderWarmup` gave.
 * @param {THREE.Scene} o.scene
 * @param {THREE.Camera} o.camera
 * @param {THREE.DirectionalLight} o.sun
 * @returns {(level: { post?: boolean, shadow?: number }, signal?: AbortSignal) => Promise<void>} Kept once every program of the scene for such a level has linked; an
 *   aborted `signal` stops the asking for more.
 */
export function createLevelPrograms({ warmup, scene, camera, sun }) {
  const passes = new THREE.WebGLRenderTarget(1, 1); // any target: a program is not another one for its size
  return async function link({ post, shadow }, signal) {
    const casts = shadow > 0,
      // the sun is the level's only while the programs are asked for, so that no frame between two slices shows it
      as = work => {
        const was = sun.castShadow;
        sun.castShadow = casts;
        try {
          return work();
        } finally {
          sun.castShadow = was;
        }
      };
    await Promise.all([
      warmup.compiledPaced(scene, camera, scene, post ? passes : null, { as, signal }),
      casts && warmup.warmShadowPass(scene, { signal }),
    ]);
  };
}
