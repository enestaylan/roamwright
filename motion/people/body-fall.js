/**
 * A person's body as weights on joints, for as long as no leg carries it: from the hold it loses, through the air, to rest on
 * what stops it. Seventeen points stand for the joints, each with its share of the body's weight (body-segments.js); bones keep their lengths,
 * joints their limits, muscles pull towards what the body tries to do (arms that seek a hold, legs that tread the air) as far
 * as there is life in it, and the rest is gravity, air, water and the ground. In the air the body turns about its own middle
 * with the turn it left with, whatever its limbs do.
 *
 * It steps by fixed slices of time from a rounded start, so one fall is the same each time it is played.
 *
 * The points' places and speeds are flat arrays of x, y, z in metres and metres a second (y up); masses are shares of the whole.
 * No Three.js here: figure-fall.js hangs a figure on it.
 *
 * Friction of a clothed body on a road or grass is 0.66 to 0.79 (Searle's values, as SAE 2014-01-0470 quotes them). The bounce, how
 * flesh takes up a blow, and what water does are estimates.
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { BodyJoints } from './body-segments.js';
import { BONES, DRAG, JOINT, JOINTS, MASS, THICK } from './body-segments.js';
import { BODY_TERMINAL, GRAVITY } from '../physics/free-fall.js';
import { BEAMS_MOST, BEAM_NUMBERS } from './beam-numbers.js';

const SLICE = 1 / 240, // seconds of one step
  LONGEST = 0.6, // seconds: more time than this owed is let go
  TURNS = 5, // how often the bones' lengths are gone over in a step on the ground,
  TURNS_ALOFT = 2, // and in the air, where nothing presses on them
  ROUNDED = [0.005, 0.05]; // metres and metres a second to which a start is rounded
const FRICTION = 0.7,
  BOUNCE = 0.14, // of the speed into the ground, what comes back, and at most: a body rises a hand's breadth, no more
  BOUNCE_MOST = 1.15,
  SPRINGS = 0.7, // metres a second the whole body comes up at the most: 2 to 3 cm
  GIVES = 14, // how much of a part's speed past the body's own flesh and joints take up as the body strikes, by the metre,
  GIVES_FROM = 1.8, // from this many metres a second
  BOUNCE_FROM = 1.5, // metres a second under which nothing comes back
  OVER_EDGE = 0.03, // metres a frame a part comes up over the edge of a step,
  STEP_UP = 0.35, // metres: ground that much over a point is a wall it meets, not a floor
  NEAR_GROUND = 1.6, // metres over the ground from which it is read under each part
  LIMP = 5, // a second, how quickly a joint nobody moves comes to rest
  STILL = 0.12, // metres a second under which the body lies still,
  STILL_FOR = 0.35, // for so many seconds,
  RESTS_AFTER = 5; // or this long after it landed, whatever still stirs
const OUT_BY = 0.02, // metres a part is pressed out of another body at a time, so that none jumps,
  DRAWN_BY = 0.0008; // and is drawn over it
const WATER = { drag: 1.6, lift: 0.97, limp: 3 }; // the pull of water by the square of the speed and by itself, and the share of the weight it carries

/**
 * One body that falls. Make one for each figure, and start it again for each fall.
 */
export class BodyFall extends BodyJoints {
  constructor() {
    super();
    this.was = new Float64Array(3 * JOINTS);
    this.floor = new Float64Array(JOINTS); // the ground's height under each point
    this.pin = new Float64Array(3 * JOINTS); // where a held point is held,
    this.carried = [0, 0, 0]; // and metres a second what holds it goes: the saddle of a horse
    this.beams = new Float64Array(BEAMS_MOST * BEAM_NUMBERS); // the bodies beside it (body-beams.js), as many as `beamsNear`
    this.beamsNear = 0;
    this.passes = new Uint8Array(JOINTS); // points drawn over a standing body and not held off it: the far leg of a rider who slides off,
    this.over = [0, 1, 0]; // and the way they are drawn
    this.pressed = false; // whether it leans on one of them
    this.touch = new Uint8Array(JOINTS); // which points are on the ground
    this.slope = [0, 0]; // the ground's rise along x and z under the body
    this.owed = 0;
    this.reset();
  }

