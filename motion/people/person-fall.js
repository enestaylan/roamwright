/**
 * One person's fall from its cause to rest, by numbers alone: the weights of motion/people/body-fall.js, held at an edge or let go, with
 * the strength and the aims of motion/people/fall-acting.js. No Three.js: motion/people/figure-fall.js puts a figure's bones on it.
 * Metres, seconds, radians; y up.
 *
 * ```js
 * const fall = new PersonFall(); // one for each who falls
 * ```
 *
 * @level part
 * @need to work out how one person falls, from the first stumble to lying still
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { BodyFall } from './body-fall.js';
import { JOINT, THICK } from './body-segments.js';
import { FALL_STARTS, actFall } from './fall-acting.js';
import { BODY_TERMINAL, GRAVITY, fallSeconds } from '../physics/free-fall.js';

const TIPS = 3, // a second: how quickly a standing body's lean grows (the root of gravity over its middle's height, and somewhat less: it bends)
  PAST_SAVING = 0.8, // radians of lean at which the feet let go,
  TOO_LONG = 1.8, // or so many times the time it should have taken
  SUNK = 0.72, // or once the knees have let its middle down to this share of its height
  SUNK_ON_KNEES = 0.52, // or, going down on the spot, to this
  SECOND_HAND = 0.32, // seconds the other hand holds on after the first has slipped
  SENT = 0.6, // metres a second along its way at the least as a hold lets go
  LIES_AT = 0.12, // metres the middle of a body lies over the ground
  DEADLY = 11, // metres a second into the ground after which nothing in it moves: about 6 m (an estimate)
  STUNNED = 4; // and over which the living have not much strength left
const LIFTS = 1.8, // metres a second upward a throw takes one off the ground with at the least, or the feet drag after it,
  LIFTS_UNDER = 1.5; // where it comes down no more than so many metres under where its middle was
const SLIDES_OFF = 0.95, // radians its trunk leans from which one who sat astride is off the saddle,
  LEFT_LEG = [JOINT.hipL, JOINT.kneeL, JOINT.ankleL, JOINT.toeL],
  RIGHT_LEG = [JOINT.hipR, JOINT.kneeR, JOINT.ankleR, JOINT.toeR],
  OFF_THE_SADDLE = 0.24, // metres to the side at which nothing is under it any more,
  SLIPS = 1.5, // metres a second squared the seat slips off to the side with,
  ROLLS = 2.4, // and radians a second it begins to go over the side of the horse with
  SITS_ON = 1.6; // or so many times the start's seconds in which it slides off at the latest
const LEVEL_AHEAD = 0.9, // metres along its way at which the ground is felt: no lower there, it is a fall on the spot and not from an edge,
  LEVEL_DROP = 0.45, // within so many metres
  HEELS_LIFT = 0.96, // share of its standing height, sinking, at which the heels come up
  KNEELS = 0.75, // metres its middle is over its soles, under which it does not stand,
  SITS = 0.4, // how far against its chest it goes back, 0 to 1, from which it sits down over its heels and not on its knees
  EBBS = 0.9, // seconds in which its strength goes out of it as it sinks
  KNEES_GIVE = 1.2, // metres a second forward the knees have as they give way,
  KNEES_GO = 9; // and metres a second squared at which the weight over them drives them on
const PROPPED = 0.17, // metres of its middle over the ground from which a body that is down goes over,
  TOPPLES = 6; // and how hard, metres a second squared at the shoulders
const TRUNK = [JOINT.shoulderL, JOINT.shoulderR, JOINT.neck, JOINT.head];
const FEET = [JOINT.ankleL, JOINT.ankleR, JOINT.toeL, JOINT.toeR];

/** A person's fall. Make one for each figure that falls, and begin it again for each fall. */
export class PersonFall {
  constructor() {
    this.body = new BodyFall();
    this.now = { phase: 'air', t: 0, seed: 0.5, ahead: 1, side: 0, left: 9, face: 0, lost: [0, 1, 0], hangs: false, sinks: 0, sits: 0 };
    this.middle = [0, 0, 0];
    this.speed = [0, 0, 0];
    this.hips = new Float64Array(9);
    this.chest = new Float64Array(9);
  }

