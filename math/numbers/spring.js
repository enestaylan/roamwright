/**
 * A number that goes after another without a jump and without overshooting: a spring damped just enough, worked out exactly, so that it goes the same way at any frame rate.
 *
 * ```js
 * const lean = createSpring();
 * lean.towards(0.5, 6, 1 / 60); // a little nearer to 0.5; `lean.at` is where it is, `lean.speed` how fast it goes
 * ```
 *
 * @level matter
 * @need a number that follows another smoothly, at any frame rate
 * @module
 */

/**
 * @param {number} [start=0] Where it begins, at rest.
 * @returns {{ at: number, speed: number, towards: (goal: number, rate: number, seconds: number, goalSpeed?: number) => number, set: (at: number, speed?: number) => void }}
 *   `towards` takes it on after `goal`, which itself goes at `goalSpeed`; `rate` is how quickly it follows, a second (at 6 most of a step is made in half a second).
 *   `set` puts it somewhere at once.
 */
export function createSpring(start = 0) {
  return {
    at: start,
    speed: 0,
    towards(goal, rate, seconds, goalSpeed = 0) {
      const kept = Math.exp(-rate * seconds),
        off = this.at - (goal - goalSpeed * seconds),
        gone = this.speed - goalSpeed,
        pull = (gone + rate * off) * seconds;
      this.at = goal + (off + pull) * kept;
      this.speed = goalSpeed + (gone - rate * pull) * kept;
      return this.at;
    },
    set(at, speed = 0) {
      this.at = at;
      this.speed = speed;
    },
  };
}
