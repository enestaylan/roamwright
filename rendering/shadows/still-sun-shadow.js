/**
 * The sun's shadow of a town that stands still with people and vehicles moving in it: the shadow of what stands is drawn once and
 * kept, and each frame only what moves is drawn over a copy of it.
 *
 * ```js
 * const sun = new THREE.DirectionalLight(),
 *   shadows = createStillSunShadow(renderer, sun);
 * shadows.moves(barrier); // told once of each thing that moves
 * shadows.begin(); // each frame, before anything is drawn
 * ```
 *
 * @level world
 * @need a sun's shadow drawn once for what stands, and each frame for what moves
 * @module
 */

import * as THREE from 'three';
import { RENDER_LAYERS } from '../gpu/context.js';

// Where every point falls outside the shadow's map, so that a surface takes it for lit without reading the map.
const OUTSIDE = new THREE.Matrix4().set(0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 1);

/**
 * Takes over the shadow of one directional light. The renderer's `shadowMap.autoUpdate` is to be off: setting its `needsUpdate` then means that what stands, or the light, has
 * changed.
 *
 * @param {THREE.WebGLRenderer} renderer The renderer.
 * @param {THREE.DirectionalLight} light The light; the only one with a shadow.
 * @returns {{ moves: (object: THREE.Object3D) => void, begin: () => void, cloud: (on: boolean) => void, dispose: () => void }} `moves` tells of a mesh that moves;
 *   `begin`, once a frame before anything is drawn, has the moving shadows drawn anew with the next picture; `cloud`, when the hour changes, tells whether the sun stands behind
 *   closed cloud: it then casts no shadow, and none is drawn or read. No program is built anew for it.
 */
export function createStillSunShadow(renderer, light) {
  const { shadowMap } = renderer,
    draw = shadowMap.render,
    movers = [],
    casting = [],
    view = new THREE.Camera();
  view.layers.set(RENDER_LAYERS.movingCasters);
  let kept = null,
    due = false,
    clouded = false;

  // Another target of the very same make, to hold the shadow of what stands.
  function holder({ width, height, depthTexture }) {
    const target = new THREE.WebGLRenderTarget(width, height),
      depth = new THREE.DepthTexture(width, height, depthTexture.type);
    for (const name of ['format', 'compareFunction', 'minFilter', 'magFilter']) depth[name] = depthTexture[name];
    target.depthTexture = depth;
    renderer.initRenderTarget(target);
    return target;
  }

  function copy(from, to) {
    const gl = renderer.getContext(),
      bufferOf = target => renderer.properties.get(target).__webglFramebuffer,
      { width, height } = from;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, bufferOf(from));
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, bufferOf(to));
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  }

  function drawStill(lights, scene, camera) {
    casting.length = 0;
    for (const mover of movers) {
      casting.push(mover.castShadow);
      mover.castShadow = false;
    }
    shadowMap.needsUpdate = true;
    draw.call(shadowMap, lights, scene, camera);
    movers.forEach((mover, i) => (mover.castShadow = casting[i]));
    const { map } = light.shadow;
    if (kept && (kept.width !== map.width || kept.height !== map.height)) {
      kept.dispose();
      kept = null;
    }
    const target = renderer.getRenderTarget();
    kept ??= holder(map);
    renderer.setRenderTarget(map);
    copy(map, kept);
    renderer.getContext().bindFramebuffer(renderer.getContext().FRAMEBUFFER, renderer.properties.get(map).__webglFramebuffer);
    renderer.setRenderTarget(target);
  }

  const clear = renderer.clear;
  // in the place of clearing the map: what stands is there already
  const lay = () => {
    const gl = renderer.getContext(),
      { map } = light.shadow;
    copy(kept, map);
    gl.bindFramebuffer(gl.FRAMEBUFFER, renderer.properties.get(map).__webglFramebuffer);
  };

  shadowMap.render = function (lights, scene, camera) {
    if (!shadowMap.enabled || lights.length !== 1 || lights[0] !== light) return draw.call(shadowMap, lights, scene, camera);
    if (clouded && kept) {
      shadowMap.needsUpdate = false;
      light.shadow.matrix.copy(OUTSIDE);
      return undefined;
    }
    if (shadowMap.needsUpdate || !kept) {
      drawStill(lights, scene, camera);
      due = true;
    }
    if (!due) return undefined;
    due = false;
    renderer.clear = lay;
    shadowMap.needsUpdate = true;
    try {
      draw.call(shadowMap, lights, scene, view);
    } finally {
      renderer.clear = clear;
    }
    return undefined;
  };

  return {
    moves(object) {
      object.traverse(part => {
        if (!part.isMesh || movers.includes(part)) return;
        part.layers.enable(RENDER_LAYERS.movingCasters);
        movers.push(part);
      });
    },
    begin() {
      due = true;
    },
    cloud(on) {
      if (on === clouded) return;
      clouded = on;
      // the light may have moved on meanwhile, and its matrix is to be worked out again
      if (!on) shadowMap.needsUpdate = true;
    },
    dispose() {
      shadowMap.render = draw;
      kept?.dispose();
      kept = null;
      for (const mover of movers) mover.layers.disable(RENDER_LAYERS.movingCasters);
      movers.length = 0;
    },
  };
}
