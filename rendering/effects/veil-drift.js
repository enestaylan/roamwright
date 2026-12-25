/**
 * Something that hangs behind glass, in water or in still air and is never quite at rest: it drifts to and fro along one line, two slow swings that never
 * meet, and rises and sinks a little.
 *
 * ```js
 * import * as THREE from 'three';
 * import { veilDrift } from 'roamwright/rendering/effects/veil-drift.js';
 *
 * const veil = new THREE.Object3D();
 * const drift = veilDrift(veil, { angle: Math.PI / 4, far: 0.6 });
 * drift(1 / 60); // each frame, with its seconds
 * ```
 *
 * @level part
 * @need a shape that stirs behind dark glass, a hanging cloth in a drowned room
 * @module
 */

/**
 * Lets a thing drift about the place where it hangs.
 *
 * @param {import('three').Object3D} thing What drifts; its matrix is written here.
 * @param {object} [options]
 * @param {number} [options.angle=0] The line it drifts along, radians from +z towards +x.
 * @param {number} [options.far=1.45] Metres it strays from its place at most.
 * @param {number} [options.lift=0.14] Metres it rises and sinks.
 * @param {number} [options.pace=1] How fast: 1, thirteen seconds to and fro.
 * @returns {(seconds: number) => void} Moves it on by a frame.
 */
export function veilDrift(thing, { angle = 0, far = 1.45, lift = 0.14, pace = 1 } = {}) {
  const home = thing.position.clone(),
    along = [Math.sin(angle), Math.cos(angle)];
  let time = 0;
  return seconds => {
    time += seconds * pace;
    const out = far * (0.786 * Math.sin(time * 0.49) + 0.214 * Math.sin(time * 1.4));
    thing.position.set(home.x + out * along[0], home.y + lift * Math.sin(time), home.z + out * along[1]);
    thing.updateMatrix();
  };
}
