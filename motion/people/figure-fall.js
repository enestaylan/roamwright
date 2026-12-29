/**
 * People who fall: from the moment something takes their balance, over the edge and through the air, to rest on what stops them
 * (`createFigureFall`). From that moment the pose pipeline's bones are laid over by a body of weights (motion/people/person-fall.js),
 * which begins with the place and speed every part had. When it lies still the figure keeps the pose the ground gave it, until a
 * pose, a move or another's hands take it up, and then rises out of that pose.
 *
 * How long a fall takes is never asked: it takes as long as its height gives it. `fallSeconds` (motion/physics/free-fall.js) tells a
 * script how long that is.
 *
 * A leap is no fall (motion/people/figure-leap.js): who jumps down means to, and lands on their feet.
 *
 * ```js
 * const falls = createFigureFall({ ground: groundAt, takePose() {}, letGo() {}, leaveSaddle() {}, pushOut: () => null, others: () => [] });
 * ```
 *
 * @level part
 * @need a person who falls off a wall or is thrown, and lies as he landed
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { JOINT, JOINTS } from './body-segments.js';
import { FallObstacles } from './fall-obstacles.js';
import { KeptPose, SeenLimbs, canFall, newCloth, readHinges, readPoints, streamCloth, writeBones } from './figure-fall-bones.js';
import { CHEST_AT, HIPS } from '../../geometry/bodies/figure-bones.js';
import { breatheAsLaid } from './figure-head.js';
import { Leap } from './figure-leap.js';
import { GRAVITY } from '../physics/free-fall.js';
import { PersonFall } from './person-fall.js';

const TAKES_OVER = 0.12, // seconds in which the weights take the bones from the pose they had
  RISES = 1.1, // and in which one who does not get up by their own legs is taken back into their pose
  SEEN_FOR = 1.5, // seconds after it lands in which a fall is still what is looked at
  GOES_OVER = 0.7, // metres along its way at which one who goes down on the spot comes to lie
  CLOTH_SETTLES = 0.5,
  TOLD_BY = 0.25, // seconds after the first touch by which a landing is told
  OWN_SPEED = 3, // metres a second a part may move against its body as the fall begins, and the body itself
  BODY_SPEED = 14,
  BREATH_SHOWS = 1, // seconds after landing in which one who lives is seen to breathe again
  STAYS_DOWN = 0.9, // seconds somebody who is to get up again lies first
  ORIGIN_COMES = 0.5; // seconds after landing in which the actor's place goes from its middle to its feet, where a lying figure has it
const LIES = new Set(['dead', 'lie', 'prone']);

const _was = new Float64Array(3 * JOINTS),
  _speeds = new Float64Array(3 * JOINTS);

class FigureFall {
  constructor(a, world) {
    this.a = a;
    this.obstacles = new FallObstacles(world);
    this.person = new PersonFall();
    this.kept = new KeptPose();
    this.seen = new SeenLimbs();
    this.cloth = newCloth();
    this.places = new Float64Array(3 * JOINTS);
    this.hinges = new Float64Array(12);
    this.built = { hips: HIPS, waist: CHEST_AT, shoulders: 0.31 };
  }
  begin(how) {
    const { a } = this;
    this.how = how;
    this.phase = 'taken'; // its bones are read once more after one more frame, for their speeds; then 'falls', then 'rises'
    this.waits = 0;
    this.t = 0;
    this.down = 0;
    this.struckWater = this.told = this.toldLeft = false;
    this.outcome = how.outcome;
    this.before = a.falls && a.falls !== this && a.falls.phase !== 'stands' ? a.falls : null; // a leap it is struck out of
    this.poseWas = a.pose;
    this.seen.keep(a);
    this.built.shoulders = a.shoulders || a.armL.position.y;
    readPoints(a, this.places);
    if (!a.link && !how.speed) return;
    // out of the hand or the talon that carried it, or out of the saddle: from where it is, at once, since no pose of its own would
    // find it there
    if (a.link) how.letGo(a);
    this.start(0);
  }
  start(dt) {
    const { a, how, places } = this;
    _was.set(places);
    if (dt > 0) this.seen.putBack(a, dt);
    readPoints(a, places);
    let mx = 0,
      my = 0,
      mz = 0;
    for (let j = 0; j < places.length; j++) _speeds[j] = dt > 1e-4 ? (places[j] - _was[j]) / dt : 0;
    for (let j = 0; j < places.length; j += 3) {
      mx += _speeds[j] / JOINTS;
      my += _speeds[j + 1] / JOINTS;
      mz += _speeds[j + 2] / JOINTS;
    }
    const mean = [mx, my, mz],
      far = Math.hypot(mx, my, mz) > BODY_SPEED; // set down elsewhere, and not moving at all
    for (let j = 0; j < places.length; j++) {
      const own = clamp(_speeds[j] - mean[j % 3], -OWN_SPEED, OWN_SPEED);
      _speeds[j] = (far ? 0 : mean[j % 3] + own) + (how.speed ? how.speed[j % 3] : 0);
    }
    this.kept.keep(a);
    this.cloth.fresh = true;
    this.person.begin(places, _speeds, how);
    this.person.body.hinge.set(readHinges(a, this.hinges));
    this.phase = 'falls';
    const [x, y, z] = this.person.middle;
    this.obstacles.begin(y - how.ground(x, z));
    a.move = a.act = null;
    a.turn = NaN;
    a.speed = a.spin = a.fwd = a.side = 0;
  }

  /** Moves it on. Answers whether it has the figure still. */
  travel(dt) {
    const { a, how, person } = this;
    if (this.phase === 'taken') {
      if (this.waits++ === 0) return this.before ? this.before.travel(dt) : false; // one more frame of what it was doing
      this.start(0); // nobody has seen it, and nothing posed it
    }
    if (this.phase === 'rises') {
      this.t += dt;
      return false;
    }
    if (a.pose !== this.poseWas) {
      if (LIES.has(a.pose)) this.outcome = a.pose;
      this.poseWas = a.pose;
    }
    this.t += dt;
    const down = person.now.phase === 'down';
    if (down || this.struckWater) {
      const stirs = a.awake && (a.act || a.fx_?.busy); // who lives and does something does it with their own limbs
      if (a.move || a.link || (down && this.down > 0 && (stirs || !LIES.has(a.pose)))) {
        this.rise();
        return false;
      }
    } else a.move = null;
    if (how.then && this.down > STAYS_DOWN && a.pose === this.outcome) a.pose = how.then;
    if (!person.body.resting) {
      this.obstacles.meetBodies(a, person.body, person.middle);
      person.step(dt);
      this.obstacles.keepOut(a, person.body, person.middle);
    }
    if (!this.toldLeft && person.now.phase === 'air') this.leaves();
    if (!this.struckWater && person.body.wet > 0.3) {
      this.struckWater = true;
      how.landed?.(a, this.where(true));
    }
    if (person.now.phase === 'down') {
      if (!this.down) this.land();
      this.down += dt;
      // it is heard and raises dust as the trunk strikes, not as a foot or a hand touches
      if (!this.told && (person.body.hit > 0 || this.down > TOLD_BY)) {
        this.told = true;
        how.landed?.(a, this.where(false));
      }
    }
    this.place();
    return true;
  }

  // Nothing holds it any more: a world may let the air and a cry be heard for as long as it has left to fall.
  leaves() {
    const { middle, speed, now, life, body } = this.person,
      over = middle[1] - body.water; // Infinity over dry ground
    this.toldLeft = true;
    this.how.left?.(this.a, {
      x: middle[0],
      y: middle[1],
      z: middle[2],
      speed: Math.max(0, -speed[1]),
      seconds: over > 0 ? Math.min(now.left, (Math.sqrt(speed[1] * speed[1] + 2 * GRAVITY * over) + speed[1]) / GRAVITY) : 0,
      awake: life > 0.5,
    });
  }

  /** The ground under its middle, into `place`. */
  under(place) {
    const { middle, body } = this.person;
    return place.set(middle[0], body.floor[JOINT.waist], middle[2]);
  }

  /**
   * What a picture of the fall should show, for a caption or a lens to leave free: the body's middle, where it comes down, and the
   * top of its way while it still rises (after that the middle again).
   *
   * @param {number[]} out Three points, x y z each.
   * @returns {boolean} False once the fall is long over, or before it begins.
   */
  inSight(out) {
    const { middle, speed, body, way, now } = this.person,
      { to } = this.how;
    if (this.phase !== 'falls' || this.down > SEEN_FOR) return false;
    const ahead = now.phase === 'down' ? 0 : GOES_OVER;
    out[0] = middle[0];
    out[1] = middle[1];
    out[2] = middle[2];
    out[3] = to && !this.down ? to[0] : middle[0] + ahead * way[0];
    out[4] = body.floor[JOINT.waist];
    out[5] = to && !this.down ? to[1] : middle[2] + ahead * way[1];
    const rises = this.down ? 0 : Math.max(0, speed[1]) / GRAVITY; // seconds
    out[6] = middle[0] + speed[0] * rises;
    out[7] = middle[1] + (speed[1] * rises) / 2;
    out[8] = middle[2] + speed[2] * rises;
    return true;
  }

  where(wet) {
    const { middle, fell, body } = this.person;
    return { x: middle[0], y: wet ? this.how.water : body.floor[JOINT.waist], z: middle[2], speed: fell, wet };
  }

  land() {
    const { a, how } = this;
    a.support = null;
    a.pose = this.poseWas = this.outcome;
    a.awake = !how.dies && how.awake !== false;
    how.takePose(a);
    a.fallSided = true;
    a.unconscious = a.awake ? 0 : (a.unconscious ?? 0);
  }

  // Where the world finds it: over its middle as it falls, and at its feet, facing as a lying figure does, once it is down.
  place() {
    const { a, person } = this,
      { hips, body, middle } = person,
      size = a.group.scale.y;
    body.middle(middle);
    const k = this.down ? sstep(0, ORIGIN_COMES, this.down) : 0,
      leftHip = 3 * JOINT.hipL,
      r = 3 * JOINT.hipR,
      x = (body.x[leftHip] + body.x[r]) / 2 - hips[3] * HIPS * size,
      z = (body.x[leftHip + 2] + body.x[r + 2]) / 2 - hips[5] * HIPS * size;
    a.x = a.px = lerp(middle[0], x, k);
    a.z = a.pz = lerp(middle[2], z, k);
    a.y = a.fixY = this.down ? lerp(Math.max(middle[1] - HIPS * size, body.floor[0]), body.floor[0], k) : middle[1] - HIPS * size;
    if (this.down && Math.hypot(hips[3], hips[5]) > 0.3) {
      a.fall = hips[7] > 0 ? 1 : -1;
      a.forward = a.fall < 0;
      a.yaw = Math.atan2(-a.fall * hips[3], -a.fall * hips[5]);
    }
  }

  // Something takes it up again: the figure's own pose, from the pose it lies in.
  rise() {
    const { a, how } = this;
    a.fixY = how.y ?? null;
    if (how.getUp(a, true)) return; // on their own legs (figure-ground-change.js)
    this.phase = 'rises';
    this.t = 0;
    this.kept.keep(a);
    a.feet = null;
    a.settled = false;
    a.hip = NaN;
  }

  /** Lays it over the pose the figure was just given. */
  pose(dt) {
    const { a, person } = this;
    if (this.phase === 'taken') {
      this.before?.pose(dt);
      this.start(dt);
      return;
    }
    if (this.phase === 'rises') {
      this.kept.blend(a, sstep(0, RISES, this.t));
      if (this.t >= RISES) a.falls = null;
      return;
    }
    writeBones(a, person, this.built);
    if (this.down) breatheAsLaid(a, sstep(0, BREATH_SHOWS, this.down));
    if (this.t < TAKES_OVER) this.kept.carry(person.speed, dt);
    this.kept.blend(a, sstep(0, TAKES_OVER, this.t));
    a.group.updateMatrixWorld(true);
    streamCloth(a, this.cloth, person.body.v, this.down ? 1 - this.down / CLOTH_SETTLES : 1, dt);
  }
}

