/**
 * A gate into what is inside a rock or a wall: whether one who walks or flies has gone in at it, and where one who comes out is set down. It is asked in
 * the gate's own frame, so it may go with a thing that moves.
 *
 * ```js
 * import { createGateInRock } from 'roamwright/motion/visitor/gate-in-rock.js';
 *
 * const gate = createGateInRock({ a: 0, at: [40, 0, 0], y: 0, half: 3, height: 6, depth: 10 });
 * gate.enters(36, 2, 0); // false: he was there already
 * gate.enters(60, 2, 0); // false, and he is outside
 * gate.enters(35, 2, 0); // true: he has come in
 * ```
 *
 * @level part
 * @need a cave's or a gate's mouth that leads to another place, in something that moves or stands still
 * @module
 */

/**
 * Tells who goes in and out.
 *
 * @param {object} gate `a`, the way it faces, radians from +x towards +z; `at`, the middle of its mouth, and `y`, its floor; `half` its width, its `height`
 *   and its `depth`, metres.
 * @param {object} [told]
 * @param {number} [told.deep=4.5] Metres in from the mouth at which one is inside.
 * @param {number} [told.out=9] Metres out from it at which one who leaves is set down.
 * @returns {{ enters: (x: number, y: number, z: number) => boolean, disarm: () => void, before: [number, number, number], facing: number }} `enters` is
 *   asked each frame and says yes once, for one who was outside before; `disarm` holds whoever is in it now to be there already; `before` is where one
 *   who leaves is set down, and `facing` the way out, radians.
 */
export function createGateInRock({ a, at: [x, , z], y, half, height, depth }, { deep = 4.5, out = 9 } = {}) {
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  let armed = true;
  return {
    before: [x + cos * out, y + 3, z + sin * out],
    facing: a,
    disarm: () => (armed = false),
    enters(atX, atY, atZ) {
      const [dx, up, dz] = [atX - x, atY - y, atZ - z],
        inward = -(dx * cos + dz * sin),
        wide = Math.abs(dz * cos - dx * sin),
        within = inward >= deep && inward <= depth + 2 && wide <= half + 0.5 && up >= -1 && up <= height,
        entered = within && armed;
      armed = !within;
      return entered;
    },
  };
}
