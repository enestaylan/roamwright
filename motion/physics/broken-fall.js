/**
 * What broken things do once nothing holds them: every piece, a box of its own weight, flies, tumbles, strikes the ground with its
 * corners, slides and comes to rest, and what lies already bears what comes after it, so that they heap. By numbers alone
 * (rendering/props/breaking-thing.js draws them), by fixed slices of time: one fall is the same each time it is played.
 *
 * How much stone springs back and how rough it is are estimates; the rest is gravity.
 * No Three.js; metres, seconds and radians.
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { GRAVITY } from './free-fall.js';

const INSIDE = 1.001; // a cell and a hair: a place read this far within the last node has one beyond it

const SLICE = 1 / 120,
  LONGEST = 0.6, // seconds: more time than this owed is let go
  APART_EVERY = 2, // slices between two looks at which pieces are in one another
  SPRINGS = 0.12, // of the speed a corner strikes with, what comes back,
  STRIKES_FROM = 0.6, // and metres a second under which none does
  ROUGH = 0.62, // friction of broken stone on stone and earth
  SINKS = 0.01, // metres a corner may be in the ground before it is lifted out,
  LIFTS = 0.25, // and the share of the rest it is lifted by in a slice
  STILL = 0.22, // metres a second and
  STILL_TURN = 0.5, // radians a second under which a piece lies still
  STILL_FOR = 0.22, // once it has for so many seconds
  TIRES = [1.2, 4.5], // seconds after its first touch from which a piece loses its last speed, and by which it has
  HEARD_AGAIN = 0.35; // seconds before one piece's next blow is told
const CORNERS = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x, y, z]))).flat();

/** The ground under a fall, and what has come to rest on it: heights in square cells, the ground's own read as each is first asked for. */
class Heap {
  /**
   * @param {number} cells How many a side.
   */
  constructor(cells) {
    this.cells = cells;
    this.tops = new Float32Array(cells * cells);
    this.slope = [0, 0];
  }

  /**
   * Bare ground again.
   * @param {{ x: number, z: number, reach: number, ground: (x: number, z: number) => number }} place Its middle, metres to its
   *   sides, and the ground's height.
   */
  begin({ x, z, reach, ground }) {
    this.cell = (2 * reach) / (this.cells - 1);
    this.x = x - reach;
    this.z = z - reach;
    this.ground = ground;
    this.tops.fill(NaN);
  }

  /**
   * One cell's height.
   * @param {number} i Its column.
   * @param {number} k Its row.
   * @returns {number} Metres.
   */
  top(i, k) {
    const at = k * this.cells + i;
    if (Number.isNaN(this.tops[at])) this.tops[at] = this.ground(this.x + i * this.cell, this.z + k * this.cell);
    return this.tops[at];
  }

  /**
   * The height at a place, and how it slopes there (`slope`: rise over run along x and z).
   * @param {number} x Metres.
   * @param {number} z Metres.
   * @returns {number} Metres.
   */
  at(x, z) {
    const { cells, cell, slope } = this,
      u = clamp((x - this.x) / cell, 0, cells - INSIDE),
      v = clamp((z - this.z) / cell, 0, cells - INSIDE),
      i = Math.floor(u),
      k = Math.floor(v),
      s = u - i,
      t = v - k,
      a = this.top(i, k),
      b = this.top(i + 1, k),
      c = this.top(i, k + 1),
      d = this.top(i + 1, k + 1);
    slope[0] = ((b - a) * (1 - t) + (d - c) * t) / cell;
    slope[1] = ((c - a) * (1 - s) + (d - b) * s) / cell;
    return (a * (1 - s) + b * s) * (1 - t) + (c * (1 - s) + d * s) * t;
  }

