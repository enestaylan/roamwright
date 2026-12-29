/**
 * What stands beside a falling body: walls and whatever else a walker may not pass through, and other people on their feet. A
 * part that comes into one is put out of it and loses the speed it had into it, so the body slides down it.
 *
 * A world knows its walls from above only and not how high they are, so they stop a body that falls from a height near the ground only,
 * where it cannot be flying over them, and one that falls from its feet or a saddle as far up as it reaches. What the body began in (the top of the wall it fell from) lets it pass until it has come clear of it.
 * People who lie on the ground and horses, standing or lying, are beams (body-beams.js) the body itself is held out of as it steps.
 * Metres and seconds.
 *
 * ```js
 * const around = new FallObstacles({ pushOut: () => null, others: () => [] });
 * ```
 *
 * @level part
 * @need somebody who falls against a wall and slides down it
 * @module
 */
import { gatherBeams } from './body-beams.js';
import { JOINT, JOINTS, THICK } from './body-segments.js';

const WALL_HIGH = 1.3, // metres over the ground up to which a wall is taken to stand for one who comes from above it,
  LOW_FALL = 3, // and up to which it stands for one whose fall began no higher than this: they have flown over nothing
  BODY_REACH = 0.95, // metres from its middle within which all of a body lies
  OUT_BY = 0.045, // metres a part is put out at a time, so that none jumps
  TRUNK = 0.17, // metres: half as wide as somebody who stands,
  TALL = 1.7, // and how high, at full size
  NEAR = 1.3; // metres between two people within which they can touch
const LAID = new Set(['lie', 'prone', 'dead']);

/** Keeps one falling body out of walls and other people. Make one for each figure and begin it again for each fall. */
export class FallObstacles {
  /**
   * @param {object} world
   * @param {function(number, number, number): ?{x: number, z: number}} [world.pushOut] Where a circle of a radius at (x, z) that
   *   meets something solid is free of it, or null where it meets nothing.
   * @param {function(): object[]} [world.others] The people who may stand in the way.
   */
  constructor({ pushOut = null, others = null }) {
    this.pushOut = pushOut;
    this.others = others;
    this.clear = false;
    this.wallHigh = WALL_HIGH;
  }

  /**
   * A new fall: whatever the body is in now lets it out first.
   * @param {number} [from=Infinity] Metres over the ground the body's middle is as it begins.
   */
  begin(from = Infinity) {
    this.clear = false;
    this.wallHigh = from < LOW_FALL ? LOW_FALL : WALL_HIGH;
  }

  /**
   * Tells the body which other bodies are beside it, once a frame, before it moves on.
   * @param {object} a The figure that falls.
   * @param {import('./body-fall.js').BodyFall} body
   * @param {ArrayLike<number>} middle Its middle.
   */
  meetBodies(a, body, middle) {
    body.beamsNear = this.others ? gatherBeams(body.beams, a, this.others(), middle) : 0;
  }

  /**
   * Puts the body out of what it has come into, once a frame.
   * @param {object} a The figure that falls.
   * @param {import('./body-fall.js').BodyFall} body
   * @param {ArrayLike<number>} middle Its middle.
   */
  keepOut(a, body, middle) {
    if (this.pushOut) this.walls(body, middle);
    if (this.others) this.people(a, body, middle);
  }

  /**
   * The body against what is solid beside it.
   * @param {import('./body-fall.js').BodyFall} body
   * @param {ArrayLike<number>} middle Its middle.
   */
  walls(body, middle) {
    const { size, x, floor } = body;
    if (!this.pushOut(middle[0], middle[2], BODY_REACH * size)) {
      this.clear = true;
      return;
    }
    if (!this.clear) {
      this.clear = !this.pushOut(middle[0], middle[2], THICK[JOINT.waist] * size);
      if (!this.clear) return;
    }
    for (let i = 0; i < JOINTS; i++) {
      const j = 3 * i;
      if (body.held[i] || x[j + 1] - floor[i] > this.wallHigh) continue;
      const free = this.pushOut(x[j], x[j + 2], THICK[i] * size);
      if (free) moveOut(body, i, free.x - x[j], free.z - x[j + 2]);
    }
  }

  /**
   * The body against those who stand near.
   * @param {object} a The figure that falls.
   * @param {import('./body-fall.js').BodyFall} body
   * @param {ArrayLike<number>} middle Its middle.
   */
  people(a, body, middle) {
    const others = this.others();
    for (let n = 0; n < others.length; n++) {
      const other = others[n];
      if (
        other === a ||
        !other.active ||
        other.kind !== 'human' ||
        other.space !== a.space ||
        other.mount ||
        other.link ||
        other.falls ||
        LAID.has(other.pose)
      )
        continue;
      if (Math.abs(other.x - middle[0]) > NEAR || Math.abs(other.z - middle[2]) > NEAR) continue;
      const scale = other.group?.scale.y || 1,
        wide = TRUNK * scale;
      for (let i = 0; i < JOINTS; i++) {
        const j = 3 * i,
          dx = body.x[j] - other.x,
          dz = body.x[j + 2] - other.z,
          far = Math.hypot(dx, dz),
          short = wide + THICK[i] * body.size - far;
        if (body.held[i] || short <= 0 || body.x[j + 1] < other.y || body.x[j + 1] > other.y + TALL * scale) continue;
        const k = far > 1e-4 ? short / far : 0;
        moveOut(body, i, dx * k, dz * k);
      }
    }
  }
}

// One part a little way out, and none of its speed back in.
function moveOut(body, i, dx, dz) {
  const far = Math.hypot(dx, dz);
  if (far < 1e-5) return;
  const j = 3 * i,
    nx = dx / far,
    nz = dz / far,
    by = Math.min(far, OUT_BY),
    into = Math.min(0, body.v[j] * nx + body.v[j + 2] * nz);
  body.x[j] += nx * by;
  body.x[j + 2] += nz * by;
  body.v[j] -= into * nx;
  body.v[j + 2] -= into * nz;
}