  /** Forgets the last fall: its clock, what it touched and what held it. {@link BodyFall.start} calls it. */
  reset() {
    this.t = 0;
    this.life = 1;
    this.resting = false;
    this.landed = NaN; // when the trunk or a limb first met the ground after a flight
    this.flew = 0; // seconds in the air
    this.hit = 0; // metres a second into the ground at the hardest blow of the trunk or the head
    this.stillFor = 0;
    this.wet = 0; // how far under water, 0 to 1
    this.touching = 0;
    this.owed = 0;
    this.carried.fill(0);
    this.beamsNear = 0;
    this.passes.fill(0);
    this.pressed = false;
    this.held.fill(0);
    this.touch.fill(0);
    this.floor.fill(-Infinity);
  }

  /**
   * Begins a fall from where the body is.
   * @param {ArrayLike<number>} places - The points' places, metres, x y z each.
   * @param {ArrayLike<number>} speeds - And their speeds.
   * @param {object} [options]
   * @param {number} [options.size=1] - The figure's scale.
   * @param {function(number, number): number} [options.ground] - The height of what may stop it at (x, z).
   * @param {number} [options.water] - The height of a water's face, if it falls into one.
   * @param {number} [options.friction] - Between the body and the ground.
   */
  start(places, speeds, { size = 1, ground = () => 0, water = -Infinity, friction = FRICTION } = {}) {
    this.reset();
    this.size = size;
    this.ground = ground;
    this.water = water;
    this.friction = friction;
    for (let i = 0; i < BONES.length; i++) {
      const a = 3 * BONES[i][0],
        b = 3 * BONES[i][1];
      this.length[i] = Math.hypot(places[a] - places[b], places[a + 1] - places[b + 1], places[a + 2] - places[b + 2]);
    }
    for (let j = 0; j < 3 * JOINTS; j++) {
      this.x[j] = Math.round(places[j] / ROUNDED[0]) * ROUNDED[0];
      this.v[j] = Math.round(speeds[j] / ROUNDED[1]) * ROUNDED[1];
    }
    this.setHinges();
    this.readGround();
  }