  /**
   * A piece that lies still bears what comes after it.
   * @param {ArrayLike<number>} middle Its middle.
   * @param {ArrayLike<number>} half Half its sizes along its own axes.
   * @param {ArrayLike<number>} turned Its nine numbers of turn, a row to a world axis.
   */
  lay(middle, half, turned) {
    const { cells, cell } = this,
      wide = Math.abs(turned[0]) * half[0] + Math.abs(turned[1]) * half[1] + Math.abs(turned[2]) * half[2],
      deep = Math.abs(turned[6]) * half[0] + Math.abs(turned[7]) * half[1] + Math.abs(turned[8]) * half[2],
      lastColumn = Math.min(cells - 1, Math.floor((middle[0] + wide - this.x) / cell)),
      k1 = Math.min(cells - 1, Math.floor((middle[2] + deep - this.z) / cell));
    for (let k = Math.max(0, Math.ceil((middle[2] - deep - this.z) / cell)); k <= k1; k++)
      for (let i = Math.max(0, Math.ceil((middle[0] - wide - this.x) / cell)); i <= lastColumn; i++) {
        const dx = this.x + i * cell - middle[0],
          dz = this.z + k * cell - middle[2];
        // the highest point of the box over this cell: where a line straight up leaves its slabs
        let low = -Infinity,
          high = Infinity;
        for (let a = 0; a < 3; a++) {
          const up = turned[3 + a],
            off = turned[a] * dx + turned[6 + a] * dz;
          if (Math.abs(up) < 1e-6) {
            if (Math.abs(off) > half[a]) low = Infinity;
            continue;
          }
          const one = (-half[a] - off) / up,
            other = (half[a] - off) / up;
          low = Math.max(low, Math.min(one, other));
          high = Math.min(high, Math.max(one, other));
        }
        if (low < high) this.tops[k * cells + i] = Math.max(this.top(i, k), middle[1] + high);
      }
  }
}

/** Many loose pieces and the ground they fall on. Make one for each thing that breaks, and begin it again each time. */
export class BrokenFall {
  /**
   * @param {number} most How many pieces there may be.
   * @param {object} [options]
   * @param {number} [options.cells=72] Cells a side of the ground they heap on.
   * @param {(piece: number, speed: number) => void} [options.struck] Told as a piece strikes: which, and at how many metres a second.
   */
  constructor(most, { cells = 72, struck = null } = {}) {
    this.most = most;
    this.struck = struck;
    /** @type {object} The ground under it and what has come to lie there. */
    this.heap = new Heap(cells);
    this.at = new Float64Array(3 * most); // where each piece's middle is,
    this.turn = new Float64Array(4 * most); // how it is turned (a quaternion),
    this.speed = new Float64Array(3 * most); // metres a second,
    this.spin = new Float64Array(3 * most); // radians a second about the world's axes,
    this.half = new Float64Array(3 * most); // half its sizes along its own axes,
    this.weight = new Float64Array(most); // its volume,
    this.touched = new Float64Array(most); // when it first touched anything, NaN before,
    this.still = new Float64Array(most); // for how long it has been still,
    this.heard = new Float64Array(most); // when a blow of it was last told
    this.lies = new Uint8Array(most); // 1 once it lies, and 2 for one that is gone
    this.order = new Uint16Array(most); // the pieces by their x,
    this.round = new Float64Array(most); // and how far each keeps others off
    this.count = this.ordered = this.seen = 0;
    this.moving = 0;
  }

  /**
   * Nothing has fallen yet.
   * @param {object} place
   * @param {number} place.x The middle of where it all comes down, metres.
   * @param {number} place.z
   * @param {number} place.reach Metres to each side in which pieces heap; farther out they lie on the bare edge.
   * @param {(x: number, z: number) => number} place.ground The ground's height.
   */
  begin(place) {
    this.heap.begin(place);
    this.count = this.ordered = this.seen = this.moving = this.t = this.owed = this.slices = 0;
  }

  /**
   * One more piece, loose from now on.
   * @param {object} piece
   * @param {ArrayLike<number>} piece.at Its middle: x, y, z in metres.
   * @param {ArrayLike<number>} piece.half Half its sizes along its own axes, metres.
   * @param {ArrayLike<number>} [piece.turn=[0, 0, 0, 1]] How it is turned: a quaternion.
   * @param {ArrayLike<number>} [piece.speed=[0, 0, 0]] Metres a second.
   * @param {ArrayLike<number>} [piece.spin=[0, 0, 0]] Radians a second about the world's axes.
   * @returns {number} Which it is, or -1 when there is no room for more.
   */
  add({ at, half, turn = [0, 0, 0, 1], speed = [0, 0, 0], spin = [0, 0, 0] }) {
    if (this.count >= this.most) return -1;
    const piece = this.count++;
    for (let k = 0; k < 3; k++) {
      this.at[3 * piece + k] = at[k];
      this.half[3 * piece + k] = half[k];
      this.speed[3 * piece + k] = speed[k];
      this.spin[3 * piece + k] = spin[k];
    }
    for (let k = 0; k < 4; k++) this.turn[4 * piece + k] = turn[k];
    this.weight[piece] = 8 * half[0] * half[1] * half[2];
    this.touched[piece] = NaN;
    this.still[piece] = 0;
    this.heard[piece] = -1;
    this.lies[piece] = 0;
    this.moving++;
    return piece;
  }

