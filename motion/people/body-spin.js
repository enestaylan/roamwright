/**
 * A body's middle, and the turn it has about it (body-fall.js): in the air no limb, however it works, gives it one or takes one from it.
 *
 * @level part
 * @module
 */
import { JOINTS, MASS } from './body-segments.js';
import { BodyJoints } from './body-joints.js';

const STILL = [0, 0, 0],
  _middle = [0, 0, 0],
  _turn = [0, 0, 0],
  _before = new Float64Array(3 * JOINTS),
  _shift = new Float64Array(3 * JOINTS),
  _speed = [0, 0, 0],
  _heavy = [0, 0, 0, 0, 0, 0];

/** The spin about x, y and z that `BodySpin.spin` found last. */
export const spun = [0, 0, 0];

/** The joints of a body that turns about its middle. */
export class BodySpin extends BodyJoints {
  /**
   * The body's middle, or its mean speed (`of` = this.v), into `out`.
   *
   * @returns {ArrayLike<number>} `out`.
   */
  middle(out, of = this.x) {
    out[0] = out[1] = out[2] = 0;
    let whole = 0;
    for (let i = 0; i < JOINTS; i++) {
      whole += MASS[i];
      for (let k = 0; k < 3; k++) out[k] += MASS[i] * of[3 * i + k];
    }
    for (let k = 0; k < 3; k++) out[k] /= whole;
    return out;
  }

  /**
   * Adds a speed to the whole body, and a turn about its middle.
   *
   * @param {ArrayLike<number>} speed Metres a second along x, y and z.
   * @param {ArrayLike<number>} [turn] Radians a second about x, y and z; none.
   */
  push([vx, vy, vz], [wx, wy, wz] = STILL) {
    const { x, v } = this,
      middle = this.middle(_middle);
    for (let j = 0; j < 3 * JOINTS; j += 3) {
      const rx = x[j] - middle[0],
        ry = x[j + 1] - middle[1],
        rz = x[j + 2] - middle[2];
      v[j] += vx + wy * rz - wz * ry;
      v[j + 1] += vy + wz * rx - wx * rz;
      v[j + 2] += vz + wx * ry - wy * rx;
    }
  }

  /**
   * The turn the whole body has about its middle (`spun`), and how heavy it is to turn (`_heavy`).
   *
   * @param {Float64Array} [v=this.v] The points' speeds.
   */
  spin(v = this.v) {
    const { x } = this,
      middle = this.middle(_middle),
      u = this.middle(_speed, v);
    spun[0] = spun[1] = spun[2] = 0;
    _heavy.fill(0);
    for (let i = 0; i < JOINTS; i++) {
      const j = 3 * i,
        mass = MASS[i],
        rx = x[j] - middle[0],
        ry = x[j + 1] - middle[1],
        rz = x[j + 2] - middle[2],
        vx = v[j] - u[0],
        vy = v[j + 1] - u[1],
        vz = v[j + 2] - u[2];
      spun[0] += mass * (ry * vz - rz * vy);
      spun[1] += mass * (rz * vx - rx * vz);
      spun[2] += mass * (rx * vy - ry * vx);
      _heavy[0] += mass * (ry * ry + rz * rz);
      _heavy[1] += mass * (rx * rx + rz * rz);
      _heavy[2] += mass * (rx * rx + ry * ry);
      _heavy[3] -= mass * rx * ry;
      _heavy[4] -= mass * rx * rz;
      _heavy[5] -= mass * ry * rz;
    }
  }

  /**
   * The turn (`_turn`) that gives the body this much spin, as heavy as `spin` found it. False for one that has no width.
   *
   * @param {number} dx The spin about x; `dy` and `dz` likewise.
   * @param {number} dy
   * @param {number} dz
   */
  turnOf(dx, dy, dz) {
    const [a, b, c, d, e, f] = _heavy, // symmetric: a d e / d b f / e f c
      A = b * c - f * f,
      B = e * f - d * c,
      C = d * f - b * e,
      det = a * A + d * B + e * C;
    if (Math.abs(det) < 1e-12) return false;
    _turn[0] = (A * dx + B * dy + C * dz) / det;
    _turn[1] = (B * dx + (a * c - e * e) * dy + (d * e - a * f) * dz) / det;
    _turn[2] = (C * dx + (d * e - a * f) * dy + (a * b - d * d) * dz) / det;
    return true;
  }

  /**
   * In the air no limb, however it works, gives the body a turn or takes one from it.
   *
   * @param {number} lx The spin it had about x; `ly` and `lz` likewise.
   * @param {number} ly
   * @param {number} lz
   */
  keepSpin(lx, ly, lz) {
    this.spin();
    if (this.turnOf(lx - spun[0], ly - spun[1], lz - spun[2])) this.push(STILL, _turn);
  }
  // A joint is an inner force: what its limits push moves parts against each other, and neither shifts nor turns the whole body.
  innerLimits() {
    const { x } = this;
    _before.set(x);
    this.limits();
    for (let j = 0; j < 3 * JOINTS; j++) _shift[j] = x[j] - _before[j];
    this.spin(_shift);
    const u = _speed,
      middle = _middle;
    if (!this.turnOf(spun[0], spun[1], spun[2])) return;
    const [wx, wy, wz] = _turn;
    for (let j = 0; j < 3 * JOINTS; j += 3) {
      const rx = x[j] - middle[0],
        ry = x[j + 1] - middle[1],
        rz = x[j + 2] - middle[2];
      x[j] -= u[0] + wy * rz - wz * ry;
      x[j + 1] -= u[1] + wz * rx - wx * rz;
      x[j + 2] -= u[2] + wx * ry - wy * rx;
    }
  }
}