  /**
   * @param {ArrayLike<number>} places - The points of body-fall.js as the figure stands.
   * @param {ArrayLike<number>} speeds
   * @param {object} how
   * @param {string} [how.start='push'] - A name of FALL_STARTS.
   * @param {number[]} [how.to] - Where it comes down: x and z.
   * @param {number[]} [how.way] - Or which way it goes: x and z, any length.
   * @param {number} [how.up] - Metres a second upward it is thrown with, where nothing holds it at first.
   * @param {boolean} [how.dies] - Whether the fall, or what caused it, kills.
   * @param {number} [how.seed=0.5] - The figure's own draw, 0 to 1.
   * @param {number} [how.totter] - Seconds to the feet's letting go, in place of the start's own.
   * @param {number} [how.life] - How much strength it has left, 0 to 1, in place of the start's own.
   * @param {function(number[]): void} [how.carry] - Writes how fast what holds it goes, metres a second: a saddle's horse.
   * @param {number} [how.size=1]
   * @param {function(number, number): number} how.ground - The height of what stops it at (x, z).
   * @param {number} [how.water] - The height of the water it falls into.
   */
  begin(places, speeds, how) {
    const { body, now, middle } = this,
      kind = (this.kind = FALL_STARTS[how.start] ?? FALL_STARTS.push);
    this.how = how;
    this.dies = !!how.dies;
    this.totter = how.totter ?? kind.totter;
    this.life = how.life ?? kind.life;
    this.handsLeft = 0;
    this.fell = 0; // metres a second downward it came to before it struck anything
    body.start(places, speeds, { size: how.size, ground: how.ground, water: how.water });
    body.middle(middle);
    const [x, , z] = middle;
    let dx = how.to ? how.to[0] - x : (how.way?.[0] ?? 0),
      dz = how.to ? how.to[1] - z : (how.way?.[1] ?? 0);
    body.axesOf(this.hips, this.chest);
    if (Math.hypot(dx, dz) < 1e-3) {
      dx = this.hips[6];
      dz = this.hips[8];
    }
    const n = Math.hypot(dx, dz) || 1;
    this.way = [dx / n, dz / n];
    now.seed = how.seed ?? 0.5;
    now.t = 0;
    now.left = 9;
    now.hangs = kind.holds === 'hands';
    now.phase = kind.holds ? 'held' : 'air';
    this.edge = [x, middle[1] + 0.3, z];
    this.readWay();
    now.sinks = 0;
    now.sits = kind.holds === 'seat' ? 1 : 0;
    if (now.sits) this.slideOff();
    else if (kind.holds === 'feet') {
      for (const point of FEET) body.hold(point);
      if (this.onLevel()) this.buckle();
      else this.tip();
    } else if (now.hangs) {
      body.hold(JOINT.handL);
      body.hold(JOINT.handR);
      this.handsLeft = 2;
    } else this.leave();
  }

  // Whether it goes down where it stands, and not over an edge.
  onLevel() {
    const { body, middle, way, how } = this,
      sole = Math.min(...FEET.map(point => body.x[3 * point + 1] - THICK[point] * body.size)),
      off = far => Math.abs(how.ground(middle[0] + far * way[0], middle[2] + far * way[1]) - sole);
    return off(0) < LEVEL_DROP && off(LEVEL_AHEAD) < LEVEL_DROP; // what stops it can lie far under one who stands on a wall
  }

  // On the level nobody goes over like a plank: the knees give, the trunk comes down over them and only then to a side.
  buckle() {
    const { body, now, chest } = this;
    now.sinks = 1;
    this.tip();
    if (this.high < KNEELS * body.size) return void this.leave(); // on its knees or its heels already: no leg to give way
    for (const knee of [JOINT.kneeL, JOINT.kneeR]) {
      body.v[3 * knee] += KNEES_GIVE * chest[6];
      body.v[3 * knee + 2] += KNEES_GIVE * chest[8];
    }
  }

  // Astride, the trunk goes over from the hips to the side it is sent, and draws them and the far leg after it.
  slideOff() {
    const { body, way } = this,
      { x, v } = body,
      high = x[3 * JOINT.waist + 1];
    body.hold(JOINT.waist);
    const across = (x[3 * JOINT.hipR] - x[3 * JOINT.hipL]) * way[0] + (x[3 * JOINT.hipR + 2] - x[3 * JOINT.hipL + 2]) * way[1];
    for (const joint of across > 0 ? LEFT_LEG : RIGHT_LEG) body.passes[joint] = 1;
    body.over = [0.6 * way[0], 0.8, 0.6 * way[1]];
    this.from = [x[3 * JOINT.waist], x[3 * JOINT.waist + 2]];
    for (let j = 0; j < v.length; j += 3) {
      const up = Math.max(0, x[j + 1] - high);
      v[j] += ROLLS * up * way[0];
      v[j + 2] += ROLLS * up * way[1];
    }
  }

