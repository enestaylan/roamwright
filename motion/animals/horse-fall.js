/**
 * A horse, or another beast on four legs, that goes down by its weight: the forehand drops as its legs give, the quarters after it, the
 * trunk goes over its folded legs like a post without a foot, strikes with the barrel and slides on with what speed it had, and the
 * neck and the head come down last. By numbers alone: motion/animals/horse-action.js puts the legs and the neck on it, motion/people/mount-actions.js
 * places the beast. It steps by fixed slices of time, so one fall is the same each time it is played.
 *
 * How fast the legs give, how much a barrel springs and how long a struck beast kicks are estimates; the rest is gravity.
 * No Three.js; metres, seconds and radians.
 *
 * ```js
 * const fall = new HorseFall(); // one for each horse
 * ```
 *
 * @level part
 * @need a horse that is shot or stumbles and goes down
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { GRAVITY } from '../physics/free-fall.js';

const SLICE = 1 / 240, // seconds of one step
  LONGEST = 0.6; // seconds: more time than this owed is let go
const DEPTH = 0.62, // leg lengths a trunk comes down onto its folded legs,
  FORE_SHARE = 0.435, // and how much of that is the forehand's (motion/animals/horse-action.js lays the beast by the same shares)
  DROP = 0.55, // leg lengths each half falls by itself, forehand or quarters
  GIVES = { killed: 0.62, tripped: 0.42 }, // the share of its weight that legs which give way let fall at once; folded, they hold nothing
  QUARTERS_LATER = { killed: 0.1, tripped: 0.34 }, // seconds the quarters stand on after the forehand has begun to go
  SPRINGS = 0.1; // of the speed it strikes with, what comes back
const TILTS_FROM = 0.45, // the share of the forehand's way down from which the trunk goes over
  SENT_OVER = 0.9, // radians a second it begins to go over with: no two legs give alike
  ROUND = 0.3, // leg lengths: how far from its middle a trunk's weight lies, as it rolls
  LIES_OVER = 1.43, // radians: how far over a beast on its side lies
  BARREL = 0.24, // leg lengths: half the thickness of the trunk
  STAYS_OUT = 0.7, // how much of its depth on its folded legs a trunk on its side has back,
  MIDDLE = 0.92; // leg lengths from the ground to the middle of a standing trunk
const FRICTION = 0.85, // of a trunk and its folded legs on the ground,
  RUNS_ON = 4; // and metres a second squared a beast loses while its legs still run under it
const HEAD = { follows: 90, slack: 7, late: 0.55 }; // how the neck comes after the trunk: a second squared, a second, and its share left to the end
const DOWN_BY = 6; // seconds within which every fall is over
const KICKS = [0.12, 0.5, 1.4], // seconds after the trunk strikes in which a living beast's legs begin, are at their most, and are still
  LOOSENS = 6; // a second, how quickly a dead one's ears and tail go slack (animal-bearing.js eases `down` at the same rate)

/** One beast's fall. Make one for each, and begin it again for each fall. */
export class HorseFall {
  constructor() {
    this.begin();
  }

  /**
   * Begins a fall from standing or from its pace.
   * @param {object} [how]
   * @param {number} [how.leg=1.2] The length of its legs, metres.
   * @param {number} [how.depth=0.62] Leg lengths its trunk comes down as it lies on its folded legs.
   * @param {number} [how.speed=0] Metres a second it goes forward.
   * @param {number} [how.side=1] The side it goes over to: 1 or -1.
   * @param {boolean} [how.killed=false] Whether what brings it down kills it: its legs give at once and nothing in it kicks.
   * @param {number} [how.seed=0.5] Its own draw, 0 to 1: how soon its quarters go and how fast it goes over.
   */
  begin({ leg = 1.2, depth = DEPTH, speed = 0, side = 1, killed = false, seed = 0.5 } = {}) {
    this.leg = leg;
    this.depth = depth;
    this.speed = speed;
    this.side = side < 0 ? -1 : 1;
    this.killed = killed;
    this.seed = seed;
    this.t = 0;
    this.owed = 0;
    this.fore = this.hind = 0; // how far each half is down on its folded legs, 0 to 1,
    this.foreSpeed = this.hindSpeed = 0; // and how fast, a second
    this.over = this.overSpeed = 0; // radians it has gone over
    this.aside = 0; // metres its trunk's middle has gone to that side
    this.neck = this.neckSpeed = 0; // how far the neck lies along the ground, 0 to 1
    this.struck = NaN; // when its trunk met the ground
    this.hit = 0; // metres a second it struck with
    this.slack = 0; // how far ears and tail of a dead one hang, 0 to 1
    this.resting = false;
    this.kick = 0; // how hard the legs work, 0 to 1
  }

  /** @returns {number} How far it has gone over, 0 on its legs to 1 on its side. */
  get down() {
    return this.over / LIES_OVER;
  }

  /** @returns {number} How far its folded legs have come out from under it and lie loose, 0 to 1. */
  get loose() {
    return sstep(0.55, 1, this.down);
  }