/**
 * The falls of a world's people.
 * @param {object} options
 * @param {function(number, number): number} options.ground - The ground's height at (x, z) in the place shown.
 * @param {function(object): void} options.takePose - The pose pipeline's own: puts a figure in its pose at once.
 * @param {function(object): void} [options.letGo] - Frees a figure from whoever carries it (figure-links.js `unlinkActor`).
 * @param {function(object, object): ?object} [options.leaveSaddle] - Takes a rider's horse out from under them to stand in the world
 *   (figure-mount.js): what the fall begins with (`start`, `speed`, `way`, `carry`), or null when nobody may take them from it.
 * @param {function(number, number, number): ?{x: number, z: number}} [options.pushOut] - Where a circle of a radius at (x, z) that
 *   meets something solid is free of it, or null: what stops a falling body beside it (fall-obstacles.js).
 * @param {function(object, boolean): boolean} [options.getUp] - Gets a lying figure up by its own strength (figure-ground-change.js `rise`).
 * @param {function(): object[]} [options.others] - The people of the place, whom a falling body does not pass through.
 * @returns {{fall: function(object, object=): boolean, travel: function(object, number): boolean, pose: function(object, number): void}}
 *   `fall(a, how)` begins one, out of the saddle too, and answers false for someone who is getting into it or whom their horse carries dead; `travel` and `pose` are the pipeline's.
 *   `how` is: `start`, how it begins (a name of fall-acting.js FALL_STARTS, `'push'` by default, or `'leap'`); `to` ([x, z]) or
 *   `way` ([x, z], a direction): where or which way it goes, by default the way it faces, or back where it is to lie on its back
 *   (`'lie'`); `y`: the height of what stops it, where the
 *   ground does not know it (a deck, a roof); `water`: the height of the water it falls into; `up`: metres a second it is thrown upward; `outcome`: the pose it lies in after
 *   (`'dead'`, `'lie'`, `'prone'`), `'lie'` by default, or after a leap the pose it stands up in; `then`: the pose it gets up into once
 *   it has lain a moment; `speed` ([x, y, z]): how fast it goes as it begins, at once; `awake`; `totter` and `turn`, in place
 *   of the start's own; `left(a, {x, y, z, speed, seconds, awake})`, called as nothing holds it any more,
 *   with the seconds it has to fall; and `landed(a, {x, y, z, speed, wet})`, called as it meets the ground or the water.
 */