  // Whether it still sits, on a saddle that may go on under it.
  sit() {
    const { body, now, how, way } = this,
      { x } = body,
      neck = 3 * JOINT.neck,
      hip = 3 * JOINT.waist;
    how.carry?.(body.carried);
    const slips = SLIPS * now.t; // round the horse's side, faster and faster
    body.carried[0] += slips * way[0];
    body.carried[1] -= 0.5 * slips;
    body.carried[2] += slips * way[1];
    const lean = Math.atan2((x[neck] - x[hip]) * way[0] + (x[neck + 2] - x[hip + 2]) * way[1], x[neck + 1] - x[hip + 1]);
    const aside = (x[hip] - this.from[0]) * way[0] + (x[hip + 2] - this.from[1]) * way[1];
    if (lean > SLIDES_OFF || aside > OFF_THE_SADDLE || now.t > this.totter * SITS_ON) this.leave();
  }

  // Sets it leaning so that it is past saving when its time is up: a lean grows as sinh of the time.
  tip() {
    const { body, middle, way } = this,
      foot = 3 * JOINT.ankleL,
      other = 3 * JOINT.ankleR,
      fx = (body.x[foot] + body.x[other]) / 2,
      fy = Math.min(body.x[foot + 1], body.x[other + 1]),
      fz = (body.x[foot + 2] + body.x[other + 2]) / 2,
      high = Math.max(0.3, middle[1] - fy),
      lean = Math.atan2((middle[0] - fx) * way[0] + (middle[2] - fz) * way[1], high),
      grown = lean * Math.cosh(TIPS * this.totter),
      pace = clamp(((PAST_SAVING - grown) * TIPS) / Math.sinh(TIPS * this.totter), 0.1, 2.6),
      // what it did before it was struck still carries it
      had = (body.middle(this.speed, body.v), this.speed[0] * way[0] + this.speed[2] * way[1]) / high;
    this.feet = [fx, fy, fz];
    this.high = high;
    const turn = Math.max(0, pace - Math.max(0, had));
    for (let j = 0; j < body.v.length; j += 3) {
      const over = Math.max(0, body.x[j + 1] - fy);
      body.v[j] += turn * over * way[0];
      body.v[j + 2] += turn * over * way[1];
    }
  }

  /**
   * How fast it goes up to come down at its place by the least throw that takes it there (its speed along the ground is then the
   * root of gravity and the way): sent there flat, a few paces off, it would be as fast as a galloping horse.
   * @returns {number} Metres a second; 0 where it falls so far that it need not go up.
   */
  tossed() {
    const { how, middle } = this,
      far = Math.hypot(how.to[0] - middle[0], how.to[1] - middle[2]),
      drop = middle[1] - how.ground(how.to[0], how.to[1]) - LIES_AT,
      T = Math.sqrt(Math.max(0.01, far) / GRAVITY);
    return Math.max(drop < LIFTS_UNDER ? LIFTS : 0, (GRAVITY * T) / 2 - drop / T);
  }

  // Nothing holds it any more. If it is to come down at a place, it leaves with the speed that takes it there.
  leave() {
    const { body, kind, how, middle, speed, way, now } = this;
    body.held.fill(0);
    now.phase = 'air';
    now.t = 0;
    body.middle(middle);
    const up = how.up || (how.to && kind.arcs ? this.tossed() : 0);
    if (up) body.push([0, up - body.middle(speed, body.v)[1], 0]);
    body.middle(speed, body.v);
    let vx = speed[0],
      vz = speed[2];
    if (how.to) {
      const drop = middle[1] - how.ground(how.to[0], how.to[1]) - LIES_AT,
        up = Math.max(0, speed[1]),
        // a speed downward shortens the fall as if it had begun higher
        before = Math.max(0, -speed[1]) / GRAVITY,
        T = Math.max(0.15, fallSeconds(Math.max(0.05, drop) + 4.905 * before * before, BODY_TERMINAL, up) - before);
      vx = (how.to[0] - middle[0]) / T;
      vz = (how.to[1] - middle[2]) / T;
    } else if (kind.holds) {
      // however it swayed before, it goes over the way it was sent
      const short = Math.max(0, SENT - vx * way[0] - vz * way[1]);
      vx += short * way[0];
      vz += short * way[1];
    }
    const pace = Math.hypot(vx, vz),
      k = pace > kind.most ? kind.most / pace : 1,
      turn = (how.turn ?? kind.turn) * (0.8 + 0.4 * now.seed);
    // forward along its way: about the line across it
    body.push([vx * k - speed[0], 0, vz * k - speed[2]], [turn * way[1], 0.5 * turn * (now.seed - 0.5), -turn * way[0]]);
  }

