/**
 * The street as its wet ground mirrors it: the engine's flat mirror (`planar-reflection.js`) laid at the level of the road, for the
 * material of a town of today.
 *
 * ```js
 * const uniforms = cityUniforms(),
 *   bounds = quarterBounds(planQuarter({ seed: 7 }).plan),
 *   mirror = createWetStreetMirror({ renderer, scene, camera, uniforms, bounds });
 * mirror.draw(0, true, 0); // before each frame: the road's height, whether it is wet, and the frame's number
 * ```
 *
 * @level world
 * @need a wet street that mirrors the town over it
 * @module
 */

import * as THREE from 'three';
import { WET_GROUND_READS } from './city-material.js';
import { createPlanarReflection } from '../mirrors/planar-reflection.js';
import { squaresOver } from '../mirrors/planar-reflection-options.js';

const CELL = 24; // metres a side of the squares the mirror asks whether the ground shows in

/**
 * Makes the mirror.
 *
 * @param {object} o
 * @param {THREE.WebGLRenderer} o.renderer The renderer.
 * @param {THREE.Scene} o.scene The scene.
 * @param {THREE.Camera} o.camera The viewer's camera.
 * @param {ReturnType<typeof import('./city-material.js').cityUniforms>} o.uniforms What the town's surfaces share: the mirror is written
 *   to it.
 * @param {import('../../geometry/towns/city-skyline.js').QuarterBounds} o.bounds Where the quarter ends (`quarterBounds`): only what its ground can
 *   show is drawn.
 * @param {number} [o.scale=0.4] The picture's size as a share of the screen's, each way.
 * @param {number} [o.widest=1152] The most pixels it is wide: the film of water draws what it mirrors out and ripples it, and a finer picture
 *   under it shows nothing more on a larger screen.
 * @returns {{ draw: (level: number, on: boolean, frame: number) => void, size: () => void, dispose: () => void }} `draw`, before each frame:
 *   `level`, the road's height in metres near the viewer; `on`, whether the ground is wet and the viewer near enough to see it. `size`, when
 *   the screen's size has changed.
 */
export function createWetStreetMirror({ renderer, scene, camera, uniforms, bounds: { x0, x1, back, edge }, scale = 0.4, widest = 1152 }) {
  const size = new THREE.Vector2(),
    dry = uniforms.uMirror.value,
    pass = createPlanarReflection({
      renderer,
      scene,
      camera,
      scale,
      drawnSize() {
        renderer.getDrawingBufferSize(size);
        return size.multiplyScalar(Math.min(1, widest / (size.x * scale))).toArray();
      },
      waterCells: () => squaresOver({ x0, x1, z0: back, z1: edge }, CELL),
      cellSize: CELL,
      ...WET_GROUND_READS,
    }),
    own = { uReflOn: { value: 0 }, uRefl: { value: null }, uReflM: uniforms.uMirrorAt, uReflPart: { value: new THREE.Vector4() } };
  return {
    draw(level, on, frame) {
      // the pass draws the walls with the material that reads the mirror: it must not read the picture being drawn
      uniforms.uMirror.value = dry;
      uniforms.uMirrorOn.value = 0;
      if (!on) return;
      uniforms.uPlain.value = 1;
      pass.renderPlane(own, level, 1, false, frame);
      uniforms.uPlain.value = 0;
      if (!own.uRefl.value) return;
      uniforms.uMirror.value = own.uRefl.value;
      uniforms.uMirrorOn.value = 1;
    },
    size: pass.sizeMirror,
    dispose: () => pass.dispose(),
  };
}