  /**
   * Moves the fall on.
   * @param {number} dt Seconds.
   * @returns {number} Metres it went forward.
   */
  step(dt) {
    if (this.resting) return 0;
    let went = 0;
    this.owed = Math.min(LONGEST, this.owed + dt);
    while (this.owed >= SLICE) {
      went += this.speed * SLICE;
      this.advance(SLICE);
      this.owed -= SLICE;
    }
    if (this.killed && this.down > 0.5) this.slack += (1 - this.slack) * Math.min(1, dt * LOOSENS);
    const since = this.t - this.struck;
    this.kick = this.killed || !(since >= 0) ? 0 : this.loose * sstep(0, KICKS[0], since) * (1 - sstep(KICKS[1], KICKS[2], since));
    this.resting = since > KICKS[2] && this.speed === 0 && Math.abs(this.neckSpeed) < 0.01 && (!this.killed || this.slack > 0.999);
    return went;
  }

  /** Has it lie as it comes to lie in the end: for a horse that went down before anybody looked. */
  lieDown() {
    this.speed = 0;
    for (let i = 0; i < DOWN_BY * 60 && !this.resting; i++) this.step(1 / 60);
  }

  /**
   * One step: the halves let down by their legs, the trunk over them, the neck after it, the pace less.
   * @param {number} slice Seconds.
   */
  advance(slice) {
    const { leg, killed, seed } = this,
      gives = killed ? GIVES.killed : GIVES.tripped,
      waits = (killed ? QUARTERS_LATER.killed : QUARTERS_LATER.tripped) * (0.6 + 0.8 * seed),
      falls = GRAVITY / (DROP * leg);
    this.t += slice;
    // each half is let down by legs that hold less the further they fold
    this.foreSpeed += falls * lerp(gives, 1, this.fore) * slice;
    this.fore += this.foreSpeed * slice;
    if (this.fore >= 1) {
      this.fore = 1;
      this.foreSpeed = this.foreSpeed > 0.4 ? -SPRINGS * this.foreSpeed : 0;
    }
    if (this.t > waits) {
      this.hindSpeed += falls * lerp(gives, 1, this.hind) * slice;
      this.hind = Math.min(1, this.hind + this.hindSpeed * slice);
      if (this.hind === 1) this.strikes(this.hindSpeed * DROP * leg); // on its breast, all its weight on its folded legs
    }
    if (this.fore > TILTS_FROM || this.overSpeed > 0 || this.over > 0) this.goOver(slice);
    this.follow(slice);
    const holds = this.fore < 1 && !(this.over > 0) ? RUNS_ON : FRICTION * GRAVITY;
    this.speed = Math.max(0, this.speed - holds * slice);
  }

  /**
   * The trunk over its folded legs, and once the barrel lies on the ground, over the barrel until it is flat.
   * @param {number} slice Seconds.
   */
  goOver(slice) {
    const { leg, seed } = this,
      high = this.middle(),
      lies = high * Math.cos(this.over) <= BARREL * leg,
      round = ROUND * leg;
    if (this.over === 0 && this.overSpeed === 0) this.overSpeed = SENT_OVER * (0.75 + 0.5 * seed);
    if (this.over >= LIES_OVER) return;
    // about its feet a post, about its barrel a log whose legs and neck still weigh it over to the side
    const lever = lies ? BARREL * leg : high,
      weight = lies ? 0.55 * lever * Math.cos(this.over) + 0.12 * leg : high * Math.sin(this.over);
    this.overSpeed += ((GRAVITY * weight) / (lever * lever + round * round)) * slice;
    if (lies) this.strikes(this.overSpeed * high * Math.sin(this.over) + (this.hind < 1 ? this.hindSpeed * DROP * leg : 0));
    const further = Math.min(LIES_OVER - this.over, this.overSpeed * slice);
    this.over += further;
    this.aside = lies ? this.aside + BARREL * leg * further : high * Math.sin(this.over);
    if (this.over >= LIES_OVER) this.overSpeed = 0;
  }

  /**
   * The trunk meets the ground: counted the first time only.
   * @param {number} speed Metres a second downward.
   */
  strikes(speed) {
    if (this.struck >= 0) return;
    this.struck = this.t;
    this.hit = speed;
  }

  /**
   * The neck hangs behind what carries it, falls the last of the way by itself and gives a little as it strikes.
   * @param {number} slice Seconds.
   */
  follow(slice) {
    const goal = lerp(this.fore * (1 - HEAD.late), 1, this.loose);
    this.neckSpeed += ((goal - this.neck) * HEAD.follows - this.neckSpeed * HEAD.slack) * slice;
    this.neck += this.neckSpeed * slice;
    if (this.neck > 1) {
      this.neck = 1;
      this.neckSpeed *= -0.2;
    }
  }

  /** @returns {number} Metres from the ground under its feet to the middle of the trunk, along the trunk's own height. */
  middle() {
    return (MIDDLE - this.lowered()) * this.leg;
  }

  /**
   * How far the trunk is let down on its legs.
   * @returns {number} Leg lengths: less again once the legs have come out from under it.
   */
  lowered() {
    const folded = FORE_SHARE * this.fore + (1 - FORE_SHARE) * this.hind;
    return this.depth * folded * (1 - STAYS_OUT * this.loose);
  }

  /**
   * Where the beast's own origin (on the ground between its feet) is as it goes over: with the trunk turned by `side * over` about the line
   * it goes along, nothing of it is under the ground.
   * @param {{ aside: number, up: number }} out Written: metres to the side it goes over to, and up.
   * @returns {{ aside: number, up: number }} `out`.
   */
  place(out) {
    const high = this.middle();
    out.up = Math.max(0, BARREL * this.leg - high * Math.cos(this.over));
    out.aside = this.aside - high * Math.sin(this.over);
    return out;
  }
}
