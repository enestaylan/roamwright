/**
 * The hawsers a ship is made fast by: each from a bollard, which stands still, to a place on her rail, which rides and rolls with her. They
 * are drawn anew as she moves, and not at all from so far off that nobody sees a rope.
 *
 * ```js
 * import { Matrix4 } from 'three';
 * import { createMooringLines } from 'roamwright/rendering/ships/mooring-lines.js';
 *
 * const lines = createMooringLines(scene, { leads: [{ from: [12, 2.8, 7.4], to: [2.1, 3.2, -9] }], name: 'The Gull' });
 * lines.update(new Matrix4(), camera.position); // each frame, with where she rides
 * ```
 *
 * @level part
 * @need the ropes a ship, a boat or a balloon is tied up by, which follow it as it rides
 * @module
 */
import { Vector3 } from 'three';
import { createTiedRope } from '../people/tied-rope.js';
import { C } from '../../geometry/builder/primitives.js';
import { isInReach } from '../../math/numbers/kept-in-reach.js';

/**
 * @param {import('three').Object3D} parent What they are drawn in.
 * @param {object} told
 * @param {{ from: number[], to: number[] }[]} told.leads Each hawser: `from`, where it is made fast ashore, in the parent's metres, and `to`,
 *   where aboard, in the ship's own.
 * @param {number} [told.radius=0.05] The rope's, metres.
 * @param {number} [told.slack=1.006] How much longer it is than the way it spans, times.
 * @param {number} [told.colour=0xa08760]
 * @param {number} [told.seen=205] How far off they are drawn, metres from the first bollard, level.
 * @param {string} [told.name] Hers, for the ropes' own.
 * @param {number} [told.sides=5] Points round a rope.
 * @returns {{ ropes: import('three').Object3D[], update: (matrix: import('three').Matrix4, eye: { x: number, z: number }) => void }} `update` lays
 *   them to where she rides now.
 */
export function createMooringLines(
  parent,
  { leads, radius = 0.05, slack = 1.006, colour = 0xa08760, seen = 205, name = 'Ship', sides = 5 },
) {
  const lines = leads.map(({ from, to }) => {
    const rope = createTiedRope({ most: 2, radius, spanSegments: 8, radialSegments: sides, slack, extraLength: 0.015, colour: C(colour) }),
      end = new Vector3();
    rope.name = name + ' hawser';
    rope.userData.tie([new Vector3(...from), end]);
    parent.add(rope);
    return { rope, aboard: new Vector3(...to), end };
  });
  const [x, , z] = leads[0]?.from ?? [0, 0, 0];
  let near = false;
  return {
    ropes: lines.map(line => line.rope),
    update(matrix, eye) {
      near = isInReach(near, Math.hypot(eye.x - x, eye.z - z), seen);
      for (let i = 0; i < lines.length; i++) {
        const { rope, aboard, end } = lines[i];
        rope.visible = near;
        if (!near) continue;
        end.copy(aboard).applyMatrix4(matrix);
        rope.userData.tick();
      }
    },
  };
}