  /**
   * Holds a point where it is (a foot at an edge, a hand on a ledge), or lets it go.
   *
   * @param {number} point Which point of the body (`JOINT`).
   * @param {boolean} [held=true] Hold it, or let it go.
   */
  hold(point, held = true) {
    this.held[point] = held ? 1 : 0;
    if (held) for (let k = 0; k < 3; k++) this.pin[3 * point + k] = this.x[3 * point + k];
  }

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
   * Adds a speed to the whole body, and a turn (radians a second about each axis) about its middle.
   *
   * @param {number} vx Metres a second; `vy` and `vz` likewise.
   * @param {number} vy
   * @param {number} vz
   * @param {number} [wx=0] Radians a second about x; `wy` and `wz` likewise.
   * @param {number} [wy=0]
   * @param {number} [wz=0]
   */
  push(vx, vy, vz, wx = 0, wy = 0, wz = 0) {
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
   * The ground under each part, once a frame: near it only, and where it stands up as a wall the ground before the wall.
   *
   * @returns {void}
   */
  readGround() {
    const { x, floor, ground, slope } = this,
      middle = this.middle(_middle),
      under = ground(middle[0], middle[2]);
    let low = Infinity;
    for (let i = 0; i < JOINTS; i++) low = Math.min(low, x[3 * i + 1]);
    this.near = low < under + NEAR_GROUND + Math.max(0, -this.v[1]) * 0.1;
    if (!this.near) return void floor.fill(under);
    const reach = 0.3,
      rise = (a, b) => (Math.abs(a - b) < 2 * reach * 1.2 ? (a - b) / (2 * reach) : 0);
    slope[0] = rise(ground(middle[0] + reach, middle[2]), ground(middle[0] - reach, middle[2]));
    slope[1] = rise(ground(middle[0], middle[2] + reach), ground(middle[0], middle[2] - reach));
    for (let i = 0; i < JOINTS; i++) {
      const at = ground(x[3 * i], x[3 * i + 2]);
      if (at - x[3 * i + 1] < STEP_UP * this.size || floor[i] === -Infinity) floor[i] = floor[i] === -Infinity ? at : this.overEdge(i, at);
      this.wall ??= new Uint8Array(JOINTS);
      this.wall[i] = at - x[3 * i + 1] >= STEP_UP * this.size && floor[i] !== at ? 1 : 0;
    }
  }

  /**
   * A part that comes against the edge of a step slides up over it, a little a frame, and is not thrown up onto it.
   *
   * @param {number} i Which part.
   * @param {number} at The height of the ground under it, metres.
   * @returns {number} The height that bears it now.
   */
  overEdge(i, at) {
    const { x, v } = this,
      j = 3 * i + 1,
      sole = x[j] - THICK[i] * this.size;
    if (at - sole < 2 * OVER_EDGE) return at;
    x[j] += OVER_EDGE;
    v[j] = Math.max(0, v[j]);
    return sole + OVER_EDGE;
  }

  // The ground: nothing under it, and what slides on it is held back by as much as it is pressed.
  meet() {
    const { x, was, floor, touch, held, slope, size } = this,
      n = 1 / Math.sqrt(1 + slope[0] * slope[0] + slope[1] * slope[1]),
      nx = -slope[0] * n,
      nz = -slope[1] * n;
    _out[0] = nx;
    _out[1] = n;
    _out[2] = nz;
    for (let i = 0; i < JOINTS; i++) {
      if (held[i]) continue;
      const j = 3 * i;
      if (this.wall[i]) {
        x[j] = was[j];
        x[j + 2] = was[j + 2];
        continue;
      }
      const under = (floor[i] + THICK[i] * size - x[j + 1]) * n;
      if (under <= 0) continue;
      touch[i] = 1;
      this.pressOut(i, _out, under, this.friction);
    }
  }

  /**
   * Puts a point out of what it has come into, and holds it back along that by as much as it is pressed.
   *
   * @param {number} i Which point.
   * @param {ArrayLike<number>} out The way out, a unit vector: x, y, z.
   * @param {number} deep Metres it is in.
   * @param {number} holds How much of that holds it back: 0 lets it slide.
   */
  pressOut(i, out, deep, holds) {
    const { x, was } = this,
      nx = out[0],
      ny = out[1],
      nz = out[2],
      j = 3 * i;
    x[j] += nx * deep;
    x[j + 1] += ny * deep;
    x[j + 2] += nz * deep;
    let tx = x[j] - was[j],
      ty = x[j + 1] - was[j + 1],
      tz = x[j + 2] - was[j + 2];
    const back = tx * nx + ty * ny + tz * nz;
    tx -= back * nx;
    ty -= back * ny;
    tz -= back * nz;
    const slid = Math.sqrt(tx * tx + ty * ty + tz * tz);
    if (slid < 1e-9) return;
    const k = Math.min(1, (holds * deep) / slid);
    x[j] -= tx * k;
    x[j + 1] -= ty * k;
    x[j + 2] -= tz * k;
  }

  // Other bodies beside or under it: round beams, which bear it or let it slide off.
  meetBeams() {
    const { x, beams, held, passes, touch, size } = this;
    for (let b = 0; b < this.beamsNear; b++) {
      const at = b * BEAM_NUMBERS,
        ax = beams[at],
        ay = beams[at + 1],
        az = beams[at + 2],
        bx = beams[at + 3] - ax,
        by = beams[at + 4] - ay,
        bz = beams[at + 5] - az,
        long = bx * bx + by * by + bz * bz || 1;
      for (let i = 0; i < JOINTS; i++) {
        if (held[i]) continue;
        const j = 3 * i,
          along = clamp(((x[j] - ax) * bx + (x[j + 1] - ay) * by + (x[j + 2] - az) * bz) / long, 0, 1),
          dx = x[j] - ax - along * bx,
          dy = x[j + 1] - ay - along * by,
          dz = x[j + 2] - az - along * bz,
          far = Math.sqrt(dx * dx + dy * dy + dz * dz),
          deep = beams[at + 6] + THICK[i] * size - far;
        if (deep <= 0 || far < 1e-6) continue;
        this.pressed = true;
        if (passes[i] && !beams[at + 7]) {
          for (let k = 0; k < 3; k++) x[j + k] += Math.min(deep, DRAWN_BY) * this.over[k];
          continue;
        }
        if (beams[at + 7]) touch[i] = 1;
        _out[0] = dx / far;
        _out[1] = dy / far;
        _out[2] = dz / far;
        this.pressOut(i, _out, Math.min(deep, OUT_BY), beams[at + 7] * this.friction);
      }
    }
  }

  /**
   * The turn the whole body has about its middle (`_spin`), and how heavy it is to turn (`_heavy`).
   *
   * @param {Float64Array} [v=this.v] The points' speeds.
   */
  spin(v = this.v) {
    const { x } = this,
      middle = this.middle(_middle),
      u = this.middle(_speed, v);
    _spin[0] = _spin[1] = _spin[2] = 0;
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
      _spin[0] += mass * (ry * vz - rz * vy);
      _spin[1] += mass * (rz * vx - rx * vz);
      _spin[2] += mass * (rx * vy - ry * vx);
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
    if (this.turnOf(lx - _spin[0], ly - _spin[1], lz - _spin[2])) this.push(0, 0, 0, _turn[0], _turn[1], _turn[2]);
  }

  /**
   * One short piece of a frame: the body's own forces, the ground and its joints, each once. {@link BodyFall.step} cuts a frame into
   * as many as it needs.
   *
   * @param {number} step Seconds.
   */
  slice(step) {
    const { x, v, was, held, touch, size } = this,
      thinned = GRAVITY / (BODY_TERMINAL * BODY_TERMINAL);
    this.frames();
    let anyHeld = 0;
    for (let i = 0; i < JOINTS; i++) anyHeld |= held[i];
    const flies = !anyHeld && !this.touching && !this.wet;
    if (flies) this.spin();
    const lx = _spin[0],
      ly = _spin[1],
      lz = _spin[2];
    this.muscles(step);
    let wet = 0;
    for (let i = 0; i < JOINTS; i++) {
      const j = 3 * i,
        pace = Math.sqrt(v[j] * v[j] + v[j + 1] * v[j + 1] + v[j + 2] * v[j + 2]),
        sunk = clamp((this.water - x[j + 1]) / (0.2 * size) + 0.5, 0, 1),
        slow = 1 / (1 + step * (thinned * DRAG[i] * pace + sunk * (WATER.limp + WATER.drag * pace)));
      wet += sunk * MASS[i];
      v[j + 1] -= GRAVITY * step * (1 - sunk * WATER.lift);
      for (let k = 0; k < 3; k++) {
        v[j + k] *= slow;
        was[j + k] = x[j + k];
        if (held[i]) this.pin[j + k] += this.carried[k] * step;
        x[j + k] = held[i] ? this.pin[j + k] : x[j + k] + v[j + k] * step;
      }
    }
    this.wet = wet;
    touch.fill(0);
    this.pressed = false;
    const turns = this.near || anyHeld || this.beamsNear ? TURNS : TURNS_ALOFT;
    for (let turn = 0; turn < turns; turn++) {
      for (let i = 0; i < BONES.length; i++) this.apart(BONES[i][0], BONES[i][1], this.length[i], 0);
      if (turn % 2 === 0) {
        if (anyHeld) this.limits();
        else this.innerLimits();
        this.parts();
      }
      if (this.near) this.meet();
      if (this.beamsNear) this.meetBeams();
    }
    this.touching = 0;
    for (let i = 0; i < JOINTS; i++) this.touching += touch[i];
    const rising = Math.max(0, this.middle(_speed, v)[1]);
    let before = 0,
      after = 0;
    for (let i = 0; i < JOINTS; i++) {
      const j = 3 * i;
      const into = -v[j + 1];
      before += MASS[i] * (v[j] * v[j] + v[j + 1] * v[j + 1] + v[j + 2] * v[j + 2]);
      for (let k = 0; k < 3; k++) v[j + k] = (x[j + k] - was[j + k]) / step;
      if (touch[i]) {
        if (i <= JOINT.head) this.hit = Math.max(this.hit, into);
        if (into > BOUNCE_FROM) v[j + 1] = Math.max(v[j + 1], Math.min(BOUNCE_MOST, BOUNCE * into));
      }
      after += MASS[i] * (v[j] * v[j] + v[j + 1] * v[j + 1] + v[j + 2] * v[j + 2]);
    }
    this.yields(before, after, step, Math.max(SPRINGS, rising), !anyHeld && !this.touching && !this.pressed);
    if (flies && !this.touching && !this.pressed) this.keepSpin(lx, ly, lz);
    this.settle(step);
    this.t += step;
    if (!anyHeld && !this.touching && Number.isNaN(this.landed)) this.flew += step;
    if (this.touching && !anyHeld && Number.isNaN(this.landed) && rising < SPRINGS) this.landed = this.t; // not while it is thrown up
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
    if (!this.turnOf(_spin[0], _spin[1], _spin[2])) return;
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

  /**
   * Flesh and joints take up a blow, and no hold or joint gives: it gives the body no speed it did not have, and lifts its middle no
   * faster than a body springs.
   *
   * @param {number} before How fast the body moved before the piece.
   * @param {number} after And after it.
   * @param {number} step Seconds.
   * @param {boolean} free Whether nothing holds it.
   */
  yields(before, after, step, springs, free) {
    const { v } = this,
      u = this.middle(_speed, v),
      whole = !free ? 0 : u[0] * u[0] + u[1] * u[1] + u[2] * u[2], // in the air only the limbs' own swing is theirs to lose
      kept = after > before ? Math.sqrt(Math.max(0, before - whole) / (after - whole)) : 1,
      goes = free ? 1 : kept,
      up = this.touching ? Math.max(0, u[1] * kept - springs) : 0;
    for (let j = 0; j < 3 * JOINTS; j += 3) {
      const dx = v[j] - u[0],
        dy = v[j + 1] - u[1],
        dz = v[j + 2] - u[2],
        swings = Math.sqrt(dx * dx + dy * dy + dz * dz),
        k = kept / (1 + step * GIVES * Math.max(0, swings - GIVES_FROM) * (free ? 0 : 1));
      v[j] = u[0] * goes + dx * k;
      v[j + 1] = u[1] * goes + dy * k - up;
      v[j + 2] = u[2] * goes + dz * k;
    }
  }

  /**
   * What swings about a joint that nobody holds dies away, sooner on the ground: speeds within the body even out, those of the whole
   * stay.
   *
   * @param {number} h Seconds.
   */
  settle(h) {
    const { v } = this,
      k = Math.min(1, h * LIMP * (this.touching ? 0.5 : 0.25));
    for (let i = 9; i < BONES.length; i++) {
      const a = 3 * BONES[i][1],
        b = 3 * BONES[i][0],
        ma = MASS[BONES[i][1]],
        mb = MASS[BONES[i][0]],
        q = k / (ma + mb);
      for (let n = 0; n < 3; n++) {
        const d = v[a + n] - v[b + n];
        v[a + n] -= d * q * mb;
        v[b + n] += d * q * ma;
      }
    }
  }

  /**
   * Moves the body on by `dt` seconds.
   * @returns {boolean} Whether it still moves: false once it is at rest.
   */
  step(dt) {
    if (this.resting) return false;
    this.owed = Math.min(LONGEST, this.owed + dt);
    if (this.owed < SLICE) return true;
    this.readGround();
    let since = 0;
    while (this.owed >= SLICE) {
      this.slice(SLICE);
      this.owed -= SLICE;
      if ((since += SLICE) > 0.03) {
        this.readGround(); // owed more than a frame, it may have come far
        since = 0;
      }
    }
    let fastest = 0;
    for (let j = 0; j < 3 * JOINTS; j++) fastest = Math.max(fastest, Math.abs(this.v[j]));
    this.stillFor = this.touching && fastest < STILL * (1 + 3 * sstep(1.5, RESTS_AFTER, this.t - this.landed)) ? this.stillFor + dt : 0;
    if (this.stillFor > STILL_FOR || this.t - this.landed > RESTS_AFTER)
      this.resting = this.life < 0.01 || this.t - this.landed > RESTS_AFTER;
    return !this.resting;
  }
}
const _out = [0, 1, 0],
  _middle = [0, 0, 0],
  _turn = [0, 0, 0],
  _before = new Float64Array(3 * JOINTS),
  _shift = new Float64Array(3 * JOINTS),
  _speed = [0, 0, 0],
  _spin = [0, 0, 0],
  _heavy = [0, 0, 0, 0, 0, 0];

/**
 * The points of a figure standing straight, arms by its sides, its soles at (0, 0, 0) facing +z.
 * @param {number} [size=1]
 * @param {number[]} [out]
 * @returns {number[]}
 */
export function standingPoints(size = 1, out = new Array(3 * JOINTS)) {
  const at = [
    [0, 1.12, 0], [-0.1, 0.93, 0], [0.1, 0.93, 0], [-0.18, 1.43, 0], [0.18, 1.43, 0], [0, 1.53, 0], [0, 1.67, 0.01],
    [-0.22, 1.1, -0.01], [0.22, 1.1, -0.01], [-0.23, 0.74, 0.03], [0.23, 0.74, 0.03],
    [-0.1, 0.47, 0.01], [0.1, 0.47, 0.01], [-0.1, 0.085, 0], [0.1, 0.085, 0], [-0.11, 0.03, 0.14], [0.11, 0.03, 0.14],
  ]; // prettier-ignore
  for (let i = 0; i < JOINTS; i++) for (let k = 0; k < 3; k++) out[3 * i + k] = at[i][k] * size;
  return out;
}
