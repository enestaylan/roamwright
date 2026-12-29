/**
 * Which poses of a table (motion/bodies/pose-table.js) one body shows at this moment, and how much of each: a stride or an act is a row of
 * poses, and between two of them the body goes on along a curve, so no frame repeats the last and no joint changes its speed at a corner.
 * Allocates nothing; worker-safe.
 *
 * ```js
 * const mix = new PoseMix(); // one for each body
 * ```
 *
 * @level matter
 * @need many beasts that go from walk to trot smoothly though the card draws them
 * @module
 */

/** Poses one body may be mixed of at once. */
export const MIX_SLOTS = 6;

// A slot is one number: the pose's in whole, its share in the fraction. A curve's shares go a little under nought.
const LEAST = -0.125,
  SCALE = 0.8,
  EMPTY = -1;

/** One body's mix, written anew each frame. */
export class PoseMix {
  constructor() {
    this.slots = new Float32Array(MIX_SLOTS);
    this.used = 0;
  }

  /**
   * Lets the last body's poses go, before the next one's are added.
   * @returns {this}
   */
  begin() {
    this.used = 0;
    return this;
  }

  /**
   * One pose with its share.
   * @param {number} pose Its number in the table.
   * @param {number} share All the shares of a mix come to 1.
   */
  add(pose, share) {
    if (Math.abs(share) > 1e-4 && this.used < MIX_SLOTS) this.slots[this.used++] = pose + (share - LEAST) * SCALE;
  }

  /**
   * A row of poses that runs round: a stride.
   * @param {number} first The row's first pose.
   * @param {number} count Its poses, evenly round the whole.
   * @param {number} phase Where in it, 0 to 1 and round again.
   * @param {number} share How much of the body's mix it has.
   * @param {boolean} [curved=true] Along a curve through four of them; else straight between two.
   */
  loop(first, count, phase, share, curved = true) {
    const at = (phase - Math.floor(phase)) * count,
      k = Math.floor(at) % count,
      u = at - Math.floor(at);
    if (!curved || count < 4) {
      this.add(first + k, share * (1 - u));
      this.add(first + ((k + 1) % count), share * u);
      return;
    }
    this.add(first + ((k + count - 1) % count), share * before(u));
    this.add(first + k, share * nearer(u));
    this.add(first + ((k + 1) % count), share * nearer(1 - u));
    this.add(first + ((k + 2) % count), share * before(1 - u));
  }

  /**
   * A row of poses from one end to the other: a head going down, a body lying down.
   * @param {number} first The row's first pose.
   * @param {number} count Its poses.
   * @param {number} along How far along it, 0 to 1.
   * @param {number} share How much of the body's mix it has.
   * @param {boolean} [curved=true] As for a loop.
   */
  row(first, count, along, share, curved = true) {
    const last = count - 1,
      at = Math.min(1, Math.max(0, along)) * last,
      k = Math.min(Math.max(0, last - 1), Math.floor(at)),
      u = at - k;
    if (!curved || count < 3) {
      this.add(first + k, share * (1 - u));
      if (last) this.add(first + k + 1, share * u);
      return;
    }
    // past its ends the row goes on as straight as it came, so that the curve neither leans back nor halts there
    const early = share * before(u),
      late = share * before(1 - u),
      open = k === 0 ? early : 0,
      shut = k + 2 > last ? late : 0;
    if (!open) this.add(first + k - 1, early);
    this.add(first + k, share * nearer(u) + 2 * open - shut);
    this.add(first + k + 1, share * nearer(1 - u) + 2 * shut - open);
    if (!shut) this.add(first + k + 2, late);
  }

  /**
   * Goes over from poses to their twins: a beast that blinks.
   * @param {ArrayLike<number>} twins For each pose the number of its twin, -1 for none.
   * @param {number} share How far, 0 to 1.
   */
  turnOver(twins, share) {
    for (let i = 0, n = this.used; i < n; i++) {
      const pose = Math.floor(this.slots[i]),
        twin = twins[pose] ?? -1;
      if (twin < 0 || this.used >= MIX_SLOTS) continue;
      const whole = (this.slots[i] - pose) / SCALE + LEAST;
      this.slots[i] = pose + (whole * (1 - share) - LEAST) * SCALE;
      this.add(twin, whole * share);
    }
  }

  /**
   * What some measure of the body comes to under this mix: how high its back stands.
   * @param {ArrayLike<number>} values The measure in each pose of the table.
   * @returns {number}
   */
  blend(values) {
    let sum = 0,
      whole = 0;
    for (let i = 0; i < this.used; i++) {
      const pose = Math.floor(this.slots[i]),
        share = (this.slots[i] - pose) / SCALE + LEAST;
      sum += share * values[pose];
      whole += share;
    }
    return whole ? sum / whole : 0;
  }

  /**
   * Writes the mix for one instance.
   * @param {Float32Array} out
   * @param {number} at The first of its `MIX_SLOTS` numbers.
   * @param {boolean} casts Whether it throws a shadow: one that does not has its first number below nought.
   */
  write(out, at, casts) {
    for (let i = 0; i < MIX_SLOTS; i++) out[at + i] = i < this.used ? this.slots[i] : EMPTY;
    if (!casts) out[at] = -1 - out[at];
  }
}

// The shares of Catmull and Rom's curve: of the pose before the two it goes between, and of the nearer of these.
const before = u => 0.5 * u * (u * (2 - u) - 1),
  nearer = u => 0.5 * (u * u * (3 * u - 5) + 2);

/**
 * Reads a written mix back, as the card does (`rendering/bodies/pose-table.js`).
 * @param {ArrayLike<number>} slots
 * @param {number} at The first of its numbers.
 * @returns {Array<[number, number]>} Each pose with its share.
 */
export function mixOf(slots, at = 0) {
  const mix = [];
  for (let i = 0; i < MIX_SLOTS; i++) {
    let value = slots[at + i];
    if (value < 0) {
      if (i) continue;
      value = -1 - value;
    }
    const pose = Math.floor(value);
    mix.push([pose, (value - pose) / SCALE + LEAST]);
  }
  return mix;
}

/** The numbers the card's reader needs to undo a slot. */
export const MIX_CODE = Object.freeze({ least: LEAST, scale: SCALE });
