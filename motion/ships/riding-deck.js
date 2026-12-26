/**
 * The deck of something that rides, as one walks on it: a ship at her berth, a raft, a lift, the howdah of a beast. Whoever stands there goes
 * up, down and over with it. Told where it is now and how high its floors are in its own frame, it says how high they are in the world.
 *
 * ```js
 * import { Matrix4 } from 'three';
 *
 * const matrix = new Matrix4(); // where she rides, set each frame
 * const deck = createRidingDeck(matrix, { half: [2.4, 14], heightAt: (x, z) => (z < -9 ? 3.1 : 1.8) }); // her forecastle and her waist
 * deck(1.2, -10); // metres, or -Infinity beside her
 * ```
 *
 * @level part
 * @need the height of a ship's deck, a raft or a platform under somebody's feet while it rides and rolls
 * @module
 */
import { Matrix4, Vector3 } from 'three';

/**
 * @param {Matrix4} matrix Where it is, kept by whoever moves it: its own frame, y up, in the world.
 * @param {object} deck
 * @param {(x: number, z: number) => number} deck.heightAt The height of its floor in its own frame, metres; -Infinity where there is none.
 * @param {number[]} [deck.half=[Infinity, Infinity]] Half its breadth and half its length in that frame: beyond them there is none.
 * @param {number} [deck.level=0] About how high its floor is there: a place of the world is looked up as if it lay so high.
 * @returns {(x: number, z: number) => number} The height of the floor over a place of the world, metres; -Infinity where there is none.
 */
export function createRidingDeck(matrix, { heightAt, half: [across, along] = [Infinity, Infinity], level = 0 }) {
  const point = new Vector3(),
    inverse = new Matrix4(),
    at = matrix.elements,
    reach = Math.hypot(across, along);
  return (x, z) => {
    if (Math.abs(x - at[12]) > reach || Math.abs(z - at[14]) > reach) return -Infinity;
    point.set(x, at[13] + level, z).applyMatrix4(inverse.copy(matrix).invert());
    if (Math.abs(point.x) > across || Math.abs(point.z) > along) return -Infinity;
    point.y = heightAt(point.x, point.z);
    return Number.isFinite(point.y) ? point.applyMatrix4(matrix).y : -Infinity;
  };
}
