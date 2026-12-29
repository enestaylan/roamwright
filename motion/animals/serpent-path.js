/**
 * How a snake goes: it bends to either side and pushes from its bends, and every part of it passes where its head has passed. The head
 * swings about the way it means to go by a wave of the distance it has gone, so the path is a winding line and the body lies on it.
 *
 * ```js
 * const path = new SerpentPath({ length: 1.6 });
 * ```
 *
 * @level part
 * @need a snake whose body follows its head round every bend
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';

const MARKS = 24; // places of its path it remembers to a length of its body

/** Where a snake has been: its body lies along the way its head has gone, and slides on along it. */
export class SerpentPath {
  /**
   * @param {object} options
   * @param {number} options.x @param {number} options.z Where its head is.
   * @param {number} [options.heading] Radians about +y from +z.
   * @param {number} options.length Metres.
   * @param {number} [options.waves] Bends to its length, as its `serpentMotion` was given.
   * @param {number} [options.bend] How far it winds to either side, radians: 0.6 for one in haste, over 1 for one that takes its time.
   * @param {number} [options.shift] Which way its first bend goes, radians.
   */
  constructor({ x, z, heading = 0, length, waves = 1.6, bend = 0.85, shift = 0 }) {
    this.length = length;
    this.waves = waves;
    this.bend = bend;
    this.shift = shift;
    this.gone = 0; // in its own lengths
    this.heading = heading;
    this.marks = new Float64Array(MARKS * 3); // heading, x, z at every 1/MARKS of a length gone
    this.x = x;
    this.z = z;
    for (let i = 0; i < MARKS; i++) {
      // as if it had come there straight: found by walking the winding back from its head
      const back = (i + 1) / MARKS;
      this.marks.set([heading, x, z], ((MARKS * 100 - 1 - i) % MARKS) * 3);
      let px = x,
        pz = z;
      for (let k = 0; k <= i; k++) {
        const way = heading + this.swing(-(k + 0.5) / MARKS);
        px -= (Math.sin(way) * length) / MARKS;
        pz -= (Math.cos(way) * length) / MARKS;
      }
      this.marks.set([heading, px, pz], (((-Math.round(back * MARKS) % MARKS) + MARKS) % MARKS) * 3);
    }
    this.marked = 0;
  }

  /**
   * How far it swings off its heading where it had gone `gone` lengths.
   *
   * @returns {number} The swing.
   */
  swing(gone) {
    return this.bend * Math.sin(TAU * this.waves * gone + this.shift);
  }
  /**
   * Which way its head points.
   *
   * @returns {number} The heading, radians.
   */
  get way() {
    return this.heading + this.swing(this.gone);
  }

  /**
   * On by `metres` along its winding path, turning towards `toward` (radians) no faster than its body can follow.
   *
   * @param {number} [sharpest] The sharpest it turns, radians a metre.
   */
  crawl(metres, toward = this.heading, sharpest = 1.6) {
    const steps = Math.max(1, Math.ceil((metres / this.length) * MARKS)),
      part = metres / steps / this.length;
    for (let i = 0; i < steps; i++) {
      const off = Math.atan2(Math.sin(toward - this.heading), Math.cos(toward - this.heading)),
        most = sharpest * part;
      this.heading += Math.max(-most, Math.min(most, off));
      const way = this.heading + this.swing(this.gone + part / 2);
      this.x += Math.sin(way) * part * this.length;
      this.z += Math.cos(way) * part * this.length;
      this.gone += part;
      const mark = Math.floor(this.gone * MARKS);
      if (mark > this.marked) {
        this.marked = mark;
        this.marks.set([this.heading, this.x, this.z], (mark % MARKS) * 3);
      }
    }
  }

  /**
   * What it remembers of the place `back` of its length behind its head: [heading, x, z].
   *
   * @param {object} [out] Written to; without it one shared record.
   * @returns {object} `out`: which way the body lies there (radians), and where (x and z, metres).
   */
  behind(back, out = [0, 0, 0]) {
    const at = this.gone * MARKS - back * MARKS,
      older = Math.max(Math.floor(at), this.marked - MARKS + 1),
      share = Math.min(1, Math.max(0, at - older)),
      a = (((older % MARKS) + MARKS) % MARKS) * 3,
      newest = older + 1 > this.marked,
      b = ((((older + 1) % MARKS) + MARKS) % MARKS) * 3,
      now = [this.heading, this.x, this.z];
    for (let k = 0; k < 3; k++) out[k] = this.marks[a + k] + ((newest ? now[k] : this.marks[b + k]) - this.marks[a + k]) * share;
    return out;
  }
}

/**
 * How the marks a shader needs are read off a path: `aWave`, `aTrail` and `aLie` of `serpentMotion`.
 *
 * @param {(x: number, z: number) => number} ground The ground's height, metres.
 * @param {object} [options]
 * @param {number} [options.rise=0] How far it rears, 0 to 1.
 * @param {number} [options.tongue=0] How far its tongue is out, 0 to 1.
 * @param {number} [options.time=0] The clock, seconds.
 * @param {Float32Array} [out] Written to; without it a new array.
 */
export function serpentLie(path, ground, { rise = 0, tongue = 0, time = 0 } = {}, out = new Float32Array(11)) {
  const y = ground(path.x, path.z),
    half = path.behind(0.5),
    tail = path.behind(1 - 1 / MARKS);
  out[0] = path.gone % (1 / path.waves); // the wave comes round: kept small, so that its place stays exact
  out[1] = path.bend;
  out[2] = rise;
  out[3] = tongue;
  out[4] = half[0] - path.heading;
  out[5] = tail[0] - path.heading;
  out[6] = path.shift;
  out[7] = time;
  for (let i = 0; i < 3; i++) {
    const [, x, z] = path.behind(i === 2 ? 1 - 1 / MARKS : (i + 1) / 3);
    out[8 + i] = (ground(x, z) - y) / path.length;
  }
  return out;
}