  /**
   * Takes a piece away: it has gone to smaller ones.
   * @param {number} piece Which.
   */
  drop(piece) {
    if (!this.lies[piece]) this.moving--;
    this.lies[piece] = 2;
  }

  /**
   * Moves everything on.
   * @param {number} dt Seconds.
   * @returns {boolean} Whether anything still moves.
   */
  step(dt) {
    if (!this.moving) return false;
    this.owed = Math.min(LONGEST, this.owed + dt);
    while (this.owed >= SLICE && this.moving) {
      this.owed -= SLICE;
      this.t += SLICE;
      for (let piece = 0; piece < this.count; piece++) if (!this.lies[piece]) this.fly(piece);
      if (this.slices++ % APART_EVERY === 0) this.partThem();
    }
    return this.moving > 0;
  }

  /**
   * One piece, one slice on.
   * @param {number} piece Which.
   */
  fly(piece) {
    const { at, speed, spin } = this,
      j = 3 * piece;
    speed[j + 1] -= GRAVITY * SLICE;
    for (let k = 0; k < 3; k++) at[j + k] += speed[j + k] * SLICE;
    this.turnOn(piece);
    this.turned(piece);
    if (this.meet(piece)) {
      if (Number.isNaN(this.touched[piece])) this.touched[piece] = this.t;
      const since = this.t - this.touched[piece],
        tires = clamp((since - TIRES[0]) / (TIRES[1] - TIRES[0]), 0, 1),
        keeps = 1 - (0.6 + 10 * tires) * SLICE;
      for (let k = 0; k < 3; k++) {
        speed[j + k] *= k === 1 ? 1 : keeps;
        spin[j + k] *= keeps - 1.2 * SLICE;
      }
      const slow =
        Math.hypot(speed[j], speed[j + 1], speed[j + 2]) < STILL * (1 + 3 * tires) &&
        Math.hypot(spin[j], spin[j + 1], spin[j + 2]) < STILL_TURN * (1 + 3 * tires);
      this.still[piece] = slow ? this.still[piece] + SLICE : 0;
      if (this.still[piece] > STILL_FOR || since > TIRES[1] + 1) this.rest(piece);
    } else this.still[piece] = 0;
  }

  /**
   * A piece comes to lie where it is, and bears others from now on.
   * @param {number} piece Which.
   */
  rest(piece) {
    const j = 3 * piece;
    this.lies[piece] = 1;
    this.moving--;
    this.speed.fill(0, j, j + 3);
    this.spin.fill(0, j, j + 3);
    this.heap.lay(this.at.subarray(j, j + 3), this.half.subarray(j, j + 3), _turned);
  }

  /**
   * Turns a piece by its spin.
   * @param {number} piece Which.
   */
  turnOn(piece) {
    const { turn, spin } = this,
      from = 4 * piece,
      j = 3 * piece,
      x = turn[from],
      y = turn[from + 1],
      z = turn[from + 2],
      w = turn[from + 3],
      ax = 0.5 * SLICE * spin[j],
      ay = 0.5 * SLICE * spin[j + 1],
      az = 0.5 * SLICE * spin[j + 2];
    turn[from] = x + ax * w + ay * z - az * y;
    turn[from + 1] = y + ay * w + az * x - ax * z;
    turn[from + 2] = z + az * w + ax * y - ay * x;
    turn[from + 3] = w - ax * x - ay * y - az * z;
    const one = 1 / Math.hypot(turn[from], turn[from + 1], turn[from + 2], turn[from + 3]);
    for (let k = 0; k < 4; k++) turn[from + k] *= one;
  }

  /**
   * How a piece is turned, as nine numbers in `_turned`: a row to a world axis, a column to one of its own.
   * @param {number} piece Which.
   */
  turned(piece) {
    const from = 4 * piece,
      x = this.turn[from],
      y = this.turn[from + 1],
      z = this.turn[from + 2],
      w = this.turn[from + 3];
    _turned[0] = 1 - 2 * (y * y + z * z);
    _turned[1] = 2 * (x * y - z * w);
    _turned[2] = 2 * (x * z + y * w);
    _turned[3] = 2 * (x * y + z * w);
    _turned[4] = 1 - 2 * (x * x + z * z);
    _turned[5] = 2 * (y * z - x * w);
    _turned[6] = 2 * (x * z - y * w);
    _turned[7] = 2 * (y * z + x * w);
    _turned[8] = 1 - 2 * (x * x + y * y);
  }