  // How it goes against its chest, for what it tries to do.
  readWay() {
    const { body, now, way, chest } = this;
    body.axesOf(this.hips, chest);
    now.ahead = clamp(chest[6] * way[0] + chest[8] * way[1], -1, 1);
    now.side = clamp(chest[0] * way[0] + chest[2] * way[1], -1, 1);
    now.face = -chest[7];
    for (let k = 0; k < 3; k++) now.lost[k] = this.edge[k] - body.x[3 * JOINT.neck + k];
    const n = Math.hypot(...now.lost) || 1;
    for (let k = 0; k < 3; k++) now.lost[k] /= n;
  }

  /**
   * Moves the fall on.
   * @param {number} dt
   * @returns {boolean} Whether it still moves.
   */
  step(dt) {
    const { body, now, middle, speed } = this;
    if (body.resting) return false;
    now.t += dt;
    body.middle(middle);
    body.middle(speed, body.v);
    this.readWay();
    if (now.phase !== 'down') this.fell = Math.max(this.fell, -speed[1]);
    if (now.phase === 'held') {
      if (now.sinks && now.ahead > -SITS) this.drive(dt);
      if (now.sits) this.sit();
      else this.hold();
    }
    if (now.phase === 'air') {
      const drop = middle[1] - body.floor[JOINT.waist] - LIES_AT,
        fast = -speed[1];
      now.left = drop <= 0 ? 0 : (Math.sqrt(fast * fast + 2 * GRAVITY * drop) - fast) / GRAVITY;
      if (!Number.isNaN(body.landed)) {
        now.phase = 'down';
        now.t = 0;
      } else if (body.wet > 0.5) now.left = 9;
    }
    // what strength is in it
    const strength = sstep(0, now.sinks ? EBBS : 0.25, now.phase === 'held' ? now.t : 1);
    let life = 1 + (this.life - 1) * strength;
    if (now.phase === 'down') {
      const hurt = this.dies || body.hit > DEADLY ? 0 : body.hit > STUNNED ? 0.2 : 0.45;
      life = Math.min(body.life, hurt + (life - hurt) * (1 - sstep(0, 0.12, now.t)));
      if (now.t > 1.1) life = Math.max(0, Math.min(life, 0.45 - (now.t - 1.1)));
    }
    body.life = life;
    if (now.phase === 'down' && middle[1] - body.floor[JOINT.waist] > PROPPED) this.topple(dt);
    actFall(body.aim, now);
    return body.step(dt);
  }

  /**
   * Nobody whose legs have given way stays propped on them: the trunk goes over, along its way and to a side of its own.
   *
   * @param {number} dt Seconds.
   */
  topple(dt) {
    const { body, way, now } = this,
      side = now.seed < 0.5 ? 1 : -1;
    for (const joint of TRUNK) {
      body.v[3 * joint] += TOPPLES * dt * (0.6 * way[0] + side * way[1]);
      body.v[3 * joint + 2] += TOPPLES * dt * (0.6 * way[1] - side * way[0]);
    }
  }

  /**
   * The weight over bent knees drives them forward until they are down.
   *
   * @param {number} dt Seconds.
   */
  drive(dt) {
    const { body, chest } = this;
    for (const knee of [JOINT.kneeL, JOINT.kneeR]) {
      body.v[3 * knee] += KNEES_GO * dt * chest[6];
      body.v[3 * knee + 2] += KNEES_GO * dt * chest[8];
    }
  }

  /** Keeps the feet where they stand while the figure still has them under it. */
  hold() {
    const { body, now, middle } = this;
    if (now.hangs) {
      if (this.handsLeft === 2 && now.t > this.totter) {
        body.hold(now.seed < 0.5 ? JOINT.handL : JOINT.handR, false);
        this.handsLeft = 1;
      }
      if (now.t > this.totter + SECOND_HAND) this.leave();
      return;
    }
    const [fx, fy, fz] = this.feet,
      lean = Math.atan2(Math.hypot(middle[0] - fx, middle[2] - fz), Math.max(0.05, middle[1] - fy));
    if (lean > PAST_SAVING * 0.55 || (now.sinks && now.ahead > -SITS && middle[1] - fy < HEELS_LIFT * this.high))
      for (let i = 0; i < 2; i++) body.held[FEET[i]] = 0; // the heels come up, the toes go last
    if (lean > PAST_SAVING || now.t > this.totter * TOO_LONG || middle[1] - fy < (now.sinks ? SUNK_ON_KNEES : SUNK) * this.high)
      this.leave();
  }
}