export function createFigureFall({ ground, takePose, letGo, leaveSaddle, pushOut, getUp = () => false, others }) {
  const falls = new WeakMap(),
    leaps = new WeakMap();
  return {
    fall(a, how = {}) {
      if (a.mounting || !a.group) return false;
      if (a.mount) {
        const seat = leaveSaddle?.(a, how);
        if (!seat) return false;
        how = { ...how, ...seat };
      }
      // whoever has not a person's bones goes whole, the way a thing thrown goes
      const leaping = how.start === 'leap' || !canFall(a),
        known = leaping ? leaps : falls;
      let one = known.get(a);
      if (!one || one.group !== a.group) {
        one = leaping ? new Leap(a) : new FigureFall(a, { pushOut, others });
        one.group = a.group;
        known.set(a, one);
      }
      if (a.falls === one && one.phase === 'falls' && !one.down) return true; // it is falling already
      const { y } = how,
        outcome = how.outcome ?? (leaping ? 'idle' : 'lie');
      one.begin({
        ...how,
        way: how.way ?? (how.outcome === 'lie' ? [-Math.sin(a.yaw), -Math.cos(a.yaw)] : undefined),
        outcome,
        dies: outcome === 'dead',
        size: a.group.scale.y,
        seed: a.seed,
        ground: y === undefined ? ground : () => y,
        takePose,
        letGo,
        getUp,
      });
      a.falls = one;
      return true;
    },
    travel: (a, dt) => a.falls.travel(dt),
    pose: (a, dt) => a.falls.pose(dt),
  };
}
