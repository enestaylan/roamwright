/**
 * What a walker's own height does when the ground drops away: a true fall, whatever its height, and legs that take it up. A step
 * down is the same fall, caught before it ends; a ledge leaves the walker in the air with the speed they had; and the speed they
 * meet the ground with goes on into knees that give and come up again, so that the eye never stops dead. Metres, seconds.
 *
 * @level world
 * @module
 */

import { BODY_TERMINAL, GRAVITY } from '../physics/free-fall.js';
import { wander } from '../bodies/wander.js';

const CATCH = 14, // how fast the legs reach down to a lower step, 1/s
  SLACK = 1.25, // ground that falls away by this many times the steepest walk is a step and no slope
  LEAST_STEP = 0.02, // metres: less is only rough ground
  KNEES = 9, // how fast knees give under a light landing, 1/s
  GIVES = 0.5, // of the eye's height, the furthest a landing takes it down
  RISES = { light: 7, deep: 3.5 }, // how fast they come up again from a small give and from the deepest, 1/s
  NOD = 0.14, // radians the view bows for each metre the knees give
  BUFFET = { by: 0.012, every: 0.22 }, // radians the air shakes the view at full speed, and seconds from one turn to the next
  STRIDE_EASE = 9; // how fast the sway of a stride comes and goes, 1/s

/**
 * The vertical speed of a body in the air a while later, with the drag of the air. Upward is positive.
 * @param {number} speed Metres a second now.
 * @param {number} seconds How much later.
 * @param {number} [gravity=GRAVITY] Metres a second squared.
 * @param {number} [terminal=BODY_TERMINAL] Metres a second at which the drag holds its weight.
 * @returns {number} Metres a second then.
 */
export function fallingOn(speed, seconds, gravity = GRAVITY, terminal = BODY_TERMINAL) {
  const drag = speed < 0 ? (speed / terminal) ** 2 : 0;
  return Math.max(Math.min(speed, -terminal), speed - gravity * (1 - drag) * seconds);
}

/**
 * The height a walker has still to come down, and the give of their knees.
 * @param {object} options - `eye`: metres from the feet to the eye; `gravity`, `terminal`; `steepest`: the steepest walkable slope.
 */
export function createWalkerDrop({ eye, gravity = GRAVITY, terminal = BODY_TERMINAL, steepest = 1 }) {
  const drop = {
    over: 0, // metres above the ground the feet are to come down to
    sunk: 0, // metres the knees have given
    giving: 0, // the speed of it, downward
    stride: 0, // how much of a stride's sway shows, 0 to 1
    clock: 0,
    rate: KNEES, // how fast the knees go now, 1/s
    airborne: 0, // metres a second of a fall through the air, 0 on the ground

    /** Forget every fall: the walker has been put somewhere. */
    reset() {
      this.over = this.sunk = this.giving = this.airborne = 0;
    },

    /** The ground went from one height to another over a pace of `length`. A step down leaves the feet above it. */
    groundMoved(change, length) {
      if (change < -(length * steepest * SLACK + LEAST_STEP)) this.over -= change;
      else if (change > 0) this.over = Math.max(0, this.over - change);
    },

    /** Legs reach down over what is left of a step, never faster than a fall. Returns the new vertical speed. */
    reachDown(speed, seconds) {
      if (this.over === 0) return 0;
      const pull = Math.max(-gravity, -2 * CATCH * speed - CATCH * CATCH * this.over),
        next = speed + pull * seconds;
      this.over += ((speed + next) / 2) * seconds;
      if (this.over > 0.0005) return next;
      this.over = 0;
      this.land(-next);
      return 0;
    },

    /** The feet meet the ground at `speed`, downward. */
    land(speed) {
      if (speed <= this.giving) return;
      this.giving = speed;
      this.rate = Math.max(KNEES, speed / (GIVES * eye * Math.E)); // so that they give no further than that
    },

    /** The knees, the shaking air and the stride's sway, `seconds` on. */
    update(seconds, falling, striding) {
      this.clock += seconds;
      this.airborne = falling;
      this.stride += ((striding ? 1 : 0) - this.stride) * (1 - Math.exp(-STRIDE_EASE * seconds));
      if (this.sunk === 0 && this.giving === 0) return;
      // a spring that is damped just enough not to swing, worked out exactly, so that no frame is too long for it
      const { rate } = this,
        down = this.giving > 0,
        deepest = GIVES * eye,
        pull = this.giving + rate * this.sunk,
        fades = Math.exp(-rate * seconds);
      this.sunk = Math.min(deepest, (this.sunk + pull * seconds) * fades);
      this.giving = (this.giving - rate * pull * seconds) * fades;
      if (down && this.giving <= 0) this.rate = RISES.light + (RISES.deep - RISES.light) * (this.sunk / deepest);
      if (this.sunk < 0.0005 && Math.abs(this.giving) < 0.005) this.sunk = this.giving = 0;
    },

    /** Lay the fall over a camera that stands at the eye. */
    applyTo(camera) {
      camera.position.y -= this.sunk;
      camera.rotation.x -= NOD * this.sunk * Math.cos(camera.rotation.x); // one who looks straight down goes no further round
      if (this.airborne <= 0) return;
      const shake = BUFFET.by * (this.airborne / terminal) ** 2;
      camera.rotation.x += shake * wander(this.clock, 1, BUFFET.every);
      camera.rotation.y += shake * wander(this.clock, 2, BUFFET.every);
      camera.rotation.z += shake * wander(this.clock, 3, BUFFET.every);
    },
  };
  return drop;
}