  /**
   * Holds a piece's corners out of what lies under it, each by a blow against the slope there and friction along it.
   * @param {number} piece Which, its turn in `_turned`.
   * @returns {boolean} Whether it touches anything.
   */
  meet(piece) {
    const { at, half, heap } = this,
      j = 3 * piece,
      reach = Math.hypot(half[j], half[j + 1], half[j + 2]);
    if (at[j + 1] - reach > heap.at(at[j], at[j + 2]) + 2 * reach) return false;
    let deepest = 0,
      hardest = 0,
      touches = false;
    for (let c = 0; c < 24; c += 3) {
      const a = CORNERS[c] * half[j],
        b = CORNERS[c + 1] * half[j + 1],
        d = CORNERS[c + 2] * half[j + 2];
      _arm[0] = _turned[0] * a + _turned[1] * b + _turned[2] * d;
      _arm[1] = _turned[3] * a + _turned[4] * b + _turned[5] * d;
      _arm[2] = _turned[6] * a + _turned[7] * b + _turned[8] * d;
      const deep = heap.at(at[j] + _arm[0], at[j + 2] + _arm[2]) - at[j + 1] - _arm[1];
      if (deep <= 0) continue;
      touches = true;
      deepest = Math.max(deepest, deep);
      hardest = Math.max(hardest, this.blow(piece));
    }
    if (deepest > SINKS) at[j + 1] += (deepest - SINKS) * LIFTS;
    if (hardest > 1 && this.t - this.heard[piece] > HEARD_AGAIN) {
      this.heard[piece] = this.t;
      this.struck?.(piece, hardest);
    }
    return touches;
  }

  /**
   * The ground's blow at the corner `_arm` from a piece's middle.
   * @param {number} piece Which.
   * @returns {number} Metres a second it struck with.
   */
  blow(piece) {
    const { speed, spin, heap } = this,
      j = 3 * piece,
      [rise, run] = heap.slope,
      steep = 1 / Math.sqrt(1 + rise * rise + run * run),
      [x, y, z] = _arm;
    _way[0] = -rise * steep;
    _way[1] = steep;
    _way[2] = -run * steep;
    _goes[0] = speed[j] + spin[j + 1] * z - spin[j + 2] * y;
    _goes[1] = speed[j + 1] + spin[j + 2] * x - spin[j] * z;
    _goes[2] = speed[j + 2] + spin[j] * y - spin[j + 1] * x;
    const into = -(_goes[0] * _way[0] + _goes[1] * _way[1] + _goes[2] * _way[2]);
    if (into <= 0) return 0;
    const back = into > STRIKES_FROM ? 1 + SPRINGS : 1,
      push = (back * into) / this.gives(piece, _way);
    this.kick(piece, _way, push);
    // along the ground it is held by as much as it is pressed
    for (let k = 0; k < 3; k++) _along[k] = _goes[k] + into * _way[k];
    const slides = Math.hypot(_along[0], _along[1], _along[2]);
    if (slides > 1e-6) {
      for (let k = 0; k < 3; k++) _along[k] /= -slides;
      this.kick(piece, _along, Math.min(ROUGH * push, slides / this.gives(piece, _along)));
    }
    return into;
  }

  /**
   * How readily the corner `_arm` gives to a push along a line: the inverse of the weight it meets there.
   * @param {number} piece Which.
   * @param {number[]} way A unit vector.
   * @returns {number}
   */
  gives(piece, way) {
    turnGiven(this, piece, way);
    const cx = _given[1] * _arm[2] - _given[2] * _arm[1],
      cy = _given[2] * _arm[0] - _given[0] * _arm[2],
      cz = _given[0] * _arm[1] - _given[1] * _arm[0];
    return 1 + cx * way[0] + cy * way[1] + cz * way[2];
  }

  /**
   * Pushes a piece at the corner `_arm`.
   * @param {number} piece Which.
   * @param {number[]} way A unit vector.
   * @param {number} push Metres a second, by its weight.
   */
  kick(piece, way, push) {
    turnGiven(this, piece, way);
    for (let k = 0; k < 3; k++) {
      this.speed[3 * piece + k] += push * way[k];
      this.spin[3 * piece + k] += push * _given[k];
    }
  }

  /** Pieces that are in one another go apart, the lighter the more. Only those abreast along x are looked at, from the least x up. */
  partThem() {
    const { at, half, lies, order, round, count } = this;
    let widest = 0,
      many = 0;
    for (let piece = 0; piece < count; piece++) {
      if (lies[piece] === 2) continue;
      const i = 3 * piece;
      round[piece] = (0.85 * (half[i] + half[i + 1] + half[i + 2])) / 3;
      widest = Math.max(widest, round[piece]);
      many++;
    }
    this.sort(many);
    for (let a = 0; a < many; a++) {
      const one = order[a],
        i = 3 * one,
        x = at[i],
        y = at[i + 1],
        z = at[i + 2],
        reach = round[one] + widest;
      for (let b = a + 1; b < many; b++) {
        const other = order[b],
          j = 3 * other,
          dx = at[j] - x;
        if (dx > reach) break;
        const near = round[one] + round[other],
          dy = at[j + 1] - y,
          dz = at[j + 2] - z,
          far2 = dx * dx + dy * dy + dz * dz;
        if (far2 < near * near && far2 > 1e-8 && !(lies[one] && lies[other])) this.apart(one, other, near);
      }
    }
  }

  /**
   * The pieces still there in `order`, by their x: nearly so from the last time, so that putting each in its place takes little.
   * @param {number} many How many there are.
   */
  sort(many) {
    const { at, lies, order, count } = this;
    let kept = 0;
    for (let k = 0; k < this.ordered; k++) if (lies[order[k]] !== 2) order[kept++] = order[k];
    for (let piece = this.seen; piece < count; piece++) if (lies[piece] !== 2) order[kept++] = piece;
    this.ordered = many;
    this.seen = count;
    for (let k = 1; k < many; k++) {
      const piece = order[k],
        x = at[3 * piece];
      let to = k;
      for (; to > 0 && at[3 * order[to - 1]] > x; to--) order[to] = order[to - 1];
      order[to] = piece;
    }
  }

  /**
   * Two pieces that are in one another, a little way apart and no nearer to each other.
   * @param {number} one Which.
   * @param {number} other And which.
   * @param {number} near Metres between their middles at which they are clear.
   */
  apart(one, other, near) {
    const { at, speed, weight, lies } = this,
      i = 3 * one,
      j = 3 * other,
      dx = at[j] - at[i],
      dy = at[j + 1] - at[i + 1],
      dz = at[j + 2] - at[i + 2],
      far2 = dx * dx + dy * dy + dz * dz,
      far = Math.sqrt(far2),
      ofA = lies[one] ? 0 : lies[other] ? 1 : weight[other] / (weight[one] + weight[other]),
      push = Math.min(0.02, 0.2 * (near - far)) / far,
      meets = ((speed[j] - speed[i]) * dx + (speed[j + 1] - speed[i + 1]) * dy + (speed[j + 2] - speed[i + 2]) * dz) / far2,
      stops = meets < 0 ? meets : 0;
    _apart[0] = dx;
    _apart[1] = dy;
    _apart[2] = dz;
    for (let k = 0; k < 3; k++) {
      at[i + k] -= ofA * push * _apart[k];
      at[j + k] += (1 - ofA) * push * _apart[k];
      speed[i + k] += ofA * stops * _apart[k];
      speed[j + k] -= (1 - ofA) * stops * _apart[k];
    }
  }
}

const _turned = new Float64Array(9),
  _arm = [0, 0, 0],
  _way = [0, 0, 0],
  _goes = [0, 0, 0],
  _along = [0, 0, 0],
  _given = [0, 0, 0],
  _apart = [0, 0, 0];

// What a push of 1 along `way` at the corner `_arm` turns a box by, into `_given`: its arm crossed with the way, over its weight about
// each of its own axes.
function turnGiven({ half }, piece, way) {
  const j = 3 * piece,
    x = _arm[1] * way[2] - _arm[2] * way[1],
    y = _arm[2] * way[0] - _arm[0] * way[2],
    z = _arm[0] * way[1] - _arm[1] * way[0],
    a = half[j] ** 2,
    b = half[j + 1] ** 2,
    c = half[j + 2] ** 2,
    own = (3 * (_turned[0] * x + _turned[3] * y + _turned[6] * z)) / (b + c),
    up = (3 * (_turned[1] * x + _turned[4] * y + _turned[7] * z)) / (a + c),
    out = (3 * (_turned[2] * x + _turned[5] * y + _turned[8] * z)) / (a + b);
  _given[0] = _turned[0] * own + _turned[1] * up + _turned[2] * out;
  _given[1] = _turned[3] * own + _turned[4] * up + _turned[5] * out;
  _given[2] = _turned[6] * own + _turned[7] * up + _turned[8] * out;
}
